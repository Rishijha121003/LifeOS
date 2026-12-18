"""Milestone 3 comprehensive tests: Journey models, schemas, scoring engine & lifecycle services."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from pathlib import Path

from alembic import command
from alembic.config import Config
from pydantic import ValidationError
import pytest
import sqlalchemy as sa
from sqlalchemy import event
from sqlalchemy.orm import sessionmaker

from app.models.journey import JourneyDailyCommitment, JourneyDayPlan, JourneyExecutionLog
from app.schemas.journey import (
    DayPlanNoteUpdate,
    ExecutionLogUpdate,
    JourneyCreate,
    JourneyTemplateCreate,
    JourneyTemplateUpdate,
    JourneyUpdate,
    RescheduleCommitmentRequest,
)
from app.services import auth_service, journey_service
from app.services.journey_scoring import (
    CommitmentSnapshotInput,
    compute_commitment_ratio,
    compute_day_metrics,
)

PROJECT_ROOT = Path(__file__).resolve().parents[1]
ALEMBIC_INI = PROJECT_ROOT / "alembic.ini"


def _utc(year: int, month: int, day: int, hour: int = 10, minute: int = 0) -> datetime:
    return datetime(year, month, day, hour, minute, 0, tzinfo=timezone.utc)


def _setup_file_db(db_path: Path):
    cfg = Config(str(ALEMBIC_INI))
    url = f"sqlite:///{db_path}"
    cfg.set_main_option("sqlalchemy.url", url)
    command.upgrade(cfg, "head")
    eng = sa.create_engine(
        url, connect_args={"check_same_thread": False, "timeout": 30}
    )
    return eng, sessionmaker(autocommit=False, autoflush=False, bind=eng)


def test_journey_creation_validation_and_deadline_conflicts(db_session):
    user = auth_service.create_user(db_session, "j_creator", "J Creator", "UTC")
    day1 = _utc(2026, 12, 1)

    # 1. Bounded via target_end_date only -> derives target_active_days
    j_derived = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Derived Horizon",
            category="Learning",
            target_end_date=date(2026, 12, 10),
        ),
        now_utc=day1,
    )
    assert j_derived.start_date == date(2026, 12, 1)
    assert j_derived.target_active_days == 10
    assert j_derived.original_target_end_date == date(2026, 12, 10)

    # 2. Open-ended journey -> None target_active_days & None target_end_date
    j_open = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(title="Open Ongoing", category="Health"),
        now_utc=day1,
    )
    assert j_open.target_active_days is None
    assert j_open.target_end_date is None

    # 3. Conflicting bounds (10 active days cannot fit in 5 calendar days) rejected
    with pytest.raises(journey_service.JourneyValidationError, match="Conflicting journey bounds"):
        journey_service.create_journey(
            db_session,
            user,
            JourneyCreate(
                title="Conflicting",
                target_active_days=10,
                target_end_date=date(2026, 12, 5),
            ),
            now_utc=day1,
        )

    # 4. Schema validates numeric/duration requires target_value & planned_duration_minutes > 0
    with pytest.raises(ValidationError):
        JourneyTemplateCreate(title="Bad Numeric", metric_type="numeric", target_value=None)
    with pytest.raises(ValidationError):
        JourneyTemplateCreate(title="Bad Duration", metric_type="binary", planned_duration_minutes=0)
    with pytest.raises(ValidationError):
        ExecutionLogUpdate(actual_duration_minutes=-1)


def test_template_snapshot_immutability_across_edits_and_retire(db_session):
    user = auth_service.create_user(db_session, "snap_user", "Snap User", "UTC")
    day1 = _utc(2026, 12, 1)
    day2 = _utc(2026, 12, 2)

    j = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Dev Journey",
            category="Learning",
            templates=[
                JourneyTemplateCreate(
                    title="DSA Practice",
                    category="Learning",
                    metric_type="numeric",
                    target_value=4,
                    unit="questions",
                    planned_duration_minutes=60,
                )
            ],
        ),
        now_utc=day1,
    )
    tpl = j.templates[0]

    # Materialize Day 1 & record partial completion (3 of 4, 50m)
    plan_d1 = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=day1)
    c_d1 = plan_d1.commitments[0]
    journey_service.record_commitment_execution(
        db_session,
        user,
        c_d1.id,
        ExecutionLogUpdate(actual_value=3, actual_duration_minutes=50),
        now_utc=day1,
    )

    # Edit template on Day 2 & add a second template, then retire original after Day 2
    journey_service.update_template(
        db_session,
        user,
        j.id,
        tpl.id,
        JourneyTemplateUpdate(
            title="Hard DSA Practice",
            category="Projects",
            target_value=10,
            planned_duration_minutes=90,
        ),
        now_utc=day2,
    )
    plan_d2 = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=day2)
    c_d2 = plan_d2.commitments[0]
    assert c_d2.title == "Hard DSA Practice"
    assert c_d2.category == "Projects"
    assert c_d2.planned_target_value == 10
    assert c_d2.planned_duration_minutes == 90

    # Retire template on Day 3
    journey_service.retire_template(db_session, user, j.id, tpl.id, now_utc=_utc(2026, 12, 3))

    # Day 1 historical snapshot MUST remain completely untouched!
    d1_view = journey_service.get_day_view(
        db_session, user, j.id, target_date=date(2026, 12, 1), now_utc=_utc(2026, 12, 3)
    )
    snap_d1 = d1_view.commitments[0]
    assert snap_d1.title == "DSA Practice"
    assert snap_d1.category == "Learning"
    assert snap_d1.planned_target_value == 4
    assert snap_d1.planned_duration_minutes == 60
    assert snap_d1.actual_value == 3
    assert snap_d1.actual_duration_minutes == 50
    assert d1_view.execution_score == 75.0
    assert d1_view.category_comparison[0].category == "Learning"


def test_scoring_all_outcomes_partial_cap_skipped_rescheduled_and_empty():
    items = [
        # Binary completed -> 1.0
        CommitmentSnapshotInput(
            id=1, title="Reflection", category="Personal Growth", metric_type="binary",
            planned_target_value=None, planned_unit=None, planned_duration_minutes=15,
            planned_time_block=None, is_rescheduled_out=False, rescheduled_to_date=None,
            origin_plan_date=None, outcome="completed", actual_value=None,
            actual_duration_minutes=None, executed_time_block=None, blocker_tag=None,
        ),
        # Over-target measurable -> 15/10 capped at 1.0 (must NOT inflate siblings)
        CommitmentSnapshotInput(
            id=2, title="Reading", category="Personal Growth", metric_type="numeric",
            planned_target_value=10, planned_unit="pages", planned_duration_minutes=30,
            planned_time_block=None, is_rescheduled_out=False, rescheduled_to_date=None,
            origin_plan_date=None, outcome="completed", actual_value=15,
            actual_duration_minutes=None, executed_time_block=None, blocker_tag=None,
        ),
        # Partial -> 30/45 = 0.6666...
        CommitmentSnapshotInput(
            id=3, title="Java", category="Learning", metric_type="duration",
            planned_target_value=45, planned_unit="mins", planned_duration_minutes=45,
            planned_time_block=None, is_rescheduled_out=False, rescheduled_to_date=None,
            origin_plan_date=None, outcome="partial", actual_value=30,
            actual_duration_minutes=30, executed_time_block=None, blocker_tag=None,
        ),
        # Skipped -> 0.0 in Execution Score, separate from missed
        CommitmentSnapshotInput(
            id=4, title="Stretch", category="Health", metric_type="binary",
            planned_target_value=None, planned_unit=None, planned_duration_minutes=15,
            planned_time_block=None, is_rescheduled_out=False, rescheduled_to_date=None,
            origin_plan_date=None, outcome="skipped", actual_value=None,
            actual_duration_minutes=None, executed_time_block=None, blocker_tag=None,
        ),
        # Missed -> 0.0
        CommitmentSnapshotInput(
            id=5, title="System Design", category="Learning", metric_type="binary",
            planned_target_value=None, planned_unit=None, planned_duration_minutes=45,
            planned_time_block=None, is_rescheduled_out=False, rescheduled_to_date=None,
            origin_plan_date=None, outcome="missed", actual_value=None,
            actual_duration_minutes=None, executed_time_block=None, blocker_tag=None,
        ),
        # Rescheduled -> None (excluded from denominator and missed)
        CommitmentSnapshotInput(
            id=6, title="API Build", category="Projects", metric_type="binary",
            planned_target_value=None, planned_unit=None, planned_duration_minutes=60,
            planned_time_block=None, is_rescheduled_out=True, rescheduled_to_date=date(2026, 12, 9),
            origin_plan_date=None, outcome="rescheduled", actual_value=None,
            actual_duration_minutes=None, executed_time_block=None, blocker_tag=None,
        ),
    ]

    assert compute_commitment_ratio(items[1]) == 1.0  # Capped at 1.0
    assert compute_commitment_ratio(items[5]) is None

    m = compute_day_metrics(items)
    assert m.counts.planned == 6
    assert m.counts.eligible == 5
    assert m.counts.completed == 2
    assert m.counts.partial == 1
    assert m.counts.missed == 1
    assert m.counts.skipped == 1
    assert m.counts.rescheduled == 1
    # (1.0 + 1.0 + 30/45 + 0 + 0) / 5 * 100 = 2.666666... / 5 * 100 = 53.3
    assert m.execution_score == 53.3
    # Only item #3 has explicit actual_duration_minutes (30 of 45 planned) -> 66.7%
    assert m.timed_commitments_logged == 1
    assert m.timed_commitments_planned == 5
    assert m.time_realization_pct == 66.7
    assert not hasattr(m, "time_efficiency") and not hasattr(m, "time_efficiency_pct")

    # Empty plan metrics
    empty_m = compute_day_metrics([])
    assert empty_m.execution_score is None
    assert empty_m.time_realization_pct is None


def test_time_realization_null_zero_and_coverage(db_session):
    user = auth_service.create_user(db_session, "time_user", "Time User", "UTC")
    day1 = _utc(2026, 12, 8)
    j = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Timing",
            templates=[
                JourneyTemplateCreate(title="T1", category="Learning", planned_duration_minutes=60),
                JourneyTemplateCreate(title="T2", category="Learning", planned_duration_minutes=30),
                JourneyTemplateCreate(title="T3", category="Health", planned_duration_minutes=30),
                JourneyTemplateCreate(title="T4", category="Health", planned_duration_minutes=40),
            ],
        ),
        now_utc=day1,
    )
    plan = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=day1)

    # Mark T1 Done without actual_duration_minutes -> NULL remains, Time Realization stays None
    journey_service.record_commitment_execution(
        db_session, user, plan.commitments[0].id, ExecutionLogUpdate(outcome="completed"), now_utc=day1
    )
    v1 = journey_service.get_day_view(db_session, user, j.id, now_utc=day1)
    assert v1.commitments[0].actual_duration_minutes is None
    assert v1.timed_commitments_logged == 0
    assert v1.timed_commitments_planned == 4
    assert v1.time_realization_pct is None

    # Explicitly log 0 actual minutes on T2 (planned=30) -> valid 0% Time Realization!
    journey_service.record_commitment_execution(
        db_session,
        user,
        plan.commitments[1].id,
        ExecutionLogUpdate(outcome="missed", actual_duration_minutes=0),
        now_utc=day1,
    )
    v2 = journey_service.get_day_view(db_session, user, j.id, now_utc=day1)
    assert v2.commitments[1].actual_duration_minutes == 0
    assert v2.timed_commitments_logged == 1
    assert v2.actual_minutes_logged == 0
    assert v2.planned_minutes_for_logged == 30
    assert v2.time_realization_pct == 0.0

    # Log 45m on T3 (planned=30) -> 2 of 4 logged; total actual=45 / planned_for_logged=60 -> 75.0%
    journey_service.record_commitment_execution(
        db_session,
        user,
        plan.commitments[2].id,
        ExecutionLogUpdate(outcome="completed", actual_duration_minutes=45),
        now_utc=day1,
    )
    v3 = journey_service.get_day_view(db_session, user, j.id, now_utc=day1)
    assert v3.timed_commitments_logged == 2
    assert v3.timed_commitments_planned == 4
    assert v3.actual_minutes_logged == 45
    assert v3.planned_minutes_for_logged == 60
    assert v3.planned_minutes_total == 160
    assert v3.time_realization_pct == 75.0


def test_get_read_services_perform_zero_database_writes(db_session):
    user = auth_service.create_user(db_session, "ro_user", "RO User", "UTC")
    day1 = _utc(2026, 12, 1)
    day3 = _utc(2026, 12, 3)
    j = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="ReadOnly Check",
            templates=[JourneyTemplateCreate(title="Daily Habit", category="Health")],
        ),
        now_utc=day1,
    )
    # Materialize Day 1 (leave open & pending), leave Day 2 unmaterialized, leave Day 3 unmaterialized
    journey_service.materialize_day_plan(db_session, user, j.id, now_utc=day1)

    writes: list[str] = []

    def _capture(_c, _cur, stmt, _p, _ctx, _many):
        verb = stmt.lstrip().split(" ", 1)[0].upper()
        if verb in ("INSERT", "UPDATE", "DELETE", "REPLACE"):
            writes.append(stmt)

    eng = db_session.get_bind()
    event.listen(eng, "before_cursor_execute", _capture)
    try:
        journey_service.list_journeys(db_session, user, now_utc=day3)
        journey_service.get_journey_detail(db_session, user, j.id, now_utc=day3)
        d1 = journey_service.get_day_view(db_session, user, j.id, target_date=date(2026, 12, 1), now_utc=day3)
        d2 = journey_service.get_day_view(db_session, user, j.id, target_date=date(2026, 12, 2), now_utc=day3)
        d3 = journey_service.get_day_view(db_session, user, j.id, target_date=date(2026, 12, 3), now_utc=day3)
        journey_service.get_weekly_intelligence(db_session, user, j.id, now_utc=day3)
        journey_service.get_timeline(db_session, user, j.id, now_utc=day3)
    finally:
        event.remove(eng, "before_cursor_execute", _capture)

    assert writes == []
    assert d1.needs_finalization is True
    assert d1.day_plan_status == "open"
    assert d1.counts.missed == 1  # In-memory view shows pending past as missed without DB mutation
    assert d2.day_state == "no_record"
    assert d2.execution_score is None
    assert d3.day_state == "unmaterialized_today"


def test_idempotent_and_concurrent_materialization(tmp_path: Path):
    eng, SessionLocal = _setup_file_db(tmp_path / "concurrent_mat.db")
    day1 = _utc(2026, 12, 8)
    try:
        with SessionLocal() as db:
            user = auth_service.create_user(db, "conc_m", "Conc M", "UTC")
            j = journey_service.create_journey(
                db,
                user,
                JourneyCreate(
                    title="Concurrent Mat",
                    templates=[
                        JourneyTemplateCreate(title="A", category="Learning"),
                        JourneyTemplateCreate(title="B", category="Projects"),
                    ],
                ),
                now_utc=day1,
            )
            user_id, journey_id = user.id, j.id

        def _worker():
            with SessionLocal() as wdb:
                wuser = wdb.get(type(user), user_id)
                plan = journey_service.materialize_day_plan(
                    wdb, wuser, journey_id, now_utc=day1
                )
                return plan.id

        with ThreadPoolExecutor(max_workers=4) as pool:
            plan_ids = list(pool.map(lambda _: _worker(), range(4)))

        assert len(set(plan_ids)) == 1
        with SessionLocal() as db:
            plans = db.query(JourneyDayPlan).filter(JourneyDayPlan.journey_id == journey_id).all()
            commits = (
                db.query(JourneyDailyCommitment)
                .filter(JourneyDailyCommitment.journey_id == journey_id)
                .all()
            )
            assert len(plans) == 1
            assert len(commits) == 2

            # Calling sequentially again is equally idempotent
            u = db.get(type(user), user_id)
            again = journey_service.materialize_day_plan(db, u, journey_id, now_utc=day1)
            assert again.id == plans[0].id
            assert len(again.commitments) == 2
    finally:
        eng.dispose()


def test_atomic_and_concurrent_finalization_and_overdue_rollover(tmp_path: Path):
    eng, SessionLocal = _setup_file_db(tmp_path / "concurrent_fin.db")
    day1 = _utc(2026, 12, 6)
    day3 = _utc(2026, 12, 8)
    try:
        with SessionLocal() as db:
            user = auth_service.create_user(db, "conc_f", "Conc F", "UTC")
            j = journey_service.create_journey(
                db,
                user,
                JourneyCreate(
                    title="Finalize Test",
                    templates=[
                        JourneyTemplateCreate(title="DoneItem", category="Learning"),
                        JourneyTemplateCreate(title="SkipItem", category="Health"),
                        JourneyTemplateCreate(title="ReschedItem", category="Projects"),
                        JourneyTemplateCreate(title="Pending1", category="Learning"),
                        JourneyTemplateCreate(title="Pending2", category="Projects"),
                    ],
                ),
                now_utc=day1,
            )
            p1 = journey_service.materialize_day_plan(db, user, j.id, now_utc=day1)
            journey_service.record_commitment_execution(
                db, user, p1.commitments[0].id, ExecutionLogUpdate(outcome="completed"), now_utc=day1
            )
            journey_service.record_commitment_execution(
                db, user, p1.commitments[1].id, ExecutionLogUpdate(outcome="skipped"), now_utc=day1
            )
            journey_service.reschedule_commitment(
                db,
                user,
                p1.commitments[2].id,
                RescheduleCommitmentRequest(target_date=date(2026, 12, 8)),
                now_utc=day1,
            )
            user_id, journey_id = user.id, j.id

        # 4 threads attempt to finalize Day 1 concurrently on Day 3
        def _fin_worker():
            with SessionLocal() as wdb:
                wuser = wdb.get(type(user), user_id)
                _, marked = journey_service.finalize_day_plan(
                    wdb, wuser, journey_id, date(2026, 12, 6), now_utc=day3
                )
                return marked

        with ThreadPoolExecutor(max_workers=4) as pool:
            counts = list(pool.map(lambda _: _fin_worker(), range(4)))

        assert sorted(counts) == [0, 0, 0, 2]

        with SessionLocal() as db:
            wuser = db.get(type(user), user_id)
            view_d1 = journey_service.get_day_view(
                db, wuser, journey_id, target_date=date(2026, 12, 6), now_utc=day3
            )
            assert view_d1.day_plan_status == "finalized"
            assert view_d1.counts.completed == 1
            assert view_d1.counts.skipped == 1
            assert view_d1.counts.rescheduled == 1
            assert view_d1.counts.missed == 2
            assert view_d1.counts.pending == 0

            # Day 2 unmaterialized MUST stay no_record after overdue rollover
            # Day 3 materialized today MUST stay open (not finalized!)
            journey_service.materialize_day_plan(db, wuser, journey_id, now_utc=day3)
            overdue_res = journey_service.finalize_overdue_day_plans(
                db, wuser, journey_id, now_utc=day3
            )
            assert overdue_res.finalized_plans_count == 0
            view_d2 = journey_service.get_day_view(
                db, wuser, journey_id, target_date=date(2026, 12, 7), now_utc=day3
            )
            view_d3 = journey_service.get_day_view(
                db, wuser, journey_id, target_date=date(2026, 12, 8), now_utc=day3
            )
            assert view_d2.day_state == "no_record"
            assert view_d3.day_plan_status == "open"
    finally:
        eng.dispose()


def test_rescheduling_preserves_origin_and_links_destination(db_session):
    user = auth_service.create_user(db_session, "resch_u", "Resch U", "UTC")
    day1 = _utc(2026, 12, 8)
    j = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Resched Journey",
            templates=[
                JourneyTemplateCreate(title="System Design", category="Learning", planned_duration_minutes=45)
            ],
        ),
        now_utc=day1,
    )
    p1 = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=day1)
    c1 = p1.commitments[0]

    src, dest = journey_service.reschedule_commitment(
        db_session,
        user,
        c1.id,
        RescheduleCommitmentRequest(target_date=date(2026, 12, 9), reason="Heavy work day"),
        now_utc=day1,
    )
    assert src.is_rescheduled_out is True
    assert src.rescheduled_to_date == date(2026, 12, 9)
    assert dest.rescheduled_from_commitment_id == src.id
    assert dest.origin_plan_date == date(2026, 12, 8)

    # Original day becomes all_rescheduled -> execution_score None, missed = 0
    d1_view = journey_service.get_day_view(db_session, user, j.id, now_utc=day1)
    assert d1_view.day_state == "all_rescheduled"
    assert d1_view.execution_score is None
    assert d1_view.counts.missed == 0
    assert d1_view.counts.rescheduled == 1

    # Materializing Day 2 merges regular template without losing or duplicating rescheduled copy
    day2 = _utc(2026, 12, 9)
    p2 = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=day2)
    assert len(p2.commitments) == 2
    assert any(c.rescheduled_from_commitment_id == src.id for c in p2.commitments)

    # Cannot reschedule into the past or twice
    with pytest.raises(journey_service.JourneyStateError):
        journey_service.reschedule_commitment(
            db_session, user, src.id, RescheduleCommitmentRequest(target_date=date(2026, 12, 10)), now_utc=day1
        )
    with pytest.raises(journey_service.JourneyValidationError):
        journey_service.reschedule_commitment(
            db_session, user, dest.id, RescheduleCommitmentRequest(target_date=date(2026, 12, 8)), now_utc=day2
        )


def test_pause_resume_active_day_counter_and_deadline_behavior(db_session):
    user = auth_service.create_user(db_session, "pause_u", "Pause U", "UTC")
    # 10 active days with deadline Dec 10, auto_extend_on_pause=True
    j_ext = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Auto Extend",
            target_active_days=10,
            target_end_date=date(2026, 12, 10),
            auto_extend_on_pause=True,
        ),
        now_utc=_utc(2026, 12, 1),
    )
    # Pause after Day 5 (on Dec 6) for 3 days -> resume on Dec 9
    journey_service.pause_journey(db_session, user, j_ext.id, reason="Travel", now_utc=_utc(2026, 12, 6))
    during_pause = journey_service.get_day_view(
        db_session, user, j_ext.id, target_date=date(2026, 12, 7), now_utc=_utc(2026, 12, 7)
    )
    assert during_pause.day_state == "paused"
    assert during_pause.active_day_number == 5  # Frozen at Day 5

    resumed = journey_service.resume_journey(db_session, user, j_ext.id, now_utc=_utc(2026, 12, 9))
    assert resumed.target_active_days == 10  # Never changed by pause!
    assert resumed.original_target_end_date == date(2026, 12, 10)  # Preserved!
    assert resumed.target_end_date == date(2026, 12, 13)  # Shifted +3 days!
    detail_ext = journey_service.get_journey_detail(db_session, user, j_ext.id, now_utc=_utc(2026, 12, 9))
    assert detail_ext.overview.active_day_number == 6  # Resumes at Day 6
    assert detail_ext.overview.total_paused_days == 3
    assert detail_ext.overview.deadline_at_risk is False

    # Fixed deadline (auto_extend_on_pause=False): deadline stays Dec 10 -> deadline_at_risk True!
    j_fixed = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Hard Exam",
            target_active_days=10,
            target_end_date=date(2026, 12, 10),
            auto_extend_on_pause=False,
        ),
        now_utc=_utc(2026, 12, 1),
    )
    journey_service.pause_journey(db_session, user, j_fixed.id, now_utc=_utc(2026, 12, 6))
    journey_service.resume_journey(db_session, user, j_fixed.id, now_utc=_utc(2026, 12, 9))
    detail_fixed = journey_service.get_journey_detail(
        db_session, user, j_fixed.id, now_utc=_utc(2026, 12, 9)
    )
    assert detail_fixed.overview.target_end_date == date(2026, 12, 10)
    assert detail_fixed.overview.target_active_days == 10
    assert detail_fixed.overview.deadline_at_risk is True


def test_bounded_and_open_ended_journey_progress_and_target_reached(db_session):
    user = auth_service.create_user(db_session, "prog_u", "Prog U", "UTC")
    j_bounded = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="10-Day Sprint",
            target_active_days=2,
            templates=[
                JourneyTemplateCreate(title="A", category="Learning"),
                JourneyTemplateCreate(title="B", category="Projects"),
            ],
        ),
        now_utc=_utc(2026, 12, 1),
    )
    j_open = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Open Craft",
            templates=[JourneyTemplateCreate(title="Practice", category="Personal Growth")],
        ),
        now_utc=_utc(2026, 12, 1),
    )

    # Day 1 bounded: 1 of 2 done (50%); Day 2 bounded: 2 of 2 done (100%) -> 1.5 effective / 2 = 75.0%
    p1 = journey_service.materialize_day_plan(db_session, user, j_bounded.id, now_utc=_utc(2026, 12, 1))
    journey_service.record_commitment_execution(
        db_session, user, p1.commitments[0].id, ExecutionLogUpdate(outcome="completed"), now_utc=_utc(2026, 12, 1)
    )
    journey_service.finalize_day_plan(
        db_session, user, j_bounded.id, date(2026, 12, 1), now_utc=_utc(2026, 12, 2)
    )
    p2 = journey_service.materialize_day_plan(db_session, user, j_bounded.id, now_utc=_utc(2026, 12, 2))
    for c in p2.commitments:
        journey_service.record_commitment_execution(
            db_session, user, c.id, ExecutionLogUpdate(outcome="completed"), now_utc=_utc(2026, 12, 2)
        )

    po = journey_service.materialize_day_plan(db_session, user, j_open.id, now_utc=_utc(2026, 12, 1))
    journey_service.record_commitment_execution(
        db_session, user, po.commitments[0].id, ExecutionLogUpdate(outcome="completed"), now_utc=_utc(2026, 12, 1)
    )

    items = {item.id: item for item in journey_service.list_journeys(db_session, user, now_utc=_utc(2026, 12, 2))}
    b_item = items[j_bounded.id]
    o_item = items[j_open.id]

    assert b_item.active_day_number == 2
    assert b_item.effective_completed_days == 1.5
    assert b_item.journey_progress_pct == 75.0
    assert b_item.target_reached is True
    assert b_item.target_reached_reason == "active_days_reached"
    assert b_item.status == "active"  # NEVER auto-completed!

    # Explicit user action completes journey
    completed_j = journey_service.update_journey(
        db_session, user, j_bounded.id, JourneyUpdate(status="completed"), now_utc=_utc(2026, 12, 2)
    )
    assert completed_j.status == "completed"

    # Open-ended has None progress percentage
    assert o_item.journey_progress_pct is None


def test_daily_report_weekly_intelligence_categories_time_blocks_and_timeline(db_session):
    user = auth_service.create_user(db_session, "intel_u", "Intel U", "UTC")
    j = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Full Stack",
            templates=[
                JourneyTemplateCreate(
                    title="DSA", category="Learning", planned_duration_minutes=60, planned_time_block="morning"
                ),
                JourneyTemplateCreate(
                    title="API Build", category="Projects", planned_duration_minutes=90, planned_time_block="afternoon"
                ),
                JourneyTemplateCreate(
                    title="Run", category="Health", planned_duration_minutes=30, planned_time_block="evening"
                ),
            ],
        ),
        now_utc=_utc(2026, 12, 5),
    )

    # Day 5: 2 done, 1 missed; Day 6: leave unmaterialized (No Record); Day 8: all done
    p5 = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=_utc(2026, 12, 5))
    journey_service.record_commitment_execution(
        db_session, user, p5.commitments[0].id,
        ExecutionLogUpdate(outcome="completed", actual_duration_minutes=60, executed_time_block="morning"),
        now_utc=_utc(2026, 12, 5),
    )
    journey_service.record_commitment_execution(
        db_session, user, p5.commitments[1].id,
        ExecutionLogUpdate(outcome="completed", actual_duration_minutes=90, executed_time_block="afternoon"),
        now_utc=_utc(2026, 12, 5),
    )
    journey_service.finalize_day_plan(db_session, user, j.id, date(2026, 12, 5), now_utc=_utc(2026, 12, 6))
    journey_service.update_day_plan_note(
        db_session, user, j.id, date(2026, 12, 5), DayPlanNoteUpdate(biggest_win="Shipped auth PR")
    )

    p8 = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=_utc(2026, 12, 8))
    for c in p8.commitments:
        journey_service.record_commitment_execution(
            db_session, user, c.id,
            ExecutionLogUpdate(outcome="completed", actual_duration_minutes=c.planned_duration_minutes),
            now_utc=_utc(2026, 12, 8),
        )

    day8_view = journey_service.get_day_view(db_session, user, j.id, now_utc=_utc(2026, 12, 8))
    assert day8_view.execution_score == 100.0
    assert day8_view.previous_day_delta == 33.3  # 100.0 - 66.7
    assert day8_view.time_realization_pct == 100.0

    day5_view = journey_service.get_day_view(
        db_session, user, j.id, target_date=date(2026, 12, 5), now_utc=_utc(2026, 12, 8)
    )
    assert day5_view.report_summary.biggest_win == "Shipped auth PR"
    assert "Run (Missed)" in day5_view.report_summary.what_remained_incomplete

    weekly = journey_service.get_weekly_intelligence(db_session, user, j.id, now_utc=_utc(2026, 12, 8))
    assert weekly.scored_days_count == 2
    assert weekly.weekly_avg_execution_score == round((66.7 + 100.0) / 2, 1)
    by_date = {d.date: d for d in weekly.days}
    assert by_date[date(2026, 12, 6)].day_state == "no_record"
    assert by_date[date(2026, 12, 6)].execution_score is None
    assert weekly.frequently_missed_commitment == "Run"
    assert weekly.frequently_missed_count == 1
    assert weekly.time_block_insights is not None
    assert {tb.time_block for tb in weekly.time_block_insights} == {"morning", "afternoon", "evening"}

    timeline = journey_service.get_timeline(
        db_session, user, j.id, window_days=5, include_upcoming=1, now_utc=_utc(2026, 12, 8)
    )
    assert timeline.earliest_date == date(2026, 12, 5)
    t_map = {n.date: n for n in timeline.nodes}
    assert t_map[date(2026, 12, 5)].highlight_text == "Shipped auth PR"
    assert t_map[date(2026, 12, 6)].day_state == "no_record"
    assert t_map[date(2026, 12, 9)].day_state == "upcoming"
    assert t_map[date(2026, 12, 9)].planned_count == 3


def test_cross_user_isolation_and_archive_permanent_delete(db_session):
    alice = auth_service.create_user(db_session, "iso_alice", "Alice", "UTC")
    bob = auth_service.create_user(db_session, "iso_bob", "Bob", "UTC")
    day1 = _utc(2026, 12, 8)

    j = journey_service.create_journey(
        db_session,
        alice,
        JourneyCreate(
            title="Alice Private Journey",
            templates=[JourneyTemplateCreate(title="Secret Habit", category="Personal Growth")],
        ),
        now_utc=day1,
    )
    tpl_id = j.templates[0].id
    p1 = journey_service.materialize_day_plan(db_session, alice, j.id, now_utc=day1)
    cid = p1.commitments[0].id

    # Bob cannot read, mutate, pause, archive, delete, or log any of Alice's resources
    for fn in (
        lambda: journey_service.get_journey_detail(db_session, bob, j.id, now_utc=day1),
        lambda: journey_service.get_day_view(db_session, bob, j.id, now_utc=day1),
        lambda: journey_service.get_weekly_intelligence(db_session, bob, j.id, now_utc=day1),
        lambda: journey_service.get_timeline(db_session, bob, j.id, now_utc=day1),
        lambda: journey_service.update_journey(db_session, bob, j.id, JourneyUpdate(title="Hijack"), now_utc=day1),
        lambda: journey_service.pause_journey(db_session, bob, j.id, now_utc=day1),
        lambda: journey_service.archive_journey(db_session, bob, j.id, now_utc=day1),
        lambda: journey_service.permanently_delete_journey(db_session, bob, j.id, True, j.title),
        lambda: journey_service.update_template(db_session, bob, j.id, tpl_id, JourneyTemplateUpdate(title="X"), now_utc=day1),
        lambda: journey_service.retire_template(db_session, bob, j.id, tpl_id, now_utc=day1),
        lambda: journey_service.materialize_day_plan(db_session, bob, j.id, now_utc=day1),
        lambda: journey_service.record_commitment_execution(db_session, bob, cid, ExecutionLogUpdate(outcome="completed"), now_utc=day1),
        lambda: journey_service.reschedule_commitment(db_session, bob, cid, RescheduleCommitmentRequest(target_date=date(2026, 12, 9)), now_utc=day1),
        lambda: journey_service.finalize_day_plan(db_session, bob, j.id, date(2026, 12, 8), now_utc=day1),
    ):
        with pytest.raises(journey_service.JourneyNotFoundError):
            fn()

    # Archive preserves historical data and hides from default list_journeys
    archived = journey_service.archive_journey(db_session, alice, j.id, now_utc=day1)
    assert archived.status == "archived"
    assert journey_service.list_journeys(db_session, alice, now_utc=day1) == []
    assert len(journey_service.list_journeys(db_session, alice, include_archived=True, now_utc=day1)) == 1
    assert journey_service.get_day_view(db_session, alice, j.id, now_utc=day1).materialized is True

    # Restore works cleanly
    restored = journey_service.restore_journey(db_session, alice, j.id)
    assert restored.status == "active"

    # Permanent delete rejects mismatched confirmation and succeeds with exact title
    with pytest.raises(journey_service.JourneyValidationError):
        journey_service.permanently_delete_journey(db_session, alice, j.id, False, j.title)
    with pytest.raises(journey_service.JourneyValidationError):
        journey_service.permanently_delete_journey(db_session, alice, j.id, True, "Wrong Title")

    journey_service.permanently_delete_journey(db_session, alice, j.id, True, j.title)
    assert journey_service.list_journeys(db_session, alice, include_archived=True, now_utc=day1) == []

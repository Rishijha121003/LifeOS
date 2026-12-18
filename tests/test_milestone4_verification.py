"""Milestone 4 Final Verification Gate tests: Journey Progress & Rescheduling Integrity."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from alembic import command
from alembic.config import Config
import sqlalchemy as sa
from sqlalchemy.orm import sessionmaker

from app.models.journey import JourneyDailyCommitment
from app.models.user import User
from app.schemas.journey import (
    ExecutionLogUpdate,
    JourneyCreate,
    JourneyTemplateCreate,
    JourneyUpdate,
    RescheduleCommitmentRequest,
)
from app.services import auth_service, journey_service
from app.services.journey_service import JourneyStateError

PROJECT_ROOT = Path(__file__).resolve().parents[1]
ALEMBIC_INI = PROJECT_ROOT / "alembic.ini"


def _utc(year: int, month: int, day: int, hour: int = 10, minute: int = 0) -> datetime:
    return datetime(year, month, day, hour, minute, 0, tzinfo=timezone.utc)


def _auth(tok: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {tok}"}


def test_journey_progress_unaffected_by_paused_and_no_record_days(db_session):
    user = auth_service.create_user(db_session, "prog_gate_1", "Prog Gate 1", "UTC")
    j = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="10-Day Bounded",
            target_active_days=10,
            templates=[
                JourneyTemplateCreate(title="DSA", category="Learning"),
                JourneyTemplateCreate(title="API", category="Projects"),
            ],
        ),
        now_utc=_utc(2026, 12, 1),
    )

    # Complete Dec 1 & Dec 2 at 100% -> 2.0 effective days -> 20.0% Journey Progress
    for day_num in (1, 2):
        dt = _utc(2026, 12, day_num)
        plan = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=dt)
        for c in plan.commitments:
            journey_service.record_commitment_execution(
                db_session, user, c.id, ExecutionLogUpdate(outcome="completed"), now_utc=dt
            )

    # Pause Dec 3..Dec 6 (4 paused days), resume Dec 7
    journey_service.pause_journey(db_session, user, j.id, reason="Pause", now_utc=_utc(2026, 12, 3))
    journey_service.resume_journey(db_session, user, j.id, now_utc=_utc(2026, 12, 7))

    # Leave Dec 8 and Dec 9 unmaterialized (No Record), evaluate on Dec 10
    day10 = _utc(2026, 12, 10)
    for d in (date(2026, 12, 8), date(2026, 12, 9)):
        dv = journey_service.get_day_view(db_session, user, j.id, target_date=d, now_utc=day10)
        assert dv.day_state == "no_record"
        assert dv.execution_score is None
        assert dv.counts.missed == 0

    overdue = journey_service.finalize_overdue_day_plans(db_session, user, j.id, now_utc=day10)
    assert overdue.finalized_dates == [date(2026, 12, 1), date(2026, 12, 2)]
    assert overdue.marked_missed_count == 0
    for d in (date(2026, 12, 8), date(2026, 12, 9)):
        dv_after = journey_service.get_day_view(db_session, user, j.id, target_date=d, now_utc=day10)
        assert dv_after.day_state == "no_record"
        assert dv_after.counts.missed == 0

    detail = journey_service.get_journey_detail(db_session, user, j.id, now_utc=day10)
    assert detail.overview.total_paused_days == 4
    assert detail.overview.target_active_days == 10
    assert detail.overview.active_days_logged == 2
    assert detail.overview.effective_completed_days == 2.0
    assert detail.overview.journey_progress_pct == 20.0
    assert detail.overview.avg_execution_score == 100.0


def test_journey_progress_capped_at_100_open_ended_null_and_extend_complete_preserve_history(
    client, db_session
):
    user = auth_service.create_user(db_session, "prog_gate_2", "Prog Gate 2", "UTC")
    _, tok = auth_service.issue_token(db_session, user)

    # 2-day bounded journey with 3 full 100% days -> capped at 100.0%
    j_bounded = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Bounded Cap",
            target_active_days=2,
            templates=[JourneyTemplateCreate(title="Task", category="Learning")],
        ),
        now_utc=_utc(2026, 12, 1),
    )
    j_open = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Open-Ended Craft",
            templates=[JourneyTemplateCreate(title="Read", category="Personal Growth")],
        ),
        now_utc=_utc(2026, 12, 1),
    )

    for day_num in (1, 2, 3):
        dt = _utc(2026, 12, day_num)
        p_b = journey_service.materialize_day_plan(db_session, user, j_bounded.id, now_utc=dt)
        journey_service.record_commitment_execution(
            db_session, user, p_b.commitments[0].id, ExecutionLogUpdate(outcome="completed"), now_utc=dt
        )
        p_o = journey_service.materialize_day_plan(db_session, user, j_open.id, now_utc=dt)
        journey_service.record_commitment_execution(
            db_session, user, p_o.commitments[0].id, ExecutionLogUpdate(outcome="completed"), now_utc=dt
        )

    day3 = _utc(2026, 12, 3)
    b_detail = journey_service.get_journey_detail(db_session, user, j_bounded.id, now_utc=day3)
    o_detail = journey_service.get_journey_detail(db_session, user, j_open.id, now_utc=day3)

    assert b_detail.overview.effective_completed_days == 3.0
    assert b_detail.overview.journey_progress_pct == 100.0  # Capped at 100%, never 150%
    assert o_detail.overview.journey_progress_pct is None  # Open-ended has no fabricated %

    # Extending target_active_days from 2 -> 6 via API recalculates progress cleanly without altering history
    ext_resp = client.patch(
        f"/api/v1/journeys/{j_bounded.id}",
        json={"target_active_days": 6},
        headers=_auth(tok),
    )
    assert ext_resp.status_code == 200
    assert ext_resp.json()["overview"]["effective_completed_days"] == 3.0
    assert ext_resp.json()["overview"]["journey_progress_pct"] == 50.0

    # Completing journey via API preserves all historical plans & scores intact
    comp_resp = client.patch(
        f"/api/v1/journeys/{j_bounded.id}",
        json={"status": "completed"},
        headers=_auth(tok),
    )
    assert comp_resp.status_code == 200
    assert comp_resp.json()["overview"]["status"] == "completed"
    assert comp_resp.json()["overview"]["effective_completed_days"] == 3.0
    assert comp_resp.json()["overview"]["avg_execution_score"] == 100.0
    d1_check = client.get(
        f"/api/v1/journeys/{j_bounded.id}/day?target_date=2026-12-01",
        headers=_auth(tok),
    )
    assert d1_check.status_code == 200
    assert d1_check.json()["execution_score"] == 100.0


def test_rescheduling_rejects_completed_missed_skipped_rescheduled_and_finalized_via_api(
    client, db_session
):
    user = auth_service.create_user(db_session, "resch_gate", "Resch Gate", "UTC")
    _, tok = auth_service.issue_token(db_session, user)

    from app.services.time_authority import get_authoritative_today

    today = get_authoritative_today(user)
    tomorrow = (today + timedelta(days=1)).isoformat()

    jid = client.post(
        "/api/v1/journeys/",
        json={
            "title": "State Guard",
            "templates": [
                {"title": "Completed", "category": "Learning"},
                {"title": "Missed", "category": "Learning"},
                {"title": "Skipped", "category": "Health"},
                {"title": "Eligible", "category": "Projects"},
                {"title": "PendingForFinalize", "category": "Projects"},
            ],
        },
        headers=_auth(tok),
    ).json()["overview"]["id"]

    mat = client.post(f"/api/v1/journeys/{jid}/day/materialize", headers=_auth(tok)).json()
    c_comp, c_miss, c_skip, c_elig, c_pend = mat["commitments"]

    client.put(
        f"/api/v1/journeys/commitments/{c_comp['id']}/execution",
        json={"outcome": "completed"},
        headers=_auth(tok),
    )
    client.put(
        f"/api/v1/journeys/commitments/{c_miss['id']}/execution",
        json={"outcome": "missed"},
        headers=_auth(tok),
    )
    client.put(
        f"/api/v1/journeys/commitments/{c_skip['id']}/execution",
        json={"outcome": "skipped"},
        headers=_auth(tok),
    )

    # All non-eligible outcomes rejected (409 Conflict) with zero destination rows created
    for bad_id in (c_comp["id"], c_miss["id"], c_skip["id"]):
        r = client.post(
            f"/api/v1/journeys/commitments/{bad_id}/reschedule",
            json={"target_date": tomorrow},
            headers=_auth(tok),
        )
        assert r.status_code == 409

    # Valid reschedule succeeds once and rejects second attempt (409)
    ok = client.post(
        f"/api/v1/journeys/commitments/{c_elig['id']}/reschedule",
        json={"target_date": tomorrow, "reason": "Overflow"},
        headers=_auth(tok),
    )
    assert ok.status_code == 200
    assert (
        client.post(
            f"/api/v1/journeys/commitments/{c_elig['id']}/reschedule",
            json={"target_date": tomorrow},
            headers=_auth(tok),
        ).status_code
        == 409
    )

    # Finalize today -> remaining PendingForFinalize becomes missed and plan is finalized; cannot reschedule!
    assert client.post(f"/api/v1/journeys/{jid}/day/finalize", headers=_auth(tok)).status_code == 200
    r_fin = client.post(
        f"/api/v1/journeys/commitments/{c_pend['id']}/reschedule",
        json={"target_date": tomorrow},
        headers=_auth(tok),
    )
    assert r_fin.status_code == 409

    # Confirm destination day contains ONLY the 1 valid rescheduled commitment
    tom_day = client.get(
        f"/api/v1/journeys/{jid}/day?target_date={tomorrow}", headers=_auth(tok)
    ).json()
    assert len(tom_day["commitments"]) == 1
    assert tom_day["commitments"][0]["id"] == ok.json()["destination_commitment_id"]


def test_rescheduling_single_destination_source_exclusion_and_snapshot_integrity(db_session):
    user = auth_service.create_user(db_session, "resch_int", "Resch Int", "UTC")
    day1 = _utc(2026, 12, 8)
    j = journey_service.create_journey(
        db_session,
        user,
        JourneyCreate(
            title="Integrity Check",
            templates=[
                JourneyTemplateCreate(
                    title="Morning DSA",
                    category="Learning",
                    metric_type="numeric",
                    target_value=3,
                    unit="problems",
                    planned_duration_minutes=60,
                ),
                JourneyTemplateCreate(
                    title="API Endpoint",
                    category="Projects",
                    planned_duration_minutes=45,
                ),
            ],
        ),
        now_utc=day1,
    )
    p1 = journey_service.materialize_day_plan(db_session, user, j.id, now_utc=day1)
    c_dsa, c_api = p1.commitments

    journey_service.record_commitment_execution(
        db_session, user, c_dsa.id, ExecutionLogUpdate(actual_value=3), now_utc=day1
    )
    src, dest = journey_service.reschedule_commitment(
        db_session,
        user,
        c_api.id,
        RescheduleCommitmentRequest(target_date=date(2026, 12, 9), reason="Need tomorrow"),
        now_utc=day1,
    )

    assert src.is_rescheduled_out is True
    assert src.title == "API Endpoint"
    assert src.category == "Projects"
    assert src.planned_duration_minutes == 45

    d1_view = journey_service.get_day_view(
        db_session, user, j.id, target_date=date(2026, 12, 8), now_utc=day1
    )
    assert d1_view.counts.eligible == 1
    assert d1_view.counts.rescheduled == 1
    assert d1_view.counts.missed == 0
    assert d1_view.execution_score == 100.0  # Rescheduled c_api excluded from denominator

    d2_view = journey_service.get_day_view(
        db_session, user, j.id, target_date=date(2026, 12, 9), now_utc=day1
    )
    assert len(d2_view.commitments) == 1
    assert d2_view.commitments[0].id == dest.id
    assert d2_view.commitments[0].rescheduled_from_commitment_id == src.id
    assert d2_view.commitments[0].origin_plan_date == date(2026, 12, 8)


def test_concurrent_reschedule_requests_create_single_destination(tmp_path: Path):
    db_path = tmp_path / "conc_resch.db"
    cfg = Config(str(ALEMBIC_INI))
    url = f"sqlite:///{db_path}"
    cfg.set_main_option("sqlalchemy.url", url)
    command.upgrade(cfg, "head")

    eng = sa.create_engine(url, connect_args={"check_same_thread": False, "timeout": 30})
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng)
    day1 = _utc(2026, 12, 8)
    try:
        with SessionLocal() as db:
            user = auth_service.create_user(db, "conc_r", "Conc R", "UTC")
            j = journey_service.create_journey(
                db,
                user,
                JourneyCreate(
                    title="Concurrent Reschedule",
                    templates=[JourneyTemplateCreate(title="CarryItem", category="Projects")],
                ),
                now_utc=day1,
            )
            plan = journey_service.materialize_day_plan(db, user, j.id, now_utc=day1)
            user_id, journey_id, cid = user.id, j.id, plan.commitments[0].id

        def _worker():
            with SessionLocal() as wdb:
                wuser = wdb.get(User, user_id)
                try:
                    _, dest = journey_service.reschedule_commitment(
                        wdb,
                        wuser,
                        cid,
                        RescheduleCommitmentRequest(target_date=date(2026, 12, 9)),
                        now_utc=day1,
                    )
                    return ("ok", dest.id)
                except JourneyStateError:
                    return ("conflict", None)

        with ThreadPoolExecutor(max_workers=4) as pool:
            outcomes = list(pool.map(lambda _: _worker(), range(4)))

        successes = [o for o in outcomes if o[0] == "ok"]
        conflicts = [o for o in outcomes if o[0] == "conflict"]
        assert len(successes) == 1
        assert len(conflicts) == 3

        with SessionLocal() as db:
            dest_rows = (
                db.query(JourneyDailyCommitment)
                .filter(
                    JourneyDailyCommitment.journey_id == journey_id,
                    JourneyDailyCommitment.plan_date == date(2026, 12, 9),
                )
                .all()
            )
            assert len(dest_rows) == 1
            assert dest_rows[0].rescheduled_from_commitment_id == cid
    finally:
        eng.dispose()

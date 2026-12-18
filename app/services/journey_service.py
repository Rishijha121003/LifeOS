"""
Journey & Reality Engine lifecycle, snapshot materialization, finalization, and reporting services.

Guarantees:
- Every operation is strictly scoped by `owner_user_id` (cross-user or unknown IDs raise JourneyNotFoundError).
- Read/query operations (`list_journeys`, `get_journey_detail`, `get_day_view`, `get_weekly_intelligence`,
  `get_timeline`) are strictly read-only and issue zero database writes.
- Historical snapshots (`journey_daily_commitments`) copy planned fields on materialization and are never
  mutated by future template edits, retirements, or execution logging.
- All authoritative "today" checks derive from `app.services.time_authority`.
"""
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Sequence, Set, Tuple

from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.models.goal import Goal
from app.models.journey import (
    Journey,
    JourneyCommitmentTemplate,
    JourneyDailyCommitment,
    JourneyDayPlan,
    JourneyExecutionLog,
    JourneyPausePeriod,
)
from app.models.user import User
from app.schemas.journey import (
    DailyCommitmentItemResponse,
    DayCountsResponse,
    DayPlanNoteUpdate,
    ExecutionLogUpdate,
    FinalizeOverdueResponse,
    JourneyCreate,
    JourneyDayResponse,
    JourneyDetailResponse,
    JourneyOverviewItem,
    JourneyPausePeriodResponse,
    JourneyTemplateCreate,
    JourneyTemplateResponse,
    JourneyTemplateUpdate,
    JourneyTimelineResponse,
    JourneyUpdate,
    RescheduleCommitmentRequest,
    TimelineDayNode,
    WeeklyDayPoint,
    WeeklyIntelligenceResponse,
)
from app.services.journey_scoring import (
    CommitmentSnapshotInput,
    DayScoreMetrics,
    build_daily_report_summary,
    build_day_observations,
    compute_category_comparisons,
    compute_day_metrics,
    compute_journey_progress,
    compute_time_block_insights,
)
from app.services.time_authority import (
    ensure_not_future_date,
    get_authoritative_today,
    get_utc_now,
)


class JourneyNotFoundError(LookupError):
    """Raised when a Journey resource does not exist or is not owned by the caller."""


class JourneyValidationError(ValueError):
    """Raised when input invariants (deadlines, duration, dates, confirmation) are violated."""


class JourneyStateError(RuntimeError):
    """Raised when an operation is illegal in the entity's current lifecycle state."""


# ---------------------------------------------------------------------------
# Ownership & internal lookup helpers
# ---------------------------------------------------------------------------


def _get_owned_journey(db: Session, owner_user_id: int, journey_id: int) -> Journey:
    journey = (
        db.query(Journey)
        .filter(Journey.id == journey_id, Journey.owner_user_id == owner_user_id)
        .first()
    )
    if journey is None:
        raise JourneyNotFoundError("Journey not found.")
    return journey


def _get_owned_template(
    db: Session, owner_user_id: int, journey_id: int, template_id: int
) -> JourneyCommitmentTemplate:
    template = (
        db.query(JourneyCommitmentTemplate)
        .join(Journey, Journey.id == JourneyCommitmentTemplate.journey_id)
        .filter(
            JourneyCommitmentTemplate.id == template_id,
            JourneyCommitmentTemplate.journey_id == journey_id,
            Journey.owner_user_id == owner_user_id,
        )
        .first()
    )
    if template is None:
        raise JourneyNotFoundError("Commitment template not found.")
    return template


def _get_owned_daily_commitment(
    db: Session, owner_user_id: int, commitment_id: int
) -> JourneyDailyCommitment:
    commitment = (
        db.query(JourneyDailyCommitment)
        .join(Journey, Journey.id == JourneyDailyCommitment.journey_id)
        .filter(
            JourneyDailyCommitment.id == commitment_id,
            Journey.owner_user_id == owner_user_id,
        )
        .first()
    )
    if commitment is None:
        raise JourneyNotFoundError("Daily commitment not found.")
    return commitment


def _load_day_plan_with_commitments(
    db: Session, journey_id: int, plan_date: date
) -> Optional[JourneyDayPlan]:
    return (
        db.query(JourneyDayPlan)
        .options(
            selectinload(JourneyDayPlan.commitments).selectinload(
                JourneyDailyCommitment.execution_log
            )
        )
        .filter(
            JourneyDayPlan.journey_id == journey_id,
            JourneyDayPlan.plan_date == plan_date,
        )
        .first()
    )


# ---------------------------------------------------------------------------
# Pause interval & active day helpers
# ---------------------------------------------------------------------------


def is_date_paused(
    pause_periods: Sequence[JourneyPausePeriod], target_date: date
) -> bool:
    """Return True if `target_date` falls inside `[paused_on_date, resumed_on_date)`."""
    for period in pause_periods:
        if target_date < period.paused_on_date:
            continue
        if period.resumed_on_date is None or target_date < period.resumed_on_date:
            return True
    return False


def count_paused_days_in_range(
    pause_periods: Sequence[JourneyPausePeriod], range_start: date, range_end: date
) -> int:
    """Count distinct calendar days paused inside inclusive `[range_start, range_end]`."""
    if range_end < range_start or not pause_periods:
        return 0

    intervals: List[Tuple[date, date]] = []
    for p in pause_periods:
        p_start = max(range_start, p.paused_on_date)
        # Active pause has no resumed_on_date yet, covering through range_end inclusive
        p_end_inclusive = (
            range_end
            if p.resumed_on_date is None
            else min(range_end, p.resumed_on_date - timedelta(days=1))
        )
        if p_end_inclusive >= p_start:
            intervals.append((p_start, p_end_inclusive))

    if not intervals:
        return 0
    intervals.sort()
    merged: List[Tuple[date, date]] = [intervals[0]]
    for cur_start, cur_end in intervals[1:]:
        prev_start, prev_end = merged[-1]
        if cur_start <= prev_end + timedelta(days=1):
            merged[-1] = (prev_start, max(prev_end, cur_end))
        else:
            merged.append((cur_start, cur_end))

    return sum((end - start).days + 1 for start, end in merged)


def compute_active_day_number(
    journey: Journey,
    pause_periods: Sequence[JourneyPausePeriod],
    target_date: date,
) -> int:
    """Compute elapsed active journey day index (>= 1), freezing across paused days."""
    if target_date <= journey.start_date:
        return 1
    total_calendar_days = (target_date - journey.start_date).days + 1
    paused_days = count_paused_days_in_range(pause_periods, journey.start_date, target_date)
    return max(1, total_calendar_days - paused_days)


def _validate_duration_and_deadline(
    start_date: date,
    target_active_days: Optional[int],
    target_end_date: Optional[date],
    total_paused_days: int = 0,
    derive_active_days: bool = False,
) -> Tuple[Optional[int], Optional[date]]:
    """Enforce anti-conflict invariants between `target_active_days` and `target_end_date`."""
    if target_end_date is not None and target_end_date < start_date:
        raise JourneyValidationError(
            "target_end_date cannot be earlier than start_date."
        )

    resolved_active_days = target_active_days
    if derive_active_days and target_end_date is not None and resolved_active_days is None:
        resolved_active_days = (target_end_date - start_date).days + 1

    if resolved_active_days is not None and resolved_active_days < 1:
        raise JourneyValidationError("target_active_days must be at least 1.")

    if resolved_active_days is not None and target_end_date is not None:
        calendar_span = (target_end_date - start_date).days + 1
        minimum_required_span = resolved_active_days + max(0, total_paused_days)
        if calendar_span < minimum_required_span:
            raise JourneyValidationError(
                f"Conflicting journey bounds: target_end_date ({target_end_date.isoformat()}) allows "
                f"{calendar_span} calendar day(s), which cannot fit {resolved_active_days} active day(s) "
                f"plus {total_paused_days} paused day(s)."
            )

    return resolved_active_days, target_end_date


# ---------------------------------------------------------------------------
# Snapshot evaluation helpers (shared across Day, Overview, Weekly, Timeline)
# ---------------------------------------------------------------------------


def _effective_outcome(
    commitment: JourneyDailyCommitment, is_past_open_plan: bool
) -> str:
    if commitment.is_rescheduled_out:
        return "rescheduled"
    raw_outcome = (
        commitment.execution_log.outcome if commitment.execution_log is not None else "pending"
    )
    if is_past_open_plan and raw_outcome == "pending":
        return "missed"
    return raw_outcome


def _commitment_to_snapshot_input(
    c: JourneyDailyCommitment, is_past_open_plan: bool
) -> CommitmentSnapshotInput:
    log = c.execution_log
    return CommitmentSnapshotInput(
        id=c.id,
        title=c.title,
        category=c.category,
        metric_type=c.metric_type,
        planned_target_value=c.planned_target_value,
        planned_unit=c.planned_unit,
        planned_duration_minutes=c.planned_duration_minutes,
        planned_time_block=c.planned_time_block,
        is_rescheduled_out=c.is_rescheduled_out,
        rescheduled_to_date=c.rescheduled_to_date,
        origin_plan_date=c.origin_plan_date,
        outcome=_effective_outcome(c, is_past_open_plan),
        actual_value=log.actual_value if log is not None else None,
        actual_duration_minutes=log.actual_duration_minutes if log is not None else None,
        executed_time_block=log.executed_time_block if log is not None else None,
        blocker_tag=log.blocker_tag if log is not None else None,
    )


def _classify_unmaterialized_day_state(
    journey: Journey, target_date: date, authoritative_today: date, paused: bool
) -> str:
    """Determine honest state label for a date without a materialized JourneyDayPlan."""
    if paused:
        return "paused"
    if target_date > authoritative_today:
        return "upcoming"
    if (
        target_date == authoritative_today
        and journey.status == "active"
        and target_date >= journey.start_date
    ):
        return "unmaterialized_today"
    return "no_record"


def _evaluate_day_plan_in_memory(
    day_plan: JourneyDayPlan, authoritative_today: date
) -> Tuple[List[CommitmentSnapshotInput], DayScoreMetrics, str, bool]:
    """
    Pure read-only evaluation of a materialized JourneyDayPlan.
    Returns `(snapshot_inputs, metrics, day_state, needs_finalization)`.
    """
    is_past_open = day_plan.plan_date < authoritative_today and day_plan.status == "open"
    inputs = [
        _commitment_to_snapshot_input(c, is_past_open) for c in day_plan.commitments
    ]
    metrics = compute_day_metrics(inputs)

    if len(inputs) == 0:
        day_state = "empty_plan"
    elif metrics.counts.eligible == 0 and metrics.counts.rescheduled > 0:
        day_state = "all_rescheduled"
    else:
        day_state = "scored"

    return inputs, metrics, day_state, is_past_open


def _parse_weekdays(recurrence_days: str) -> Set[int]:
    return {int(p.strip()) for p in recurrence_days.split(",") if p.strip().isdigit()}


def _template_matches_date(
    template: JourneyCommitmentTemplate, target_date: date
) -> bool:
    if not template.active:
        return False
    if target_date < template.effective_from_date:
        return False
    if template.retired_on_date is not None and target_date >= template.retired_on_date:
        return False
    return target_date.isoweekday() in _parse_weekdays(template.recurrence_days)


def _snapshot_from_template(
    day_plan_id: int,
    journey_id: int,
    plan_date: date,
    template: JourneyCommitmentTemplate,
) -> JourneyDailyCommitment:
    return JourneyDailyCommitment(
        day_plan_id=day_plan_id,
        journey_id=journey_id,
        plan_date=plan_date,
        template_id=template.id,
        title=template.title,
        category=template.category,
        metric_type=template.metric_type,
        planned_target_value=template.target_value,
        planned_unit=template.unit,
        planned_duration_minutes=template.planned_duration_minutes,
        planned_time_block=template.planned_time_block,
        weight=template.weight,
        sort_order=template.sort_order,
    )


# ---------------------------------------------------------------------------
# Journey & Template CRUD and Lifecycle Mutations
# ---------------------------------------------------------------------------


def create_journey(
    db: Session,
    current_user: User,
    payload: JourneyCreate,
    *,
    now_utc: Optional[datetime] = None,
) -> Journey:
    today = get_authoritative_today(current_user, now_utc)
    start_date = payload.start_date or today
    resolved_active_days, resolved_end_date = _validate_duration_and_deadline(
        start_date=start_date,
        target_active_days=payload.target_active_days,
        target_end_date=payload.target_end_date,
        total_paused_days=0,
        derive_active_days=True,
    )

    if payload.goal_id is not None:
        goal_exists = (
            db.query(Goal.id)
            .filter(Goal.id == payload.goal_id, Goal.owner_user_id == current_user.id)
            .first()
        )
        if goal_exists is None:
            raise JourneyNotFoundError(f"Referenced goal_id {payload.goal_id} does not exist.")

    journey = Journey(
        owner_user_id=current_user.id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        color=payload.color,
        icon=payload.icon,
        status="active",
        start_date=start_date,
        original_target_end_date=resolved_end_date,
        target_end_date=resolved_end_date,
        target_active_days=resolved_active_days,
        auto_extend_on_pause=payload.auto_extend_on_pause,
        goal_id=payload.goal_id,
    )
    db.add(journey)
    db.flush()

    for idx, tpl in enumerate(payload.templates):
        db.add(
            JourneyCommitmentTemplate(
                journey_id=journey.id,
                title=tpl.title,
                description=tpl.description,
                category=tpl.category,
                metric_type=tpl.metric_type,
                target_value=tpl.target_value,
                unit=tpl.unit,
                planned_duration_minutes=tpl.planned_duration_minutes,
                planned_time_block=tpl.planned_time_block,
                recurrence_days=tpl.recurrence_days,
                weight=1.0,
                sort_order=tpl.sort_order if tpl.sort_order else idx,
                active=True,
                effective_from_date=start_date,
            )
        )

    db.commit()
    db.refresh(journey)
    return journey


def update_journey(
    db: Session,
    current_user: User,
    journey_id: int,
    payload: JourneyUpdate,
    *,
    now_utc: Optional[datetime] = None,
) -> Journey:
    today = get_authoritative_today(current_user, now_utc)
    journey = _get_owned_journey(db, current_user.id, journey_id)
    if journey.status == "archived":
        raise JourneyStateError("Archived journeys cannot be modified until restored.")

    if payload.title is not None:
        journey.title = payload.title
    if payload.description is not None:
        journey.description = payload.description
    if payload.category is not None:
        journey.category = payload.category
    if payload.color is not None:
        journey.color = payload.color
    if payload.icon is not None:
        journey.icon = payload.icon
    if payload.auto_extend_on_pause is not None:
        journey.auto_extend_on_pause = payload.auto_extend_on_pause
    if payload.goal_id is not None:
        if (
            db.query(Goal.id)
            .filter(Goal.id == payload.goal_id, Goal.owner_user_id == current_user.id)
            .first()
            is None
        ):
            raise JourneyNotFoundError(f"Referenced goal_id {payload.goal_id} does not exist.")
        journey.goal_id = payload.goal_id

    if payload.clear_target_bounds:
        journey.target_active_days = None
        journey.target_end_date = None
        journey.original_target_end_date = None
    else:
        paused_days = count_paused_days_in_range(
            journey.pause_periods, journey.start_date, today
        )
        new_active_days = (
            payload.target_active_days
            if payload.target_active_days is not None
            else journey.target_active_days
        )
        new_end_date = (
            payload.target_end_date
            if payload.target_end_date is not None
            else journey.target_end_date
        )
        derive = new_active_days is None and payload.target_end_date is not None
        resolved_days, resolved_end = _validate_duration_and_deadline(
            start_date=journey.start_date,
            target_active_days=new_active_days,
            target_end_date=new_end_date,
            total_paused_days=paused_days,
            derive_active_days=derive,
        )
        journey.target_active_days = resolved_days
        if payload.target_end_date is not None:
            journey.target_end_date = resolved_end
            if journey.original_target_end_date is None:
                journey.original_target_end_date = resolved_end

    if payload.status is not None:
        if journey.status == "paused" and payload.status == "active":
            raise JourneyStateError("Use resume_journey to transition a paused journey back to active.")
        journey.status = payload.status

    db.commit()
    db.refresh(journey)
    return journey


def pause_journey(
    db: Session,
    current_user: User,
    journey_id: int,
    reason: Optional[str] = None,
    *,
    now_utc: Optional[datetime] = None,
) -> Journey:
    today = get_authoritative_today(current_user, now_utc)
    journey = _get_owned_journey(db, current_user.id, journey_id)
    if journey.status != "active":
        raise JourneyStateError(f"Only active journeys can be paused (current status: {journey.status}).")

    open_pause = (
        db.query(JourneyPausePeriod)
        .filter(
            JourneyPausePeriod.journey_id == journey.id,
            JourneyPausePeriod.resumed_on_date.is_(None),
        )
        .first()
    )
    if open_pause is not None:
        raise JourneyStateError("Journey already has an open pause period.")

    db.add(
        JourneyPausePeriod(
            journey_id=journey.id,
            paused_on_date=max(today, journey.start_date),
            reason=reason.strip()[:240] if reason else None,
        )
    )
    journey.status = "paused"
    db.commit()
    db.refresh(journey)
    return journey


def resume_journey(
    db: Session,
    current_user: User,
    journey_id: int,
    *,
    now_utc: Optional[datetime] = None,
) -> Journey:
    today = get_authoritative_today(current_user, now_utc)
    journey = _get_owned_journey(db, current_user.id, journey_id)
    if journey.status != "paused":
        raise JourneyStateError(f"Only paused journeys can be resumed (current status: {journey.status}).")

    open_pause = (
        db.query(JourneyPausePeriod)
        .filter(
            JourneyPausePeriod.journey_id == journey.id,
            JourneyPausePeriod.resumed_on_date.is_(None),
        )
        .order_by(JourneyPausePeriod.id.desc())
        .first()
    )
    if open_pause is None:
        raise JourneyStateError("Paused journey is missing an active pause interval.")

    effective_resume = max(today, open_pause.paused_on_date)
    paused_days = max(0, (effective_resume - open_pause.paused_on_date).days)
    open_pause.resumed_on_date = effective_resume
    journey.status = "active"

    if journey.auto_extend_on_pause and journey.target_end_date is not None and paused_days > 0:
        journey.target_end_date = journey.target_end_date + timedelta(days=paused_days)

    db.commit()
    db.refresh(journey)
    return journey


def archive_journey(
    db: Session,
    current_user: User,
    journey_id: int,
    *,
    now_utc: Optional[datetime] = None,
) -> Journey:
    journey = _get_owned_journey(db, current_user.id, journey_id)
    if journey.status != "archived":
        journey.status = "archived"
        journey.archived_at = get_utc_now(now_utc)
        db.commit()
        db.refresh(journey)
    return journey


def restore_journey(
    db: Session,
    current_user: User,
    journey_id: int,
    restore_status: str = "active",
) -> Journey:
    journey = _get_owned_journey(db, current_user.id, journey_id)
    if journey.status != "archived":
        raise JourneyStateError("Only archived journeys can be restored.")
    if restore_status not in ("active", "paused"):
        raise JourneyValidationError("restore_status must be 'active' or 'paused'.")

    journey.status = restore_status
    journey.archived_at = None
    db.commit()
    db.refresh(journey)
    return journey


def permanently_delete_journey(
    db: Session,
    current_user: User,
    journey_id: int,
    confirm_permanent: bool,
    confirm_title: str,
) -> None:
    journey = _get_owned_journey(db, current_user.id, journey_id)
    if not confirm_permanent or confirm_title != journey.title:
        raise JourneyValidationError(
            "Permanent deletion requires confirm_permanent=True and an exact match on confirm_title."
        )
    db.delete(journey)
    db.commit()


def create_template(
    db: Session,
    current_user: User,
    journey_id: int,
    payload: JourneyTemplateCreate,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyCommitmentTemplate:
    today = get_authoritative_today(current_user, now_utc)
    journey = _get_owned_journey(db, current_user.id, journey_id)
    if journey.status == "archived":
        raise JourneyStateError("Cannot add templates to an archived journey.")

    template = JourneyCommitmentTemplate(
        journey_id=journey.id,
        title=payload.title,
        description=payload.description,
        category=payload.category,
        metric_type=payload.metric_type,
        target_value=payload.target_value,
        unit=payload.unit,
        planned_duration_minutes=payload.planned_duration_minutes,
        planned_time_block=payload.planned_time_block,
        recurrence_days=payload.recurrence_days,
        weight=1.0,
        sort_order=payload.sort_order,
        active=True,
        effective_from_date=max(today, journey.start_date),
    )
    db.add(template)
    db.flush()

    # If today's plan is ALREADY materialized and still open, optionally append snapshot for today
    if payload.apply_to_today and journey.status == "active" and _template_matches_date(template, today):
        today_plan = _load_day_plan_with_commitments(db, journey.id, today)
        if today_plan is not None and today_plan.status == "open":
            already_present = any(c.template_id == template.id for c in today_plan.commitments)
            if not already_present:
                db.add(_snapshot_from_template(today_plan.id, journey.id, today, template))

    db.commit()
    db.refresh(template)
    return template


def update_template(
    db: Session,
    current_user: User,
    journey_id: int,
    template_id: int,
    payload: JourneyTemplateUpdate,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyCommitmentTemplate:
    """
    Update a future template. Historical snapshots (`plan_date < authoritative_today`)
    are NEVER mutated. Today's snapshot is touched ONLY if `apply_to_today=True`, today's
    plan is `open`, and that commitment still has no non-pending execution log.
    """
    today = get_authoritative_today(current_user, now_utc)
    template = _get_owned_template(db, current_user.id, journey_id, template_id)

    if payload.title is not None:
        template.title = payload.title
    if payload.description is not None:
        template.description = payload.description
    if payload.category is not None:
        template.category = payload.category

    new_metric = payload.metric_type or template.metric_type
    new_target = (
        payload.target_value if payload.target_value is not None else template.target_value
    )
    if payload.metric_type == "binary":
        new_target = None
    elif new_metric in ("numeric", "duration") and new_target is None:
        raise JourneyValidationError(
            "target_value is required for numeric and duration commitments."
        )
    template.metric_type = new_metric
    template.target_value = new_target

    if payload.unit is not None:
        template.unit = payload.unit
    if payload.clear_planned_duration:
        template.planned_duration_minutes = None
    elif payload.planned_duration_minutes is not None:
        template.planned_duration_minutes = payload.planned_duration_minutes

    if payload.clear_planned_time_block:
        template.planned_time_block = None
    elif payload.planned_time_block is not None:
        template.planned_time_block = payload.planned_time_block

    if payload.recurrence_days is not None:
        template.recurrence_days = payload.recurrence_days
    if payload.sort_order is not None:
        template.sort_order = payload.sort_order

    if payload.apply_to_today:
        today_plan = _load_day_plan_with_commitments(db, journey_id, today)
        if today_plan is not None and today_plan.status == "open":
            for snap in today_plan.commitments:
                if snap.template_id != template.id or snap.is_rescheduled_out:
                    continue
                outcome = snap.execution_log.outcome if snap.execution_log else "pending"
                has_actual = (
                    snap.execution_log is not None
                    and (
                        snap.execution_log.actual_value is not None
                        or snap.execution_log.actual_duration_minutes is not None
                    )
                )
                if outcome == "pending" and not has_actual:
                    snap.title = template.title
                    snap.category = template.category
                    snap.metric_type = template.metric_type
                    snap.planned_target_value = template.target_value
                    snap.planned_unit = template.unit
                    snap.planned_duration_minutes = template.planned_duration_minutes
                    snap.planned_time_block = template.planned_time_block
                    snap.sort_order = template.sort_order

    db.commit()
    db.refresh(template)
    return template


def retire_template(
    db: Session,
    current_user: User,
    journey_id: int,
    template_id: int,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyCommitmentTemplate:
    today = get_authoritative_today(current_user, now_utc)
    template = _get_owned_template(db, current_user.id, journey_id, template_id)
    template.active = False
    template.retired_on_date = today
    db.commit()
    db.refresh(template)
    return template


# ---------------------------------------------------------------------------
# Materialization, Execution Logging, Rescheduling & Atomic Finalization
# ---------------------------------------------------------------------------


def _ensure_day_plan_atomic(
    db: Session,
    journey: Journey,
    target_date: date,
    templates_to_materialize: Sequence[JourneyCommitmentTemplate],
) -> JourneyDayPlan:
    """
    Idempotently and concurrency-safely create/merge a JourneyDayPlan for `(journey.id, target_date)`.
    Uses a savepoint around creation + retry after rollback on IntegrityError so concurrent callers
    observe the winner's committed snapshots with zero duplicate rows on SQLite and PostgreSQL.
    """
    for attempt in range(3):
        existing = _load_day_plan_with_commitments(db, journey.id, target_date)
        if existing is not None:
            existing_template_ids = {
                c.template_id
                for c in existing.commitments
                if c.template_id is not None and c.rescheduled_from_commitment_id is None
            }
            added_any = False
            for tpl in templates_to_materialize:
                if tpl.id not in existing_template_ids:
                    db.add(_snapshot_from_template(existing.id, journey.id, target_date, tpl))
                    added_any = True
            if added_any:
                db.commit()
            return _load_day_plan_with_commitments(db, journey.id, target_date)  # type: ignore[return-value]

        active_day = compute_active_day_number(journey, journey.pause_periods, target_date)
        try:
            with db.begin_nested():
                plan = JourneyDayPlan(
                    journey_id=journey.id,
                    plan_date=target_date,
                    active_day_number=active_day,
                    status="open",
                )
                db.add(plan)
                db.flush()
                for tpl in templates_to_materialize:
                    db.add(_snapshot_from_template(plan.id, journey.id, target_date, tpl))
                db.flush()
            db.commit()
            return _load_day_plan_with_commitments(db, journey.id, target_date)  # type: ignore[return-value]
        except IntegrityError:
            # Another concurrent transaction won creation of (journey_id, target_date).
            # Roll back to clear SQLite/Postgres snapshot and pick up winner's committed plan.
            db.rollback()
            if attempt == 2:
                raise
    raise RuntimeError("Failed to materialize day plan due to repeated concurrency conflicts.")


def materialize_day_plan(
    db: Session,
    current_user: User,
    journey_id: int,
    target_date: Optional[date] = None,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyDayPlan:
    """
    Explicitly materialize today's daily plan for an active journey.
    Idempotent and concurrency-safe via unique `(journey_id, plan_date)`.
    """
    today = get_authoritative_today(current_user, now_utc)
    if target_date is not None and target_date != today:
        raise JourneyValidationError(
            f"Materialization is restricted to authoritative today ({today.isoformat()})."
        )

    journey = _get_owned_journey(db, current_user.id, journey_id)
    if journey.status != "active":
        raise JourneyStateError(
            f"Cannot materialize day plan while journey status is '{journey.status}'."
        )
    if today < journey.start_date:
        raise JourneyStateError(
            f"Cannot materialize before journey start_date ({journey.start_date.isoformat()})."
        )
    if is_date_paused(journey.pause_periods, today):
        raise JourneyStateError("Cannot materialize while today is paused.")

    matching_templates = [
        tpl for tpl in journey.templates if _template_matches_date(tpl, today)
    ]
    return _ensure_day_plan_atomic(db, journey, today, matching_templates)


def record_commitment_execution(
    db: Session,
    current_user: User,
    commitment_id: int,
    payload: ExecutionLogUpdate,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyDailyCommitment:
    """
    Record or update actual execution reality without mutating planned snapshot fields.
    `actual_duration_minutes` stays NULL unless explicitly provided (0 is valid).
    """
    commitment = _get_owned_daily_commitment(db, current_user.id, commitment_id)
    if commitment.is_rescheduled_out:
        raise JourneyStateError("Cannot log execution on a commitment that was rescheduled out.")

    log = commitment.execution_log
    if log is None:
        log = JourneyExecutionLog(daily_commitment_id=commitment.id, outcome="pending")
        db.add(log)
        commitment.execution_log = log

    if payload.actual_value is not None:
        log.actual_value = payload.actual_value

    if payload.clear_actual_duration:
        log.actual_duration_minutes = None
    elif payload.actual_duration_minutes is not None:
        log.actual_duration_minutes = payload.actual_duration_minutes

    if payload.clear_executed_time_block:
        log.executed_time_block = None
    elif payload.executed_time_block is not None:
        log.executed_time_block = payload.executed_time_block

    if payload.blocker_tag is not None:
        log.blocker_tag = payload.blocker_tag.strip() or None
    if payload.note is not None:
        log.note = payload.note

    # Derive or apply outcome
    if payload.outcome is not None:
        log.outcome = payload.outcome
        if (
            payload.outcome == "completed"
            and commitment.metric_type in ("numeric", "duration")
            and commitment.planned_target_value is not None
            and payload.actual_value is None
            and log.actual_value is None
        ):
            log.actual_value = commitment.planned_target_value
    elif payload.actual_value is not None:
        if commitment.metric_type in ("numeric", "duration") and commitment.planned_target_value:
            if payload.actual_value >= commitment.planned_target_value:
                log.outcome = "completed"
            elif payload.actual_value > 0:
                log.outcome = "partial"
            else:
                log.outcome = "missed"

    log.logged_at = get_utc_now(now_utc)
    db.commit()
    db.refresh(commitment)
    return commitment


def reschedule_commitment(
    db: Session,
    current_user: User,
    commitment_id: int,
    payload: RescheduleCommitmentRequest,
    *,
    now_utc: Optional[datetime] = None,
) -> Tuple[JourneyDailyCommitment, JourneyDailyCommitment]:
    """
    Move an uncompleted commitment to a future date while preserving the original day's record
    (excluded from original day's missed/scored denominator) and creating a linked destination snapshot.
    """
    today = get_authoritative_today(current_user, now_utc)
    source = _get_owned_daily_commitment(db, current_user.id, commitment_id)
    journey = _get_owned_journey(db, current_user.id, source.journey_id)
    source_plan = db.get(JourneyDayPlan, source.day_plan_id)

    if source_plan is not None and source_plan.status == "finalized":
        raise JourneyStateError("Commitments on a finalized day plan cannot be rescheduled.")
    if source.is_rescheduled_out:
        raise JourneyStateError("Commitment has already been rescheduled.")
    if source.execution_log is not None and source.execution_log.outcome in (
        "completed",
        "missed",
        "skipped",
        "rescheduled",
    ):
        raise JourneyStateError(
            f"Commitments with outcome '{source.execution_log.outcome}' cannot be rescheduled."
        )

    if payload.target_date <= source.plan_date:
        raise JourneyValidationError(
            "Reschedule target_date must be strictly after the source commitment date."
        )
    if payload.target_date < today:
        raise JourneyValidationError(
            f"Cannot reschedule commitment into the past relative to authoritative today ({today.isoformat()})."
        )

    dest_plan = _ensure_day_plan_atomic(db, journey, payload.target_date, ())
    if dest_plan.status == "finalized":
        raise JourneyStateError(
            f"Cannot reschedule onto finalized day plan ({payload.target_date.isoformat()})."
        )

    # Atomically claim reschedule ownership so concurrent callers cannot duplicate destination rows
    reason_text = payload.reason.strip()[:160] if payload.reason else None
    claim = db.execute(
        update(JourneyDailyCommitment)
        .where(
            JourneyDailyCommitment.id == source.id,
            JourneyDailyCommitment.is_rescheduled_out.is_(False),
        )
        .values(
            is_rescheduled_out=True,
            rescheduled_to_date=payload.target_date,
            reschedule_reason=reason_text,
        )
    )
    if claim.rowcount == 0:
        db.rollback()
        raise JourneyStateError("Commitment has already been rescheduled.")

    source = _get_owned_daily_commitment(db, current_user.id, commitment_id)

    if source.execution_log is None:
        db.add(
            JourneyExecutionLog(
                daily_commitment_id=source.id,
                outcome="rescheduled",
                actual_value=None,
                actual_duration_minutes=None,
                logged_at=get_utc_now(now_utc),
            )
        )
    else:
        source.execution_log.outcome = "rescheduled"
        source.execution_log.actual_value = None
        source.execution_log.actual_duration_minutes = None
        source.execution_log.logged_at = get_utc_now(now_utc)

    dest_commitment = JourneyDailyCommitment(
        day_plan_id=dest_plan.id,
        journey_id=journey.id,
        plan_date=payload.target_date,
        template_id=source.template_id,
        title=source.title,
        category=source.category,
        metric_type=source.metric_type,
        planned_target_value=source.planned_target_value,
        planned_unit=source.planned_unit,
        planned_duration_minutes=source.planned_duration_minutes,
        planned_time_block=source.planned_time_block,
        weight=source.weight,
        sort_order=source.sort_order,
        rescheduled_from_commitment_id=source.id,
        origin_plan_date=source.origin_plan_date or source.plan_date,
        reschedule_reason=reason_text,
    )
    db.add(dest_commitment)
    db.commit()
    db.refresh(source)
    db.refresh(dest_commitment)
    return source, dest_commitment


def update_day_plan_note(
    db: Session,
    current_user: User,
    journey_id: int,
    target_date: date,
    payload: DayPlanNoteUpdate,
) -> JourneyDayPlan:
    _get_owned_journey(db, current_user.id, journey_id)
    plan = _load_day_plan_with_commitments(db, journey_id, target_date)
    if plan is None:
        raise JourneyNotFoundError(
            f"No materialized day plan exists for {target_date.isoformat()}."
        )
    if payload.biggest_win is not None:
        plan.biggest_win = payload.biggest_win.strip() or None
    if payload.quick_note is not None:
        plan.quick_note = payload.quick_note.strip() or None
    db.commit()
    db.refresh(plan)
    return plan


def finalize_day_plan(
    db: Session,
    current_user: User,
    journey_id: int,
    target_date: date,
    *,
    now_utc: Optional[datetime] = None,
) -> Tuple[JourneyDayPlan, int]:
    """
    Atomically finalize a materialized day plan (`target_date <= authoritative_today`).
    Only the winning concurrent caller transitions `status: open -> finalized` and marks
    unfinished non-rescheduled `pending` commitments as `missed`.
    """
    today = get_authoritative_today(current_user, now_utc)
    try:
        ensure_not_future_date(target_date, today, field_name="target_date")
    except ValueError as err:
        raise JourneyValidationError(str(err)) from err

    _get_owned_journey(db, current_user.id, journey_id)
    plan = _load_day_plan_with_commitments(db, journey_id, target_date)
    if plan is None:
        raise JourneyNotFoundError(
            f"No materialized day plan exists for {target_date.isoformat()}."
        )

    finalized_ts = get_utc_now(now_utc)
    result = db.execute(
        update(JourneyDayPlan)
        .where(JourneyDayPlan.id == plan.id, JourneyDayPlan.status == "open")
        .values(status="finalized", finalized_at=finalized_ts)
    )
    if result.rowcount == 0:
        db.commit()
        return _load_day_plan_with_commitments(db, journey_id, target_date), 0  # type: ignore[return-value]

    marked_missed = 0
    commitments = (
        db.query(JourneyDailyCommitment)
        .options(selectinload(JourneyDailyCommitment.execution_log))
        .filter(JourneyDailyCommitment.day_plan_id == plan.id)
        .all()
    )
    for c in commitments:
        if c.is_rescheduled_out:
            continue
        if c.execution_log is None:
            db.add(
                JourneyExecutionLog(
                    daily_commitment_id=c.id,
                    outcome="missed",
                    logged_at=finalized_ts,
                )
            )
            marked_missed += 1
        elif c.execution_log.outcome == "pending":
            c.execution_log.outcome = "missed"
            marked_missed += 1

    db.commit()
    return _load_day_plan_with_commitments(db, journey_id, target_date), marked_missed  # type: ignore[return-value]


def finalize_overdue_day_plans(
    db: Session,
    current_user: User,
    journey_id: Optional[int] = None,
    *,
    now_utc: Optional[datetime] = None,
) -> FinalizeOverdueResponse:
    """
    Idempotently finalize ONLY already-materialized `open` day plans strictly before
    authoritative today (`plan_date < authoritative_today`).
    """
    today = get_authoritative_today(current_user, now_utc)
    query = (
        db.query(JourneyDayPlan)
        .join(Journey, Journey.id == JourneyDayPlan.journey_id)
        .filter(
            Journey.owner_user_id == current_user.id,
            JourneyDayPlan.status == "open",
            JourneyDayPlan.plan_date < today,
        )
    )
    if journey_id is not None:
        _get_owned_journey(db, current_user.id, journey_id)
        query = query.filter(JourneyDayPlan.journey_id == journey_id)

    overdue_plans = query.order_by(JourneyDayPlan.plan_date.asc()).all()
    finalized_dates: List[date] = []
    total_missed = 0
    for plan in overdue_plans:
        _, missed = finalize_day_plan(
            db, current_user, plan.journey_id, plan.plan_date, now_utc=now_utc
        )
        finalized_dates.append(plan.plan_date)
        total_missed += missed

    return FinalizeOverdueResponse(
        finalized_plans_count=len(finalized_dates),
        marked_missed_count=total_missed,
        finalized_dates=finalized_dates,
    )


# ---------------------------------------------------------------------------
# Strictly Read-Only Query & Intelligence Services (Zero DB Writes)
# ---------------------------------------------------------------------------


def _build_journey_overview(
    db: Session, journey: Journey, authoritative_today: date
) -> JourneyOverviewItem:
    plans = (
        db.query(JourneyDayPlan)
        .options(
            selectinload(JourneyDayPlan.commitments).selectinload(
                JourneyDailyCommitment.execution_log
            )
        )
        .filter(JourneyDayPlan.journey_id == journey.id)
        .order_by(JourneyDayPlan.plan_date.asc())
        .all()
    )

    scored_days: List[float] = []
    today_execution_score: Optional[float] = None
    for plan in plans:
        if plan.plan_date > authoritative_today:
            continue
        _, metrics, day_state, _ = _evaluate_day_plan_in_memory(plan, authoritative_today)
        if is_date_paused(journey.pause_periods, plan.plan_date) and day_state != "scored":
            continue
        if day_state == "scored" and metrics.execution_score is not None:
            scored_days.append(metrics.execution_score)
            if plan.plan_date == authoritative_today:
                today_execution_score = metrics.execution_score

    active_day_number = compute_active_day_number(
        journey, journey.pause_periods, authoritative_today
    )
    total_paused_days = count_paused_days_in_range(
        journey.pause_periods, journey.start_date, authoritative_today
    )
    progress = compute_journey_progress(
        scored_day_scores=scored_days,
        target_active_days=journey.target_active_days,
        active_day_number=active_day_number,
        target_end_date=journey.target_end_date,
        authoritative_today=authoritative_today,
        status=journey.status,
    )
    avg_score = (
        round(sum(scored_days) / len(scored_days), 1) if scored_days else None
    )
    active_templates = [t for t in journey.templates if t.active]
    focus_summary = [t.title for t in active_templates[:4]]

    return JourneyOverviewItem(
        id=journey.id,
        title=journey.title,
        description=journey.description,
        category=journey.category,
        color=journey.color,
        icon=journey.icon,
        status=journey.status,  # type: ignore[arg-type]
        start_date=journey.start_date,
        original_target_end_date=journey.original_target_end_date,
        target_end_date=journey.target_end_date,
        target_active_days=journey.target_active_days,
        auto_extend_on_pause=journey.auto_extend_on_pause,
        goal_id=journey.goal_id,
        archived_at=journey.archived_at,
        authoritative_today=authoritative_today,
        active_day_number=active_day_number,
        total_paused_days=total_paused_days,
        active_days_logged=len(scored_days),
        effective_completed_days=progress.effective_completed_days,
        journey_progress_pct=progress.journey_progress_pct,
        target_reached=progress.target_reached,
        target_reached_reason=progress.target_reached_reason,
        deadline_at_risk=progress.deadline_at_risk,
        today_execution_score=today_execution_score,
        avg_execution_score=avg_score,
        focus_summary=focus_summary,
        active_template_count=len(active_templates),
        created_at=journey.created_at,
        updated_at=journey.updated_at,
    )


def list_journeys(
    db: Session,
    current_user: User,
    *,
    status: Optional[str] = None,
    include_archived: bool = False,
    now_utc: Optional[datetime] = None,
) -> List[JourneyOverviewItem]:
    today = get_authoritative_today(current_user, now_utc)
    query = (
        db.query(Journey)
        .options(
            selectinload(Journey.templates),
            selectinload(Journey.pause_periods),
        )
        .filter(Journey.owner_user_id == current_user.id)
    )
    if status is not None:
        query = query.filter(Journey.status == status)
    elif not include_archived:
        query = query.filter(Journey.status != "archived")

    journeys = query.order_by(Journey.created_at.asc(), Journey.id.asc()).all()
    return [_build_journey_overview(db, j, today) for j in journeys]


def get_journey_detail(
    db: Session,
    current_user: User,
    journey_id: int,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyDetailResponse:
    today = get_authoritative_today(current_user, now_utc)
    journey = (
        db.query(Journey)
        .options(
            selectinload(Journey.templates),
            selectinload(Journey.pause_periods),
        )
        .filter(Journey.id == journey_id, Journey.owner_user_id == current_user.id)
        .first()
    )
    if journey is None:
        raise JourneyNotFoundError("Journey not found.")
    overview = _build_journey_overview(db, journey, today)
    return JourneyDetailResponse(
        overview=overview,
        templates=[JourneyTemplateResponse.model_validate(t) for t in journey.templates],
        pause_periods=[JourneyPausePeriodResponse.model_validate(p) for p in journey.pause_periods],
    )


def list_templates(
    db: Session,
    current_user: User,
    journey_id: int,
    *,
    include_retired: bool = False,
) -> List[JourneyTemplateResponse]:
    """Strictly read-only template listing scoped through the owning journey."""
    _get_owned_journey(db, current_user.id, journey_id)
    query = db.query(JourneyCommitmentTemplate).filter(
        JourneyCommitmentTemplate.journey_id == journey_id
    )
    if not include_retired:
        query = query.filter(JourneyCommitmentTemplate.active.is_(True))
    templates = query.order_by(
        JourneyCommitmentTemplate.sort_order.asc(),
        JourneyCommitmentTemplate.id.asc(),
    ).all()
    return [JourneyTemplateResponse.model_validate(t) for t in templates]


def get_day_view(
    db: Session,
    current_user: User,
    journey_id: int,
    target_date: Optional[date] = None,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyDayResponse:
    """
    Strictly read-only unified view for Today's Reality, Plan vs Reality, and Daily Reality Report.
    """
    today = get_authoritative_today(current_user, now_utc)
    resolved_date = target_date or today
    journey = _get_owned_journey(db, current_user.id, journey_id)
    day_plan = _load_day_plan_with_commitments(db, journey.id, resolved_date)

    paused = is_date_paused(journey.pause_periods, resolved_date)
    empty_counts = DayCountsResponse(
        planned=0,
        eligible=0,
        completed=0,
        partial=0,
        missed=0,
        skipped=0,
        pending=0,
        rescheduled=0,
    )

    if day_plan is None:
        day_state = _classify_unmaterialized_day_state(
            journey, resolved_date, today, paused
        )
        active_day = (
            compute_active_day_number(journey, journey.pause_periods, resolved_date)
            if (day_state != "no_record" or resolved_date >= journey.start_date)
            else None
        )

        return JourneyDayResponse(
            journey_id=journey.id,
            journey_title=journey.title,
            target_date=resolved_date,
            authoritative_today=today,
            day_state=day_state,  # type: ignore[arg-type]
            materialized=False,
            needs_finalization=False,
            active_day_number=active_day,
            planned_minutes_total=0,
            planned_minutes_for_logged=0,
            timed_commitments_logged=0,
            timed_commitments_planned=0,
            counts=empty_counts,
            commitments=[],
            category_comparison=[],
            observations=[],
            report_summary=build_daily_report_summary((), None, None),
        )

    inputs, metrics, day_state, needs_finalization = _evaluate_day_plan_in_memory(
        day_plan, today
    )
    if paused and day_state != "scored":
        day_state = "paused"

    # Previous scored day delta (strictly from materialized scored days before resolved_date)
    previous_delta: Optional[float] = None
    if metrics.execution_score is not None:
        prior_plans = (
            db.query(JourneyDayPlan)
            .options(
                selectinload(JourneyDayPlan.commitments).selectinload(
                    JourneyDailyCommitment.execution_log
                )
            )
            .filter(
                JourneyDayPlan.journey_id == journey.id,
                JourneyDayPlan.plan_date < resolved_date,
            )
            .order_by(JourneyDayPlan.plan_date.desc())
            .all()
        )
        for prior in prior_plans:
            _, prior_metrics, prior_state, _ = _evaluate_day_plan_in_memory(prior, today)
            if prior_state == "scored" and prior_metrics.execution_score is not None:
                previous_delta = round(metrics.execution_score - prior_metrics.execution_score, 1)
                break

    categories = compute_category_comparisons(inputs)
    time_blocks = compute_time_block_insights(inputs)
    observations = build_day_observations(metrics, categories, time_blocks)
    report_summary = build_daily_report_summary(
        inputs, day_plan.biggest_win, day_plan.quick_note
    )

    commitment_items = [
        DailyCommitmentItemResponse(
            id=c.id,
            day_plan_id=c.day_plan_id,
            journey_id=c.journey_id,
            plan_date=c.plan_date,
            template_id=c.template_id,
            title=inp.title,
            category=inp.category,
            metric_type=inp.metric_type,  # type: ignore[arg-type]
            planned_target_value=inp.planned_target_value,
            planned_unit=inp.planned_unit,
            planned_duration_minutes=inp.planned_duration_minutes,
            planned_time_block=inp.planned_time_block,  # type: ignore[arg-type]
            sort_order=c.sort_order,
            is_rescheduled_out=inp.is_rescheduled_out,
            rescheduled_to_date=inp.rescheduled_to_date,
            rescheduled_from_commitment_id=c.rescheduled_from_commitment_id,
            origin_plan_date=inp.origin_plan_date,
            reschedule_reason=c.reschedule_reason,
            outcome=inp.outcome,  # type: ignore[arg-type]
            actual_value=inp.actual_value,
            actual_duration_minutes=inp.actual_duration_minutes,
            executed_time_block=inp.executed_time_block,  # type: ignore[arg-type]
            blocker_tag=inp.blocker_tag,
            note=c.execution_log.note if c.execution_log is not None else None,
            completion_ratio=metrics.ratios_by_id.get(c.id),
        )
        for c, inp in zip(day_plan.commitments, inputs)
    ]

    return JourneyDayResponse(
        journey_id=journey.id,
        journey_title=journey.title,
        target_date=resolved_date,
        authoritative_today=today,
        day_state=day_state,  # type: ignore[arg-type]
        materialized=True,
        needs_finalization=needs_finalization,
        day_plan_id=day_plan.id,
        day_plan_status=day_plan.status,  # type: ignore[arg-type]
        active_day_number=day_plan.active_day_number,
        execution_score=metrics.execution_score,
        previous_day_delta=previous_delta,
        time_realization_pct=metrics.time_realization_pct,
        planned_minutes_total=metrics.planned_minutes_total,
        planned_minutes_for_logged=metrics.planned_minutes_for_logged,
        actual_minutes_logged=metrics.actual_minutes_logged,
        timed_commitments_logged=metrics.timed_commitments_logged,
        timed_commitments_planned=metrics.timed_commitments_planned,
        counts=metrics.counts,
        commitments=commitment_items,
        category_comparison=categories,
        observations=observations,
        report_summary=report_summary,
    )


def get_weekly_intelligence(
    db: Session,
    current_user: User,
    journey_id: int,
    end_date: Optional[date] = None,
    *,
    now_utc: Optional[datetime] = None,
) -> WeeklyIntelligenceResponse:
    """Strictly read-only 7-day reality intelligence computed solely from persisted records."""
    today = get_authoritative_today(current_user, now_utc)
    resolved_end = end_date or today
    resolved_start = resolved_end - timedelta(days=6)
    journey = _get_owned_journey(db, current_user.id, journey_id)

    plans = (
        db.query(JourneyDayPlan)
        .options(
            selectinload(JourneyDayPlan.commitments).selectinload(
                JourneyDailyCommitment.execution_log
            )
        )
        .filter(
            JourneyDayPlan.journey_id == journey.id,
            JourneyDayPlan.plan_date >= resolved_start,
            JourneyDayPlan.plan_date <= resolved_end,
        )
        .all()
    )
    plans_by_date: Dict[date, JourneyDayPlan] = {p.plan_date: p for p in plans}

    day_points: List[WeeklyDayPoint] = []
    scored_values: List[float] = []
    all_window_inputs: List[CommitmentSnapshotInput] = []
    missed_title_counts: Dict[str, int] = {}

    for offset in range(7):
        d = resolved_start + timedelta(days=offset)
        plan = plans_by_date.get(d)
        paused = is_date_paused(journey.pause_periods, d)

        if plan is None:
            st = _classify_unmaterialized_day_state(journey, d, today, paused)
            day_points.append(
                WeeklyDayPoint(
                    date=d,
                    day_state=st,  # type: ignore[arg-type]
                    active_day_number=(
                        compute_active_day_number(journey, journey.pause_periods, d)
                        if d >= journey.start_date
                        else None
                    ),
                    execution_score=None,
                    planned_minutes_for_logged=0,
                    actual_minutes_logged=None,
                    time_realization_pct=None,
                    completed_count=0,
                    eligible_count=0,
                )
            )
            continue

        inputs, metrics, st, _ = _evaluate_day_plan_in_memory(plan, today)
        if paused and st != "scored":
            st = "paused"
        if st == "scored" and metrics.execution_score is not None:
            scored_values.append(metrics.execution_score)

        if d <= today:
            all_window_inputs.extend(inputs)
            for item in inputs:
                if not item.is_rescheduled_out and item.outcome == "missed":
                    missed_title_counts[item.title] = missed_title_counts.get(item.title, 0) + 1

        day_points.append(
            WeeklyDayPoint(
                date=d,
                day_state=st,  # type: ignore[arg-type]
                active_day_number=plan.active_day_number,
                execution_score=metrics.execution_score,
                planned_minutes_for_logged=metrics.planned_minutes_for_logged,
                actual_minutes_logged=metrics.actual_minutes_logged,
                time_realization_pct=metrics.time_realization_pct,
                completed_count=metrics.counts.completed,
                eligible_count=metrics.counts.eligible,
            )
        )

    agg_metrics = compute_day_metrics(all_window_inputs)
    category_breakdown = compute_category_comparisons(all_window_inputs)
    time_block_insights = compute_time_block_insights(all_window_inputs)
    weekly_avg = (
        round(sum(scored_values) / len(scored_values), 1) if scored_values else None
    )

    consistent_candidates = [
        c for c in category_breakdown if c.eligible_count >= 2 and c.execution_score is not None
    ]
    if not consistent_candidates:
        consistent_candidates = [c for c in category_breakdown if c.execution_score is not None]
    most_consistent_cat: Optional[str] = None
    most_consistent_score: Optional[float] = None
    if consistent_candidates:
        top_cat = max(
            consistent_candidates,
            key=lambda c: (c.execution_score or 0.0, c.eligible_count),
        )
        most_consistent_cat = top_cat.category
        most_consistent_score = top_cat.execution_score

    freq_missed_title: Optional[str] = None
    freq_missed_count = 0
    if missed_title_counts:
        freq_missed_title, freq_missed_count = max(
            missed_title_counts.items(), key=lambda kv: (kv[1], kv[0])
        )

    insights: List[str] = []
    if not scored_values:
        insights.append("No scored reality logs recorded in this 7-day window yet.")
    else:
        insights.append(
            f"Weekly Execution Score averaged {weekly_avg}% across {len(scored_values)} scored day(s)."
        )
        if most_consistent_cat is not None:
            insights.append(
                f"Most consistent life category: {most_consistent_cat} ({most_consistent_score}%)."
            )
        if freq_missed_title is not None:
            insights.append(
                f"Most frequently missed commitment: {freq_missed_title} ({freq_missed_count} time(s))."
            )
        if agg_metrics.timed_commitments_logged > 0:
            insights.append(
                f"Logged {agg_metrics.actual_minutes_logged}m across {agg_metrics.timed_commitments_logged} "
                f"of {agg_metrics.timed_commitments_planned} timed commitments "
                f"({agg_metrics.time_realization_pct}% Time Realization)."
            )
        if time_block_insights:
            best_b = max(time_block_insights, key=lambda b: b.execution_score)
            weak_b = min(time_block_insights, key=lambda b: b.execution_score)
            insights.append(
                f"Tagged time blocks: {best_b.time_block} led at {best_b.execution_score}% vs "
                f"{weak_b.time_block} at {weak_b.execution_score}%."
            )

    return WeeklyIntelligenceResponse(
        journey_id=journey.id,
        start_date=resolved_start,
        end_date=resolved_end,
        authoritative_today=today,
        days=day_points,
        scored_days_count=len(scored_values),
        weekly_avg_execution_score=weekly_avg,
        time_realization_pct=agg_metrics.time_realization_pct,
        planned_minutes_total=agg_metrics.planned_minutes_total,
        planned_minutes_for_logged=agg_metrics.planned_minutes_for_logged,
        actual_minutes_logged=agg_metrics.actual_minutes_logged,
        timed_commitments_logged=agg_metrics.timed_commitments_logged,
        timed_commitments_planned=agg_metrics.timed_commitments_planned,
        category_breakdown=category_breakdown,
        most_consistent_category=most_consistent_cat,
        most_consistent_category_score=most_consistent_score,
        frequently_missed_commitment=freq_missed_title,
        frequently_missed_count=freq_missed_count,
        time_block_insights=time_block_insights,
        pattern_insights=insights,
    )


def get_timeline(
    db: Session,
    current_user: User,
    journey_id: int,
    anchor_date: Optional[date] = None,
    window_days: int = 14,
    include_upcoming: int = 1,
    *,
    now_utc: Optional[datetime] = None,
) -> JourneyTimelineResponse:
    """Strictly read-only windowed historical timeline retrieval."""
    today = get_authoritative_today(current_user, now_utc)
    journey = _get_owned_journey(db, current_user.id, journey_id)

    clamped_window = max(1, min(60, window_days))
    clamped_upcoming = max(0, min(14, include_upcoming))
    resolved_anchor = anchor_date or today
    window_end = resolved_anchor + timedelta(days=clamped_upcoming)
    window_start = window_end - timedelta(days=clamped_window - 1)
    if window_start < journey.start_date:
        window_start = journey.start_date

    plans = (
        db.query(JourneyDayPlan)
        .options(
            selectinload(JourneyDayPlan.commitments).selectinload(
                JourneyDailyCommitment.execution_log
            )
        )
        .filter(
            JourneyDayPlan.journey_id == journey.id,
            JourneyDayPlan.plan_date >= window_start,
            JourneyDayPlan.plan_date <= window_end,
        )
        .all()
    )
    plans_by_date: Dict[date, JourneyDayPlan] = {p.plan_date: p for p in plans}

    nodes: List[TimelineDayNode] = []
    cursor = window_start
    while cursor <= window_end:
        plan = plans_by_date.get(cursor)
        paused = is_date_paused(journey.pause_periods, cursor)

        if plan is None:
            st = _classify_unmaterialized_day_state(journey, cursor, today, paused)

            scheduled_cnt = (
                sum(1 for t in journey.templates if _template_matches_date(t, cursor))
                if cursor > today
                else 0
            )
            nodes.append(
                TimelineDayNode(
                    date=cursor,
                    active_day_number=compute_active_day_number(
                        journey, journey.pause_periods, cursor
                    ),
                    day_state=st,  # type: ignore[arg-type]
                    is_today=(cursor == today),
                    execution_score=None,
                    completed_count=0,
                    partial_count=0,
                    missed_count=0,
                    skipped_count=0,
                    rescheduled_count=0,
                    planned_count=scheduled_cnt,
                    actual_minutes_logged=None,
                    highlight_text=None,
                )
            )
        else:
            inputs, metrics, st, _ = _evaluate_day_plan_in_memory(plan, today)
            if paused and st != "scored":
                st = "paused"
            report = build_daily_report_summary(inputs, plan.biggest_win, plan.quick_note)
            nodes.append(
                TimelineDayNode(
                    date=cursor,
                    active_day_number=plan.active_day_number,
                    day_state=st,  # type: ignore[arg-type]
                    is_today=(cursor == today),
                    execution_score=metrics.execution_score,
                    completed_count=metrics.counts.completed,
                    partial_count=metrics.counts.partial,
                    missed_count=metrics.counts.missed,
                    skipped_count=metrics.counts.skipped,
                    rescheduled_count=metrics.counts.rescheduled,
                    planned_count=metrics.counts.planned,
                    actual_minutes_logged=metrics.actual_minutes_logged,
                    highlight_text=report.biggest_win or report.derived_biggest_win,
                )
            )

        cursor += timedelta(days=1)

    has_earlier = window_start > journey.start_date
    has_later = window_end < (today + timedelta(days=clamped_upcoming))
    return JourneyTimelineResponse(
        journey_id=journey.id,
        anchor_date=resolved_anchor,
        authoritative_today=today,
        earliest_date=journey.start_date,
        window_start=window_start,
        window_end=window_end,
        has_earlier=has_earlier,
        has_later=has_later,
        nodes=nodes,
    )

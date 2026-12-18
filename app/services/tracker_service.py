from datetime import date, timedelta
from typing import Dict, List, Optional
from sqlalchemy.orm import Session, selectinload

from app.models.tracker import Tracker, TrackerLog
from app.services.time_authority import get_utc_now
from app.schemas.tracker import (
    TrackerCreate,
    TrackerUpdate,
    TrackerLogCreate,
    TrackerDayPoint,
    TrackerLogResponse,
    TrackerResponse,
    TrackerActivityDay,
    TrackerActivityResponse,
)


def create_tracker(db: Session, payload: TrackerCreate, owner_user_id: int) -> Tracker:
    tracker = Tracker(
        owner_user_id=owner_user_id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        unit=payload.unit.strip(),
        target_value=payload.target_value,
        step_value=payload.step_value,
        icon=payload.icon.strip(),
        color=payload.color.strip(),
    )
    db.add(tracker)
    db.commit()
    db.refresh(tracker)
    return tracker


def get_tracker(db: Session, tracker_id: int, owner_user_id: int) -> Optional[Tracker]:
    return (
        db.query(Tracker)
        .options(selectinload(Tracker.logs))
        .filter(Tracker.id == tracker_id, Tracker.owner_user_id == owner_user_id)
        .first()
    )


def list_trackers(
    db: Session, owner_user_id: int, include_archived: bool = False
) -> List[Tracker]:
    query = (
        db.query(Tracker)
        .options(selectinload(Tracker.logs))
        .filter(Tracker.owner_user_id == owner_user_id)
    )
    if not include_archived:
        query = query.filter(Tracker.archived.is_(False))
    return query.order_by(Tracker.created_at.asc(), Tracker.id.asc()).all()


def update_tracker(db: Session, tracker: Tracker, payload: TrackerUpdate) -> Tracker:
    data = payload.model_dump(exclude_unset=True)
    for field, val in data.items():
        if isinstance(val, str):
            val = val.strip()
        setattr(tracker, field, val)
    db.commit()
    db.refresh(tracker)
    return get_tracker(db, tracker.id, tracker.owner_user_id) or tracker


def delete_tracker(db: Session, tracker: Tracker) -> None:
    db.delete(tracker)
    db.commit()


def log_tracker_value(db: Session, tracker: Tracker, payload: TrackerLogCreate) -> TrackerLog:
    existing_day_total = sum(
        log.value for log in tracker.logs if log.logged_date == payload.logged_date
    )
    # Clamp negative increments so a day's total never drops below 0
    effective_value = payload.value
    if existing_day_total + effective_value < 0:
        effective_value = -existing_day_total

    entry = TrackerLog(
        tracker_id=tracker.id,
        logged_date=payload.logged_date,
        value=round(effective_value, 4),
        note=payload.note.strip() if payload.note else None,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def delete_tracker_log(db: Session, log_id: int, owner_user_id: int) -> bool:
    entry = (
        db.query(TrackerLog)
        .join(Tracker, TrackerLog.tracker_id == Tracker.id)
        .filter(TrackerLog.id == log_id, Tracker.owner_user_id == owner_user_id)
        .first()
    )
    if not entry:
        return False
    db.delete(entry)
    db.commit()
    return True


def build_tracker_response(tracker: Tracker, reference_date: Optional[date] = None) -> TrackerResponse:
    ref = reference_date or get_utc_now().date()
    week_start = ref - timedelta(days=6)

    totals_by_day: Dict[date, float] = {}
    for log in tracker.logs:
        totals_by_day[log.logged_date] = round(totals_by_day.get(log.logged_date, 0.0) + log.value, 4)

    today_total = max(0.0, round(totals_by_day.get(ref, 0.0), 2))
    target_pct = (
        round(min(100.0, (today_total / tracker.target_value) * 100.0), 1)
        if tracker.target_value > 0
        else 0.0
    )

    weekly_series = [
        TrackerDayPoint(
            date=week_start + timedelta(days=i),
            total=max(0.0, round(totals_by_day.get(week_start + timedelta(days=i), 0.0), 2)),
        )
        for i in range(7)
    ]

    sorted_logs = sorted(
        tracker.logs,
        key=lambda l: (l.logged_date, l.created_at, l.id),
        reverse=True,
    )

    return TrackerResponse(
        id=tracker.id,
        name=tracker.name,
        category=tracker.category,
        unit=tracker.unit,
        target_value=tracker.target_value,
        step_value=tracker.step_value,
        icon=tracker.icon,
        color=tracker.color,
        archived=tracker.archived,
        today_total=today_total,
        target_percentage=target_pct,
        weekly_series=weekly_series,
        recent_logs=[TrackerLogResponse.model_validate(l) for l in sorted_logs[:10]],
        created_at=tracker.created_at,
        updated_at=tracker.updated_at,
    )


def _compute_intensity_level(total: float, target_value: float) -> int:
    """Map daily logged total vs target_value to a 0..4 contribution grid level."""
    if total <= 0:
        return 0
    ratio = (total / target_value) if target_value > 0 else 1.0
    if ratio <= 0.25:
        return 1
    if ratio <= 0.50:
        return 2
    if ratio < 1.0:
        return 3
    return 4


def build_tracker_activity_response(
    tracker: Tracker,
    days: int = 180,
    reference_date: Optional[date] = None,
) -> TrackerActivityResponse:
    """Build a read-only multi-day contribution grid series for a single tracker."""
    ref = reference_date or get_utc_now().date()
    start_date = ref - timedelta(days=days - 1)

    totals_by_day: Dict[date, float] = {}
    counts_by_day: Dict[date, int] = {}
    for log in tracker.logs:
        totals_by_day[log.logged_date] = round(
            totals_by_day.get(log.logged_date, 0.0) + log.value, 4
        )
        counts_by_day[log.logged_date] = counts_by_day.get(log.logged_date, 0) + 1

    day_points: List[TrackerActivityDay] = []
    active_days = 0
    total_value = 0.0

    for offset in range(days):
        curr = start_date + timedelta(days=offset)
        day_total = max(0.0, round(totals_by_day.get(curr, 0.0), 2))
        log_count = counts_by_day.get(curr, 0)
        level = _compute_intensity_level(day_total, tracker.target_value)
        if day_total > 0:
            active_days += 1
            total_value += day_total
        day_points.append(
            TrackerActivityDay(
                date=curr,
                total=day_total,
                intensity_level=level,
                log_count=log_count,
            )
        )

    return TrackerActivityResponse(
        tracker_id=tracker.id,
        tracker_name=tracker.name,
        unit=tracker.unit,
        target_value=tracker.target_value,
        color=tracker.color,
        start_date=start_date,
        end_date=ref,
        active_days=active_days,
        total_value=round(total_value, 2),
        days=day_points,
    )

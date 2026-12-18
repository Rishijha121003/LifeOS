from datetime import date, datetime, time, timedelta, timezone
from typing import Dict, List, Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, select

from app.models.daily_review import DailyReview
from app.models.task import Task
from app.schemas.daily_review import DailyReviewCreate, DailyReviewUpdate


def _to_date_str(val) -> str:
    if val is None:
        return ""
    if isinstance(val, date):
        return val.isoformat()
    return str(val).split("T")[0]


def get_detailed_daily_task_stats(
    db: Session, review_date: date, owner_user_id: int
) -> Dict[str, float | int]:
    """
    Deterministically computes planned, completed, incomplete, rescheduled,
    skipped counts and completion percentage for review_date from persisted tasks.
    """
    rev_str = review_date.isoformat() if isinstance(review_date, date) else str(review_date)
    start_dt = datetime.combine(review_date - timedelta(days=1), time.min, tzinfo=timezone.utc)
    end_dt = datetime.combine(review_date + timedelta(days=2), time.min, tzinfo=timezone.utc)
    all_tasks = db.scalars(
        select(Task).where(
            Task.owner_user_id == owner_user_id,
            or_(
                Task.due_date == review_date,
                Task.original_due_date == review_date,
                Task.rescheduled_from_date == review_date,
                and_(Task.updated_at >= start_dt, Task.updated_at < end_dt),
            ),
        )
    ).all()

    planned_count = 0
    completed_count = 0
    incomplete_count = 0
    rescheduled_count = 0
    skipped_count = 0

    for t in all_tasks:
        due_str = _to_date_str(t.due_date)
        orig_str = _to_date_str(getattr(t, "original_due_date", None))
        resched_str = _to_date_str(t.rescheduled_from_date)
        updated_str = _to_date_str(t.updated_at.date() if t.updated_at else None)
        is_skipped = bool(getattr(t, "skipped", False))

        is_planned_for_day = due_str == rev_str or orig_str == rev_str or resched_str == rev_str
        if is_planned_for_day:
            planned_count += 1

        if t.completed and (due_str == rev_str or updated_str == rev_str):
            completed_count += 1

        if due_str == rev_str and not t.completed and not is_skipped:
            incomplete_count += 1

        if resched_str == rev_str or (t.rescheduled_count > 0 and updated_str == rev_str):
            rescheduled_count += 1

        if is_skipped and (due_str == rev_str or orig_str == rev_str):
            skipped_count += 1

    completion_pct = (
        round((completed_count / float(planned_count)) * 100.0, 1)
        if planned_count > 0
        else (100.0 if completed_count > 0 else 0.0)
    )

    return {
        "planned_count": planned_count,
        "completed_count": completed_count,
        "incomplete_count": incomplete_count,
        "rescheduled_count": rescheduled_count,
        "skipped_count": skipped_count,
        "completion_percentage": min(100.0, completion_pct),
    }


def get_actual_daily_task_stats(
    db: Session, review_date: date, owner_user_id: int
) -> Tuple[int, int]:
    stats = get_detailed_daily_task_stats(db, review_date, owner_user_id=owner_user_id)
    return int(stats["completed_count"]), int(stats["rescheduled_count"])


def create_or_update_daily_review(
    db: Session, payload: DailyReviewCreate, owner_user_id: int
) -> DailyReview:
    stats = get_detailed_daily_task_stats(db, payload.review_date, owner_user_id=owner_user_id)

    stmt = select(DailyReview).where(
        DailyReview.owner_user_id == owner_user_id,
        DailyReview.review_date == payload.review_date,
    )
    review = db.scalars(stmt).first()

    if review:
        review.productivity_rating = payload.productivity_rating
        review.notes = payload.notes
        review.what_went_well = payload.what_went_well
        review.what_did_not_go_as_planned = payload.what_did_not_go_as_planned
        review.what_to_improve_tomorrow = payload.what_to_improve_tomorrow
        review.planned_tasks_count = int(stats["planned_count"])
        review.completed_tasks_count = int(stats["completed_count"])
        review.rescheduled_tasks_count = int(stats["rescheduled_count"])
        review.skipped_tasks_count = int(stats["skipped_count"])
    else:
        review = DailyReview(
            owner_user_id=owner_user_id,
            review_date=payload.review_date,
            productivity_rating=payload.productivity_rating,
            notes=payload.notes,
            what_went_well=payload.what_went_well,
            what_did_not_go_as_planned=payload.what_did_not_go_as_planned,
            what_to_improve_tomorrow=payload.what_to_improve_tomorrow,
            planned_tasks_count=int(stats["planned_count"]),
            completed_tasks_count=int(stats["completed_count"]),
            rescheduled_tasks_count=int(stats["rescheduled_count"]),
            skipped_tasks_count=int(stats["skipped_count"]),
        )
        db.add(review)

    db.commit()
    db.refresh(review)
    return review


def get_daily_review_by_date(
    db: Session, review_date: date, owner_user_id: int
) -> Optional[DailyReview]:
    stmt = select(DailyReview).where(
        DailyReview.owner_user_id == owner_user_id,
        DailyReview.review_date == review_date,
    )
    return db.scalars(stmt).first()


def list_daily_reviews(db: Session, owner_user_id: int, limit: int = 30) -> List[DailyReview]:
    stmt = (
        select(DailyReview)
        .where(DailyReview.owner_user_id == owner_user_id)
        .order_by(DailyReview.review_date.desc())
        .limit(limit)
    )
    return list(db.scalars(stmt).all())


def update_daily_review(db: Session, review: DailyReview, payload: DailyReviewUpdate) -> DailyReview:
    update_data = payload.model_dump(exclude_unset=True)
    for field, val in update_data.items():
        setattr(review, field, val)

    stats = get_detailed_daily_task_stats(db, review.review_date)
    review.planned_tasks_count = int(stats["planned_count"])
    review.completed_tasks_count = int(stats["completed_count"])
    review.rescheduled_tasks_count = int(stats["rescheduled_count"])
    review.skipped_tasks_count = int(stats["skipped_count"])

    db.commit()
    db.refresh(review)
    return review

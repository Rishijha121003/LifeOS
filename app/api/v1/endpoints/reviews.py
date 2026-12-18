from datetime import date
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.daily_review import (
    DailyReviewCreate,
    DailyReviewUpdate,
    DailyReviewResponse,
    DailyReviewSummaryResponse,
)
from app.services.daily_review_service import (
    create_or_update_daily_review,
    get_daily_review_by_date,
    list_daily_reviews,
    update_daily_review,
    get_detailed_daily_task_stats,
)
from app.services.time_authority import get_authoritative_today

router = APIRouter()


@router.post("/", response_model=DailyReviewResponse, status_code=status.HTTP_201_CREATED)
def submit_daily_review(
    payload: DailyReviewCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return create_or_update_daily_review(db, payload, owner_user_id=current_user.id)


@router.get("/", response_model=List[DailyReviewResponse])
def get_reviews_history(
    limit: int = Query(30, ge=1, le=365),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_daily_reviews(db, owner_user_id=current_user.id, limit=limit)


@router.get("/summary", response_model=DailyReviewSummaryResponse)
def get_daily_review_summary(
    target_date: Optional[date] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ref_date = target_date if target_date else get_authoritative_today(current_user)
    existing = get_daily_review_by_date(db, ref_date, owner_user_id=current_user.id)
    stats = get_detailed_daily_task_stats(db, ref_date, owner_user_id=current_user.id)

    return DailyReviewSummaryResponse(
        review_date=ref_date,
        existing_review=DailyReviewResponse.model_validate(existing) if existing else None,
        actual_planned_tasks_count=int(stats["planned_count"]),
        actual_completed_tasks_count=int(stats["completed_count"]),
        actual_incomplete_tasks_count=int(stats["incomplete_count"]),
        actual_rescheduled_tasks_count=int(stats["rescheduled_count"]),
        actual_skipped_tasks_count=int(stats["skipped_count"]),
        completion_percentage=float(stats["completion_percentage"]),
    )


@router.get("/{review_date}", response_model=DailyReviewResponse)
def get_review_for_date(
    review_date: date,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = get_daily_review_by_date(db, review_date, owner_user_id=current_user.id)
    if not review:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Daily review not found for date")
    return review


@router.patch("/{review_date}", response_model=DailyReviewResponse)
def update_review_for_date(
    review_date: date,
    payload: DailyReviewUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = get_daily_review_by_date(db, review_date, owner_user_id=current_user.id)
    if not review:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Daily review not found for date")
    return update_daily_review(db, review, payload)

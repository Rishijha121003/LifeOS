from datetime import date, datetime, time
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.task import Task
from app.models.user import User
from app.schemas.planning import ReplanSuggestion, ApplyPlanRequest, ApplyPlanResponse
from app.services.planning_service import (
    get_day_end_time_setting,
    generate_replan_suggestion,
    apply_replan_plan,
)
from app.services.time_authority import get_authoritative_now

router = APIRouter()


def _validate_hhmm(value: Optional[str], field_name: str) -> Optional[str]:
    if value is None:
        return None
    try:
        time.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{field_name} must be a valid HH:MM time",
        ) from exc
    if len(value) != 5 or value[2] != ":":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{field_name} must be in HH:MM format",
        )
    return value


def _validate_yyyy_mm_dd(value: Optional[str], field_name: str) -> Optional[str]:
    if value is None:
        return None
    try:
        date.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"{field_name} must be a valid YYYY-MM-DD date",
        ) from exc
    return value


@router.get(
    "/suggest",
    response_model=ReplanSuggestion,
    status_code=status.HTTP_200_OK,
    summary="Get smart replanning suggestions",
    description="Calculates a recommended daily plan for today's incomplete tasks without modifying the database.",
)
def get_planning_suggestion(
    target_end_time: Optional[str] = Query(None, description="Optional override for day_end_time (HH:MM)"),
    current_time: Optional[str] = Query(None, description="Optional override for current local time (HH:MM)"),
    current_date: Optional[str] = Query(None, description="Optional override for current local date (YYYY-MM-DD)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReplanSuggestion:
    _validate_hhmm(target_end_time, "target_end_time")
    _validate_hhmm(current_time, "current_time")
    _validate_yyyy_mm_dd(current_date, "current_date")

    now = get_authoritative_now(current_user.timezone)
    curr_time_str = current_time if current_time else now.strftime("%H:%M")
    curr_date_str = current_date if current_date else now.strftime("%Y-%m-%d")

    day_end_time_str = (
        target_end_time
        if target_end_time
        else get_day_end_time_setting(db, owner_user_id=current_user.id)
    )

    tasks = list(
        db.scalars(
            select(Task).where(
                Task.owner_user_id == current_user.id,
                Task.completed == False,
                Task.skipped == False,
            )
        ).all()
    )

    return generate_replan_suggestion(
        tasks=tasks,
        current_time_str=curr_time_str,
        today_date_str=curr_date_str,
        day_end_time_str=day_end_time_str,
    )


@router.post(
    "/apply",
    response_model=ApplyPlanResponse,
    status_code=status.HTTP_200_OK,
    summary="Apply user-approved rescheduling plan",
    description="Transactionally moves approved tasks to target_date, updating rescheduled_from_date and rescheduled_count.",
)
def apply_planning_plan(
    payload: ApplyPlanRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ApplyPlanResponse:
    count = apply_replan_plan(
        db=db,
        reschedule_task_ids=payload.reschedule_task_ids,
        target_date=payload.target_date,
        owner_user_id=current_user.id,
    )
    return ApplyPlanResponse(status="success", updated_count=count)

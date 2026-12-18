from datetime import date
from typing import List
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owned_resource
from app.db.session import get_db
from app.models.habit import Habit
from app.models.user import User
from app.schemas.habit import (
    HabitCreate,
    HabitUpdate,
    HabitResponse,
    HabitDetailResponse,
    HabitLogCreate,
    HabitLogResponse,
)
from app.services.habit_service import (
    create_habit,
    list_habits,
    update_habit,
    delete_habit,
    log_habit_completion,
    unlog_habit_completion,
    get_habit_stats,
)
from app.services.time_authority import get_authoritative_today

router = APIRouter()


def _build_habit_response(habit: Habit, reference_date=None) -> HabitResponse:
    stats = get_habit_stats(habit, reference_date=reference_date)
    res = HabitResponse.model_validate(habit)
    res.current_streak = stats.current_streak
    res.best_streak = stats.best_streak
    res.total_completions = stats.total_completions
    res.completed_dates = sorted([l.completed_date for l in habit.logs])
    return res


@router.post("/", response_model=HabitResponse, status_code=status.HTTP_201_CREATED)
def create_new_habit(
    payload: HabitCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    habit = create_habit(db, payload, owner_user_id=current_user.id)
    return _build_habit_response(habit, reference_date=get_authoritative_today(current_user))


@router.get("/", response_model=List[HabitResponse])
def get_all_habits(
    include_archived: bool = Query(False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    habits = list_habits(db, owner_user_id=current_user.id, include_archived=include_archived)
    ref_date = get_authoritative_today(current_user)
    return [_build_habit_response(h, reference_date=ref_date) for h in habits]


@router.get("/{habit_id}", response_model=HabitDetailResponse)
def get_habit_details(
    habit_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    habit = require_owned_resource(db, Habit, habit_id, current_user, detail="Habit not found")
    stats = get_habit_stats(habit, reference_date=get_authoritative_today(current_user))
    return HabitDetailResponse(
        id=habit.id,
        title=habit.title,
        description=habit.description,
        frequency_type=habit.frequency_type,
        target_days_per_week=habit.target_days_per_week,
        priority=habit.priority,
        archived=habit.archived,
        created_at=habit.created_at,
        updated_at=habit.updated_at,
        current_streak=stats.current_streak,
        best_streak=stats.best_streak,
        total_completions=stats.total_completions,
        completed_dates=sorted([l.completed_date for l in habit.logs]),
        logs=[HabitLogResponse.model_validate(l) for l in habit.logs],
        stats=stats,
    )


@router.patch("/{habit_id}", response_model=HabitResponse)
def update_existing_habit(
    habit_id: int,
    payload: HabitUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    habit = require_owned_resource(db, Habit, habit_id, current_user, detail="Habit not found")
    updated = update_habit(db, habit, payload)
    return _build_habit_response(updated, reference_date=get_authoritative_today(current_user))


@router.delete("/{habit_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_habit(
    habit_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    habit = require_owned_resource(db, Habit, habit_id, current_user, detail="Habit not found")
    delete_habit(db, habit)


@router.post("/{habit_id}/log", response_model=HabitLogResponse, status_code=status.HTTP_201_CREATED)
def log_completion(
    habit_id: int,
    payload: HabitLogCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_owned_resource(db, Habit, habit_id, current_user, detail="Habit not found")
    return log_habit_completion(db, habit_id, payload.completed_date)


@router.delete("/{habit_id}/log", status_code=status.HTTP_204_NO_CONTENT)
def remove_completion_log(
    habit_id: int,
    completed_date: date = Query(..., description="Date to unlog (YYYY-MM-DD)"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_owned_resource(db, Habit, habit_id, current_user, detail="Habit not found")
    unlog_habit_completion(db, habit_id, completed_date)

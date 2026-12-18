from datetime import date, time, datetime
from typing import List, Tuple, Optional
from sqlalchemy.orm import Session
from sqlalchemy import select
from fastapi import HTTPException, status

from app.models.task import Task, PriorityEnum
from app.models.setting import Setting
from app.schemas.planning import ReplanSuggestion, TaskRecommendation

def _parse_time_to_minutes(t_input: Optional[object]) -> int:
    """Helper to convert time object or string ('HH:MM' or 'HH:MM:SS') into minutes past midnight."""
    if t_input is None:
        return 0
    if isinstance(t_input, time):
        return t_input.hour * 60 + t_input.minute
    if isinstance(t_input, str):
        parts = t_input.strip().split(":")
        if len(parts) >= 2:
            return int(parts[0]) * 60 + int(parts[1])
    return 0

def _parse_date_to_str(d_input: Optional[object]) -> str:
    """Helper to format date object or string into 'YYYY-MM-DD'."""
    if d_input is None:
        return ""
    if isinstance(d_input, date):
        return d_input.isoformat()
    return str(d_input).split("T")[0]

def get_day_end_time_setting(db: Session, owner_user_id: Optional[int] = None) -> str:
    """Retrieves day_end_time from settings table. Defaults to '23:00' if missing or error occurs."""
    try:
        stmt = select(Setting).where(Setting.key == "day_end_time")
        if owner_user_id is not None:
            stmt = stmt.where(Setting.owner_user_id == owner_user_id)
        setting = db.scalars(stmt).first()
        if setting and setting.value and setting.value.strip():
            return setting.value.strip()
    except Exception as e:
        print("Warning: Unable to read day_end_time setting from database, using fallback '23:00':", e)
    return "23:00"

def calculate_available_minutes(current_time_str: str, day_end_time_str: str = "23:00") -> int:
    """
    Calculates remaining available minutes today:
    available_minutes = max(0, day_end_minutes - current_time_minutes)
    """
    curr_mins = _parse_time_to_minutes(current_time_str)
    end_mins = _parse_time_to_minutes(day_end_time_str)
    return max(0, end_mins - curr_mins)

def calculate_task_score(task: Task, current_time_str: str, today_date_str: str) -> float:
    """
    Calculates deterministic task score (S = PriorityScore + OverdueBonus + DueTimeUrgency):
    - Priority: HIGH = 300, MEDIUM = 200, LOW = 100
    - OverdueBonus: +150 if due_date < today or (due_date == today and current_time > due_time)
    - DueTimeUrgency: 0..100 if upcoming due_time today: max(0, 100 - (due_time_mins - curr_mins) / 15)
    """
    if task.priority == PriorityEnum.HIGH:
        priority_score = 300.0
    elif task.priority == PriorityEnum.MEDIUM:
        priority_score = 200.0
    else:
        priority_score = 100.0

    curr_mins = _parse_time_to_minutes(current_time_str)
    task_date_str = _parse_date_to_str(task.due_date)

    is_overdue = False
    due_time_urgency = 0.0

    if task_date_str and task_date_str < today_date_str:
        is_overdue = True
    elif task_date_str == today_date_str or not task_date_str:
        if task.due_time is not None:
            task_due_mins = _parse_time_to_minutes(task.due_time)
            if curr_mins > task_due_mins:
                is_overdue = True
            else:
                diff_mins = task_due_mins - curr_mins
                due_time_urgency = max(0.0, 100.0 - (diff_mins / 15.0))

    overdue_bonus = 150.0 if is_overdue else 0.0

    return priority_score + overdue_bonus + due_time_urgency

def rank_tasks(tasks: List[Task], current_time_str: str, today_date_str: str) -> List[Tuple[Task, float]]:
    """
    Ranks tasks deterministically by:
    1. Score descending
    2. Earlier due_time first (tasks with due_time precede tasks without)
    3. Shorter estimated duration first
    4. Task ID ascending
    """
    scored_items: List[Tuple[Task, float]] = []
    for task in tasks:
        score = calculate_task_score(task, current_time_str, today_date_str)
        scored_items.append((task, score))

    def sort_key(item: Tuple[Task, float]):
        task, score = item
        if task.due_time is not None:
            due_time_key = (0, _parse_time_to_minutes(task.due_time))
        else:
            due_time_key = (1, 9999)
        
        duration = task.estimated_duration_minutes if getattr(task, 'estimated_duration_minutes', None) is not None else 30
        return (-score, due_time_key, duration, task.id)

    scored_items.sort(key=sort_key)
    return scored_items

def generate_replan_suggestion(
    tasks: List[Task],
    current_time_str: str,
    today_date_str: str,
    day_end_time_str: str = "23:00"
) -> ReplanSuggestion:
    """
    Executes greedy capacity allocation for today's incomplete tasks:
    - Calculates available capacity
    - Ranks tasks deterministically
    - Fits tasks into remaining capacity. If an oversized task does not fit,
      places it in move_to_tomorrow and CONTINUES evaluating remaining tasks.
    """
    available_minutes = calculate_available_minutes(current_time_str, day_end_time_str)

    uncompleted = [
        t for t in tasks 
        if not t.completed and not getattr(t, "skipped", False) and (
            t.due_date is None or _parse_date_to_str(t.due_date) <= today_date_str
        )
    ]

    ranked = rank_tasks(uncompleted, current_time_str, today_date_str)

    remaining_capacity = available_minutes
    do_now: List[TaskRecommendation] = []
    move_to_tomorrow: List[TaskRecommendation] = []

    for task, score in ranked:
        duration = task.estimated_duration_minutes if getattr(task, 'estimated_duration_minutes', None) is not None else 30
        
        if duration <= remaining_capacity:
            reason = f"{duration} min task fits within remaining {remaining_capacity} min window tonight."
            do_now.append(
                TaskRecommendation(
                    id=task.id,
                    title=task.title,
                    priority=task.priority,
                    estimated_duration_minutes=duration,
                    due_time=task.due_time,
                    reason=reason,
                    score=round(score, 1)
                )
            )
            remaining_capacity -= duration
        else:
            reason = f"Exceeds remaining available capacity ({duration} min needed, {remaining_capacity} min left)."
            move_to_tomorrow.append(
                TaskRecommendation(
                    id=task.id,
                    title=task.title,
                    priority=task.priority,
                    estimated_duration_minutes=duration,
                    due_time=task.due_time,
                    reason=reason,
                    score=round(score, 1)
                )
            )

    fit_count = len(do_now)
    move_count = len(move_to_tomorrow)
    if not uncompleted:
        summary = "All clear! No uncompleted tasks scheduled for today."
    elif available_minutes == 0:
        summary = f"0 minutes remaining tonight. All {move_count} task(s) recommended for tomorrow."
    else:
        summary = (
            f"You have {available_minutes} minutes available tonight. "
            f"{fit_count} task(s) fit into your schedule tonight; {move_count} recommended for tomorrow."
        )

    return ReplanSuggestion(
        current_time=current_time_str,
        day_end_time=day_end_time_str,
        available_minutes=available_minutes,
        summary=summary,
        do_now=do_now,
        move_to_tomorrow=move_to_tomorrow
    )

def apply_replan_plan(
    db: Session,
    reschedule_task_ids: List[int],
    target_date: date,
    owner_user_id: int,
) -> int:
    """
    Transactionally reschedules specified tasks to target_date:
    - Deduplicates task IDs
    - Verifies ALL requested tasks exist and belong to owner_user_id
    - Preserves title, description, priority, duration
    - Sets rescheduled_from_date = task.due_date
    - Updates due_date = target_date
    - Increments rescheduled_count
    - Performs atomic update (rolls back on any missing/invalid task)
    """
    unique_ids = list(dict.fromkeys(reschedule_task_ids))

    stmt = select(Task).where(Task.id.in_(unique_ids), Task.owner_user_id == owner_user_id)
    tasks = list(db.scalars(stmt).all())
    found_ids = {t.id for t in tasks}

    missing_ids = [tid for tid in unique_ids if tid not in found_ids]
    if missing_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cannot apply plan: Tasks with IDs {missing_ids} do not exist."
        )

    try:
        for task in tasks:
            if task.due_date != target_date:
                if task.original_due_date is None and task.due_date is not None:
                    task.original_due_date = task.due_date
                task.rescheduled_from_date = task.due_date
                task.due_date = target_date
                task.rescheduled_count = (task.rescheduled_count or 0) + 1
        db.commit()
        return len(tasks)
    except Exception as err:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database transaction error while applying plan: {str(err)}"
        )

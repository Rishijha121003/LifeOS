from datetime import date, datetime
from typing import Optional, List
from sqlalchemy.orm import Session
from sqlalchemy import select
from app.models.task import Task, PriorityEnum
from app.schemas.task import TaskCreate, TaskUpdate, TaskReorderItem
from app.services.time_authority import get_utc_now


def create_task(db: Session, task_in: TaskCreate, owner_user_id: int) -> Task:
    """
    Creates a new task in the database.
    """
    db_task = Task(
        owner_user_id=owner_user_id,
        title=task_in.title,
        description=task_in.description,
        due_date=task_in.due_date,
        due_time=task_in.due_time,
        priority=task_in.priority,
        estimated_duration_minutes=task_in.estimated_duration_minutes,
        goal_id=task_in.goal_id,
        time_block=task_in.time_block,
        plan_order=task_in.plan_order,
        original_due_date=task_in.due_date,
        completed=False,
        skipped=False,
    )
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task


def get_task(db: Session, task_id: int, owner_user_id: int) -> Optional[Task]:
    """
    Retrieves a single task by ID scoped to owner_user_id.
    """
    stmt = select(Task).where(Task.id == task_id, Task.owner_user_id == owner_user_id)
    return db.scalars(stmt).first()


def list_tasks(
    db: Session,
    owner_user_id: int,
    view: Optional[str] = None,
    priority: Optional[str] = None,
    reference_date: Optional[date] = None,
) -> List[Task]:
    """
    Lists tasks with optional filtering by view (today, upcoming, completed) and priority.
    """
    stmt = select(Task).where(Task.owner_user_id == owner_user_id)
    today = reference_date if reference_date is not None else get_utc_now().date()

    if view == "today":
        stmt = stmt.where(Task.due_date == today)
    elif view == "upcoming":
        stmt = stmt.where(Task.due_date > today, Task.completed == False, Task.skipped == False)
    elif view == "completed":
        stmt = stmt.where(Task.completed == True)

    if priority:
        try:
            priority_enum = PriorityEnum(priority.lower())
            stmt = stmt.where(Task.priority == priority_enum)
        except ValueError:
            raise ValueError(f"Invalid priority filter value: '{priority}'. Must be low, medium, or high.")

    stmt = stmt.order_by(
        Task.due_date.asc().nulls_last(),
        Task.plan_order.asc(),
        Task.due_time.asc().nulls_last(),
        Task.id.desc()
    )
    return list(db.scalars(stmt).all())


def update_task(db: Session, db_task: Task, task_in: TaskUpdate) -> Task:
    """
    Updates an existing task's fields while preserving original_due_date across reschedules.
    """
    update_data = task_in.model_dump(exclude_unset=True)
    old_due_date = db_task.due_date

    if "due_date" in update_data:
        new_due_date = update_data["due_date"]
        if db_task.original_due_date is None and old_due_date is not None:
            db_task.original_due_date = old_due_date
        elif db_task.original_due_date is None and old_due_date is None and new_due_date is not None:
            db_task.original_due_date = new_due_date

    for field, value in update_data.items():
        setattr(db_task, field, value)

    if update_data.get("completed") is True:
        db_task.skipped = False
    elif update_data.get("skipped") is True:
        db_task.completed = False

    db_task.updated_at = get_utc_now()
    db.commit()
    db.refresh(db_task)
    return db_task


def delete_task(db: Session, db_task: Task) -> None:
    """
    Deletes a task from the database.
    """
    db.delete(db_task)
    db.commit()


def complete_task(db: Session, db_task: Task) -> Task:
    """
    Marks a task as completed.
    """
    db_task.completed = True
    db_task.skipped = False
    db_task.updated_at = get_utc_now()
    db.commit()
    db.refresh(db_task)
    return db_task


def reopen_task(db: Session, db_task: Task) -> Task:
    """
    Reopens a completed or skipped task.
    """
    db_task.completed = False
    db_task.skipped = False
    db_task.updated_at = get_utc_now()
    db.commit()
    db.refresh(db_task)
    return db_task


def skip_task(db: Session, db_task: Task) -> Task:
    """
    Marks a task as skipped/cancelled without deleting its history.
    """
    db_task.skipped = True
    db_task.completed = False
    db_task.updated_at = get_utc_now()
    db.commit()
    db.refresh(db_task)
    return db_task


def reorder_tasks(db: Session, items: List[TaskReorderItem], owner_user_id: int) -> List[Task]:
    """
    Batch-updates time_block and plan_order for planner tasks owned by owner_user_id.
    """
    if not items:
        return []
    ids = [i.id for i in items]
    tasks = list(
        db.scalars(
            select(Task).where(Task.id.in_(ids), Task.owner_user_id == owner_user_id)
        ).all()
    )
    task_map = {t.id: t for t in tasks}
    if len(task_map) != len(set(ids)):
        from fastapi import HTTPException, status

        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more tasks were not found",
        )

    updated: List[Task] = []
    for item in items:
        t = task_map.get(item.id)
        if not t:
            continue
        t.time_block = item.time_block
        t.plan_order = item.plan_order
        t.updated_at = get_utc_now()
        updated.append(t)

    db.commit()
    for t in updated:
        db.refresh(t)
    return updated

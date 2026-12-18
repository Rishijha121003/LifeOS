from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owned_resource
from app.db.session import get_db
from app.models.goal import Goal
from app.models.task import Task
from app.models.user import User
from app.schemas.task import TaskCreate, TaskUpdate, TaskResponse, TaskReorderRequest
from app.services import task_service
from app.services.time_authority import get_authoritative_today

router = APIRouter()


@router.post("/", response_model=TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    task_in: TaskCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new task owned by the authenticated user."""
    if task_in.goal_id is not None:
        require_owned_resource(db, Goal, task_in.goal_id, current_user, detail="Goal not found")
    return task_service.create_task(db=db, task_in=task_in, owner_user_id=current_user.id)


@router.get("/", response_model=List[TaskResponse])
def list_tasks(
    view: Optional[str] = Query(None, description="View filter: today, upcoming, or completed"),
    priority: Optional[str] = Query(None, description="Priority filter: low, medium, or high"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List tasks owned by the authenticated user with optional filtering."""
    try:
        return task_service.list_tasks(
            db=db,
            owner_user_id=current_user.id,
            view=view,
            priority=priority,
            reference_date=get_authoritative_today(current_user),
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.patch("/reorder", response_model=List[TaskResponse])
def reorder_tasks(
    payload: TaskReorderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Batch-update time_block and plan_order for daily plan tasks owned by the caller."""
    return task_service.reorder_tasks(db=db, items=payload.items, owner_user_id=current_user.id)


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve a specific task owned by the authenticated user."""
    return require_owned_resource(db, Task, task_id, current_user, detail="Task not found")


@router.patch("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int,
    task_in: TaskUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update a task's details."""
    db_task = require_owned_resource(db, Task, task_id, current_user, detail="Task not found")
    if task_in.goal_id is not None:
        require_owned_resource(db, Goal, task_in.goal_id, current_user, detail="Goal not found")
    return task_service.update_task(db=db, db_task=db_task, task_in=task_in)


@router.delete("/{task_id}", status_code=status.HTTP_200_OK)
def delete_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a task."""
    db_task = require_owned_resource(db, Task, task_id, current_user, detail="Task not found")
    task_service.delete_task(db=db, db_task=db_task)
    return {"message": f"Task {task_id} deleted successfully"}


@router.patch("/{task_id}/complete", response_model=TaskResponse)
def complete_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark a task as completed."""
    db_task = require_owned_resource(db, Task, task_id, current_user, detail="Task not found")
    return task_service.complete_task(db=db, db_task=db_task)


@router.patch("/{task_id}/reopen", response_model=TaskResponse)
def reopen_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Reopen a completed or skipped task."""
    db_task = require_owned_resource(db, Task, task_id, current_user, detail="Task not found")
    return task_service.reopen_task(db=db, db_task=db_task)


@router.patch("/{task_id}/skip", response_model=TaskResponse)
def skip_task(
    task_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark a task as skipped/cancelled while preserving it for review."""
    db_task = require_owned_resource(db, Task, task_id, current_user, detail="Task not found")
    return task_service.skip_task(db=db, db_task=db_task)

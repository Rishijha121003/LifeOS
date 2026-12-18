"""Authenticated endpoints for Day Focus Sessions and Persistent Reminders."""
from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_owned_resource
from app.db.session import get_db
from app.models.day_tools import FocusSession, Reminder
from app.models.task import Task
from app.models.user import User
from app.schemas.day_tools import (
    FocusSessionCreate,
    FocusSessionResponse,
    FocusSessionUpdate,
    ReminderCreate,
    ReminderResponse,
    ReminderUpdate,
)
from app.services.time_authority import get_utc_now

router = APIRouter()


@router.get("/focus-sessions", response_model=List[FocusSessionResponse])
def list_focus_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(FocusSession)
        .where(FocusSession.owner_user_id == current_user.id)
        .order_by(FocusSession.started_at.desc(), FocusSession.id.desc())
        .limit(30)
    )
    return list(db.scalars(stmt).all())


@router.post("/focus-sessions", response_model=FocusSessionResponse, status_code=status.HTTP_201_CREATED)
def start_focus_session(
    payload: FocusSessionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.task_id is not None:
        require_owned_resource(db, Task, payload.task_id, current_user, detail="Task not found")
    session = FocusSession(
        owner_user_id=current_user.id,
        task_id=payload.task_id,
        title=payload.title,
        duration_minutes=payload.duration_minutes,
        elapsed_seconds=0,
        status="running",
        started_at=get_utc_now(),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.patch("/focus-sessions/{session_id}", response_model=FocusSessionResponse)
def update_focus_session(
    session_id: int,
    payload: FocusSessionUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = require_owned_resource(
        db, FocusSession, session_id, current_user, detail="Focus session not found"
    )
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(session, k, v)
    if data.get("status") in {"completed", "cancelled"} and session.ended_at is None:
        session.ended_at = get_utc_now()
    session.updated_at = get_utc_now()
    db.commit()
    db.refresh(session)
    return session


@router.get("/reminders", response_model=List[ReminderResponse])
def list_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Reminder)
        .where(Reminder.owner_user_id == current_user.id)
        .order_by(Reminder.remind_at.asc(), Reminder.id.desc())
    )
    return list(db.scalars(stmt).all())


@router.post("/reminders", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def create_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.linked_task_id is not None:
        require_owned_resource(db, Task, payload.linked_task_id, current_user, detail="Task not found")
    reminder = Reminder(
        owner_user_id=current_user.id,
        linked_task_id=payload.linked_task_id,
        title=payload.title,
        notes=payload.notes,
        remind_at=payload.remind_at,
        status="pending",
    )
    db.add(reminder)
    db.commit()
    db.refresh(reminder)
    return reminder


@router.patch("/reminders/{reminder_id}", response_model=ReminderResponse)
def update_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reminder = require_owned_resource(
        db, Reminder, reminder_id, current_user, detail="Reminder not found"
    )
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(reminder, k, v)
    if data.get("status") == "completed" and reminder.completed_at is None:
        reminder.completed_at = get_utc_now()
    reminder.updated_at = get_utc_now()
    db.commit()
    db.refresh(reminder)
    return reminder


@router.delete("/reminders/{reminder_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_reminder(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    reminder = require_owned_resource(
        db, Reminder, reminder_id, current_user, detail="Reminder not found"
    )
    db.delete(reminder)
    db.commit()

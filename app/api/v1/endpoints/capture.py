"""Authenticated endpoints for the deterministic Capture Assistant."""
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.day_tools import Reminder
from app.models.home_money import MoneyAccount, MoneyTransaction
from app.models.notes_extended import NotebookEntry
from app.models.task import PriorityEnum
from app.models.user import User
from app.schemas.capture import (
    CaptureConfirmRequest,
    CaptureConfirmResponse,
    CaptureDraft,
    CaptureParseRequest,
)
from app.schemas.habit import HabitCreate
from app.schemas.note import StickyNoteCreate
from app.schemas.task import TaskCreate
from app.services import habit_service, note_service, task_service
from app.services.capture_parser import parse_capture_text
from app.services.time_authority import get_authoritative_today, get_utc_now

router = APIRouter()


@router.post("/parse", response_model=CaptureDraft)
def parse_capture(
    payload: CaptureParseRequest,
    current_user: User = Depends(get_current_user),
):
    today = get_authoritative_today(current_user)
    return parse_capture_text(payload.text, today=today, tz_name=current_user.timezone)


@router.post("/confirm", response_model=CaptureConfirmResponse, status_code=status.HTTP_201_CREATED)
def confirm_capture(
    req: CaptureConfirmRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today = get_authoritative_today(current_user)
    p = req.payload

    if req.kind == "task":
        due_raw = p.get("due_date")
        due_dt = date.fromisoformat(due_raw) if isinstance(due_raw, str) and due_raw else today
        task = task_service.create_task(
            db,
            TaskCreate(
                title=str(p.get("title") or "Untitled Task"),
                due_date=due_dt,
                priority=PriorityEnum(str(p.get("priority") or "medium").lower()),
                time_block=p.get("time_block"),
                estimated_duration_minutes=int(p.get("estimated_duration_minutes") or 30),
            ),
            owner_user_id=current_user.id,
        )
        return CaptureConfirmResponse(
            kind="task", created_id=task.id, message="Task created", target_date=task.due_date
        )

    if req.kind == "note":
        note = note_service.create_note(
            db,
            StickyNoteCreate(
                title=str(p.get("title") or ""),
                content=str(p.get("content") or p.get("title") or ""),
                color=str(p.get("color") or "yellow"),
            ),
            owner_user_id=current_user.id,
        )
        return CaptureConfirmResponse(kind="note", created_id=note.id, message="Sticky note saved")

    if req.kind == "habit":
        habit = habit_service.create_habit(
            db,
            HabitCreate(
                title=str(p.get("title") or "New Habit"),
                frequency_type=str(p.get("frequency_type") or "daily"),
                target_days_per_week=int(p.get("target_days_per_week") or 7),
                priority=str(p.get("priority") or "medium"),
            ),
            owner_user_id=current_user.id,
        )
        return CaptureConfirmResponse(kind="habit", created_id=habit.id, message="Habit created")

    if req.kind == "expense":
        amount = float(p.get("amount") or 0)
        if amount <= 0:
            raise HTTPException(status_code=422, detail="Expense amount must be greater than 0")
        account = db.scalars(
            select(MoneyAccount).where(
                MoneyAccount.owner_user_id == current_user.id,
                MoneyAccount.archived == False,
            )
        ).first()
        if not account:
            account = MoneyAccount(
                owner_user_id=current_user.id,
                name="Cash Wallet",
                account_type="cash",
                balance=0.0,
                currency="INR",
            )
            db.add(account)
            db.flush()
        tx_date_raw = p.get("tx_date")
        tx_date = date.fromisoformat(tx_date_raw) if isinstance(tx_date_raw, str) and tx_date_raw else today
        tx = MoneyTransaction(
            owner_user_id=current_user.id,
            account_id=account.id,
            tx_type="expense",
            amount=round(amount, 2),
            category=str(p.get("category") or "General"),
            description=str(p.get("description") or "") or None,
            tx_date=tx_date,
        )
        account.balance = round(account.balance - amount, 2)
        account.updated_at = get_utc_now()
        db.add(tx)
        db.commit()
        db.refresh(tx)
        return CaptureConfirmResponse(
            kind="expense", created_id=tx.id, message="Expense logged", target_date=tx.tx_date
        )

    if req.kind == "event":
        remind_raw = p.get("remind_at")
        remind_dt = (
            datetime.fromisoformat(remind_raw)
            if isinstance(remind_raw, str) and remind_raw
            else get_utc_now()
        )
        reminder = Reminder(
            owner_user_id=current_user.id,
            title=str(p.get("title") or "Reminder"),
            notes=p.get("notes"),
            remind_at=remind_dt,
            status="pending",
        )
        db.add(reminder)
        db.commit()
        db.refresh(reminder)
        return CaptureConfirmResponse(kind="event", created_id=reminder.id, message="Reminder scheduled")

    # idea -> NotebookEntry
    entry = NotebookEntry(
        owner_user_id=current_user.id,
        title=str(p.get("title") or "Untitled Idea"),
        content=str(p.get("content") or ""),
        entry_type="idea",
        folder=str(p.get("folder") or "Ideas"),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return CaptureConfirmResponse(kind="idea", created_id=entry.id, message="Idea saved to Notebook")

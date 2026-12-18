"""Pydantic schemas for Focus Sessions and Persistent Reminders."""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class FocusSessionCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    task_id: Optional[int] = None
    duration_minutes: int = Field(default=25, ge=1, le=240)

    @field_validator("title")
    @classmethod
    def strip_title(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Focus session title cannot be empty")
        return cleaned


class FocusSessionUpdate(BaseModel):
    status: Optional[str] = None
    elapsed_seconds: Optional[int] = Field(None, ge=0)

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip().lower()
            if cleaned not in {"running", "paused", "completed", "cancelled"}:
                raise ValueError("status must be running, paused, completed, or cancelled")
            return cleaned
        return v


class FocusSessionResponse(BaseModel):
    id: int
    task_id: Optional[int] = None
    title: str
    duration_minutes: int
    elapsed_seconds: int
    status: str
    started_at: datetime
    ended_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ReminderCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    notes: Optional[str] = None
    remind_at: datetime
    linked_task_id: Optional[int] = None

    @field_validator("title")
    @classmethod
    def strip_title(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Reminder title cannot be empty")
        return cleaned


class ReminderUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    notes: Optional[str] = None
    remind_at: Optional[datetime] = None
    status: Optional[str] = None
    snoozed_until: Optional[datetime] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip().lower()
            if cleaned not in {"pending", "snoozed", "completed", "dismissed"}:
                raise ValueError("status must be pending, snoozed, completed, or dismissed")
            return cleaned
        return v


class ReminderResponse(BaseModel):
    id: int
    linked_task_id: Optional[int] = None
    title: str
    notes: Optional[str] = None
    remind_at: datetime
    status: str
    snoozed_until: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

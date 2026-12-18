"""Pydantic schemas for the deterministic local Capture Assistant."""
from datetime import date, datetime
from typing import Any, Dict, Optional

from pydantic import BaseModel, Field, field_validator


class CaptureParseRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000)

    @field_validator("text")
    @classmethod
    def strip_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Capture text cannot be empty")
        return cleaned


class CaptureDraft(BaseModel):
    kind: str  # task | note | habit | expense | event | idea
    confidence: float
    summary: str
    payload: Dict[str, Any]


class CaptureConfirmRequest(BaseModel):
    kind: str
    payload: Dict[str, Any]

    @field_validator("kind")
    @classmethod
    def validate_kind(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"task", "note", "habit", "expense", "event", "idea"}:
            raise ValueError("kind must be task, note, habit, expense, event, or idea")
        return cleaned


class CaptureConfirmResponse(BaseModel):
    kind: str
    created_id: int
    message: str
    created_at: Optional[datetime] = None
    target_date: Optional[date] = None

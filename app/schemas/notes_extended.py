"""Pydantic schemas for Long-Form Notebook and Vision Board."""
from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class NotebookEntryCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(default="")
    entry_type: str = Field(default="note")
    folder: str = Field(default="General", min_length=1, max_length=60)
    tags: List[str] = Field(default_factory=list)
    pinned: bool = False

    @field_validator("entry_type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"note", "idea", "journal"}:
            raise ValueError("entry_type must be note, idea, or journal")
        return cleaned


class NotebookEntryUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    content: Optional[str] = None
    entry_type: Optional[str] = None
    folder: Optional[str] = Field(None, min_length=1, max_length=60)
    tags: Optional[List[str]] = None
    pinned: Optional[bool] = None
    archived: Optional[bool] = None


class NotebookEntryResponse(BaseModel):
    id: int
    title: str
    content: str
    entry_type: str
    folder: str
    tags: List[str] = Field(default_factory=list)
    pinned: bool
    archived: bool
    created_at: datetime
    updated_at: datetime


class VisionBoardItemCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    caption: Optional[str] = None
    category: str = Field(default="Aspiration", min_length=1, max_length=60)
    image_url: Optional[str] = None
    accent_color: str = Field(default="lavender", max_length=24)
    target_date: Optional[date] = None


class VisionBoardItemResponse(BaseModel):
    id: int
    title: str
    caption: Optional[str] = None
    category: str
    image_url: Optional[str] = None
    accent_color: str
    target_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

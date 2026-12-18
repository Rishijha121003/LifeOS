from datetime import date, time, datetime
from typing import Optional, List
from pydantic import BaseModel, Field, field_validator, ConfigDict

from app.models.task import PriorityEnum
from app.schemas.task import TaskResponse

VALID_NOTE_COLORS = {"yellow", "peach", "lavender", "sage", "pink", "blue"}
VALID_TIME_BLOCKS = {"morning", "afternoon", "evening"}


class NoteChecklistItemCreate(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    checked: bool = False
    order_index: int = 0

    @field_validator("text")
    @classmethod
    def validate_text(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Checklist item text cannot be empty")
        return v.strip()


class NoteChecklistItemUpdate(BaseModel):
    text: Optional[str] = Field(None, min_length=1, max_length=500)
    checked: Optional[bool] = None
    order_index: Optional[int] = None

    @field_validator("text")
    @classmethod
    def validate_text(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            if not v.strip():
                raise ValueError("Checklist item text cannot be empty")
            return v.strip()
        return v


class NoteChecklistItemResponse(BaseModel):
    id: int
    note_id: int
    text: str
    checked: bool
    order_index: int
    converted_task_id: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class StickyNoteBase(BaseModel):
    title: str = Field("", max_length=255)
    content: Optional[str] = None
    color: str = Field("yellow", description="yellow, peach, lavender, sage, pink, or blue")
    pinned: bool = False
    planned_date: Optional[date] = None
    category: Optional[str] = Field(None, max_length=60)
    pos_x: Optional[int] = Field(None, ge=0, le=5000)
    pos_y: Optional[int] = Field(None, ge=0, le=10000)
    width: Optional[int] = Field(None, ge=180, le=600)
    height: Optional[int] = Field(None, ge=160, le=800)
    z_index: Optional[int] = Field(None, ge=0)
    rotation: Optional[float] = Field(None, ge=-10.0, le=10.0)

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip()
            return cleaned if cleaned else None
        return None

    @field_validator("color")
    @classmethod
    def validate_color(cls, v: str) -> str:
        c = v.lower().strip()
        if c not in VALID_NOTE_COLORS:
            raise ValueError(f"Invalid note color '{v}'. Must be one of {sorted(VALID_NOTE_COLORS)}")
        return c


class StickyNoteCreate(StickyNoteBase):
    checklist_items: Optional[List[NoteChecklistItemCreate]] = None


class StickyNoteUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    content: Optional[str] = None
    color: Optional[str] = None
    pinned: Optional[bool] = None
    archived: Optional[bool] = None
    planned_date: Optional[date] = None
    category: Optional[str] = Field(None, max_length=60)
    pos_x: Optional[int] = Field(None, ge=0, le=5000)
    pos_y: Optional[int] = Field(None, ge=0, le=10000)
    width: Optional[int] = Field(None, ge=180, le=600)
    height: Optional[int] = Field(None, ge=160, le=800)
    z_index: Optional[int] = Field(None, ge=0)
    rotation: Optional[float] = Field(None, ge=-10.0, le=10.0)

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip()
            return cleaned if cleaned else None
        return None

    @field_validator("color")
    @classmethod
    def validate_color(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            c = v.lower().strip()
            if c not in VALID_NOTE_COLORS:
                raise ValueError(f"Invalid note color '{v}'. Must be one of {sorted(VALID_NOTE_COLORS)}")
            return c
        return v


class StickyNoteResponse(StickyNoteBase):
    id: int
    archived: bool
    pos_x: int
    pos_y: int
    width: int
    height: int
    z_index: int
    rotation: float
    planned_date: Optional[date] = None
    category: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    checklist_items: List[NoteChecklistItemResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class ConvertChecklistItemToTaskRequest(BaseModel):
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    time_block: Optional[str] = None
    priority: PriorityEnum = PriorityEnum.MEDIUM
    estimated_duration_minutes: int = Field(default=30, ge=1, le=1440)
    goal_id: Optional[int] = None
    description: Optional[str] = None

    @field_validator("time_block")
    @classmethod
    def validate_time_block(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            b = v.lower().strip()
            if b not in VALID_TIME_BLOCKS:
                raise ValueError(f"Invalid time_block '{v}'. Must be morning, afternoon, or evening.")
            return b
        return v


class ConvertChecklistItemToTaskResponse(BaseModel):
    item: NoteChecklistItemResponse
    task: TaskResponse

from datetime import date, time, datetime
from typing import Optional, List
from pydantic import BaseModel, Field, field_validator, ConfigDict
from app.models.task import PriorityEnum

VALID_TIME_BLOCKS = {"morning", "afternoon", "evening"}


def _normalize_time_block(v: Optional[str]) -> Optional[str]:
    if v is None or v == "":
        return None
    b = v.lower().strip()
    if b not in VALID_TIME_BLOCKS:
        raise ValueError("time_block must be 'morning', 'afternoon', or 'evening'")
    return b


class TaskBase(BaseModel):
    title: str = Field(..., description="Title of the task")
    description: Optional[str] = Field(None, description="Detailed task description")
    due_date: Optional[date] = Field(None, description="Due date (YYYY-MM-DD)")
    due_time: Optional[time] = Field(None, description="Due time (HH:MM:SS)")
    priority: PriorityEnum = Field(default=PriorityEnum.MEDIUM, description="Priority level")
    estimated_duration_minutes: int = Field(default=30, ge=1, le=1440, description="Estimated task duration in minutes")
    goal_id: Optional[int] = Field(None, description="ID of linked goal")
    time_block: Optional[str] = Field(None, description="Time block: morning, afternoon, or evening")
    plan_order: int = Field(default=0, ge=0, description="Ordering index within daily plan")

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Task title cannot be empty or whitespace only")
        return v.strip()

    @field_validator("time_block")
    @classmethod
    def validate_time_block(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_time_block(v)


class TaskCreate(TaskBase):
    pass


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    priority: Optional[PriorityEnum] = None
    completed: Optional[bool] = None
    skipped: Optional[bool] = None
    estimated_duration_minutes: Optional[int] = Field(None, ge=1, le=1440)
    rescheduled_from_date: Optional[date] = None
    rescheduled_count: Optional[int] = Field(None, ge=0)
    original_due_date: Optional[date] = None
    goal_id: Optional[int] = None
    time_block: Optional[str] = None
    plan_order: Optional[int] = Field(None, ge=0)

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            if not v or not v.strip():
                raise ValueError("Task title cannot be empty or whitespace only")
            return v.strip()
        return v

    @field_validator("time_block")
    @classmethod
    def validate_time_block(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_time_block(v)


class TaskReorderItem(BaseModel):
    id: int
    time_block: Optional[str] = None
    plan_order: int = Field(..., ge=0)

    @field_validator("time_block")
    @classmethod
    def validate_time_block(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_time_block(v)


class TaskReorderRequest(BaseModel):
    items: List[TaskReorderItem]


class TaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    priority: PriorityEnum
    completed: bool
    skipped: bool = False
    estimated_duration_minutes: int = 30
    rescheduled_from_date: Optional[date] = None
    rescheduled_count: int = 0
    original_due_date: Optional[date] = None
    goal_id: Optional[int] = None
    time_block: Optional[str] = None
    plan_order: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

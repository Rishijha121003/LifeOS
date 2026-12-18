from datetime import date, datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, field_validator

VALID_HABIT_FREQUENCIES = {"daily", "weekly"}
VALID_HABIT_PRIORITIES = {"low", "medium", "high"}


def _normalize_choice(value: str, valid: set[str], field_name: str) -> str:
    cleaned = value.strip().lower()
    if cleaned not in valid:
        raise ValueError(f"{field_name} must be one of {sorted(valid)}")
    return cleaned


class HabitBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    frequency_type: str = Field("daily", description="'daily' or 'weekly'")
    target_days_per_week: int = Field(7, ge=1, le=7)
    priority: str = Field("medium", description="'low', 'medium', or 'high'")

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Habit title cannot be empty or whitespace only")
        return cleaned

    @field_validator("frequency_type")
    @classmethod
    def validate_frequency_type(cls, v: str) -> str:
        return _normalize_choice(v, VALID_HABIT_FREQUENCIES, "frequency_type")

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, v: str) -> str:
        return _normalize_choice(v, VALID_HABIT_PRIORITIES, "priority")

class HabitCreate(HabitBase):
    pass

class HabitUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    frequency_type: Optional[str] = None
    target_days_per_week: Optional[int] = Field(None, ge=1, le=7)
    priority: Optional[str] = None
    archived: Optional[bool] = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip()
            if not cleaned:
                raise ValueError("Habit title cannot be empty or whitespace only")
            return cleaned
        return v

    @field_validator("frequency_type")
    @classmethod
    def validate_frequency_type(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _normalize_choice(v, VALID_HABIT_FREQUENCIES, "frequency_type")
        return v

    @field_validator("priority")
    @classmethod
    def validate_priority(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            return _normalize_choice(v, VALID_HABIT_PRIORITIES, "priority")
        return v

class HabitLogCreate(BaseModel):
    completed_date: date

class HabitLogResponse(BaseModel):
    id: int
    habit_id: int
    completed_date: date
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class HabitStats(BaseModel):
    current_streak: int
    best_streak: int
    total_completions: int
    completion_rate_30_days: float

class HabitResponse(HabitBase):
    id: int
    archived: bool
    created_at: datetime
    updated_at: datetime
    current_streak: int = 0
    best_streak: int = 0
    total_completions: int = 0
    completed_dates: List[date] = Field(default_factory=list)
    model_config = ConfigDict(from_attributes=True)

class HabitDetailResponse(HabitResponse):
    logs: List[HabitLogResponse] = []
    stats: HabitStats

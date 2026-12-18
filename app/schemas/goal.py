from datetime import date, datetime
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, field_validator

VALID_GOAL_STATUSES = {"active", "completed", "archived"}


def _strip_non_empty(v: str, label: str) -> str:
    cleaned = v.strip()
    if not cleaned:
        raise ValueError(f"{label} cannot be empty or whitespace only")
    return cleaned


def _normalize_goal_status(v: str) -> str:
    cleaned = v.strip().lower()
    if cleaned not in VALID_GOAL_STATUSES:
        raise ValueError(f"status must be one of {sorted(VALID_GOAL_STATUSES)}")
    return cleaned


class GoalMilestoneBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    due_date: Optional[date] = None
    order_index: int = 0

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        return _strip_non_empty(v, "Milestone title")

class GoalMilestoneCreate(GoalMilestoneBase):
    pass

class GoalMilestoneUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    completed: Optional[bool] = None
    due_date: Optional[date] = None
    order_index: Optional[int] = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: Optional[str]) -> Optional[str]:
        return _strip_non_empty(v, "Milestone title") if v is not None else v

class GoalMilestoneResponse(GoalMilestoneBase):
    id: int
    goal_id: int
    completed: bool
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class GoalBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = None
    category: str = Field("General", min_length=1, max_length=50)
    target_date: Optional[date] = None
    status: str = Field("active", description="'active', 'completed', 'archived'")

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: str) -> str:
        return _strip_non_empty(v, "Goal title")

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: str) -> str:
        return _strip_non_empty(v, "Goal category")

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        return _normalize_goal_status(v)

class GoalCreate(GoalBase):
    milestones: Optional[List[GoalMilestoneCreate]] = None

class GoalUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    description: Optional[str] = None
    category: Optional[str] = Field(None, min_length=1, max_length=50)
    target_date: Optional[date] = None
    status: Optional[str] = None

    @field_validator("title")
    @classmethod
    def validate_title(cls, v: Optional[str]) -> Optional[str]:
        return _strip_non_empty(v, "Goal title") if v is not None else v

    @field_validator("category")
    @classmethod
    def validate_category(cls, v: Optional[str]) -> Optional[str]:
        return _strip_non_empty(v, "Goal category") if v is not None else v

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        return _normalize_goal_status(v) if v is not None else v

class TaskShortResponse(BaseModel):
    id: int
    title: str
    priority: str
    completed: bool
    due_date: Optional[date] = None
    model_config = ConfigDict(from_attributes=True)

class GoalResponse(GoalBase):
    id: int
    created_at: datetime
    updated_at: datetime
    progress_percentage: float = 0.0
    model_config = ConfigDict(from_attributes=True)

class GoalDetailResponse(GoalResponse):
    milestones: List[GoalMilestoneResponse] = []
    tasks: List[TaskShortResponse] = []

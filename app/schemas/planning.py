from datetime import date, time
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator
from app.models.task import PriorityEnum

class TaskRecommendation(BaseModel):
    id: int
    title: str
    priority: PriorityEnum
    estimated_duration_minutes: int
    due_time: Optional[time] = None
    reason: str
    score: float

class ReplanSuggestion(BaseModel):
    current_time: str
    day_end_time: str
    available_minutes: int
    summary: str
    do_now: List[TaskRecommendation]
    move_to_tomorrow: List[TaskRecommendation]

class ApplyPlanRequest(BaseModel):
    reschedule_task_ids: List[int] = Field(..., description="List of task IDs to reschedule")
    target_date: date = Field(..., description="Target date to move tasks to (YYYY-MM-DD)")

    @field_validator("reschedule_task_ids")
    @classmethod
    def validate_task_ids(cls, v: List[int]) -> List[int]:
        if not v:
            raise ValueError("reschedule_task_ids cannot be empty")
        return v

class ApplyPlanResponse(BaseModel):
    status: str = "success"
    updated_count: int

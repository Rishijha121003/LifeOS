from datetime import date, datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict, Field


class TrackerCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    category: str = Field(default="Health", min_length=1, max_length=80)
    unit: str = Field(default="count", min_length=1, max_length=60)
    target_value: float = Field(default=1.0, gt=0)
    step_value: float = Field(default=1.0, gt=0)
    icon: str = Field(default="droplets", min_length=1, max_length=40)
    color: str = Field(default="#7C3AED", min_length=3, max_length=32)


class TrackerUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=255)
    category: Optional[str] = Field(None, min_length=1, max_length=80)
    unit: Optional[str] = Field(None, min_length=1, max_length=60)
    target_value: Optional[float] = Field(None, gt=0)
    step_value: Optional[float] = Field(None, gt=0)
    icon: Optional[str] = Field(None, min_length=1, max_length=40)
    color: Optional[str] = Field(None, min_length=3, max_length=32)
    archived: Optional[bool] = None


class TrackerLogCreate(BaseModel):
    logged_date: date
    value: float
    note: Optional[str] = None


class TrackerLogResponse(BaseModel):
    id: int
    tracker_id: int
    logged_date: date
    value: float
    note: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TrackerDayPoint(BaseModel):
    date: date
    total: float


class TrackerResponse(BaseModel):
    id: int
    name: str
    category: str
    unit: str
    target_value: float
    step_value: float
    icon: str
    color: str
    archived: bool
    today_total: float = 0.0
    target_percentage: float = 0.0
    weekly_series: List[TrackerDayPoint] = []
    recent_logs: List[TrackerLogResponse] = []
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TrackerActivityDay(BaseModel):
    date: date
    total: float
    intensity_level: int = Field(..., ge=0, le=4)
    log_count: int = Field(..., ge=0)


class TrackerActivityResponse(BaseModel):
    tracker_id: int
    tracker_name: str
    unit: str
    target_value: float
    color: str
    start_date: date
    end_date: date
    active_days: int
    total_value: float
    days: List[TrackerActivityDay]

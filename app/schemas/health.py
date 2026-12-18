"""Pydantic schemas for Health routines, workouts, and wellness check-ins."""
from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class HealthRoutineCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    routine_type: str = Field(default="morning")
    items: List[str] = Field(default_factory=list)

    @field_validator("title")
    @classmethod
    def strip_title(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Routine title cannot be empty")
        return cleaned

    @field_validator("routine_type")
    @classmethod
    def validate_type(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"morning", "evening", "custom"}:
            raise ValueError("routine_type must be morning, evening, or custom")
        return cleaned


class HealthRoutineUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=160)
    routine_type: Optional[str] = None
    items: Optional[List[str]] = None
    archived: Optional[bool] = None


class HealthRoutineLogRequest(BaseModel):
    log_date: date
    completed_items: List[str] = Field(default_factory=list)
    completed: bool = False


class HealthRoutineResponse(BaseModel):
    id: int
    title: str
    routine_type: str
    items: List[str] = Field(default_factory=list)
    archived: bool
    today_completed_items: List[str] = Field(default_factory=list)
    today_completed: bool = False
    created_at: datetime
    updated_at: datetime


class WorkoutExercise(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    sets: Optional[int] = Field(None, ge=1)
    reps: Optional[str] = Field(None, max_length=40)
    notes: Optional[str] = None


class WorkoutCreate(BaseModel):
    workout_date: date
    title: str = Field(..., min_length=1, max_length=160)
    workout_type: str = Field(default="strength", max_length=32)
    duration_minutes: int = Field(default=30, ge=1, le=600)
    intensity: str = Field(default="medium")
    exercises: List[WorkoutExercise] = Field(default_factory=list)
    notes: Optional[str] = None

    @field_validator("intensity")
    @classmethod
    def validate_intensity(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"low", "medium", "high"}:
            raise ValueError("intensity must be low, medium, or high")
        return cleaned


class WorkoutResponse(BaseModel):
    id: int
    workout_date: date
    title: str
    workout_type: str
    duration_minutes: int
    intensity: str
    exercises: List[WorkoutExercise] = Field(default_factory=list)
    notes: Optional[str] = None
    created_at: datetime


class HealthCheckinUpsert(BaseModel):
    checkin_date: date
    energy_level: int = Field(default=3, ge=1, le=5)
    mood: str = Field(default="good")
    sleep_hours: Optional[float] = Field(None, ge=0, le=24)
    water_liters: Optional[float] = Field(None, ge=0, le=20)
    notes: Optional[str] = None

    @field_validator("mood")
    @classmethod
    def validate_mood(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if cleaned not in {"great", "good", "okay", "low", "stressed"}:
            raise ValueError("mood must be great, good, okay, low, or stressed")
        return cleaned


class HealthCheckinResponse(BaseModel):
    id: int
    checkin_date: date
    energy_level: int
    mood: str
    sleep_hours: Optional[float] = None
    water_liters: Optional[float] = None
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

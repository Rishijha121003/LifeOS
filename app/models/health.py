"""Health routines, workout logs, and daily wellness check-in ORM models."""
from datetime import date, datetime
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class HealthRoutine(Base):
    __tablename__ = "health_routines"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    routine_type: Mapped[str] = mapped_column(String(24), default="morning", nullable=False, index=True)
    items_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    logs: Mapped[List["HealthRoutineLog"]] = relationship(
        "HealthRoutineLog", back_populates="routine", cascade="all, delete-orphan"
    )

    __table_args__ = (
        CheckConstraint("routine_type IN ('morning', 'evening', 'custom')", name="ck_hr_type"),
    )


class HealthRoutineLog(Base):
    __tablename__ = "health_routine_logs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    routine_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("health_routines.id", ondelete="CASCADE"), nullable=False, index=True
    )
    log_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    completed_items_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    routine: Mapped["HealthRoutine"] = relationship("HealthRoutine", back_populates="logs")

    __table_args__ = (
        UniqueConstraint("routine_id", "log_date", name="uq_health_routine_date"),
    )


class WorkoutLog(Base):
    __tablename__ = "workout_logs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    workout_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    workout_type: Mapped[str] = mapped_column(String(32), default="strength", nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    intensity: Mapped[str] = mapped_column(String(16), default="medium", nullable=False)
    exercises_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    __table_args__ = (
        CheckConstraint("duration_minutes >= 1 AND duration_minutes <= 600", name="ck_workout_duration"),
        CheckConstraint("intensity IN ('low', 'medium', 'high')", name="ck_workout_intensity"),
        Index("ix_workout_logs_owner_date", "owner_user_id", "workout_date"),
    )


class HealthCheckin(Base):
    __tablename__ = "health_checkins"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    checkin_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    energy_level: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    mood: Mapped[str] = mapped_column(String(24), default="good", nullable=False)
    sleep_hours: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    water_liters: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        UniqueConstraint("owner_user_id", "checkin_date", name="uq_health_checkin_owner_date"),
        CheckConstraint("energy_level >= 1 AND energy_level <= 5", name="ck_checkin_energy"),
        CheckConstraint("mood IN ('great', 'good', 'okay', 'low', 'stressed')", name="ck_checkin_mood"),
    )

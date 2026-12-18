"""SQLAlchemy 2.0 ORM models for the Journey & Reality Engine."""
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
    false,
    func,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base

JOURNEY_STATUSES = ("active", "paused", "completed", "archived")
METRIC_TYPES = ("binary", "numeric", "duration")
PLANNED_TIME_BLOCKS = ("morning", "afternoon", "evening", "anytime")
EXECUTED_TIME_BLOCKS = ("morning", "afternoon", "evening")
DAY_PLAN_STATUSES = ("open", "finalized")
EXECUTION_OUTCOMES = ("pending", "completed", "partial", "missed", "skipped", "rescheduled")


class Journey(Base):
    __tablename__ = "journeys"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(
        String(60), default="General", server_default="General", nullable=False
    )
    color: Mapped[str] = mapped_column(
        String(32), default="lavender", server_default="lavender", nullable=False
    )
    icon: Mapped[str] = mapped_column(
        String(40), default="compass", server_default="compass", nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(24), default="active", server_default="active", nullable=False, index=True
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    original_target_end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    target_end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    target_active_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    auto_extend_on_pause: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=true(), nullable=False
    )
    goal_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("goals.id", ondelete="SET NULL"), nullable=True, index=True
    )
    archived_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    pause_periods: Mapped[List["JourneyPausePeriod"]] = relationship(
        "JourneyPausePeriod",
        back_populates="journey",
        cascade="all, delete-orphan",
        order_by="JourneyPausePeriod.paused_on_date, JourneyPausePeriod.id",
    )
    templates: Mapped[List["JourneyCommitmentTemplate"]] = relationship(
        "JourneyCommitmentTemplate",
        back_populates="journey",
        cascade="all, delete-orphan",
        order_by="JourneyCommitmentTemplate.sort_order, JourneyCommitmentTemplate.id",
    )
    day_plans: Mapped[List["JourneyDayPlan"]] = relationship(
        "JourneyDayPlan",
        back_populates="journey",
        cascade="all, delete-orphan",
        order_by="JourneyDayPlan.plan_date, JourneyDayPlan.id",
    )

    __table_args__ = (
        CheckConstraint(
            "status IN ('active', 'paused', 'completed', 'archived')",
            name="ck_journeys_status",
        ),
        CheckConstraint(
            "target_active_days IS NULL OR target_active_days >= 1",
            name="ck_journeys_target_active_days",
        ),
        Index("ix_journeys_owner_status", "owner_user_id", "status"),
    )


class JourneyPausePeriod(Base):
    __tablename__ = "journey_pause_periods"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    journey_id: Mapped[int] = mapped_column(
        ForeignKey("journeys.id", ondelete="CASCADE"), nullable=False
    )
    paused_on_date: Mapped[date] = mapped_column(Date, nullable=False)
    resumed_on_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    reason: Mapped[Optional[str]] = mapped_column(String(240), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    journey: Mapped["Journey"] = relationship("Journey", back_populates="pause_periods")

    __table_args__ = (
        CheckConstraint(
            "resumed_on_date IS NULL OR resumed_on_date >= paused_on_date",
            name="ck_jpp_resume_after_pause",
        ),
        Index("ix_journey_pause_periods_journey_date", "journey_id", "paused_on_date"),
    )


class JourneyCommitmentTemplate(Base):
    __tablename__ = "journey_commitment_templates"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    journey_id: Mapped[int] = mapped_column(
        ForeignKey("journeys.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    category: Mapped[str] = mapped_column(
        String(60), default="General", server_default="General", nullable=False
    )
    metric_type: Mapped[str] = mapped_column(
        String(24), default="binary", server_default="binary", nullable=False
    )
    target_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    unit: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    planned_duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    planned_time_block: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    recurrence_days: Mapped[str] = mapped_column(
        String(32), default="1,2,3,4,5,6,7", server_default="1,2,3,4,5,6,7", nullable=False
    )
    weight: Mapped[float] = mapped_column(
        Float, default=1.0, server_default="1.0", nullable=False
    )
    sort_order: Mapped[int] = mapped_column(
        Integer, default=0, server_default="0", nullable=False
    )
    active: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=true(), nullable=False
    )
    effective_from_date: Mapped[date] = mapped_column(Date, nullable=False)
    retired_on_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    journey: Mapped["Journey"] = relationship("Journey", back_populates="templates")

    __table_args__ = (
        CheckConstraint(
            "metric_type IN ('binary', 'numeric', 'duration')",
            name="ck_jct_metric_type",
        ),
        CheckConstraint("target_value IS NULL OR target_value > 0", name="ck_jct_target_value"),
        CheckConstraint(
            "planned_duration_minutes IS NULL OR planned_duration_minutes > 0",
            name="ck_jct_planned_duration",
        ),
        CheckConstraint(
            "planned_time_block IS NULL OR planned_time_block IN ('morning', 'afternoon', 'evening', 'anytime')",
            name="ck_jct_planned_time_block",
        ),
        CheckConstraint("weight > 0", name="ck_jct_weight"),
        Index("ix_jct_journey_active", "journey_id", "active"),
    )


class JourneyDayPlan(Base):
    __tablename__ = "journey_day_plans"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    journey_id: Mapped[int] = mapped_column(
        ForeignKey("journeys.id", ondelete="CASCADE"), nullable=False
    )
    plan_date: Mapped[date] = mapped_column(Date, nullable=False)
    active_day_number: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), default="open", server_default="open", nullable=False
    )
    biggest_win: Mapped[Optional[str]] = mapped_column(String(240), nullable=True)
    quick_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    materialized_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    finalized_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    journey: Mapped["Journey"] = relationship("Journey", back_populates="day_plans")
    commitments: Mapped[List["JourneyDailyCommitment"]] = relationship(
        "JourneyDailyCommitment",
        back_populates="day_plan",
        cascade="all, delete-orphan",
        order_by="JourneyDailyCommitment.sort_order, JourneyDailyCommitment.id",
    )

    __table_args__ = (
        CheckConstraint("active_day_number >= 1", name="ck_jdp_active_day_number"),
        CheckConstraint("status IN ('open', 'finalized')", name="ck_jdp_status"),
        UniqueConstraint("journey_id", "plan_date", name="uq_journey_day_plans_journey_date"),
        Index("ix_jdp_journey_date", "journey_id", "plan_date"),
    )


class JourneyDailyCommitment(Base):
    __tablename__ = "journey_daily_commitments"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    day_plan_id: Mapped[int] = mapped_column(
        ForeignKey("journey_day_plans.id", ondelete="CASCADE"), nullable=False, index=True
    )
    journey_id: Mapped[int] = mapped_column(
        ForeignKey("journeys.id", ondelete="CASCADE"), nullable=False
    )
    plan_date: Mapped[date] = mapped_column(Date, nullable=False)
    template_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("journey_commitment_templates.id", ondelete="SET NULL"), nullable=True, index=True
    )

    # Immutable snapshotted planned fields
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    category: Mapped[str] = mapped_column(
        String(60), default="General", server_default="General", nullable=False
    )
    metric_type: Mapped[str] = mapped_column(
        String(24), default="binary", server_default="binary", nullable=False
    )
    planned_target_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    planned_unit: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    planned_duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    planned_time_block: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    weight: Mapped[float] = mapped_column(
        Float, default=1.0, server_default="1.0", nullable=False
    )
    sort_order: Mapped[int] = mapped_column(
        Integer, default=0, server_default="0", nullable=False
    )

    # Reschedule lineage
    is_rescheduled_out: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false(), nullable=False
    )
    rescheduled_to_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    rescheduled_from_commitment_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("journey_daily_commitments.id", ondelete="SET NULL"), nullable=True, index=True
    )
    origin_plan_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    reschedule_reason: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    day_plan: Mapped["JourneyDayPlan"] = relationship(
        "JourneyDayPlan", back_populates="commitments"
    )
    execution_log: Mapped[Optional["JourneyExecutionLog"]] = relationship(
        "JourneyExecutionLog",
        back_populates="daily_commitment",
        uselist=False,
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        CheckConstraint(
            "metric_type IN ('binary', 'numeric', 'duration')",
            name="ck_jdc_metric_type",
        ),
        CheckConstraint(
            "planned_target_value IS NULL OR planned_target_value > 0",
            name="ck_jdc_planned_target_value",
        ),
        CheckConstraint(
            "planned_duration_minutes IS NULL OR planned_duration_minutes > 0",
            name="ck_jdc_planned_duration",
        ),
        CheckConstraint(
            "planned_time_block IS NULL OR planned_time_block IN ('morning', 'afternoon', 'evening', 'anytime')",
            name="ck_jdc_planned_time_block",
        ),
        CheckConstraint("weight > 0", name="ck_jdc_weight"),
        Index("ix_jdc_journey_plan_date", "journey_id", "plan_date"),
    )


class JourneyExecutionLog(Base):
    __tablename__ = "journey_execution_logs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    daily_commitment_id: Mapped[int] = mapped_column(
        ForeignKey("journey_daily_commitments.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    outcome: Mapped[str] = mapped_column(
        String(24), default="pending", server_default="pending", nullable=False
    )
    actual_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    actual_duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    executed_time_block: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    blocker_tag: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    logged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    daily_commitment: Mapped["JourneyDailyCommitment"] = relationship(
        "JourneyDailyCommitment", back_populates="execution_log"
    )

    __table_args__ = (
        CheckConstraint(
            "outcome IN ('pending', 'completed', 'partial', 'missed', 'skipped', 'rescheduled')",
            name="ck_jel_outcome",
        ),
        CheckConstraint("actual_value IS NULL OR actual_value >= 0", name="ck_jel_actual_value"),
        CheckConstraint(
            "actual_duration_minutes IS NULL OR actual_duration_minutes >= 0",
            name="ck_jel_actual_duration",
        ),
        CheckConstraint(
            "executed_time_block IS NULL OR executed_time_block IN ('morning', 'afternoon', 'evening')",
            name="ck_jel_executed_time_block",
        ),
        UniqueConstraint("daily_commitment_id", name="uq_journey_exec_logs_commitment"),
    )

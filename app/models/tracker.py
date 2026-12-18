from datetime import date, datetime
from typing import Optional, List
from sqlalchemy import String, Text, Date, Float, Boolean, DateTime, ForeignKey, Index, Integer, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Tracker(Base):
    __tablename__ = "trackers"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(80), default="Health", nullable=False)
    unit: Mapped[str] = mapped_column(String(60), default="count", nullable=False)
    target_value: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    step_value: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    icon: Mapped[str] = mapped_column(String(40), default="droplets", nullable=False)
    color: Mapped[str] = mapped_column(String(32), default="#7C3AED", nullable=False)
    archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    logs: Mapped[List["TrackerLog"]] = relationship(
        "TrackerLog", back_populates="tracker", cascade="all, delete-orphan"
    )


class TrackerLog(Base):
    __tablename__ = "tracker_logs"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    tracker_id: Mapped[int] = mapped_column(
        ForeignKey("trackers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    logged_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    value: Mapped[float] = mapped_column(Float, nullable=False)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    tracker: Mapped["Tracker"] = relationship("Tracker", back_populates="logs")

    __table_args__ = (
        Index("ix_tracker_logs_tracker_date", "tracker_id", "logged_date"),
    )

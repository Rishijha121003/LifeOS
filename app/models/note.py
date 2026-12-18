from datetime import date, datetime
from typing import Optional, List
from sqlalchemy import String, Text, Integer, Float, Boolean, Date, DateTime, ForeignKey, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class StickyNote(Base):
    __tablename__ = "sticky_notes"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(255), default="", nullable=False)
    content: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    color: Mapped[str] = mapped_column(String(20), default="yellow", nullable=False)
    pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    pos_x: Mapped[int] = mapped_column(Integer, default=24, nullable=False)
    pos_y: Mapped[int] = mapped_column(Integer, default=24, nullable=False)
    width: Mapped[int] = mapped_column(Integer, default=244, nullable=False)
    height: Mapped[int] = mapped_column(Integer, default=248, nullable=False)
    z_index: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    rotation: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    planned_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True, index=True)
    category: Mapped[Optional[str]] = mapped_column(String(60), nullable=True, index=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    checklist_items: Mapped[List["NoteChecklistItem"]] = relationship(
        "NoteChecklistItem",
        back_populates="note",
        cascade="all, delete-orphan",
        order_by="NoteChecklistItem.order_index, NoteChecklistItem.id",
    )


class NoteChecklistItem(Base):
    __tablename__ = "note_checklist_items"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    note_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("sticky_notes.id", ondelete="CASCADE"), nullable=False, index=True
    )
    text: Mapped[str] = mapped_column(String(500), nullable=False)
    checked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    order_index: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    converted_task_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    note: Mapped["StickyNote"] = relationship("StickyNote", back_populates="checklist_items")

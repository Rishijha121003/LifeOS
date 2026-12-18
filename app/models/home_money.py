"""Home & Money ORM models: accounts, transactions, budgets, savings goals, meals, groceries."""
from datetime import date, datetime
from typing import Optional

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
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class MoneyAccount(Base):
    __tablename__ = "money_accounts"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    account_type: Mapped[str] = mapped_column(String(24), default="bank", nullable=False)
    balance: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    currency: Mapped[str] = mapped_column(String(8), default="INR", nullable=False)
    archived: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        CheckConstraint("account_type IN ('cash', 'bank', 'upi')", name="ck_money_account_type"),
    )


class MoneyTransaction(Base):
    __tablename__ = "money_transactions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    account_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("money_accounts.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    tx_type: Mapped[str] = mapped_column(String(16), nullable=False)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    category: Mapped[str] = mapped_column(String(60), default="General", nullable=False)
    description: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    tx_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    __table_args__ = (
        CheckConstraint("tx_type IN ('expense', 'income')", name="ck_money_tx_type"),
        CheckConstraint("amount > 0", name="ck_money_tx_amount"),
        Index("ix_money_tx_owner_date", "owner_user_id", "tx_date"),
    )


class MoneyBudget(Base):
    __tablename__ = "money_budgets"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(String(60), nullable=False)
    month_key: Mapped[str] = mapped_column(String(7), nullable=False, index=True)
    limit_amount: Mapped[float] = mapped_column(Float, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        UniqueConstraint("owner_user_id", "category", "month_key", name="uq_money_budget_owner_cat_month"),
        CheckConstraint("limit_amount > 0", name="ck_money_budget_limit"),
    )


class SavingsGoal(Base):
    __tablename__ = "savings_goals"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    target_amount: Mapped[float] = mapped_column(Float, nullable=False)
    current_amount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    target_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="active", nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        CheckConstraint("target_amount > 0", name="ck_savings_target"),
        CheckConstraint("current_amount >= 0", name="ck_savings_current"),
        CheckConstraint("status IN ('active', 'completed', 'archived')", name="ck_savings_status"),
    )


class MealPlan(Base):
    __tablename__ = "meal_plans"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    meal_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    meal_slot: Mapped[str] = mapped_column(String(24), default="lunch", nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    ingredients_json: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

    __table_args__ = (
        CheckConstraint("meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')", name="ck_meal_slot"),
        Index("ix_meal_plans_owner_date", "owner_user_id", "meal_date"),
    )


class GroceryItem(Base):
    __tablename__ = "grocery_items"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(60), default="Pantry", nullable=False)
    quantity: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    checked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    source_meal_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("meal_plans.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

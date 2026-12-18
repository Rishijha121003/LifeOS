"""v1.1 Hybrid LifeOS modules: Day tools, Health, Home & Money, Notebook & Vision Board

Revision ID: b2e11_v1_1_hybrid_lifeos_modules
Revises: a1d10_v1_0_database_hardening
Create Date: 2026-12-17 23:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b2e11_v1_1_hybrid_lifeos_modules"
down_revision: Union[str, Sequence[str], None] = "a1d10_v1_0_database_hardening"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


NEW_TABLES = [
    "vision_board_items",
    "notebook_entries",
    "grocery_items",
    "meal_plans",
    "savings_goals",
    "money_budgets",
    "money_transactions",
    "money_accounts",
    "health_checkins",
    "workout_logs",
    "health_routine_logs",
    "health_routines",
    "reminders",
    "focus_sessions",
]


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "focus_sessions" not in existing:
        op.create_table(
            "focus_sessions",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("task_id", sa.Integer(), nullable=True),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("duration_minutes", sa.Integer(), nullable=False, server_default="25"),
            sa.Column("elapsed_seconds", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("status", sa.String(length=24), nullable=False, server_default="running"),
            sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.ForeignKeyConstraint(["task_id"], ["tasks.id"], ondelete="SET NULL"),
            sa.CheckConstraint("duration_minutes >= 1 AND duration_minutes <= 240", name="ck_focus_duration"),
            sa.CheckConstraint("elapsed_seconds >= 0", name="ck_focus_elapsed"),
            sa.CheckConstraint("status IN ('running', 'paused', 'completed', 'cancelled')", name="ck_focus_status"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_focus_sessions_owner_user_id", "focus_sessions", ["owner_user_id"])
        op.create_index("ix_focus_sessions_task_id", "focus_sessions", ["task_id"])
        op.create_index("ix_focus_sessions_status", "focus_sessions", ["status"])
        op.create_index("ix_focus_sessions_owner_status", "focus_sessions", ["owner_user_id", "status"])

    if "reminders" not in existing:
        op.create_table(
            "reminders",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("linked_task_id", sa.Integer(), nullable=True),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("remind_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("status", sa.String(length=24), nullable=False, server_default="pending"),
            sa.Column("snoozed_until", sa.DateTime(timezone=True), nullable=True),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.ForeignKeyConstraint(["linked_task_id"], ["tasks.id"], ondelete="SET NULL"),
            sa.CheckConstraint("status IN ('pending', 'snoozed', 'completed', 'dismissed')", name="ck_reminder_status"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_reminders_owner_user_id", "reminders", ["owner_user_id"])
        op.create_index("ix_reminders_linked_task_id", "reminders", ["linked_task_id"])
        op.create_index("ix_reminders_remind_at", "reminders", ["remind_at"])
        op.create_index("ix_reminders_status", "reminders", ["status"])
        op.create_index("ix_reminders_owner_status_at", "reminders", ["owner_user_id", "status", "remind_at"])

    if "health_routines" not in existing:
        op.create_table(
            "health_routines",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("title", sa.String(length=160), nullable=False),
            sa.Column("routine_type", sa.String(length=24), nullable=False, server_default="morning"),
            sa.Column("items_json", sa.Text(), nullable=False, server_default="[]"),
            sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.CheckConstraint("routine_type IN ('morning', 'evening', 'custom')", name="ck_hr_type"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_health_routines_owner_user_id", "health_routines", ["owner_user_id"])
        op.create_index("ix_health_routines_routine_type", "health_routines", ["routine_type"])
        op.create_index("ix_health_routines_archived", "health_routines", ["archived"])

    if "health_routine_logs" not in existing:
        op.create_table(
            "health_routine_logs",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("routine_id", sa.Integer(), nullable=False),
            sa.Column("log_date", sa.Date(), nullable=False),
            sa.Column("completed_items_json", sa.Text(), nullable=False, server_default="[]"),
            sa.Column("completed", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["routine_id"], ["health_routines.id"], ondelete="CASCADE"),
            sa.UniqueConstraint("routine_id", "log_date", name="uq_health_routine_date"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_health_routine_logs_routine_id", "health_routine_logs", ["routine_id"])
        op.create_index("ix_health_routine_logs_log_date", "health_routine_logs", ["log_date"])

    if "workout_logs" not in existing:
        op.create_table(
            "workout_logs",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("workout_date", sa.Date(), nullable=False),
            sa.Column("title", sa.String(length=160), nullable=False),
            sa.Column("workout_type", sa.String(length=32), nullable=False, server_default="strength"),
            sa.Column("duration_minutes", sa.Integer(), nullable=False, server_default="30"),
            sa.Column("intensity", sa.String(length=16), nullable=False, server_default="medium"),
            sa.Column("exercises_json", sa.Text(), nullable=False, server_default="[]"),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.CheckConstraint("duration_minutes >= 1 AND duration_minutes <= 600", name="ck_workout_duration"),
            sa.CheckConstraint("intensity IN ('low', 'medium', 'high')", name="ck_workout_intensity"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_workout_logs_owner_user_id", "workout_logs", ["owner_user_id"])
        op.create_index("ix_workout_logs_workout_date", "workout_logs", ["workout_date"])
        op.create_index("ix_workout_logs_owner_date", "workout_logs", ["owner_user_id", "workout_date"])

    if "health_checkins" not in existing:
        op.create_table(
            "health_checkins",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("checkin_date", sa.Date(), nullable=False),
            sa.Column("energy_level", sa.Integer(), nullable=False, server_default="3"),
            sa.Column("mood", sa.String(length=24), nullable=False, server_default="good"),
            sa.Column("sleep_hours", sa.Float(), nullable=True),
            sa.Column("water_liters", sa.Float(), nullable=True),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.UniqueConstraint("owner_user_id", "checkin_date", name="uq_health_checkin_owner_date"),
            sa.CheckConstraint("energy_level >= 1 AND energy_level <= 5", name="ck_checkin_energy"),
            sa.CheckConstraint("mood IN ('great', 'good', 'okay', 'low', 'stressed')", name="ck_checkin_mood"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_health_checkins_owner_user_id", "health_checkins", ["owner_user_id"])
        op.create_index("ix_health_checkins_checkin_date", "health_checkins", ["checkin_date"])

    if "money_accounts" not in existing:
        op.create_table(
            "money_accounts",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("name", sa.String(length=120), nullable=False),
            sa.Column("account_type", sa.String(length=24), nullable=False, server_default="bank"),
            sa.Column("balance", sa.Float(), nullable=False, server_default="0.0"),
            sa.Column("currency", sa.String(length=8), nullable=False, server_default="INR"),
            sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.CheckConstraint("account_type IN ('cash', 'bank', 'upi')", name="ck_money_account_type"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_money_accounts_owner_user_id", "money_accounts", ["owner_user_id"])
        op.create_index("ix_money_accounts_archived", "money_accounts", ["archived"])

    if "money_transactions" not in existing:
        op.create_table(
            "money_transactions",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("account_id", sa.Integer(), nullable=False),
            sa.Column("tx_type", sa.String(length=16), nullable=False),
            sa.Column("amount", sa.Float(), nullable=False),
            sa.Column("category", sa.String(length=60), nullable=False, server_default="General"),
            sa.Column("description", sa.String(length=255), nullable=True),
            sa.Column("tx_date", sa.Date(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.ForeignKeyConstraint(["account_id"], ["money_accounts.id"], ondelete="RESTRICT"),
            sa.CheckConstraint("tx_type IN ('expense', 'income')", name="ck_money_tx_type"),
            sa.CheckConstraint("amount > 0", name="ck_money_tx_amount"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_money_transactions_owner_user_id", "money_transactions", ["owner_user_id"])
        op.create_index("ix_money_transactions_account_id", "money_transactions", ["account_id"])
        op.create_index("ix_money_transactions_tx_date", "money_transactions", ["tx_date"])
        op.create_index("ix_money_tx_owner_date", "money_transactions", ["owner_user_id", "tx_date"])

    if "money_budgets" not in existing:
        op.create_table(
            "money_budgets",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("category", sa.String(length=60), nullable=False),
            sa.Column("month_key", sa.String(length=7), nullable=False),
            sa.Column("limit_amount", sa.Float(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.UniqueConstraint("owner_user_id", "category", "month_key", name="uq_money_budget_owner_cat_month"),
            sa.CheckConstraint("limit_amount > 0", name="ck_money_budget_limit"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_money_budgets_owner_user_id", "money_budgets", ["owner_user_id"])
        op.create_index("ix_money_budgets_month_key", "money_budgets", ["month_key"])

    if "savings_goals" not in existing:
        op.create_table(
            "savings_goals",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("title", sa.String(length=160), nullable=False),
            sa.Column("target_amount", sa.Float(), nullable=False),
            sa.Column("current_amount", sa.Float(), nullable=False, server_default="0.0"),
            sa.Column("target_date", sa.Date(), nullable=True),
            sa.Column("status", sa.String(length=24), nullable=False, server_default="active"),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.CheckConstraint("target_amount > 0", name="ck_savings_target"),
            sa.CheckConstraint("current_amount >= 0", name="ck_savings_current"),
            sa.CheckConstraint("status IN ('active', 'completed', 'archived')", name="ck_savings_status"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_savings_goals_owner_user_id", "savings_goals", ["owner_user_id"])
        op.create_index("ix_savings_goals_status", "savings_goals", ["status"])

    if "meal_plans" not in existing:
        op.create_table(
            "meal_plans",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("meal_date", sa.Date(), nullable=False),
            sa.Column("meal_slot", sa.String(length=24), nullable=False, server_default="lunch"),
            sa.Column("title", sa.String(length=160), nullable=False),
            sa.Column("ingredients_json", sa.Text(), nullable=False, server_default="[]"),
            sa.Column("notes", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.CheckConstraint("meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')", name="ck_meal_slot"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_meal_plans_owner_user_id", "meal_plans", ["owner_user_id"])
        op.create_index("ix_meal_plans_meal_date", "meal_plans", ["meal_date"])
        op.create_index("ix_meal_plans_owner_date", "meal_plans", ["owner_user_id", "meal_date"])

    if "grocery_items" not in existing:
        op.create_table(
            "grocery_items",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("name", sa.String(length=160), nullable=False),
            sa.Column("category", sa.String(length=60), nullable=False, server_default="Pantry"),
            sa.Column("quantity", sa.String(length=40), nullable=True),
            sa.Column("checked", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("source_meal_id", sa.Integer(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.ForeignKeyConstraint(["source_meal_id"], ["meal_plans.id"], ondelete="SET NULL"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_grocery_items_owner_user_id", "grocery_items", ["owner_user_id"])
        op.create_index("ix_grocery_items_checked", "grocery_items", ["checked"])
        op.create_index("ix_grocery_items_source_meal_id", "grocery_items", ["source_meal_id"])

    if "notebook_entries" not in existing:
        op.create_table(
            "notebook_entries",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("title", sa.String(length=200), nullable=False),
            sa.Column("content", sa.Text(), nullable=False, server_default=""),
            sa.Column("entry_type", sa.String(length=24), nullable=False, server_default="note"),
            sa.Column("folder", sa.String(length=60), nullable=False, server_default="General"),
            sa.Column("tags_json", sa.Text(), nullable=False, server_default="[]"),
            sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("archived", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.CheckConstraint("entry_type IN ('note', 'idea', 'journal')", name="ck_notebook_entry_type"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_notebook_entries_owner_user_id", "notebook_entries", ["owner_user_id"])
        op.create_index("ix_notebook_entries_entry_type", "notebook_entries", ["entry_type"])
        op.create_index("ix_notebook_entries_pinned", "notebook_entries", ["pinned"])
        op.create_index("ix_notebook_entries_archived", "notebook_entries", ["archived"])
        op.create_index("ix_notebook_owner_archived", "notebook_entries", ["owner_user_id", "archived"])

    if "vision_board_items" not in existing:
        op.create_table(
            "vision_board_items",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("owner_user_id", sa.Integer(), nullable=False),
            sa.Column("title", sa.String(length=160), nullable=False),
            sa.Column("caption", sa.Text(), nullable=True),
            sa.Column("category", sa.String(length=60), nullable=False, server_default="Aspiration"),
            sa.Column("image_url", sa.Text(), nullable=True),
            sa.Column("accent_color", sa.String(length=24), nullable=False, server_default="lavender"),
            sa.Column("target_date", sa.Date(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
            sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="RESTRICT"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_vision_board_items_owner_user_id", "vision_board_items", ["owner_user_id"])


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())
    for tbl in NEW_TABLES:
        if tbl in existing:
            op.drop_table(tbl)

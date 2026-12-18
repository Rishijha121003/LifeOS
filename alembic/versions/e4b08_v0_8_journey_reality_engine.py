"""v0.8 Journey & Reality Engine + User Authentication schema

Revision ID: e4b08_v0_8_journey_reality_engine
Revises: d3a07_v0_7_trackers
Create Date: 2026-12-08 17:41:00.000000

"""
from typing import Sequence, Tuple, Union

from alembic import op
import sqlalchemy as sa

from app.db.migration_helpers import (
    cleanup_revision_markers,
    ensure_ownership_marker_table,
    record_table_ownership,
    was_table_created_by_migration,
)

# revision identifiers, used by Alembic.
revision: str = "e4b08_v0_8_journey_reality_engine"
down_revision: Union[str, Sequence[str], None] = "d3a07_v0_7_trackers"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_MANAGED_TABLES: Tuple[Tuple[str, Tuple[str, ...]], ...] = (
    ("users", ("ix_users_username", "ix_users_id")),
    (
        "user_auth_tokens",
        ("ix_user_auth_tokens_token_hash", "ix_user_auth_tokens_user_id", "ix_user_auth_tokens_id"),
    ),
    ("journeys", ("ix_journeys_owner_status", "ix_journeys_status", "ix_journeys_owner_user_id", "ix_journeys_id")),
    ("journey_pause_periods", ("ix_journey_pause_periods_journey_date", "ix_journey_pause_periods_id")),
    ("journey_commitment_templates", ("ix_jct_journey_active", "ix_jct_id")),
    ("journey_day_plans", ("ix_jdp_journey_date", "ix_jdp_id")),
    ("journey_daily_commitments", ("ix_jdc_journey_plan_date", "ix_jdc_day_plan_id", "ix_jdc_id")),
    ("journey_execution_logs", ("ix_jel_daily_commitment_id", "ix_jel_id")),
)


def upgrade() -> None:
    bind = op.get_bind()
    ensure_ownership_marker_table(bind)

    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())
    target_names = [name for name, _ in _MANAGED_TABLES]
    unexpected = [name for name in target_names if name in existing_tables]
    if unexpected:
        raise RuntimeError(
            f"Cannot apply {revision}: target table(s) already exist unexpectedly: {', '.join(unexpected)}"
        )

    # 1. users
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("username", sa.String(length=100), nullable=False),
        sa.Column("display_name", sa.String(length=120), nullable=False),
        sa.Column("timezone", sa.String(length=64), server_default="UTC", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("username", name="uq_users_username"),
    )
    op.create_index("ix_users_id", "users", ["id"], unique=False)
    op.create_index("ix_users_username", "users", ["username"], unique=False)
    record_table_ownership(bind, revision, "users", created_by_migration=True)

    # 2. user_auth_tokens
    op.create_table(
        "user_auth_tokens",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("label", sa.String(length=80), server_default="default", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_used_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("token_hash", name="uq_user_auth_tokens_hash"),
    )
    op.create_index("ix_user_auth_tokens_id", "user_auth_tokens", ["id"], unique=False)
    op.create_index("ix_user_auth_tokens_user_id", "user_auth_tokens", ["user_id"], unique=False)
    op.create_index("ix_user_auth_tokens_token_hash", "user_auth_tokens", ["token_hash"], unique=False)
    record_table_ownership(bind, revision, "user_auth_tokens", created_by_migration=True)

    # 3. journeys
    op.create_table(
        "journeys",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("owner_user_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("category", sa.String(length=60), server_default="General", nullable=False),
        sa.Column("color", sa.String(length=32), server_default="lavender", nullable=False),
        sa.Column("icon", sa.String(length=40), server_default="compass", nullable=False),
        sa.Column("status", sa.String(length=24), server_default="active", nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("original_target_end_date", sa.Date(), nullable=True),
        sa.Column("target_end_date", sa.Date(), nullable=True),
        sa.Column("target_active_days", sa.Integer(), nullable=True),
        sa.Column("auto_extend_on_pause", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("goal_id", sa.Integer(), nullable=True),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('active', 'paused', 'completed', 'archived')",
            name="ck_journeys_status",
        ),
        sa.CheckConstraint(
            "target_active_days IS NULL OR target_active_days >= 1",
            name="ck_journeys_target_active_days",
        ),
        sa.ForeignKeyConstraint(["owner_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["goal_id"], ["goals.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_journeys_id", "journeys", ["id"], unique=False)
    op.create_index("ix_journeys_owner_user_id", "journeys", ["owner_user_id"], unique=False)
    op.create_index("ix_journeys_status", "journeys", ["status"], unique=False)
    op.create_index("ix_journeys_owner_status", "journeys", ["owner_user_id", "status"], unique=False)
    record_table_ownership(bind, revision, "journeys", created_by_migration=True)

    # 4. journey_pause_periods
    op.create_table(
        "journey_pause_periods",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("journey_id", sa.Integer(), nullable=False),
        sa.Column("paused_on_date", sa.Date(), nullable=False),
        sa.Column("resumed_on_date", sa.Date(), nullable=True),
        sa.Column("reason", sa.String(length=240), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "resumed_on_date IS NULL OR resumed_on_date >= paused_on_date",
            name="ck_jpp_resume_after_pause",
        ),
        sa.ForeignKeyConstraint(["journey_id"], ["journeys.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_journey_pause_periods_id", "journey_pause_periods", ["id"], unique=False)
    op.create_index(
        "ix_journey_pause_periods_journey_date",
        "journey_pause_periods",
        ["journey_id", "paused_on_date"],
        unique=False,
    )
    record_table_ownership(bind, revision, "journey_pause_periods", created_by_migration=True)

    # 5. journey_commitment_templates
    op.create_table(
        "journey_commitment_templates",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("journey_id", sa.Integer(), nullable=False),
        sa.Column("title", sa.String(length=140), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("category", sa.String(length=60), server_default="General", nullable=False),
        sa.Column("metric_type", sa.String(length=24), server_default="binary", nullable=False),
        sa.Column("target_value", sa.Float(), nullable=True),
        sa.Column("unit", sa.String(length=40), nullable=True),
        sa.Column("planned_duration_minutes", sa.Integer(), nullable=True),
        sa.Column("planned_time_block", sa.String(length=24), nullable=True),
        sa.Column("recurrence_days", sa.String(length=32), server_default="1,2,3,4,5,6,7", nullable=False),
        sa.Column("weight", sa.Float(), server_default="1.0", nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column("active", sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column("effective_from_date", sa.Date(), nullable=False),
        sa.Column("retired_on_date", sa.Date(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "metric_type IN ('binary', 'numeric', 'duration')",
            name="ck_jct_metric_type",
        ),
        sa.CheckConstraint(
            "target_value IS NULL OR target_value > 0",
            name="ck_jct_target_value",
        ),
        sa.CheckConstraint(
            "planned_duration_minutes IS NULL OR planned_duration_minutes > 0",
            name="ck_jct_planned_duration",
        ),
        sa.CheckConstraint(
            "planned_time_block IS NULL OR planned_time_block IN ('morning', 'afternoon', 'evening', 'anytime')",
            name="ck_jct_planned_time_block",
        ),
        sa.CheckConstraint("weight > 0", name="ck_jct_weight"),
        sa.ForeignKeyConstraint(["journey_id"], ["journeys.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_jct_id", "journey_commitment_templates", ["id"], unique=False)
    op.create_index(
        "ix_jct_journey_active", "journey_commitment_templates", ["journey_id", "active"], unique=False
    )
    record_table_ownership(bind, revision, "journey_commitment_templates", created_by_migration=True)

    # 6. journey_day_plans
    op.create_table(
        "journey_day_plans",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("journey_id", sa.Integer(), nullable=False),
        sa.Column("plan_date", sa.Date(), nullable=False),
        sa.Column("active_day_number", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=24), server_default="open", nullable=False),
        sa.Column("biggest_win", sa.String(length=240), nullable=True),
        sa.Column("quick_note", sa.Text(), nullable=True),
        sa.Column(
            "materialized_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("finalized_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("active_day_number >= 1", name="ck_jdp_active_day_number"),
        sa.CheckConstraint("status IN ('open', 'finalized')", name="ck_jdp_status"),
        sa.ForeignKeyConstraint(["journey_id"], ["journeys.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("journey_id", "plan_date", name="uq_journey_day_plans_journey_date"),
    )
    op.create_index("ix_jdp_id", "journey_day_plans", ["id"], unique=False)
    op.create_index("ix_jdp_journey_date", "journey_day_plans", ["journey_id", "plan_date"], unique=False)
    record_table_ownership(bind, revision, "journey_day_plans", created_by_migration=True)

    # 7. journey_daily_commitments
    op.create_table(
        "journey_daily_commitments",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("day_plan_id", sa.Integer(), nullable=False),
        sa.Column("journey_id", sa.Integer(), nullable=False),
        sa.Column("plan_date", sa.Date(), nullable=False),
        sa.Column("template_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=140), nullable=False),
        sa.Column("category", sa.String(length=60), server_default="General", nullable=False),
        sa.Column("metric_type", sa.String(length=24), server_default="binary", nullable=False),
        sa.Column("planned_target_value", sa.Float(), nullable=True),
        sa.Column("planned_unit", sa.String(length=40), nullable=True),
        sa.Column("planned_duration_minutes", sa.Integer(), nullable=True),
        sa.Column("planned_time_block", sa.String(length=24), nullable=True),
        sa.Column("weight", sa.Float(), server_default="1.0", nullable=False),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.Column("is_rescheduled_out", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("rescheduled_to_date", sa.Date(), nullable=True),
        sa.Column("rescheduled_from_commitment_id", sa.Integer(), nullable=True),
        sa.Column("origin_plan_date", sa.Date(), nullable=True),
        sa.Column("reschedule_reason", sa.String(length=160), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "metric_type IN ('binary', 'numeric', 'duration')",
            name="ck_jdc_metric_type",
        ),
        sa.CheckConstraint(
            "planned_target_value IS NULL OR planned_target_value > 0",
            name="ck_jdc_planned_target_value",
        ),
        sa.CheckConstraint(
            "planned_duration_minutes IS NULL OR planned_duration_minutes > 0",
            name="ck_jdc_planned_duration",
        ),
        sa.CheckConstraint(
            "planned_time_block IS NULL OR planned_time_block IN ('morning', 'afternoon', 'evening', 'anytime')",
            name="ck_jdc_planned_time_block",
        ),
        sa.CheckConstraint("weight > 0", name="ck_jdc_weight"),
        sa.ForeignKeyConstraint(["day_plan_id"], ["journey_day_plans.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["journey_id"], ["journeys.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(
            ["template_id"], ["journey_commitment_templates.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["rescheduled_from_commitment_id"],
            ["journey_daily_commitments.id"],
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_jdc_id", "journey_daily_commitments", ["id"], unique=False)
    op.create_index("ix_jdc_day_plan_id", "journey_daily_commitments", ["day_plan_id"], unique=False)
    op.create_index(
        "ix_jdc_journey_plan_date",
        "journey_daily_commitments",
        ["journey_id", "plan_date"],
        unique=False,
    )
    record_table_ownership(bind, revision, "journey_daily_commitments", created_by_migration=True)

    # 8. journey_execution_logs
    op.create_table(
        "journey_execution_logs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("daily_commitment_id", sa.Integer(), nullable=False),
        sa.Column("outcome", sa.String(length=24), server_default="pending", nullable=False),
        sa.Column("actual_value", sa.Float(), nullable=True),
        sa.Column("actual_duration_minutes", sa.Integer(), nullable=True),
        sa.Column("executed_time_block", sa.String(length=24), nullable=True),
        sa.Column("blocker_tag", sa.String(length=60), nullable=True),
        sa.Column("note", sa.Text(), nullable=True),
        sa.Column(
            "logged_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.CheckConstraint(
            "outcome IN ('pending', 'completed', 'partial', 'missed', 'skipped', 'rescheduled')",
            name="ck_jel_outcome",
        ),
        sa.CheckConstraint(
            "actual_value IS NULL OR actual_value >= 0",
            name="ck_jel_actual_value",
        ),
        sa.CheckConstraint(
            "actual_duration_minutes IS NULL OR actual_duration_minutes >= 0",
            name="ck_jel_actual_duration",
        ),
        sa.CheckConstraint(
            "executed_time_block IS NULL OR executed_time_block IN ('morning', 'afternoon', 'evening')",
            name="ck_jel_executed_time_block",
        ),
        sa.ForeignKeyConstraint(
            ["daily_commitment_id"], ["journey_daily_commitments.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("daily_commitment_id", name="uq_journey_exec_logs_commitment"),
    )
    op.create_index("ix_jel_id", "journey_execution_logs", ["id"], unique=False)
    op.create_index(
        "ix_jel_daily_commitment_id",
        "journey_execution_logs",
        ["daily_commitment_id"],
        unique=False,
    )
    record_table_ownership(bind, revision, "journey_execution_logs", created_by_migration=True)


def downgrade() -> None:
    bind = op.get_bind()

    for table_name, indexes in reversed(_MANAGED_TABLES):
        inspector = sa.inspect(bind)
        if table_name in set(inspector.get_table_names()) and was_table_created_by_migration(
            bind, revision, table_name
        ):
            existing_idx = {idx["name"] for idx in inspector.get_indexes(table_name)}
            for idx_name in indexes:
                if idx_name in existing_idx:
                    op.drop_index(idx_name, table_name=table_name)
            op.drop_table(table_name)

    cleanup_revision_markers(bind, revision)

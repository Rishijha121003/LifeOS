"""v1.0 database hardening: restrict journey owner delete and add missing FK/query indexes

Revision ID: a1d10_v1_0_database_hardening
Revises: f9c09_v0_9_data_security_ownership
Create Date: 2026-12-17 23:10:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a1d10_v1_0_database_hardening"
down_revision: Union[str, Sequence[str], None] = "f9c09_v0_9_data_security_ownership"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


INDEXES = [
    ("ix_journeys_goal_id", "journeys", ["goal_id"]),
    (
        "ix_journey_daily_commitments_template_id",
        "journey_daily_commitments",
        ["template_id"],
    ),
    (
        "ix_journey_daily_commitments_rescheduled_from_commitment_id",
        "journey_daily_commitments",
        ["rescheduled_from_commitment_id"],
    ),
    ("ix_tasks_owner_due_date", "tasks", ["owner_user_id", "due_date"]),
    ("ix_tasks_owner_completed", "tasks", ["owner_user_id", "completed"]),
    ("ix_tracker_logs_tracker_date", "tracker_logs", ["tracker_id", "logged_date"]),
]


def _replace_journey_owner_fk(ondelete: str) -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "journeys" not in set(inspector.get_table_names()):
        return

    naming = {"fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s"}
    fk_names = [
        fk.get("name") or "fk_journeys_owner_user_id_users"
        for fk in inspector.get_foreign_keys("journeys")
        if fk.get("constrained_columns") == ["owner_user_id"]
    ]

    with op.batch_alter_table(
        "journeys", recreate="always", naming_convention=naming
    ) as batch_op:
        for fk_name in dict.fromkeys(fk_names):
            batch_op.drop_constraint(fk_name, type_="foreignkey")
        batch_op.create_foreign_key(
            "fk_journeys_owner_user_id_users",
            "users",
            ["owner_user_id"],
            ["id"],
            ondelete=ondelete,
        )


def upgrade() -> None:
    _replace_journey_owner_fk(ondelete="RESTRICT")

    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    for idx_name, table_name, columns in INDEXES:
        if table_name not in existing_tables:
            continue
        existing_indexes = {idx["name"] for idx in inspector.get_indexes(table_name)}
        if idx_name not in existing_indexes:
            op.create_index(idx_name, table_name, columns, unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    for idx_name, table_name, _ in reversed(INDEXES):
        if table_name not in existing_tables:
            continue
        existing_indexes = {idx["name"] for idx in inspector.get_indexes(table_name)}
        if idx_name in existing_indexes:
            op.drop_index(idx_name, table_name=table_name)

    _replace_journey_owner_fk(ondelete="CASCADE")

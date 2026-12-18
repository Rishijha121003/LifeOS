"""v0.9 data security: add owner_user_id ownership, composite uniques, and user deactivation

Revision ID: f9c09_v0_9_data_security_ownership
Revises: e4b08_v0_8_journey_reality_engine
Create Date: 2026-12-15 22:45:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "f9c09_v0_9_data_security_ownership"
down_revision: Union[str, Sequence[str], None] = "e4b08_v0_8_journey_reality_engine"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

LEGACY_ROOT_TABLES = (
    "tasks",
    "habits",
    "goals",
    "daily_reviews",
    "sticky_notes",
    "trackers",
    "settings",
)


USER_DATA_TABLES = (
    "tasks",
    "habits",
    "goals",
    "daily_reviews",
    "sticky_notes",
    "trackers",
)


def _resolve_primary_owner_id(conn: sa.Connection) -> int | None:
    """
    Deterministically resolve the single local owner for backfilling legacy rows.
    Aborts migration if multiple users exist while unowned legacy rows are present.
    On a fresh DB (0 users and 0 user-data rows), clears any unowned default seed
    row in `settings` so no unexpected user is created during fresh schema setup.
    """
    users = conn.execute(sa.text("SELECT id, username FROM users ORDER BY id ASC")).fetchall()
    user_data_rows = sum(
        conn.execute(sa.text(f'SELECT COUNT(*) FROM "{tbl}"')).scalar_one()
        for tbl in USER_DATA_TABLES
    )
    settings_rows = conn.execute(sa.text('SELECT COUNT(*) FROM "settings"')).scalar_one()

    if len(users) == 0:
        if user_data_rows == 0:
            if settings_rows > 0:
                conn.execute(sa.text('DELETE FROM "settings"'))
            return None
        conn.execute(
            sa.text(
                "INSERT INTO users (username, display_name, timezone, is_active) "
                "VALUES (:username, :display_name, :timezone, :is_active)"
            ),
            {
                "username": "local_owner",
                "display_name": "Local Owner",
                "timezone": "UTC",
                "is_active": True,
            },
        )
        row = conn.execute(
            sa.text("SELECT id FROM users WHERE username = 'local_owner'")
        ).fetchone()
        return int(row[0])

    if len(users) == 1:
        return int(users[0][0])

    if user_data_rows + settings_rows == 0:
        return None

    raise RuntimeError(
        "Ambiguous legacy ownership: multiple users exist in database while legacy tables "
        "contain unowned rows. Migration aborted to avoid arbitrary ownership assignment."
    )


def _drop_single_column_uniques(inspector: sa.Inspector, table: str, col: str) -> None:
    """Drop existing single-column unique constraints/indexes on `(table, col)` safely."""
    uniques_to_drop = [
        uq["name"]
        for uq in inspector.get_unique_constraints(table)
        if uq.get("column_names") == [col] and uq.get("name")
    ]
    indexes_to_drop = [
        idx["name"]
        for idx in inspector.get_indexes(table)
        if idx.get("unique") and idx.get("column_names") == [col] and idx.get("name")
    ]
    if not uniques_to_drop and not indexes_to_drop:
        return
    with op.batch_alter_table(table) as batch_op:
        for uq_name in uniques_to_drop:
            batch_op.drop_constraint(uq_name, type_="unique")
        for idx_name in indexes_to_drop:
            batch_op.drop_index(idx_name)


def upgrade() -> None:
    conn = op.get_bind()
    inspector = sa.inspect(conn)

    # 1. Add deactivated_at to users
    user_cols = {c["name"] for c in inspector.get_columns("users")}
    if "deactivated_at" not in user_cols:
        with op.batch_alter_table("users") as batch_op:
            batch_op.add_column(
                sa.Column("deactivated_at", sa.DateTime(timezone=True), nullable=True)
            )

    # 2. Deterministically resolve owner_user_id for backfill
    owner_id = _resolve_primary_owner_id(conn)

    # 3. Drop legacy single-column uniques on daily_reviews.review_date and settings.key
    _drop_single_column_uniques(inspector, "daily_reviews", "review_date")
    _drop_single_column_uniques(inspector, "settings", "key")

    # 4. Add owner_user_id (nullable -> backfill -> NOT NULL + FK ON DELETE RESTRICT + index)
    for table in LEGACY_ROOT_TABLES:
        cols = {c["name"] for c in inspector.get_columns(table)}
        if "owner_user_id" not in cols:
            with op.batch_alter_table(table) as batch_op:
                batch_op.add_column(sa.Column("owner_user_id", sa.Integer(), nullable=True))

        if owner_id is not None:
            conn.execute(
                sa.text(
                    f'UPDATE "{table}" SET owner_user_id = :uid WHERE owner_user_id IS NULL'
                ),
                {"uid": owner_id},
            )

        with op.batch_alter_table(table) as batch_op:
            batch_op.alter_column("owner_user_id", existing_type=sa.Integer(), nullable=False)
            batch_op.create_foreign_key(
                f"fk_{table}_owner_user_id",
                "users",
                ["owner_user_id"],
                ["id"],
                ondelete="RESTRICT",
            )
            batch_op.create_index(f"ix_{table}_owner_user_id", ["owner_user_id"], unique=False)

    # 5. Add composite user-scoped uniques
    with op.batch_alter_table("daily_reviews") as batch_op:
        batch_op.create_unique_constraint(
            "uq_daily_reviews_owner_date", ["owner_user_id", "review_date"]
        )
    with op.batch_alter_table("settings") as batch_op:
        batch_op.create_unique_constraint(
            "uq_settings_owner_key", ["owner_user_id", "key"]
        )


def downgrade() -> None:
    with op.batch_alter_table("settings") as batch_op:
        batch_op.drop_constraint("uq_settings_owner_key", type_="unique")
    with op.batch_alter_table("daily_reviews") as batch_op:
        batch_op.drop_constraint("uq_daily_reviews_owner_date", type_="unique")

    for table in reversed(LEGACY_ROOT_TABLES):
        with op.batch_alter_table(table) as batch_op:
            batch_op.drop_index(f"ix_{table}_owner_user_id")
            batch_op.drop_constraint(f"fk_{table}_owner_user_id", type_="foreignkey")
            batch_op.drop_column("owner_user_id")

    with op.batch_alter_table("settings") as batch_op:
        batch_op.create_index("ix_settings_key", ["key"], unique=True)
    with op.batch_alter_table("daily_reviews") as batch_op:
        batch_op.create_index("ix_daily_reviews_review_date", ["review_date"], unique=True)

    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("deactivated_at")

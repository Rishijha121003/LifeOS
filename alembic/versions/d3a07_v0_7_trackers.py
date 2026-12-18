"""v0.7 trackers schema adoption with validation and downgrade safety

Revision ID: d3a07_v0_7_trackers
Revises: c2f06_v0_6_sticky_note_category
Create Date: 2026-12-08 17:40:00.000000

"""
from typing import Dict, List, Sequence, Tuple, Union

from alembic import op
import sqlalchemy as sa

from app.db.migration_helpers import (
    cleanup_revision_markers,
    ensure_ownership_marker_table,
    record_table_ownership,
    was_table_created_by_migration,
)

# revision identifiers, used by Alembic.
revision: str = "d3a07_v0_7_trackers"
down_revision: Union[str, Sequence[str], None] = "c2f06_v0_6_sticky_note_category"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TRACKERS_SPEC: List[Tuple[str, str, bool]] = [
    ("id", "integer", False),
    ("name", "string", False),
    ("category", "string", False),
    ("unit", "string", False),
    ("target_value", "float", False),
    ("step_value", "float", False),
    ("icon", "string", False),
    ("color", "string", False),
    ("archived", "boolean", False),
    ("created_at", "datetime", False),
    ("updated_at", "datetime", False),
]

_TRACKER_LOGS_SPEC: List[Tuple[str, str, bool]] = [
    ("id", "integer", False),
    ("tracker_id", "integer", False),
    ("logged_date", "date", False),
    ("value", "float", False),
    ("note", "string", True),
    ("created_at", "datetime", False),
]


def _type_matches(col_type: object, expected_family: str) -> bool:
    type_str = str(col_type).upper()
    if expected_family == "integer":
        return "INT" in type_str
    if expected_family == "string":
        return any(tok in type_str for tok in ("CHAR", "TEXT", "STRING", "CLOB"))
    if expected_family == "float":
        return any(tok in type_str for tok in ("FLOAT", "REAL", "DOUBLE", "NUMERIC", "DECIMAL"))
    if expected_family == "boolean":
        return any(tok in type_str for tok in ("BOOL", "INT"))
    if expected_family == "datetime":
        return any(tok in type_str for tok in ("DATETIME", "TIMESTAMP"))
    if expected_family == "date":
        return "DATE" in type_str and "DATETIME" not in type_str
    return False


def _validate_columns(
    inspector: sa.Inspector,
    table_name: str,
    spec: List[Tuple[str, str, bool]],
) -> List[str]:
    errors: List[str] = []
    cols: Dict[str, dict] = {c["name"]: c for c in inspector.get_columns(table_name)}
    for col_name, family, expected_nullable in spec:
        if col_name not in cols:
            errors.append(f"{table_name}.{col_name} missing")
            continue
        col = cols[col_name]
        if not _type_matches(col["type"], family):
            errors.append(
                f"{table_name}.{col_name} type mismatch (found {col['type']}, expected {family})"
            )
        actual_nullable = bool(col.get("nullable", True))
        if actual_nullable != expected_nullable:
            errors.append(
                f"{table_name}.{col_name} nullability mismatch (found nullable={actual_nullable}, expected {expected_nullable})"
            )

    pk = inspector.get_pk_constraint(table_name) or {}
    constrained_cols = pk.get("constrained_columns") or []
    if constrained_cols != ["id"]:
        errors.append(f"{table_name} PK mismatch (found {constrained_cols}, expected ['id'])")
    return errors


def _validate_existing_tracker_schema(bind: sa.Connection, table_name: str) -> None:
    inspector = sa.inspect(bind)
    if table_name == "trackers":
        errors = _validate_columns(inspector, "trackers", _TRACKERS_SPEC)
    elif table_name == "tracker_logs":
        errors = _validate_columns(inspector, "tracker_logs", _TRACKER_LOGS_SPEC)
        fks = inspector.get_foreign_keys("tracker_logs")
        matching_fk = None
        for fk in fks:
            if (
                fk.get("referred_table") == "trackers"
                and fk.get("constrained_columns") == ["tracker_id"]
                and fk.get("referred_columns") == ["id"]
            ):
                matching_fk = fk
                break
        if matching_fk is None:
            errors.append("tracker_logs missing FK tracker_id -> trackers.id")
        else:
            ondelete = (matching_fk.get("options") or {}).get("ondelete")
            if ondelete and str(ondelete).upper() != "CASCADE":
                errors.append(
                    f"tracker_logs FK ondelete mismatch (found {ondelete}, expected CASCADE)"
                )
    else:
        errors = [f"Unexpected tracker table inspection target: {table_name}"]

    if errors:
        raise RuntimeError(
            f"Pre-existing '{table_name}' schema is incompatible with v0.7 migration: "
            + "; ".join(errors)
        )


def _ensure_index(inspector: sa.Inspector, index_name: str, table_name: str, columns: List[str]) -> None:
    existing = {idx["name"] for idx in inspector.get_indexes(table_name)}
    if index_name not in existing:
        op.create_index(index_name, table_name, columns, unique=False)


def upgrade() -> None:
    bind = op.get_bind()
    ensure_ownership_marker_table(bind)

    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "trackers" not in existing_tables:
        op.create_table(
            "trackers",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("name", sa.String(length=255), nullable=False),
            sa.Column("category", sa.String(length=80), nullable=False),
            sa.Column("unit", sa.String(length=60), nullable=False),
            sa.Column("target_value", sa.Float(), nullable=False),
            sa.Column("step_value", sa.Float(), nullable=False),
            sa.Column("icon", sa.String(length=40), nullable=False),
            sa.Column("color", sa.String(length=32), nullable=False),
            sa.Column("archived", sa.Boolean(), nullable=False),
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
        )
        op.create_index("ix_trackers_id", "trackers", ["id"], unique=False)
        op.create_index("ix_trackers_archived", "trackers", ["archived"], unique=False)
        record_table_ownership(bind, revision, "trackers", created_by_migration=True)
    else:
        _validate_existing_tracker_schema(bind, "trackers")
        inspector = sa.inspect(bind)
        _ensure_index(inspector, "ix_trackers_id", "trackers", ["id"])
        _ensure_index(inspector, "ix_trackers_archived", "trackers", ["archived"])
        record_table_ownership(bind, revision, "trackers", created_by_migration=False)

    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "tracker_logs" not in existing_tables:
        op.create_table(
            "tracker_logs",
            sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
            sa.Column("tracker_id", sa.Integer(), nullable=False),
            sa.Column("logged_date", sa.Date(), nullable=False),
            sa.Column("value", sa.Float(), nullable=False),
            sa.Column("note", sa.Text(), nullable=True),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                server_default=sa.func.now(),
                nullable=False,
            ),
            sa.ForeignKeyConstraint(["tracker_id"], ["trackers.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_tracker_logs_id", "tracker_logs", ["id"], unique=False)
        op.create_index("ix_tracker_logs_tracker_id", "tracker_logs", ["tracker_id"], unique=False)
        op.create_index("ix_tracker_logs_logged_date", "tracker_logs", ["logged_date"], unique=False)
        record_table_ownership(bind, revision, "tracker_logs", created_by_migration=True)
    else:
        _validate_existing_tracker_schema(bind, "tracker_logs")
        inspector = sa.inspect(bind)
        _ensure_index(inspector, "ix_tracker_logs_id", "tracker_logs", ["id"])
        _ensure_index(inspector, "ix_tracker_logs_tracker_id", "tracker_logs", ["tracker_id"])
        _ensure_index(inspector, "ix_tracker_logs_logged_date", "tracker_logs", ["logged_date"])
        record_table_ownership(bind, revision, "tracker_logs", created_by_migration=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "tracker_logs" in existing_tables and was_table_created_by_migration(
        bind, revision, "tracker_logs"
    ):
        existing_idx = {idx["name"] for idx in inspector.get_indexes("tracker_logs")}
        for idx_name in ("ix_tracker_logs_logged_date", "ix_tracker_logs_tracker_id", "ix_tracker_logs_id"):
            if idx_name in existing_idx:
                op.drop_index(idx_name, table_name="tracker_logs")
        op.drop_table("tracker_logs")

    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())
    if "trackers" in existing_tables and was_table_created_by_migration(
        bind, revision, "trackers"
    ):
        existing_idx = {idx["name"] for idx in inspector.get_indexes("trackers")}
        for idx_name in ("ix_trackers_archived", "ix_trackers_id"):
            if idx_name in existing_idx:
                op.drop_index(idx_name, table_name="trackers")
        op.drop_table("trackers")

    cleanup_revision_markers(bind, revision)

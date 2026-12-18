"""Shared migration helpers for safe table-ownership tracking across Alembic revisions."""
import sqlalchemy as sa
from sqlalchemy.engine import Connection

OWNERSHIP_MARKER_TABLE = "migration_ownership_markers"


def _build_marker_table(metadata: sa.MetaData) -> sa.Table:
    return sa.Table(
        OWNERSHIP_MARKER_TABLE,
        metadata,
        sa.Column("revision_id", sa.String(length=64), nullable=False),
        sa.Column("table_name", sa.String(length=128), nullable=False),
        sa.Column("created_by_migration", sa.Boolean(), nullable=False),
        sa.Column(
            "recorded_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("revision_id", "table_name", name="pk_migration_ownership_markers"),
    )


def ensure_ownership_marker_table(bind: Connection) -> sa.Table:
    """Create the shared ownership marker table if it does not yet exist."""
    metadata = sa.MetaData()
    table = _build_marker_table(metadata)
    inspector = sa.inspect(bind)
    if OWNERSHIP_MARKER_TABLE not in set(inspector.get_table_names()):
        table.create(bind=bind, checkfirst=True)
    return table


def record_table_ownership(
    bind: Connection,
    revision_id: str,
    table_name: str,
    created_by_migration: bool,
) -> None:
    """Record whether a specific table was created by this migration revision."""
    table = ensure_ownership_marker_table(bind)
    bind.execute(
        table.delete().where(
            sa.and_(
                table.c.revision_id == revision_id,
                table.c.table_name == table_name,
            )
        )
    )
    bind.execute(
        table.insert().values(
            revision_id=revision_id,
            table_name=table_name,
            created_by_migration=bool(created_by_migration),
        )
    )


def was_table_created_by_migration(
    bind: Connection,
    revision_id: str,
    table_name: str,
) -> bool:
    """
    Fail-safe check for downgrade: returns True ONLY if the ownership marker table
    exists AND explicitly records created_by_migration=True for (revision_id, table_name).
    """
    inspector = sa.inspect(bind)
    if OWNERSHIP_MARKER_TABLE not in set(inspector.get_table_names()):
        return False

    table = _build_marker_table(sa.MetaData())
    row = bind.execute(
        sa.select(table.c.created_by_migration).where(
            sa.and_(
                table.c.revision_id == revision_id,
                table.c.table_name == table_name,
            )
        )
    ).first()

    if row is None:
        return False
    return bool(row[0])


def cleanup_revision_markers(bind: Connection, revision_id: str) -> None:
    """
    Remove marker records belonging to `revision_id` and drop the shared marker table
    ONLY when zero marker rows remain for any other migration revision.
    """
    inspector = sa.inspect(bind)
    if OWNERSHIP_MARKER_TABLE not in set(inspector.get_table_names()):
        return

    table = _build_marker_table(sa.MetaData())
    bind.execute(table.delete().where(table.c.revision_id == revision_id))

    remaining = bind.execute(sa.select(sa.func.count()).select_from(table)).scalar() or 0
    if int(remaining) == 0:
        table.drop(bind=bind, checkfirst=True)

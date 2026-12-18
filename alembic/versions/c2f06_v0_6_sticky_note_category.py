"""v0.6 sticky note category support

Revision ID: c2f06_v0_6_sticky_note_category
Revises: b1e05_v0_5_sticky_board_layout
Create Date: 2026-12-07 23:45:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'c2f06_v0_6_sticky_note_category'
down_revision: Union[str, Sequence[str], None] = 'b1e05_v0_5_sticky_board_layout'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if 'sticky_notes' not in set(inspector.get_table_names()):
        return

    existing_cols = {col['name'] for col in inspector.get_columns('sticky_notes')}
    existing_indexes = {idx['name'] for idx in inspector.get_indexes('sticky_notes')}

    with op.batch_alter_table('sticky_notes') as batch_op:
        if 'category' not in existing_cols:
            batch_op.add_column(sa.Column('category', sa.String(length=60), nullable=True))

    if 'ix_sticky_notes_category' not in existing_indexes:
        op.create_index('ix_sticky_notes_category', 'sticky_notes', ['category'], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if 'sticky_notes' not in set(inspector.get_table_names()):
        return

    existing_cols = {col['name'] for col in inspector.get_columns('sticky_notes')}
    existing_indexes = {idx['name'] for idx in inspector.get_indexes('sticky_notes')}

    if 'ix_sticky_notes_category' in existing_indexes:
        op.drop_index('ix_sticky_notes_category', table_name='sticky_notes')

    with op.batch_alter_table('sticky_notes') as batch_op:
        if 'category' in existing_cols:
            batch_op.drop_column('category')

"""v0.5 sticky notes pinboard layout, dimensions, rotation, and planned_date

Revision ID: b1e05_v0_5_sticky_board_layout
Revises: a9d04_v0_4_notes_planning_recovery
Create Date: 2026-12-07 22:20:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = 'b1e05_v0_5_sticky_board_layout'
down_revision: Union[str, Sequence[str], None] = 'a9d04_v0_4_notes_planning_recovery'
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
        if 'pos_x' not in existing_cols:
            batch_op.add_column(sa.Column('pos_x', sa.Integer(), server_default='24', nullable=False))
        if 'pos_y' not in existing_cols:
            batch_op.add_column(sa.Column('pos_y', sa.Integer(), server_default='24', nullable=False))
        if 'width' not in existing_cols:
            batch_op.add_column(sa.Column('width', sa.Integer(), server_default='244', nullable=False))
        if 'height' not in existing_cols:
            batch_op.add_column(sa.Column('height', sa.Integer(), server_default='248', nullable=False))
        if 'z_index' not in existing_cols:
            batch_op.add_column(sa.Column('z_index', sa.Integer(), server_default='1', nullable=False))
        if 'rotation' not in existing_cols:
            batch_op.add_column(sa.Column('rotation', sa.Float(), server_default='0.0', nullable=False))
        if 'planned_date' not in existing_cols:
            batch_op.add_column(sa.Column('planned_date', sa.Date(), nullable=True))

    if 'ix_sticky_notes_planned_date' not in existing_indexes:
        op.create_index('ix_sticky_notes_planned_date', 'sticky_notes', ['planned_date'], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if 'sticky_notes' not in set(inspector.get_table_names()):
        return

    existing_cols = {col['name'] for col in inspector.get_columns('sticky_notes')}
    existing_indexes = {idx['name'] for idx in inspector.get_indexes('sticky_notes')}

    if 'ix_sticky_notes_planned_date' in existing_indexes:
        op.drop_index('ix_sticky_notes_planned_date', table_name='sticky_notes')

    with op.batch_alter_table('sticky_notes') as batch_op:
        for col_name in ('planned_date', 'rotation', 'z_index', 'height', 'width', 'pos_y', 'pos_x'):
            if col_name in existing_cols:
                batch_op.drop_column(col_name)

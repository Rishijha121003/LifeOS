"""v0.4 sticky notes, planning blocks, smart recovery, and structured review

Revision ID: a9d04_v0_4_notes_planning_recovery
Revises: f8c03_v0_3_habits_goals_reviews
Create Date: 2026-12-07 20:45:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = 'a9d04_v0_4_notes_planning_recovery'
down_revision: Union[str, Sequence[str], None] = 'f8c03_v0_3_habits_goals_reviews'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    # 1. Create sticky_notes table
    if 'sticky_notes' not in existing_tables:
        op.create_table(
            'sticky_notes',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('title', sa.String(length=255), server_default='', nullable=False),
            sa.Column('content', sa.Text(), nullable=True),
            sa.Column('color', sa.String(length=20), server_default='yellow', nullable=False),
            sa.Column('pinned', sa.Boolean(), server_default=sa.text('0'), nullable=False),
            sa.Column('archived', sa.Boolean(), server_default=sa.text('0'), nullable=False),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
            sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index(op.f('ix_sticky_notes_id'), 'sticky_notes', ['id'], unique=False)
        op.create_index(op.f('ix_sticky_notes_pinned'), 'sticky_notes', ['pinned'], unique=False)
        op.create_index(op.f('ix_sticky_notes_archived'), 'sticky_notes', ['archived'], unique=False)

    # 2. Create note_checklist_items table
    if 'note_checklist_items' not in existing_tables:
        op.create_table(
            'note_checklist_items',
            sa.Column('id', sa.Integer(), autoincrement=True, nullable=False),
            sa.Column('note_id', sa.Integer(), sa.ForeignKey('sticky_notes.id', ondelete='CASCADE'), nullable=False),
            sa.Column('text', sa.String(length=500), nullable=False),
            sa.Column('checked', sa.Boolean(), server_default=sa.text('0'), nullable=False),
            sa.Column('order_index', sa.Integer(), server_default='0', nullable=False),
            sa.Column('converted_task_id', sa.Integer(), sa.ForeignKey('tasks.id', ondelete='SET NULL'), nullable=True),
            sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('CURRENT_TIMESTAMP'), nullable=False),
            sa.PrimaryKeyConstraint('id')
        )
        op.create_index(op.f('ix_note_checklist_items_id'), 'note_checklist_items', ['id'], unique=False)
        op.create_index(op.f('ix_note_checklist_items_note_id'), 'note_checklist_items', ['note_id'], unique=False)
        op.create_index(op.f('ix_note_checklist_items_converted_task_id'), 'note_checklist_items', ['converted_task_id'], unique=False)

    # 3. Add planning & recovery columns to tasks
    task_cols = {c['name'] for c in inspector.get_columns('tasks')}
    with op.batch_alter_table('tasks') as batch_op:
        if 'time_block' not in task_cols:
            batch_op.add_column(sa.Column('time_block', sa.String(length=20), nullable=True))
            batch_op.create_index(op.f('ix_tasks_time_block'), ['time_block'], unique=False)
        if 'plan_order' not in task_cols:
            batch_op.add_column(sa.Column('plan_order', sa.Integer(), server_default='0', nullable=False))
        if 'skipped' not in task_cols:
            batch_op.add_column(sa.Column('skipped', sa.Boolean(), server_default=sa.text('0'), nullable=False))
            batch_op.create_index(op.f('ix_tasks_skipped'), ['skipped'], unique=False)
        if 'original_due_date' not in task_cols:
            batch_op.add_column(sa.Column('original_due_date', sa.Date(), nullable=True))

    # 4. Add structured reflection & summary counts to daily_reviews
    review_cols = {c['name'] for c in inspector.get_columns('daily_reviews')}
    with op.batch_alter_table('daily_reviews') as batch_op:
        if 'what_went_well' not in review_cols:
            batch_op.add_column(sa.Column('what_went_well', sa.Text(), nullable=True))
        if 'what_did_not_go_as_planned' not in review_cols:
            batch_op.add_column(sa.Column('what_did_not_go_as_planned', sa.Text(), nullable=True))
        if 'what_to_improve_tomorrow' not in review_cols:
            batch_op.add_column(sa.Column('what_to_improve_tomorrow', sa.Text(), nullable=True))
        if 'planned_tasks_count' not in review_cols:
            batch_op.add_column(sa.Column('planned_tasks_count', sa.Integer(), server_default='0', nullable=False))
        if 'skipped_tasks_count' not in review_cols:
            batch_op.add_column(sa.Column('skipped_tasks_count', sa.Integer(), server_default='0', nullable=False))


def downgrade() -> None:
    with op.batch_alter_table('daily_reviews') as batch_op:
        batch_op.drop_column('skipped_tasks_count')
        batch_op.drop_column('planned_tasks_count')
        batch_op.drop_column('what_to_improve_tomorrow')
        batch_op.drop_column('what_did_not_go_as_planned')
        batch_op.drop_column('what_went_well')

    with op.batch_alter_table('tasks') as batch_op:
        batch_op.drop_index(op.f('ix_tasks_skipped'))
        batch_op.drop_index(op.f('ix_tasks_time_block'))
        batch_op.drop_column('original_due_date')
        batch_op.drop_column('skipped')
        batch_op.drop_column('plan_order')
        batch_op.drop_column('time_block')

    op.drop_index(op.f('ix_note_checklist_items_converted_task_id'), table_name='note_checklist_items')
    op.drop_index(op.f('ix_note_checklist_items_note_id'), table_name='note_checklist_items')
    op.drop_index(op.f('ix_note_checklist_items_id'), table_name='note_checklist_items')
    op.drop_table('note_checklist_items')

    op.drop_index(op.f('ix_sticky_notes_archived'), table_name='sticky_notes')
    op.drop_index(op.f('ix_sticky_notes_pinned'), table_name='sticky_notes')
    op.drop_index(op.f('ix_sticky_notes_id'), table_name='sticky_notes')
    op.drop_table('sticky_notes')

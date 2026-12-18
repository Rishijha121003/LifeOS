import shutil
import sqlite3
from datetime import date
from pathlib import Path

from alembic import command
from alembic.config import Config
import pytest
from sqlalchemy import event
from sqlalchemy.exc import IntegrityError

from app.models.goal import Goal, GoalMilestone
from app.models.habit import Habit, HabitLog
from app.models.journey import Journey
from app.models.user import User
from app.schemas.goal import GoalCreate, GoalMilestoneCreate
from app.schemas.habit import HabitCreate
from app.schemas.note import NoteChecklistItemCreate, StickyNoteCreate
from app.services import goal_service, habit_service, note_service


REPO_ROOT = Path(__file__).resolve().parent.parent
ALEMBIC_INI = REPO_ROOT / "alembic.ini"
REAL_LIFEOS_DB = REPO_ROOT / "lifeos.db"


def _make_cfg(db_path: Path) -> Config:
    cfg = Config(str(ALEMBIC_INI))
    cfg.set_main_option("sqlalchemy.url", f"sqlite:///{db_path}")
    return cfg


def test_hardening_migration_upgrade_downgrade_on_fresh_and_disposable_db(tmp_path: Path):
    expected_indexes = {
        "journeys": "ix_journeys_goal_id",
        "journey_daily_commitments": "ix_journey_daily_commitments_template_id",
        "tasks": "ix_tasks_owner_due_date",
        "tracker_logs": "ix_tracker_logs_tracker_date",
    }

    # 1. Fresh database upgrade -> downgrade -> upgrade
    fresh_db = tmp_path / "fresh_hardening.db"
    fresh_cfg = _make_cfg(fresh_db)
    command.upgrade(fresh_cfg, "head")

    conn = sqlite3.connect(str(fresh_db))
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        assert conn.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        for tbl, idx_name in expected_indexes.items():
            idxs = {row[1] for row in conn.execute(f'PRAGMA index_list("{tbl}")').fetchall()}
            assert idx_name in idxs
        fks = conn.execute('PRAGMA foreign_key_list("journeys")').fetchall()
        owner_fk = [fk for fk in fks if fk[3] == "owner_user_id"]
        assert owner_fk and owner_fk[0][6].upper() == "RESTRICT"
    finally:
        conn.close()

    command.downgrade(fresh_cfg, "f9c09_v0_9_data_security_ownership")
    conn = sqlite3.connect(str(fresh_db))
    try:
        for tbl, idx_name in expected_indexes.items():
            idxs = {row[1] for row in conn.execute(f'PRAGMA index_list("{tbl}")').fetchall()}
            assert idx_name not in idxs
    finally:
        conn.close()

    command.upgrade(fresh_cfg, "head")

    # 2. Disposable copy of real lifeos.db
    assert REAL_LIFEOS_DB.exists()
    db_copy = tmp_path / "lifeos_hardening_copy.db"
    shutil.copy2(REAL_LIFEOS_DB, db_copy)

    conn = sqlite3.connect(str(db_copy))
    try:
        baseline_counts = {
            t: conn.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
            for t in ("tasks", "habits", "goals", "trackers", "sticky_notes", "journeys")
        }
    finally:
        conn.close()

    copy_cfg = _make_cfg(db_copy)
    command.upgrade(copy_cfg, "head")

    conn = sqlite3.connect(str(db_copy))
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        assert conn.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        assert (
            conn.execute("SELECT version_num FROM alembic_version").fetchone()[0]
            == "b2e11_v1_1_hybrid_lifeos_modules"
        )
        for t, expected in baseline_counts.items():
            actual = conn.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
            assert actual == expected
    finally:
        conn.close()


def test_journey_owner_ondelete_restrict_prevents_user_cascade_delete(db_session):
    user = User(username="journey_restrict", display_name="Restrict User", timezone="UTC")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    journey = Journey(
        owner_user_id=user.id,
        title="Protected Journey",
        start_date=date(2026, 12, 1),
    )
    db_session.add(journey)
    db_session.commit()

    db_session.delete(user)
    with pytest.raises(IntegrityError):
        db_session.commit()
    db_session.rollback()


def test_schema_validation_boundaries_and_planning_query_validation(client):
    # Habit validation
    assert client.post("/api/v1/habits/", json={"title": "   "}).status_code == 422
    assert (
        client.post("/api/v1/habits/", json={"title": "Read", "frequency_type": "hourly"}).status_code
        == 422
    )
    assert (
        client.post("/api/v1/habits/", json={"title": "Read", "priority": "urgent"}).status_code
        == 422
    )

    # Goal validation
    assert client.post("/api/v1/goals/", json={"title": "   "}).status_code == 422
    assert (
        client.post("/api/v1/goals/", json={"title": "Ship", "status": "paused"}).status_code
        == 422
    )

    # TaskUpdate negative rescheduled_count rejected
    task_resp = client.post("/api/v1/tasks/", json={"title": "Valid Task"})
    assert task_resp.status_code == 201
    task_id = task_resp.json()["id"]
    assert client.patch(f"/api/v1/tasks/{task_id}", json={"rescheduled_count": -1}).status_code == 422

    # Planning query param validation returns 422 instead of 500
    assert client.get("/api/v1/planning/suggest?current_time=bad").status_code == 422
    assert client.get("/api/v1/planning/suggest?target_end_time=99:99").status_code == 422
    assert client.get("/api/v1/planning/suggest?current_date=not-a-date").status_code == 422


def test_sticky_note_width_aligned_and_eager_loading_prevents_n_plus_1(db_session):
    user = User(username="eager_user", display_name="Eager User", timezone="UTC")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    note = note_service.create_note(
        db_session,
        StickyNoteCreate(
            title="Aligned Note",
            checklist_items=[NoteChecklistItemCreate(text="Item 1")],
        ),
        owner_user_id=user.id,
    )
    assert note.width == 244

    for idx in range(5):
        g = goal_service.create_goal(
            db_session,
            GoalCreate(
                title=f"Goal {idx}",
                milestones=[GoalMilestoneCreate(title=f"MS {idx}")],
            ),
            owner_user_id=user.id,
        )
        assert len(g.milestones) == 1

        h = habit_service.create_habit(
            db_session,
            HabitCreate(title=f"Habit {idx}"),
            owner_user_id=user.id,
        )
        habit_service.log_habit_completion(db_session, h.id, date(2026, 12, 1))

    db_session.expire_all()

    statements: list[str] = []

    def _count_selects(_conn, _cursor, statement, _params, _context, _executemany):
        if statement.lstrip().upper().startswith("SELECT"):
            statements.append(statement)

    engine = db_session.get_bind()
    event.listen(engine, "before_cursor_execute", _count_selects)
    try:
        goals = goal_service.list_goals(db_session, owner_user_id=user.id)
        for g in goals:
            goal_service.calculate_goal_progress(g)
        goal_selects = len(statements)

        statements.clear()
        habits = habit_service.list_habits(db_session, owner_user_id=user.id)
        for h in habits:
            _ = [log.completed_date for log in h.logs]
        habit_selects = len(statements)
    finally:
        event.remove(engine, "before_cursor_execute", _count_selects)

    assert goal_selects <= 4
    assert habit_selects <= 2

"""Milestone 1 regression tests: DB connection safety, Alembic migrations & ownership markers."""
from pathlib import Path
import shutil
import sqlite3

from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory
import pytest
import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError

from app.db.migration_helpers import OWNERSHIP_MARKER_TABLE
from app.db.session import create_app_engine, resolve_database_url, should_auto_create_tables

PROJECT_ROOT = Path(__file__).resolve().parents[1]
ALEMBIC_INI = PROJECT_ROOT / "alembic.ini"
REAL_LIFEOS_DB = PROJECT_ROOT / "lifeos.db"


def _make_alembic_config(db_path: Path) -> Config:
    cfg = Config(str(ALEMBIC_INI))
    cfg.set_main_option("sqlalchemy.url", f"sqlite:///{db_path}")
    return cfg


def _get_table_names(db_path: Path) -> set[str]:
    conn = sqlite3.connect(str(db_path))
    try:
        rows = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
        return {r[0] for r in rows}
    finally:
        conn.close()


def _snapshot_rows(db_path: Path, table_name: str) -> list[tuple]:
    conn = sqlite3.connect(str(db_path))
    try:
        return conn.execute(f'SELECT * FROM "{table_name}" ORDER BY id').fetchall()
    finally:
        conn.close()


def test_alembic_has_single_expected_head():
    cfg = Config(str(ALEMBIC_INI))
    script = ScriptDirectory.from_config(cfg)
    heads = script.get_heads()
    assert heads == ["b2e11_v1_1_hybrid_lifeos_modules"]


def test_fresh_db_upgrade_downgrade_and_shared_marker_lifecycle(tmp_path: Path):
    db_path = tmp_path / "fresh.db"
    cfg = _make_alembic_config(db_path)

    # 1. Upgrade fresh DB all the way to head
    command.upgrade(cfg, "head")

    tables = _get_table_names(db_path)
    expected_all = {
        "alembic_version",
        OWNERSHIP_MARKER_TABLE,
        "tasks",
        "settings",
        "habits",
        "habit_logs",
        "goals",
        "goal_milestones",
        "daily_reviews",
        "sticky_notes",
        "note_checklist_items",
        "trackers",
        "tracker_logs",
        "users",
        "user_auth_tokens",
        "journeys",
        "journey_pause_periods",
        "journey_commitment_templates",
        "journey_day_plans",
        "journey_daily_commitments",
        "journey_execution_logs",
    }
    assert expected_all.issubset(tables)

    # Verify ownership markers recorded created_by_migration=True for fresh DB
    conn = sqlite3.connect(str(db_path))
    try:
        markers = conn.execute(
            f"SELECT revision_id, table_name, created_by_migration FROM {OWNERSHIP_MARKER_TABLE}"
        ).fetchall()
    finally:
        conn.close()

    marker_map = {(rev, tbl): bool(created) for rev, tbl, created in markers}
    assert marker_map[("d3a07_v0_7_trackers", "trackers")] is True
    assert marker_map[("d3a07_v0_7_trackers", "tracker_logs")] is True
    assert marker_map[("e4b08_v0_8_journey_reality_engine", "journeys")] is True
    assert marker_map[("e4b08_v0_8_journey_reality_engine", "journey_execution_logs")] is True

    # Verify CHECK constraints: planned_duration_minutes > 0, actual_duration_minutes >= 0
    eng = sa.create_engine(f"sqlite:///{db_path}")
    try:
        with eng.begin() as c:
            c.execute(
                sa.text(
                    "INSERT INTO users (id, username, display_name, timezone) "
                    "VALUES (1, 'u1', 'User 1', 'UTC')"
                )
            )
            c.execute(
                sa.text(
                    "INSERT INTO journeys (id, owner_user_id, title, start_date) "
                    "VALUES (1, 1, 'J1', '2026-12-08')"
                )
            )
            c.execute(
                sa.text(
                    "INSERT INTO journey_day_plans (id, journey_id, plan_date, active_day_number) "
                    "VALUES (1, 1, '2026-12-08', 1)"
                )
            )
            c.execute(
                sa.text(
                    "INSERT INTO journey_daily_commitments "
                    "(id, day_plan_id, journey_id, plan_date, title, planned_duration_minutes) "
                    "VALUES (1, 1, 1, '2026-12-08', 'DSA', 45)"
                )
            )
            # actual_duration_minutes = 0 MUST be allowed
            c.execute(
                sa.text(
                    "INSERT INTO journey_execution_logs "
                    "(id, daily_commitment_id, outcome, actual_duration_minutes) "
                    "VALUES (1, 1, 'missed', 0)"
                )
            )

        with pytest.raises(IntegrityError):
            with eng.begin() as c:
                c.execute(
                    sa.text(
                        "INSERT INTO journey_execution_logs "
                        "(id, daily_commitment_id, outcome, actual_duration_minutes) "
                        "VALUES (2, 1, 'missed', -1)"
                    )
                )

        with pytest.raises(IntegrityError):
            with eng.begin() as c:
                c.execute(
                    sa.text(
                        "INSERT INTO journey_daily_commitments "
                        "(id, day_plan_id, journey_id, plan_date, title, planned_duration_minutes) "
                        "VALUES (2, 1, 1, '2026-12-08', 'Bad Planned', 0)"
                    )
                )
    finally:
        eng.dispose()

    # 2. Downgrade e4b08 -> d3a07: e4b08 tables removed, trackers + shared marker table MUST remain
    command.downgrade(cfg, "d3a07_v0_7_trackers")
    tables_after_e4b08_down = _get_table_names(db_path)
    assert "journeys" not in tables_after_e4b08_down
    assert "users" not in tables_after_e4b08_down
    assert "trackers" in tables_after_e4b08_down
    assert "tracker_logs" in tables_after_e4b08_down
    assert OWNERSHIP_MARKER_TABLE in tables_after_e4b08_down

    # 3. Downgrade d3a07 -> c2f06: fresh trackers WERE created by d3a07 so they drop, and empty marker table drops
    command.downgrade(cfg, "c2f06_v0_6_sticky_note_category")
    tables_after_d3a07_down = _get_table_names(db_path)
    assert "trackers" not in tables_after_d3a07_down
    assert "tracker_logs" not in tables_after_d3a07_down
    assert OWNERSHIP_MARKER_TABLE not in tables_after_d3a07_down

    # 4. Upgrade back to head cleanly
    command.upgrade(cfg, "head")
    assert "journeys" in _get_table_names(db_path)
    assert "trackers" in _get_table_names(db_path)


def test_disposable_copy_of_existing_lifeos_db_preserves_preexisting_trackers_on_downgrade(
    tmp_path: Path,
):
    assert REAL_LIFEOS_DB.exists(), "lifeos.db must exist for existing-DB preservation test"
    db_copy = tmp_path / "lifeos_copy.db"
    shutil.copy2(REAL_LIFEOS_DB, db_copy)

    original_trackers = _snapshot_rows(db_copy, "trackers")
    original_tracker_logs = _snapshot_rows(db_copy, "tracker_logs")
    original_tasks = _snapshot_rows(db_copy, "tasks")
    assert len(original_trackers) > 0, "Expected pre-existing tracker rows in lifeos.db copy"

    cfg = _make_alembic_config(db_copy)

    # 1. Upgrade copy to head
    command.upgrade(cfg, "head")

    conn = sqlite3.connect(str(db_copy))
    try:
        version = conn.execute("SELECT version_num FROM alembic_version").fetchone()[0]
        markers = dict(
            conn.execute(
                f"SELECT table_name, created_by_migration FROM {OWNERSHIP_MARKER_TABLE} "
                "WHERE revision_id = 'd3a07_v0_7_trackers'"
            ).fetchall()
        )
    finally:
        conn.close()

    assert version == "b2e11_v1_1_hybrid_lifeos_modules"
    assert bool(markers["trackers"]) is False
    assert bool(markers["tracker_logs"]) is False
    assert [row[:11] for row in _snapshot_rows(db_copy, "trackers")] == [
        row[:11] for row in original_trackers
    ]
    assert _snapshot_rows(db_copy, "tracker_logs") == original_tracker_logs
    assert [row[:16] for row in _snapshot_rows(db_copy, "tasks")] == [
        row[:16] for row in original_tasks
    ]

    # 2. Downgrade all the way back to c2f06: pre-existing tracker tables & data MUST NOT be dropped!
    command.downgrade(cfg, "c2f06_v0_6_sticky_note_category")

    tables_after_down = _get_table_names(db_copy)
    assert "journeys" not in tables_after_down
    assert "trackers" in tables_after_down
    assert "tracker_logs" in tables_after_down
    assert OWNERSHIP_MARKER_TABLE not in tables_after_down
    assert [row[:11] for row in _snapshot_rows(db_copy, "trackers")] == [
        row[:11] for row in original_trackers
    ]
    assert _snapshot_rows(db_copy, "tracker_logs") == original_tracker_logs
    assert [row[:16] for row in _snapshot_rows(db_copy, "tasks")] == [
        row[:16] for row in original_tasks
    ]

    # 3. Re-upgrade cleanly
    command.upgrade(cfg, "head")
    assert [row[:11] for row in _snapshot_rows(db_copy, "trackers")] == [
        row[:11] for row in original_trackers
    ]


def test_missing_ownership_marker_fails_safe_and_preserves_tables(tmp_path: Path):
    db_path = tmp_path / "missing_marker.db"
    cfg = _make_alembic_config(db_path)
    command.upgrade(cfg, "d3a07_v0_7_trackers")

    # Insert data and wipe ownership markers to simulate unknown ownership
    conn = sqlite3.connect(str(db_path))
    try:
        conn.execute(
            "INSERT INTO trackers (id, name, category, unit, target_value, step_value, icon, color, archived) "
            "VALUES (1, 'Hydration', 'Health', 'L', 3.0, 0.5, 'droplets', '#3B82F6', 0)"
        )
        conn.execute(f"DELETE FROM {OWNERSHIP_MARKER_TABLE}")
        conn.commit()
    finally:
        conn.close()

    command.downgrade(cfg, "c2f06_v0_6_sticky_note_category")
    tables = _get_table_names(db_path)
    assert "trackers" in tables
    assert "tracker_logs" in tables
    assert len(_snapshot_rows(db_path, "trackers")) == 1


def test_corrupted_preexisting_tracker_schema_raises_explicit_mismatch(tmp_path: Path):
    db_path = tmp_path / "corrupt_tracker.db"
    cfg = _make_alembic_config(db_path)
    command.upgrade(cfg, "c2f06_v0_6_sticky_note_category")

    conn = sqlite3.connect(str(db_path))
    try:
        # Missing step_value and several columns
        conn.execute("CREATE TABLE trackers (id INTEGER PRIMARY KEY, name VARCHAR(255) NOT NULL)")
        conn.commit()
    finally:
        conn.close()

    with pytest.raises(RuntimeError, match="Pre-existing 'trackers' schema is incompatible"):
        command.upgrade(cfg, "d3a07_v0_7_trackers")


def test_production_database_policy_fails_fast_without_sqlite_fallback(monkeypatch):
    with pytest.raises(RuntimeError, match="DATABASE_URL must be explicitly configured"):
        resolve_database_url(database_url="", app_env="production")

    # Even if allow_sqlite_fallback=True is passed, production refuses silent SQLite fallback
    with pytest.raises(RuntimeError, match="Database connection failed for APP_ENV=production"):
        create_app_engine(
            database_url="postgresql://postgres:secretpw@127.0.0.1:1/nonexistent_db",
            app_env="production",
            allow_sqlite_fallback=True,
        )

    # Test environment also refuses silent SQLite fallback when non-SQLite DB is unreachable
    with pytest.raises(RuntimeError, match="Database connection failed for APP_ENV=test"):
        create_app_engine(
            database_url="postgresql://postgres:secretpw@127.0.0.1:1/nonexistent_db",
            app_env="test",
            allow_sqlite_fallback=True,
        )

    # Development with fallback explicitly disabled fails fast
    with pytest.raises(RuntimeError, match="Database connection failed for APP_ENV=development"):
        create_app_engine(
            database_url="postgresql://postgres:secretpw@127.0.0.1:1/nonexistent_db",
            app_env="development",
            allow_sqlite_fallback=False,
        )

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("AUTO_CREATE_TABLES", "true")
    assert should_auto_create_tables() is False

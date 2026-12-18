"""Milestone 1.2 Data Security, Ownership Isolation, Account Lifecycle & Disposable Migration Tests."""
from datetime import date
from pathlib import Path
import shutil
import sqlite3

from alembic import command
from alembic.config import Config
import pytest
from sqlalchemy.exc import IntegrityError

from app.models.task import Task
from app.models.user import UserAuthToken
from app.services.auth_service import create_user, issue_token


REAL_LIFEOS_DB = Path(__file__).resolve().parent.parent / "lifeos.db"
ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _make_user_and_token(db_session, username: str) -> tuple[int, str]:
    user = create_user(db_session, username=username, display_name=username.title())
    _, raw = issue_token(db_session, user, label="security-test")
    return user.id, raw


def test_unauthenticated_requests_rejected_across_all_protected_routers(anon_client):
    endpoints = [
        ("GET", "/api/v1/tasks/"),
        ("POST", "/api/v1/tasks/"),
        ("GET", "/api/v1/planning/suggest"),
        ("POST", "/api/v1/planning/apply"),
        ("GET", "/api/v1/habits/"),
        ("POST", "/api/v1/habits/"),
        ("GET", "/api/v1/goals/"),
        ("POST", "/api/v1/goals/"),
        ("GET", "/api/v1/reviews/"),
        ("GET", "/api/v1/reviews/summary"),
        ("GET", "/api/v1/analytics/summary"),
        ("GET", "/api/v1/notes/"),
        ("POST", "/api/v1/notes/"),
        ("GET", "/api/v1/trackers/"),
        ("POST", "/api/v1/trackers/"),
        ("GET", "/api/v1/auth/me/export"),
        ("POST", "/api/v1/auth/me/deactivate"),
    ]
    for method, path in endpoints:
        resp = anon_client.request(method, path)
        assert resp.status_code == 401, f"{method} {path} returned {resp.status_code}"


def test_cross_user_isolation_for_root_and_nested_resources(anon_client, db_session):
    _, tok_a = _make_user_and_token(db_session, "sec_user_a")
    _, tok_b = _make_user_and_token(db_session, "sec_user_b")

    # User B creates root + nested resources
    task_b = anon_client.post(
        "/api/v1/tasks/",
        json={"title": "B secret task", "due_date": "2026-12-15"},
        headers=_auth(tok_b),
    ).json()
    habit_b = anon_client.post(
        "/api/v1/habits/",
        json={"title": "B secret habit"},
        headers=_auth(tok_b),
    ).json()
    anon_client.post(
        f"/api/v1/habits/{habit_b['id']}/log",
        json={"completed_date": "2026-12-15"},
        headers=_auth(tok_b),
    )
    goal_b = anon_client.post(
        "/api/v1/goals/",
        json={"title": "B secret goal", "milestones": [{"title": "B ms"}]},
        headers=_auth(tok_b),
    ).json()
    goal_b_detail = anon_client.get(
        f"/api/v1/goals/{goal_b['id']}", headers=_auth(tok_b)
    ).json()
    ms_b_id = goal_b_detail["milestones"][0]["id"]

    note_b = anon_client.post(
        "/api/v1/notes/",
        json={"title": "B secret note", "checklist_items": [{"text": "B item"}]},
        headers=_auth(tok_b),
    ).json()
    item_b_id = note_b["checklist_items"][0]["id"]

    tracker_b = anon_client.post(
        "/api/v1/trackers/",
        json={"name": "B secret tracker"},
        headers=_auth(tok_b),
    ).json()
    log_b = anon_client.post(
        f"/api/v1/trackers/{tracker_b['id']}/log",
        json={"logged_date": "2026-12-15", "value": 5},
        headers=_auth(tok_b),
    ).json()

    anon_client.post(
        "/api/v1/reviews/",
        json={"review_date": "2026-12-15", "productivity_rating": 4, "notes": "B review"},
        headers=_auth(tok_b),
    )

    # User A lists return empty (no leakage of User B data)
    assert anon_client.get("/api/v1/tasks/", headers=_auth(tok_a)).json() == []
    assert anon_client.get("/api/v1/habits/", headers=_auth(tok_a)).json() == []
    assert anon_client.get("/api/v1/goals/", headers=_auth(tok_a)).json() == []
    assert anon_client.get("/api/v1/notes/", headers=_auth(tok_a)).json() == []
    assert anon_client.get("/api/v1/trackers/", headers=_auth(tok_a)).json() == []
    assert anon_client.get("/api/v1/reviews/", headers=_auth(tok_a)).json() == []

    # User A cannot read, update, or delete User B's root or nested resources (404)
    forbidden_calls = [
        ("GET", f"/api/v1/tasks/{task_b['id']}", None),
        ("PATCH", f"/api/v1/tasks/{task_b['id']}", {"title": "hijack"}),
        ("DELETE", f"/api/v1/tasks/{task_b['id']}", None),
        ("PATCH", f"/api/v1/tasks/{task_b['id']}/complete", None),
        ("GET", f"/api/v1/habits/{habit_b['id']}", None),
        ("PATCH", f"/api/v1/habits/{habit_b['id']}", {"title": "hijack"}),
        ("DELETE", f"/api/v1/habits/{habit_b['id']}", None),
        ("POST", f"/api/v1/habits/{habit_b['id']}/log", {"completed_date": "2026-12-15"}),
        ("DELETE", f"/api/v1/habits/{habit_b['id']}/log?completed_date=2026-12-15", None),
        ("GET", f"/api/v1/goals/{goal_b['id']}", None),
        ("PATCH", f"/api/v1/goals/{goal_b['id']}", {"title": "hijack"}),
        ("DELETE", f"/api/v1/goals/{goal_b['id']}", None),
        ("POST", f"/api/v1/goals/{goal_b['id']}/milestones", {"title": "hijack"}),
        ("PATCH", f"/api/v1/goals/milestones/{ms_b_id}", {"completed": True}),
        ("DELETE", f"/api/v1/goals/milestones/{ms_b_id}", None),
        ("GET", f"/api/v1/notes/{note_b['id']}", None),
        ("PATCH", f"/api/v1/notes/{note_b['id']}", {"title": "hijack"}),
        ("DELETE", f"/api/v1/notes/{note_b['id']}", None),
        ("POST", f"/api/v1/notes/{note_b['id']}/duplicate", None),
        ("POST", f"/api/v1/notes/{note_b['id']}/items", {"text": "hijack"}),
        ("PATCH", f"/api/v1/notes/items/{item_b_id}", {"checked": True}),
        ("DELETE", f"/api/v1/notes/items/{item_b_id}", None),
        ("POST", f"/api/v1/notes/items/{item_b_id}/convert-to-task", {}),
        ("GET", f"/api/v1/trackers/{tracker_b['id']}/activity", None),
        ("PATCH", f"/api/v1/trackers/{tracker_b['id']}", {"name": "hijack"}),
        ("DELETE", f"/api/v1/trackers/{tracker_b['id']}", None),
        ("POST", f"/api/v1/trackers/{tracker_b['id']}/log", {"logged_date": "2026-12-15", "value": 1}),
        ("DELETE", f"/api/v1/trackers/logs/{log_b['id']}", None),
        ("GET", "/api/v1/reviews/2026-12-15", None),
        ("PATCH", "/api/v1/reviews/2026-12-15", {"notes": "hijack"}),
    ]
    for method, path, body in forbidden_calls:
        resp = anon_client.request(method, path, json=body, headers=_auth(tok_a))
        assert resp.status_code == 404, f"{method} {path} expected 404, got {resp.status_code}"

    # User A analytics & review summary must not reflect User B's task
    analytics_a = anon_client.get(
        "/api/v1/analytics/summary?reference_date=2026-12-15", headers=_auth(tok_a)
    ).json()
    assert analytics_a["completion_rates"]["total_scheduled_7_days"] == 0
    assert analytics_a["habit_consistency"]["total_habits"] == 0
    assert analytics_a["goal_progress"]["total_goals"] == 0


def test_cross_user_body_foreign_keys_and_batch_operations_rejected(anon_client, db_session):
    _, tok_a = _make_user_and_token(db_session, "fk_user_a")
    _, tok_b = _make_user_and_token(db_session, "fk_user_b")

    goal_b = anon_client.post(
        "/api/v1/goals/", json={"title": "B Goal"}, headers=_auth(tok_b)
    ).json()
    task_b = anon_client.post(
        "/api/v1/tasks/", json={"title": "B Task"}, headers=_auth(tok_b)
    ).json()
    task_a = anon_client.post(
        "/api/v1/tasks/", json={"title": "A Task"}, headers=_auth(tok_a)
    ).json()
    note_a = anon_client.post(
        "/api/v1/notes/",
        json={"title": "A Note", "checklist_items": [{"text": "A item"}]},
        headers=_auth(tok_a),
    ).json()
    item_a_id = note_a["checklist_items"][0]["id"]

    assert (
        anon_client.post(
            "/api/v1/tasks/",
            json={"title": "Sneaky", "goal_id": goal_b["id"]},
            headers=_auth(tok_a),
        ).status_code
        == 404
    )
    assert (
        anon_client.patch(
            f"/api/v1/tasks/{task_a['id']}",
            json={"goal_id": goal_b["id"]},
            headers=_auth(tok_a),
        ).status_code
        == 404
    )
    assert (
        anon_client.post(
            f"/api/v1/notes/items/{item_a_id}/convert-to-task",
            json={"goal_id": goal_b["id"]},
            headers=_auth(tok_a),
        ).status_code
        == 404
    )
    assert (
        anon_client.post(
            f"/api/v1/goals/{goal_b['id']}/tasks/{task_a['id']}/link",
            headers=_auth(tok_a),
        ).status_code
        == 404
    )
    assert (
        anon_client.patch(
            "/api/v1/tasks/reorder",
            json={"items": [{"id": task_b["id"], "time_block": "morning", "plan_order": 0}]},
            headers=_auth(tok_a),
        ).status_code
        == 404
    )
    assert (
        anon_client.post(
            "/api/v1/planning/apply",
            json={"reschedule_task_ids": [task_b["id"]], "target_date": "2026-12-16"},
            headers=_auth(tok_a),
        ).status_code
        == 404
    )
    assert (
        anon_client.post(
            "/api/v1/journeys/",
            json={"title": "Sneaky Journey", "start_date": "2026-12-15", "goal_id": goal_b["id"]},
            headers=_auth(tok_a),
        ).status_code
        == 404
    )


def test_account_export_deactivation_and_no_cascade_on_user_delete(anon_client, db_session):
    uid_a, tok_a = _make_user_and_token(db_session, "export_user_a")
    _, tok_b = _make_user_and_token(db_session, "export_user_b")

    anon_client.post(
        "/api/v1/tasks/", json={"title": "A Export Task"}, headers=_auth(tok_a)
    )
    anon_client.post(
        "/api/v1/tasks/", json={"title": "B Private Task"}, headers=_auth(tok_b)
    )

    # Export returns User A's data only and no token secrets
    export_resp = anon_client.get("/api/v1/auth/me/export", headers=_auth(tok_a))
    assert export_resp.status_code == 200
    export_data = export_resp.json()
    assert export_data["user"]["username"] == "export_user_a"
    assert [t["title"] for t in export_data["tasks"]] == ["A Export Task"]
    assert "token_hash" not in export_resp.text
    assert tok_a not in export_resp.text

    # Deactivate User A -> revokes tokens immediately and rejects subsequent requests
    deact_resp = anon_client.post("/api/v1/auth/me/deactivate", headers=_auth(tok_a))
    assert deact_resp.status_code == 200
    deact_data = deact_resp.json()
    assert deact_data["is_active"] is False
    assert deact_data["deactivated_at"] is not None
    assert deact_data["revoked_tokens_count"] >= 1

    assert anon_client.get("/api/v1/auth/me", headers=_auth(tok_a)).status_code == 401
    assert anon_client.get("/api/v1/tasks/", headers=_auth(tok_a)).status_code == 401

    # User A's data remains preserved in DB after deactivation
    assert db_session.query(Task).filter(Task.owner_user_id == uid_a).count() == 1
    assert (
        db_session.query(UserAuthToken)
        .filter(UserAuthToken.user_id == uid_a, UserAuthToken.revoked_at.is_(None))
        .count()
        == 0
    )

    # Raw SQL delete on User A is blocked by ON DELETE RESTRICT (no accidental cascade wipe)
    with pytest.raises(IntegrityError):
        db_session.execute(
            UserAuthToken.__table__.delete().where(UserAuthToken.user_id == uid_a)
        )
        from app.models.user import User

        db_session.execute(User.__table__.delete().where(User.id == uid_a))
        db_session.commit()
    db_session.rollback()


def test_disposable_copy_and_fresh_db_migration_upgrade_downgrade(tmp_path):
    assert REAL_LIFEOS_DB.exists(), "Expected lifeos.db to exist for disposable copy test"
    copy_db = tmp_path / "lifeos_disposable_copy.db"
    shutil.copy2(REAL_LIFEOS_DB, copy_db)

    # Record pre-migration row counts on disposable copy
    legacy_tables = [
        "tasks",
        "habits",
        "habit_logs",
        "goals",
        "goal_milestones",
        "daily_reviews",
        "sticky_notes",
        "note_checklist_items",
        "trackers",
        "tracker_logs",
        "settings",
        "journeys",
    ]
    pre_conn = sqlite3.connect(copy_db)
    pre_counts = {
        tbl: pre_conn.execute(f'SELECT COUNT(*) FROM "{tbl}"').fetchone()[0]
        for tbl in legacy_tables
    }
    pre_conn.close()

    cfg = Config(str(ALEMBIC_INI))
    cfg.set_main_option("sqlalchemy.url", f"sqlite:///{copy_db}")

    # Upgrade -> Downgrade -> Upgrade on disposable copy of real lifeos.db
    command.upgrade(cfg, "head")
    command.downgrade(cfg, "e4b08_v0_8_journey_reality_engine")
    command.upgrade(cfg, "head")

    post_conn = sqlite3.connect(copy_db)
    try:
        post_conn.execute("PRAGMA foreign_keys=ON")
        fk_errors = post_conn.execute("PRAGMA foreign_key_check").fetchall()
        assert fk_errors == [], f"Foreign key violations found: {fk_errors}"

        version = post_conn.execute("SELECT version_num FROM alembic_version").fetchone()[0]
        assert version == "b2e11_v1_1_hybrid_lifeos_modules"

        for tbl, expected in pre_counts.items():
            actual = post_conn.execute(f'SELECT COUNT(*) FROM "{tbl}"').fetchone()[0]
            assert actual == expected, f"Row count mismatch for {tbl}: {actual} != {expected}"

        for root_tbl in ("tasks", "habits", "goals", "daily_reviews", "sticky_notes", "trackers", "settings"):
            nulls = post_conn.execute(
                f'SELECT COUNT(*) FROM "{root_tbl}" WHERE owner_user_id IS NULL'
            ).fetchone()[0]
            assert nulls == 0, f"Null owner_user_id found in {root_tbl}"
    finally:
        post_conn.close()

    # Fresh empty database upgrade -> downgrade -> upgrade
    fresh_db = tmp_path / "lifeos_fresh.db"
    fresh_cfg = Config(str(ALEMBIC_INI))
    fresh_cfg.set_main_option("sqlalchemy.url", f"sqlite:///{fresh_db}")
    command.upgrade(fresh_cfg, "head")
    command.downgrade(fresh_cfg, "e4b08_v0_8_journey_reality_engine")
    command.upgrade(fresh_cfg, "head")

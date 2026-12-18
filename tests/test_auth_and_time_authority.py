"""Milestone 2 regression tests: Authentication lifecycle, ownership isolation & Time Authority."""
from datetime import date, datetime, timedelta, timezone
import logging
from pathlib import Path
import sqlite3

from fastapi import HTTPException
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import event

from app.api.deps import require_resource_owner
from app.db.session import get_db
from app.main import app as main_app, create_app
from app.models.user import UserAuthToken
from app.services import auth_service
from app.services.time_authority import (
    ensure_not_future_date,
    get_authoritative_today,
    get_default_timezone,
    validate_iana_timezone,
)

PROJECT_ROOT = Path(__file__).resolve().parents[1]
REAL_LIFEOS_DB = PROJECT_ROOT / "lifeos.db"


def _auth_header(raw_token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {raw_token}"}


def test_token_creation_hashing_and_never_logged(db_session, caplog):
    caplog.set_level(logging.DEBUG)
    user = auth_service.create_user(db_session, "alice", "Alice", "UTC")
    token_record, raw_token = auth_service.issue_token(db_session, user, label="cli")

    assert raw_token.startswith(auth_service.TOKEN_PREFIX)
    assert len(raw_token) >= 40
    assert token_record.token_hash == auth_service.hash_token(raw_token)
    assert token_record.token_hash != raw_token

    # Raw token must never appear anywhere in logs or DB plaintext
    assert raw_token not in caplog.text
    stored_hashes = [r[0] for r in db_session.query(UserAuthToken.token_hash).all()]
    assert raw_token not in stored_hashes


def test_valid_invalid_missing_tokens_and_get_me_is_strictly_read_only(anon_client, db_session):
    user = auth_service.create_user(db_session, "bob", "Bob", "America/New_York")
    _, raw_token = auth_service.issue_token(db_session, user)

    # Missing / malformed / unknown tokens rejected with 401 + Bearer challenge
    for headers in (
        {},
        {"Authorization": "Basic abc123"},
        {"Authorization": "Bearer "},
        {"Authorization": "Bearer los_invalid_nonexistent_token"},
    ):
        resp = anon_client.get("/api/v1/auth/me", headers=headers)
        assert resp.status_code == 401
        assert "bearer" in resp.headers.get("www-authenticate", "").lower()

    # Valid token succeeds and GET /api/v1/auth/me issues zero DB writes
    write_statements: list[str] = []

    def _track_writes(_conn, _cursor, statement, _params, _context, _executemany):
        verb = statement.lstrip().split(" ", 1)[0].upper()
        if verb in ("INSERT", "UPDATE", "DELETE", "REPLACE"):
            write_statements.append(statement)

    test_engine = db_session.get_bind()
    event.listen(test_engine, "before_cursor_execute", _track_writes)
    try:
        resp = anon_client.get("/api/v1/auth/me", headers=_auth_header(raw_token))
    finally:
        event.remove(test_engine, "before_cursor_execute", _track_writes)

    assert resp.status_code == 200
    body = resp.json()
    assert body["username"] == "bob"
    assert body["timezone"] == "America/New_York"
    assert body["authoritative_today"] == get_authoritative_today("America/New_York").isoformat()
    assert write_statements == []


def test_token_expiration_revocation_and_last_used_tracking(client, db_session):
    alice = auth_service.create_user(db_session, "alice_exp", "Alice")
    bob = auth_service.create_user(db_session, "bob_exp", "Bob")

    # 1. Expired token rejected
    past_expiry = datetime.now(timezone.utc) - timedelta(minutes=5)
    _, expired_raw = auth_service.issue_token(
        db_session, alice, label="expired", expires_at=past_expiry
    )
    assert client.get("/api/v1/auth/me", headers=_auth_header(expired_raw)).status_code == 401

    # 2. Valid token tracks last_used_at on authenticated write request
    tok_record, raw_a1 = auth_service.issue_token(db_session, alice, label="active-1")
    _, raw_a2 = auth_service.issue_token(db_session, alice, label="active-2")
    _, raw_bob = auth_service.issue_token(db_session, bob, label="bob-tok")
    assert tok_record.last_used_at is None

    patch_resp = client.patch(
        "/api/v1/auth/me/timezone",
        json={"timezone": "Asia/Kolkata"},
        headers=_auth_header(raw_a1),
    )
    assert patch_resp.status_code == 200
    db_session.refresh(tok_record)
    assert tok_record.last_used_at is not None

    # 3. Single token revocation keeps sibling token active
    rev_one = client.post(
        "/api/v1/auth/tokens/revoke",
        json={"revoke_all": False},
        headers=_auth_header(raw_a1),
    )
    assert rev_one.status_code == 200
    assert rev_one.json()["revoked_count"] == 1
    assert client.get("/api/v1/auth/me", headers=_auth_header(raw_a1)).status_code == 401
    assert client.get("/api/v1/auth/me", headers=_auth_header(raw_a2)).status_code == 200

    # 4. Revoke all revokes all of Alice's remaining unrevoked tokens (active-2 + already-expired) without affecting Bob
    rev_all = client.post(
        "/api/v1/auth/tokens/revoke",
        json={"revoke_all": True},
        headers=_auth_header(raw_a2),
    )
    assert rev_all.status_code == 200
    assert rev_all.json()["revoked_count"] == 2
    assert client.get("/api/v1/auth/me", headers=_auth_header(raw_a2)).status_code == 401
    assert client.get("/api/v1/auth/me", headers=_auth_header(raw_bob)).status_code == 200


def test_token_rotation_atomically_invalidates_old_token(client, db_session):
    user = auth_service.create_user(db_session, "rot_user", "Rot User")
    _, original_raw = auth_service.issue_token(db_session, user, label="desktop")

    rot_resp = client.post(
        "/api/v1/auth/tokens/rotate",
        json={"label": "desktop-v2", "expires_in_days": 30},
        headers=_auth_header(original_raw),
    )
    assert rot_resp.status_code == 200
    rot_data = rot_resp.json()
    new_raw = rot_data["token"]
    assert new_raw != original_raw
    assert rot_data["label"] == "desktop-v2"
    assert rot_data["expires_at"] is not None

    # Old token immediately rejected; new token works
    assert client.get("/api/v1/auth/me", headers=_auth_header(original_raw)).status_code == 401
    me_resp = client.get("/api/v1/auth/me", headers=_auth_header(new_raw))
    assert me_resp.status_code == 200
    assert me_resp.json()["username"] == "rot_user"


def test_dev_local_session_bootstrap_restrictions(monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("ALLOW_DEV_LOCAL_AUTH", "true")
    monkeypatch.setenv("AUTO_CREATE_TABLES", "false")

    dev_app = create_app()
    dev_app.dependency_overrides[get_db] = main_app.dependency_overrides[get_db]

    # Loopback client allowed
    loopback_client = TestClient(dev_app, client=("127.0.0.1", 50000))
    resp = loopback_client.post("/api/v1/auth/local-session")
    assert resp.status_code == 200
    payload = resp.json()
    assert payload["user"]["username"] == auth_service.LOCAL_DEV_USERNAME
    assert loopback_client.get("/api/v1/auth/me", headers=_auth_header(payload["token"])).status_code == 200

    # Remote / non-loopback client strictly rejected
    remote_client = TestClient(dev_app, client=("203.0.113.42", 50000))
    remote_resp = remote_client.post("/api/v1/auth/local-session")
    assert remote_resp.status_code == 403

    # Disabled when ALLOW_DEV_LOCAL_AUTH=false
    monkeypatch.setenv("ALLOW_DEV_LOCAL_AUTH", "false")
    disabled_app = create_app()
    disabled_app.dependency_overrides[get_db] = main_app.dependency_overrides[get_db]
    disabled_client = TestClient(disabled_app, client=("127.0.0.1", 50000))
    assert disabled_client.post("/api/v1/auth/local-session").status_code == 404


@pytest.mark.parametrize("env_name", ["production", "test"])
def test_production_and_test_reject_local_session_bootstrap(monkeypatch, env_name):
    monkeypatch.setenv("APP_ENV", env_name)
    monkeypatch.setenv("ALLOW_DEV_LOCAL_AUTH", "true")
    monkeypatch.setenv("AUTO_CREATE_TABLES", "false")

    assert auth_service.is_dev_local_auth_enabled(env_name) is False

    scoped_app = create_app()
    scoped_app.dependency_overrides[get_db] = main_app.dependency_overrides[get_db]
    loopback_client = TestClient(scoped_app, client=("127.0.0.1", 50000))
    assert loopback_client.post("/api/v1/auth/local-session").status_code == 404


def test_user_ownership_isolation(client, db_session):
    alice = auth_service.create_user(db_session, "owner_a", "Owner A", "UTC")
    bob = auth_service.create_user(db_session, "owner_b", "Owner B", "UTC")
    _, tok_a = auth_service.issue_token(db_session, alice)
    _, tok_b = auth_service.issue_token(db_session, bob)

    # require_resource_owner returns 404 for cross-user or unowned resource
    require_resource_owner(alice.id, alice)
    with pytest.raises(HTTPException) as exc_cross:
        require_resource_owner(alice.id, bob)
    assert exc_cross.value.status_code == 404

    with pytest.raises(HTTPException) as exc_none:
        require_resource_owner(None, alice)
    assert exc_none.value.status_code == 404

    # User B changing timezone does not alter User A
    assert (
        client.patch(
            "/api/v1/auth/me/timezone",
            json={"timezone": "Asia/Tokyo"},
            headers=_auth_header(tok_b),
        ).status_code
        == 200
    )
    me_a = client.get("/api/v1/auth/me", headers=_auth_header(tok_a))
    assert me_a.status_code == 200
    assert me_a.json()["timezone"] == "UTC"


def test_invalid_timezone_rejected_and_default_fallback(client, db_session, monkeypatch):
    user = auth_service.create_user(db_session, "tz_user", "TZ User")
    _, tok = auth_service.issue_token(db_session, user)

    for bad_tz in ("Mars/Olympus", "", "   ", "../UTC", "/America/New_York", "America/New York"):
        resp = client.patch(
            "/api/v1/auth/me/timezone",
            json={"timezone": bad_tz},
            headers=_auth_header(tok),
        )
        assert resp.status_code == 422

    monkeypatch.delenv("LIFEOS_DEFAULT_TIMEZONE", raising=False)
    assert get_default_timezone() == "UTC"

    monkeypatch.setenv("LIFEOS_DEFAULT_TIMEZONE", "Asia/Kolkata")
    assert get_default_timezone() == "Asia/Kolkata"

    monkeypatch.setenv("LIFEOS_DEFAULT_TIMEZONE", "Invalid/Zone")
    assert get_default_timezone() == "UTC"

    assert validate_iana_timezone("America/New_York") == "America/New_York"


def test_authoritative_date_calculation_and_midnight_boundaries():
    # At 2026-12-08 20:00 UTC:
    # - America/New_York (UTC-5) is 15:00 Dec 8
    # - UTC is 20:00 Dec 8
    # - Asia/Kolkata (UTC+5:30) is 01:30 Dec 9
    instant_evening_utc = datetime(2026, 12, 8, 20, 0, 0, tzinfo=timezone.utc)
    assert get_authoritative_today("America/New_York", now_utc=instant_evening_utc) == date(2026, 12, 8)
    assert get_authoritative_today("UTC", now_utc=instant_evening_utc) == date(2026, 12, 8)
    assert get_authoritative_today("Asia/Kolkata", now_utc=instant_evening_utc) == date(2026, 12, 9)

    # At 2026-12-08 04:30 UTC:
    # - America/New_York (UTC-5) is 23:30 Dec 7
    instant_early_utc = datetime(2026, 12, 8, 4, 30, 0, tzinfo=timezone.utc)
    assert get_authoritative_today("America/New_York", now_utc=instant_early_utc) == date(2026, 12, 7)
    assert get_authoritative_today("UTC", now_utc=instant_early_utc) == date(2026, 12, 8)

    # Exact UTC midnight boundary
    before_midnight = datetime(2026, 12, 8, 23, 59, 59, tzinfo=timezone.utc)
    at_midnight = datetime(2026, 12, 9, 0, 0, 0, tzinfo=timezone.utc)
    assert get_authoritative_today("UTC", now_utc=before_midnight) == date(2026, 12, 8)
    assert get_authoritative_today("UTC", now_utc=at_midnight) == date(2026, 12, 9)

    ensure_not_future_date(date(2026, 12, 8), date(2026, 12, 8))
    with pytest.raises(ValueError, match="cannot be after authoritative today"):
        ensure_not_future_date(date(2026, 12, 9), date(2026, 12, 8))


def test_real_lifeos_db_migrated_with_all_existing_records_preserved():
    assert REAL_LIFEOS_DB.exists()
    conn = sqlite3.connect(f"file:{REAL_LIFEOS_DB}?mode=ro", uri=True)
    try:
        conn.execute("PRAGMA foreign_keys = ON")
        cur = conn.cursor()
        assert cur.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
        assert cur.execute("PRAGMA foreign_key_check").fetchall() == []

        version = cur.execute("SELECT version_num FROM alembic_version").fetchone()[0]
        assert version in {
            "e4b08_v0_8_journey_reality_engine",
            "f9c09_v0_9_data_security_ownership",
            "a1d10_v1_0_database_hardening",
            "b2e11_v1_1_hybrid_lifeos_modules",
        }

        markers = dict(
            cur.execute(
                "SELECT table_name, created_by_migration FROM migration_ownership_markers "
                "WHERE revision_id = 'd3a07_v0_7_trackers'"
            ).fetchall()
        )
        assert markers == {"trackers": 0, "tracker_logs": 0}

        for tbl in ("tasks", "habits", "trackers", "goals", "settings"):
            count = cur.execute(f'SELECT COUNT(*) FROM "{tbl}"').fetchone()[0]
            assert count >= 1, f"Expected preserved records in {tbl}"
    finally:
        conn.close()


def test_dev_local_session_lifecycle_reuse_concurrency_expiry_and_journey_creation(
    monkeypatch, db_session
):
    from sqlalchemy.exc import IntegrityError
    from app.models.setting import Setting
    from app.models.user import User

    db_session.query(Setting).delete()
    db_session.query(UserAuthToken).delete()
    db_session.query(User).delete()
    db_session.commit()

    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.setenv("ALLOW_DEV_LOCAL_AUTH", "true")
    monkeypatch.setenv("AUTO_CREATE_TABLES", "false")

    dev_app = create_app()
    dev_app.dependency_overrides[get_db] = main_app.dependency_overrides[get_db]
    loopback_client = TestClient(dev_app, client=("127.0.0.1", 50000))

    # 1. Fresh DB (0 users, 0 tokens): bootstrap creates 1 local_owner user and 1 token
    assert db_session.query(User).count() == 0
    assert db_session.query(UserAuthToken).count() == 0
    boot_resp = loopback_client.post("/api/v1/auth/local-session")
    assert boot_resp.status_code == 200
    boot_data = boot_resp.json()
    tok1 = boot_data["token"]
    tok1_id = boot_data["token_id"]
    assert boot_data["user"]["username"] == auth_service.LOCAL_DEV_USERNAME
    assert db_session.query(User).count() == 1
    assert db_session.query(UserAuthToken).count() == 1

    # 2. Existing valid session passed on /local-session reuses token_id with 0 duplicate tokens
    reuse_resp = loopback_client.post(
        "/api/v1/auth/local-session",
        headers=_auth_header(tok1),
    )
    assert reuse_resp.status_code == 200
    reuse_data = reuse_resp.json()
    assert reuse_data["token"] == tok1
    assert reuse_data["token_id"] == tok1_id
    assert db_session.query(User).count() == 1
    assert db_session.query(UserAuthToken).count() == 1

    # Concurrent ensure_local_dev_user IntegrityError recovery returns existing user cleanly
    orig_create = auth_service.create_user
    real_find = auth_service.find_user_by_username

    def _simulate_race(db, username, display_name, timezone_name=None, *, commit=True):
        raise IntegrityError("INSERT INTO users ...", {}, Exception("UNIQUE constraint"))

    # First simulate miss then IntegrityError while real user row exists
    calls = {"count": 0}

    def _racy_find(db, u):
        calls["count"] += 1
        if calls["count"] == 1:
            return None
        return db.query(User).filter(User.username == auth_service.LOCAL_DEV_USERNAME).first()

    monkeypatch.setattr(auth_service, "find_user_by_username", _racy_find)
    monkeypatch.setattr(auth_service, "create_user", _simulate_race)
    try:
        recovered = auth_service.ensure_local_dev_user(db_session)
        assert recovered.username == auth_service.LOCAL_DEV_USERNAME
    finally:
        monkeypatch.setattr(auth_service, "find_user_by_username", real_find)
        monkeypatch.setattr(auth_service, "create_user", orig_create)

    # IPv4-mapped IPv6 loopback is permitted while non-loopback stays 403
    v6_client = TestClient(dev_app, client=("::ffff:127.0.0.1", 50000))
    v6_resp = v6_client.post("/api/v1/auth/local-session", headers=_auth_header(tok1))
    assert v6_resp.status_code == 200
    assert v6_resp.json()["token_id"] == tok1_id

    remote_client = TestClient(dev_app, client=("198.51.100.10", 50000))
    assert remote_client.post("/api/v1/auth/local-session").status_code == 403

    # 3. Revoked or expired tokens are rejected by /me and re-bootstrapped cleanly for same user
    rev_resp = loopback_client.post(
        "/api/v1/auth/tokens/revoke",
        json={"revoke_all": False},
        headers=_auth_header(tok1),
    )
    assert rev_resp.status_code == 200
    assert loopback_client.get("/api/v1/auth/me", headers=_auth_header(tok1)).status_code == 401

    reboot_resp = loopback_client.post(
        "/api/v1/auth/local-session",
        headers=_auth_header(tok1),
    )
    assert reboot_resp.status_code == 200
    tok2 = reboot_resp.json()["token"]
    assert tok2 != tok1
    assert db_session.query(User).count() == 1
    assert loopback_client.get("/api/v1/auth/me", headers=_auth_header(tok2)).status_code == 200

    # Expired token also triggers fresh replacement token for same user
    past_expiry = datetime.now(timezone.utc) - timedelta(minutes=1)
    user = db_session.query(User).filter(User.username == auth_service.LOCAL_DEV_USERNAME).first()
    _, expired_raw = auth_service.issue_token(
        db_session, user, label="expired-dev", expires_at=past_expiry
    )
    assert loopback_client.get("/api/v1/auth/me", headers=_auth_header(expired_raw)).status_code == 401
    reboot2 = loopback_client.post("/api/v1/auth/local-session", headers=_auth_header(expired_raw))
    assert reboot2.status_code == 200
    tok3 = reboot2.json()["token"]
    assert tok3 != expired_raw
    assert db_session.query(User).count() == 1

    # 4. Journey creation after dev bootstrap works seamlessly and scopes ownership to local_owner
    create_j = loopback_client.post(
        "/api/v1/journeys/",
        json={
            "title": "Dev Bootstrap Journey",
            "category": "Learning",
            "target_active_days": 30,
        },
        headers=_auth_header(tok3),
    )
    assert create_j.status_code == 201
    list_j = loopback_client.get("/api/v1/journeys/", headers=_auth_header(tok3))
    assert list_j.status_code == 200
    assert len(list_j.json()) == 1
    assert list_j.json()[0]["title"] == "Dev Bootstrap Journey"

    # 5. Production fallback keeps local-session disabled (404) & enforces Bearer auth (401)
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("ALLOW_DEV_LOCAL_AUTH", "true")
    prod_app = create_app()
    prod_app.dependency_overrides[get_db] = main_app.dependency_overrides[get_db]
    prod_client = TestClient(prod_app, client=("127.0.0.1", 50000))
    assert prod_client.post("/api/v1/auth/local-session").status_code == 404
    assert prod_client.get("/api/v1/journeys/").status_code == 401

"""Milestone 2 verification tests: Production CLI provisioning & end-to-end auth verification."""
from datetime import date, datetime, timedelta, timezone
import io
import logging
from pathlib import Path
import sqlite3
import subprocess
import sys

from alembic import command
from alembic.config import Config
from fastapi import HTTPException
from fastapi.testclient import TestClient
import pytest
import sqlalchemy as sa
from sqlalchemy import event
from sqlalchemy.orm import sessionmaker

from app.api.deps import require_resource_owner
from app.cli import auth as cli_auth
from app.db.session import get_db
from app.main import create_app
from app.models.user import User, UserAuthToken
from app.services import auth_service
from app.services.time_authority import get_authoritative_today

PROJECT_ROOT = Path(__file__).resolve().parents[1]
ALEMBIC_INI = PROJECT_ROOT / "alembic.ini"


def _setup_migrated_sqlite(db_path: Path) -> str:
    cfg = Config(str(ALEMBIC_INI))
    url = f"sqlite:///{db_path}"
    cfg.set_main_option("sqlalchemy.url", url)
    command.upgrade(cfg, "head")
    return url


def _extract_token_from_stdout(stdout_text: str) -> str:
    tokens = [
        line.strip()
        for line in stdout_text.splitlines()
        if line.strip().startswith(auth_service.TOKEN_PREFIX)
    ]
    assert len(tokens) == 1, f"Expected raw token printed exactly once, got {len(tokens)}"
    return tokens[0]


def test_cli_requires_explicit_production_env_and_database_url(monkeypatch, tmp_path: Path):
    db_url = _setup_migrated_sqlite(tmp_path / "env_check.db")

    for bad_env in ("", "development", "test"):
        if bad_env:
            monkeypatch.setenv("APP_ENV", bad_env)
        else:
            monkeypatch.delenv("APP_ENV", raising=False)
        monkeypatch.setenv("DATABASE_URL", db_url)

        out, err = io.StringIO(), io.StringIO()
        code = cli_auth.main(
            ["provision-user", "--username", "op1", "--display-name", "Op 1"],
            stdout=out,
            stderr=err,
        )
        assert code == 2
        assert "APP_ENV must be explicitly set to 'production'" in err.getvalue()
        assert out.getvalue() == ""

    # Missing DATABASE_URL even when APP_ENV=production
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    out, err = io.StringIO(), io.StringIO()
    code = cli_auth.main(
        ["provision-user", "--username", "op1", "--display-name", "Op 1"],
        stdout=out,
        stderr=err,
    )
    assert code == 2
    assert "DATABASE_URL must be explicitly configured" in err.getvalue()
    assert out.getvalue() == ""


def test_cli_provision_user_and_full_production_auth_lifecycle(
    monkeypatch, tmp_path: Path, caplog
):
    caplog.set_level(logging.DEBUG)
    db_path = tmp_path / "prod_sim.db"
    db_url = _setup_migrated_sqlite(db_path)

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("AUTO_CREATE_TABLES", "false")
    monkeypatch.setenv("ALLOW_DEV_LOCAL_AUTH", "true")

    out, err = io.StringIO(), io.StringIO()
    code = cli_auth.main(
        [
            "provision-user",
            "--username",
            "rishi_prod",
            "--display-name",
            "Rishi Prod",
            "--timezone",
            "Asia/Kolkata",
            "--expires-in-days",
            "30",
        ],
        stdout=out,
        stderr=err,
    )
    assert code == 0, err.getvalue()
    assert err.getvalue() == ""

    initial_raw = _extract_token_from_stdout(out.getvalue())
    assert initial_raw not in caplog.text
    assert initial_raw not in err.getvalue()

    # Verify DB stores ONLY SHA-256 hash
    conn = sqlite3.connect(str(db_path))
    try:
        token_rows = conn.execute("SELECT token_hash FROM user_auth_tokens").fetchall()
        assert len(token_rows) == 1
        assert token_rows[0][0] == auth_service.hash_token(initial_raw)
        assert token_rows[0][0] != initial_raw
    finally:
        conn.close()

    # Mount production FastAPI app against prod_sim.db
    prod_engine = sa.create_engine(db_url, connect_args={"check_same_thread": False})
    ProdSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=prod_engine)

    def _override_prod_db():
        db = ProdSessionLocal()
        try:
            yield db
        finally:
            db.close()

    prod_app = create_app()
    prod_app.dependency_overrides[get_db] = _override_prod_db

    try:
        # No dev local-session route or public user provisioning routes exist in production
        client = TestClient(prod_app, client=("127.0.0.1", 50000))
        assert client.post("/api/v1/auth/local-session").status_code == 404
        paths = set(prod_app.openapi()["paths"].keys())
        assert "/api/v1/auth/local-session" not in paths
        assert "/api/v1/auth/provision-user" not in paths
        assert "/api/v1/auth/issue-token" not in paths

        # 1. Production user obtains & uses their initial CLI token; GET remains read-only
        write_statements: list[str] = []

        def _track_writes(_c, _cur, statement, _p, _ctx, _many):
            verb = statement.lstrip().split(" ", 1)[0].upper()
            if verb in ("INSERT", "UPDATE", "DELETE", "REPLACE"):
                write_statements.append(statement)

        event.listen(prod_engine, "before_cursor_execute", _track_writes)
        try:
            me_resp = client.get(
                "/api/v1/auth/me", headers={"Authorization": f"Bearer {initial_raw}"}
            )
        finally:
            event.remove(prod_engine, "before_cursor_execute", _track_writes)

        assert me_resp.status_code == 200
        assert me_resp.json()["username"] == "rishi_prod"
        assert me_resp.json()["timezone"] == "Asia/Kolkata"
        assert write_statements == []

        # 2. Timezone update persists & changes authoritative date calculation
        tz_resp = client.patch(
            "/api/v1/auth/me/timezone",
            json={"timezone": "America/New_York"},
            headers={"Authorization": f"Bearer {initial_raw}"},
        )
        assert tz_resp.status_code == 200
        assert tz_resp.json()["timezone"] == "America/New_York"

        with ProdSessionLocal() as check_db:
            persisted_user = auth_service.find_user_by_username(check_db, "rishi_prod")
            assert persisted_user is not None
            assert persisted_user.timezone == "America/New_York"
            fixed_utc = datetime(2026, 12, 8, 20, 0, 0, tzinfo=timezone.utc)
            assert get_authoritative_today(persisted_user, now_utc=fixed_utc) == date(2026, 12, 8)
            assert get_authoritative_today("Asia/Kolkata", now_utc=fixed_utc) == date(2026, 12, 9)

        # 3. Token rotation returns usable replacement & invalidates initial token immediately
        rot_resp = client.post(
            "/api/v1/auth/tokens/rotate",
            json={"label": "prod-rotated", "expires_in_days": 60},
            headers={"Authorization": f"Bearer {initial_raw}"},
        )
        assert rot_resp.status_code == 200
        rotated_raw = rot_resp.json()["token"]
        assert rotated_raw != initial_raw

        assert (
            client.get(
                "/api/v1/auth/me", headers={"Authorization": f"Bearer {initial_raw}"}
            ).status_code
            == 401
        )
        assert (
            client.get(
                "/api/v1/auth/me", headers={"Authorization": f"Bearer {rotated_raw}"}
            ).status_code
            == 200
        )

        # 4. Revocation immediately invalidates rotated token
        rev_resp = client.post(
            "/api/v1/auth/tokens/revoke",
            json={"revoke_all": False},
            headers={"Authorization": f"Bearer {rotated_raw}"},
        )
        assert rev_resp.status_code == 200
        assert rev_resp.json()["revoked_count"] == 1
        assert (
            client.get(
                "/api/v1/auth/me", headers={"Authorization": f"Bearer {rotated_raw}"}
            ).status_code
            == 401
        )
    finally:
        prod_engine.dispose()


def test_cli_prevents_duplicate_and_case_ambiguous_identities(monkeypatch, tmp_path: Path):
    db_path = tmp_path / "dup_check.db"
    db_url = _setup_migrated_sqlite(db_path)

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DATABASE_URL", db_url)

    out1, err1 = io.StringIO(), io.StringIO()
    assert (
        cli_auth.main(
            ["provision-user", "--username", "Alice_Prod", "--display-name", "Alice"],
            stdout=out1,
            stderr=err1,
        )
        == 0
    )

    for dup_name in ("Alice_Prod", "alice_prod", "  ALICE_PROD  "):
        out_dup, err_dup = io.StringIO(), io.StringIO()
        code = cli_auth.main(
            ["provision-user", "--username", dup_name, "--display-name", "Duplicate"],
            stdout=out_dup,
            stderr=err_dup,
        )
        assert code == 1
        assert "already exists" in err_dup.getvalue()
        assert out_dup.getvalue() == ""

    conn = sqlite3.connect(str(db_path))
    try:
        user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        assert user_count == 1
    finally:
        conn.close()


def test_cli_rejects_invalid_inputs_without_creating_user(monkeypatch, tmp_path: Path):
    db_path = tmp_path / "invalid_inputs.db"
    db_url = _setup_migrated_sqlite(db_path)

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DATABASE_URL", db_url)

    bad_invocations = [
        ["provision-user", "--username", "u1", "--display-name", "U1", "--timezone", "Mars/Olympus"],
        ["provision-user", "--username", "bad user!", "--display-name", "U1"],
        ["provision-user", "--username", "u2", "--display-name", "U2", "--expires-in-days", "0"],
    ]
    for argv in bad_invocations:
        out, err = io.StringIO(), io.StringIO()
        code = cli_auth.main(argv, stdout=out, stderr=err)
        assert code != 0
        assert out.getvalue() == ""

    conn = sqlite3.connect(str(db_path))
    try:
        assert conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM user_auth_tokens").fetchone()[0] == 0
    finally:
        conn.close()


def test_cli_issue_token_revoke_all_cross_user_404_and_expired_rejection(
    monkeypatch, tmp_path: Path
):
    db_path = tmp_path / "ops_multi.db"
    db_url = _setup_migrated_sqlite(db_path)

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("DATABASE_URL", db_url)
    monkeypatch.setenv("AUTO_CREATE_TABLES", "false")

    out_a, err_a = io.StringIO(), io.StringIO()
    assert (
        cli_auth.main(
            ["provision-user", "--username", "prod_a", "--display-name", "Prod A"],
            stdout=out_a,
            stderr=err_a,
        )
        == 0
    )
    tok_a1 = _extract_token_from_stdout(out_a.getvalue())

    out_b, err_b = io.StringIO(), io.StringIO()
    assert (
        cli_auth.main(
            ["provision-user", "--username", "prod_b", "--display-name", "Prod B"],
            stdout=out_b,
            stderr=err_b,
        )
        == 0
    )
    tok_b = _extract_token_from_stdout(out_b.getvalue())

    # issue-token for prod_a works; missing user fails cleanly
    out_a2, err_a2 = io.StringIO(), io.StringIO()
    assert (
        cli_auth.main(
            ["issue-token", "--username", "prod_a", "--label", "ci-bot"],
            stdout=out_a2,
            stderr=err_a2,
        )
        == 0
    )
    tok_a2 = _extract_token_from_stdout(out_a2.getvalue())

    out_missing, err_missing = io.StringIO(), io.StringIO()
    assert (
        cli_auth.main(
            ["issue-token", "--username", "nonexistent"],
            stdout=out_missing,
            stderr=err_missing,
        )
        == 1
    )

    eng = sa.create_engine(db_url, connect_args={"check_same_thread": False})
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng)

    def _override_db():
        db = SessionLocal()
        try:
            yield db
        finally:
            db.close()

    prod_app = create_app()
    prod_app.dependency_overrides[get_db] = _override_db

    try:
        client = TestClient(prod_app)

        # Cross-user ownership consistently returns 404
        with SessionLocal() as db:
            user_a = auth_service.find_user_by_username(db, "prod_a")
            user_b = auth_service.find_user_by_username(db, "prod_b")
            assert user_a is not None and user_b is not None
            with pytest.raises(HTTPException) as exc:
                require_resource_owner(user_a.id, user_b)
            assert exc.value.status_code == 404

            # Issue an expired token for prod_b and confirm 401
            _, expired_b = auth_service.issue_token(
                db,
                user_b,
                label="expired",
                expires_at=datetime.now(timezone.utc) - timedelta(seconds=10),
            )

        assert (
            client.get(
                "/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_b}"}
            ).status_code
            == 401
        )

        # revoke-all-tokens via CLI invalidates both of prod_a's tokens while leaving prod_b valid
        out_rev, err_rev = io.StringIO(), io.StringIO()
        assert (
            cli_auth.main(["revoke-all-tokens", "--username", "prod_a"], stdout=out_rev, stderr=err_rev)
            == 0
        )
        assert "Revoked 2 active token(s)" in out_rev.getvalue()

        assert (
            client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok_a1}"}).status_code
            == 401
        )
        assert (
            client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok_a2}"}).status_code
            == 401
        )
        assert (
            client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok_b}"}).status_code
            == 200
        )
    finally:
        eng.dispose()


def test_cli_module_help_invocation():
    proc = subprocess.run(
        [sys.executable, "-m", "app.cli.auth", "--help"],
        cwd=str(PROJECT_ROOT),
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0
    for cmd in ("provision-user", "issue-token", "revoke-all-tokens"):
        assert cmd in proc.stdout

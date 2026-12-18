import logging
import os
from typing import Optional, Tuple

from dotenv import load_dotenv
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.orm import sessionmaker

load_dotenv()

logger = logging.getLogger(__name__)
DEFAULT_SQLITE_URL = "sqlite:///./lifeos.db"


def get_app_env() -> str:
    """Return normalized runtime environment (`development`, `test`, or `production`)."""
    return os.getenv("APP_ENV", "development").strip().lower() or "development"


def should_auto_create_tables() -> bool:
    """Disable implicit Base.metadata.create_all() in production; allow configurable dev/test startup."""
    if get_app_env() == "production":
        return False
    return os.getenv("AUTO_CREATE_TABLES", "true").strip().lower() == "true"


def _redact_db_url(raw_url: str) -> str:
    """Redact credentials when logging database URLs."""
    try:
        return make_url(raw_url).render_as_string(hide_password=True)
    except Exception:
        return "<unparseable-database-url>"


def resolve_database_url(
    database_url: Optional[str] = None,
    app_env: Optional[str] = None,
    allow_sqlite_fallback: Optional[bool] = None,
) -> Tuple[str, str, bool]:
    """
    Resolve the primary database URL and whether SQLite fallback is permitted.

    In `production` and `test`, silent fallback to SQLite is strictly disabled.
    In `production`, `DATABASE_URL` must be explicitly configured.
    """
    env = (app_env if app_env is not None else get_app_env()).strip().lower() or "development"
    raw_url = database_url if database_url is not None else os.getenv("DATABASE_URL")

    if env in ("production", "test"):
        fallback_allowed = False
    elif allow_sqlite_fallback is not None:
        fallback_allowed = bool(allow_sqlite_fallback)
    else:
        fallback_allowed = os.getenv("ALLOW_SQLITE_FALLBACK", "true").strip().lower() == "true"

    if env == "production":
        if not raw_url or not raw_url.strip():
            raise RuntimeError(
                "DATABASE_URL must be explicitly configured when APP_ENV=production."
            )
        return raw_url.strip(), env, fallback_allowed

    if not raw_url or not raw_url.strip():
        return DEFAULT_SQLITE_URL, env, fallback_allowed

    return raw_url.strip(), env, fallback_allowed


def create_app_engine(
    database_url: Optional[str] = None,
    app_env: Optional[str] = None,
    allow_sqlite_fallback: Optional[bool] = None,
) -> Tuple[Engine, str]:
    """
    Create and verify the SQLAlchemy engine with environment-safe fallback behavior.

    Production and test environments fail fast when the configured database is unreachable.
    """
    url, env, fallback_allowed = resolve_database_url(
        database_url=database_url,
        app_env=app_env,
        allow_sqlite_fallback=allow_sqlite_fallback,
    )

    try:
        connect_args = {"check_same_thread": False} if url.startswith("sqlite") else {}
        eng = create_engine(url, connect_args=connect_args, pool_pre_ping=True)
        if url.startswith("sqlite"):
            @event.listens_for(eng, "connect")
            def _set_sqlite_pragma(dbapi_connection, _connection_record):
                cursor = dbapi_connection.cursor()
                cursor.execute("PRAGMA foreign_keys=ON")
                cursor.close()
        with eng.connect():
            pass
        return eng, url
    except Exception as err:
        if env in ("production", "test") or not fallback_allowed or url.startswith("sqlite"):
            raise RuntimeError(
                f"Database connection failed for APP_ENV={env} ({_redact_db_url(url)}): {err}"
            ) from err

        logger.warning(
            "Primary DATABASE_URL unreachable in development (%s); falling back to local SQLite (%s): %s",
            _redact_db_url(url),
            DEFAULT_SQLITE_URL,
            err,
        )
        fallback_engine = create_engine(
            DEFAULT_SQLITE_URL,
            connect_args={"check_same_thread": False},
            pool_pre_ping=True,
        )
        @event.listens_for(fallback_engine, "connect")
        def _set_sqlite_fallback_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()
        return fallback_engine, DEFAULT_SQLITE_URL


engine, DATABASE_URL = create_app_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    """
    Dependency that provides a SQLAlchemy database session for API requests.
    Closes the session automatically after request completion.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

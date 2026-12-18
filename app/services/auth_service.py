"""
Authentication and token lifecycle service.

Security & Isolation Architecture:
- Raw Bearer tokens use `secrets.token_urlsafe(32)` and are NEVER logged or stored in plaintext.
- Only SHA-256 hex digests (`token_hash`) are persisted in `user_auth_tokens`.
- Trade-off note: Local desktop/single-user development stores the Bearer token in frontend
  `localStorage` (`lifeos_auth_token`), which simplifies local CORS dev (`localhost:3000` -> `:8000`)
  but relies on strict XSS hygiene (no unsafe HTML injection). Auth extraction lives exclusively
  in `app/api/deps.py`, allowing production `HttpOnly` cookie transport to be added later without
  rewriting journey or user business logic.
"""
from datetime import datetime, timedelta
import hashlib
import hmac
import os
import re
import secrets
from typing import Optional, Tuple

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.session import get_app_env
from app.models.user import User, UserAuthToken
from app.services.time_authority import get_default_timezone, get_utc_now, validate_iana_timezone

TOKEN_PREFIX = "los_"
LOCAL_DEV_USERNAME = "local_owner"
_USERNAME_RE = re.compile(r"^[A-Za-z0-9._-]{2,100}$")


def validate_username(username: str) -> str:
    """Validate canonical username characters and length to prevent ambiguous identities."""
    if not isinstance(username, str):
        raise ValueError("Username must be a string.")
    cleaned = username.strip()
    if not _USERNAME_RE.match(cleaned):
        raise ValueError(
            "Username must be 2-100 characters and contain only letters, digits, '.', '_', or '-'."
        )
    return cleaned


def find_user_by_username(db: Session, username: str) -> Optional[User]:
    """Lookup user case-insensitively by username."""
    cleaned = username.strip().lower()
    if not cleaned:
        return None
    return db.query(User).filter(func.lower(User.username) == cleaned).first()


def generate_raw_token() -> str:
    """Generate a high-entropy CSPRNG Bearer token. Caller must never log the return value."""
    return f"{TOKEN_PREFIX}{secrets.token_urlsafe(32)}"


def hash_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest of a raw Bearer token for persistence and lookup."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def is_dev_local_auth_enabled(app_env: Optional[str] = None) -> bool:
    """
    Allow zero-credential local-session bootstrap ONLY in `development` when explicitly enabled.
    Strictly disabled in `production` and `test`.
    """
    env = (app_env if app_env is not None else get_app_env()).strip().lower() or "development"
    if env != "development":
        return False
    return os.getenv("ALLOW_DEV_LOCAL_AUTH", "false").strip().lower() == "true"


def create_user(
    db: Session,
    username: str,
    display_name: str,
    timezone_name: Optional[str] = None,
    *,
    commit: bool = True,
) -> User:
    """Create a user with validated username/timezone and case-insensitive uniqueness check."""
    clean_username = validate_username(username)
    if find_user_by_username(db, clean_username) is not None:
        raise ValueError(
            f"User '{clean_username}' already exists (case-insensitive identity match)."
        )
    tz = (
        validate_iana_timezone(timezone_name)
        if timezone_name is not None
        else get_default_timezone()
    )
    user = User(
        username=clean_username,
        display_name=display_name.strip() or clean_username,
        timezone=tz,
        is_active=True,
    )
    db.add(user)
    if commit:
        db.commit()
        db.refresh(user)
    else:
        db.flush()
    return user


def ensure_local_dev_user(db: Session) -> User:
    """Fetch or provision the default local development owner user safely under concurrency."""
    existing = find_user_by_username(db, LOCAL_DEV_USERNAME)
    if existing is not None:
        return existing
    try:
        return create_user(db, LOCAL_DEV_USERNAME, "Local User")
    except IntegrityError:
        db.rollback()
        existing = find_user_by_username(db, LOCAL_DEV_USERNAME)
        if existing is not None:
            return existing
        raise


def issue_token(
    db: Session,
    user: User,
    label: str = "default",
    expires_in_days: Optional[int] = None,
    expires_at: Optional[datetime] = None,
    now_utc: Optional[datetime] = None,
    *,
    commit: bool = True,
) -> Tuple[UserAuthToken, str]:
    """
    Issue a new API token for `user`, persisting only its SHA-256 digest.
    Returns `(token_record, raw_token)` where `raw_token` is shown once and never stored.
    """
    if expires_in_days is not None and expires_in_days < 1:
        raise ValueError("expires_in_days must be at least 1.")

    current_utc = get_utc_now(now_utc)
    if expires_at is not None:
        effective_expiry = get_utc_now(expires_at)
    elif expires_in_days is not None:
        effective_expiry = current_utc + timedelta(days=expires_in_days)
    else:
        effective_expiry = None

    raw_token = generate_raw_token()
    token_record = UserAuthToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        label=(label.strip() or "default")[:80],
        expires_at=effective_expiry,
    )
    db.add(token_record)
    if commit:
        db.commit()
        db.refresh(token_record)
    else:
        db.flush()
    return token_record, raw_token


def provision_user_with_token(
    db: Session,
    username: str,
    display_name: str,
    timezone_name: Optional[str] = None,
    label: str = "initial-prod",
    expires_in_days: Optional[int] = None,
) -> Tuple[User, UserAuthToken, str]:
    """Atomically create a user and issue their initial Bearer token in one transaction."""
    user = create_user(
        db,
        username=username,
        display_name=display_name,
        timezone_name=timezone_name,
        commit=False,
    )
    token_record, raw_token = issue_token(
        db,
        user=user,
        label=label,
        expires_in_days=expires_in_days,
        commit=False,
    )
    db.commit()
    db.refresh(user)
    db.refresh(token_record)
    return user, token_record, raw_token


def authenticate_token(
    db: Session,
    raw_token: str,
    *,
    now_utc: Optional[datetime] = None,
    touch_last_used: bool = True,
) -> Optional[Tuple[User, UserAuthToken]]:
    """
    Validate a raw Bearer token against persisted hashed tokens.
    Returns `(user, token_record)` or `None` if missing, invalid, revoked, expired, or inactive.
    """
    if not raw_token or not raw_token.strip():
        return None

    candidate_hash = hash_token(raw_token.strip())
    token_record = (
        db.query(UserAuthToken)
        .filter(UserAuthToken.token_hash == candidate_hash)
        .first()
    )
    if token_record is None:
        return None
    if not hmac.compare_digest(token_record.token_hash, candidate_hash):
        return None
    if token_record.revoked_at is not None:
        return None

    current_utc = get_utc_now(now_utc)
    if token_record.expires_at is not None:
        expires_utc = get_utc_now(token_record.expires_at)
        if expires_utc <= current_utc:
            return None

    user = db.query(User).filter(User.id == token_record.user_id).first()
    if user is None or not user.is_active:
        return None

    if touch_last_used:
        token_record.last_used_at = current_utc
        db.commit()
        db.refresh(token_record)

    return user, token_record


def rotate_token(
    db: Session,
    user: User,
    current_token: UserAuthToken,
    label: Optional[str] = None,
    expires_in_days: Optional[int] = None,
    now_utc: Optional[datetime] = None,
) -> Tuple[UserAuthToken, str]:
    """Atomically revoke `current_token` and issue a fresh replacement token for `user`."""
    current_utc = get_utc_now(now_utc)
    current_token.revoked_at = current_utc

    effective_expiry = (
        current_utc + timedelta(days=expires_in_days)
        if expires_in_days is not None
        else None
    )
    raw_token = generate_raw_token()
    new_token = UserAuthToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        label=((label.strip() if label else current_token.label) or "default")[:80],
        expires_at=effective_expiry,
    )
    db.add(new_token)
    db.commit()
    db.refresh(new_token)
    return new_token, raw_token


def revoke_all_user_tokens(
    db: Session,
    user: User,
    now_utc: Optional[datetime] = None,
) -> int:
    """Revoke all unrevoked tokens belonging strictly to `user`."""
    current_utc = get_utc_now(now_utc)
    active_tokens = (
        db.query(UserAuthToken)
        .filter(
            UserAuthToken.user_id == user.id,
            UserAuthToken.revoked_at.is_(None),
        )
        .all()
    )
    for tok in active_tokens:
        tok.revoked_at = current_utc
    db.commit()
    return len(active_tokens)


def revoke_token(
    db: Session,
    user: User,
    current_token: UserAuthToken,
    revoke_all: bool = False,
    now_utc: Optional[datetime] = None,
) -> int:
    """Revoke caller's current token or all active tokens belonging strictly to `user`."""
    if revoke_all:
        return revoke_all_user_tokens(db, user, now_utc=now_utc)

    current_utc = get_utc_now(now_utc)
    if current_token.user_id != user.id:
        return 0
    if current_token.revoked_at is None:
        current_token.revoked_at = current_utc
        db.commit()
        return 1
    return 0


def update_user_timezone(db: Session, user: User, timezone_name: str) -> User:
    """Validate and update `user.timezone`."""
    user.timezone = validate_iana_timezone(timezone_name)
    db.commit()
    db.refresh(user)
    return user


def deactivate_user_account(
    db: Session,
    user: User,
    now_utc: Optional[datetime] = None,
) -> Tuple[User, int]:
    """
    Soft-deactivate `user` (`is_active=False`, `deactivated_at`) and immediately revoke
    all active API tokens in one transaction without deleting user data.
    """
    current_utc = get_utc_now(now_utc)
    user.is_active = False
    user.deactivated_at = current_utc

    active_tokens = (
        db.query(UserAuthToken)
        .filter(
            UserAuthToken.user_id == user.id,
            UserAuthToken.revoked_at.is_(None),
        )
        .all()
    )
    for tok in active_tokens:
        tok.revoked_at = current_utc

    db.commit()
    db.refresh(user)
    return user, len(active_tokens)


def _serialize_datetime(val: object) -> object:
    if isinstance(val, datetime):
        return val.isoformat()
    if hasattr(val, "isoformat"):
        return val.isoformat()
    return val


def export_user_account_data(db: Session, user: User) -> dict:
    """
    Export all records owned by `user` across every user-owned table.
    Explicitly excludes `user_auth_tokens` and `token_hash` secrets.
    """
    from app.models.daily_review import DailyReview
    from app.models.goal import Goal
    from app.models.habit import Habit
    from app.models.journey import Journey
    from app.models.note import StickyNote
    from app.models.setting import Setting
    from app.models.task import Task
    from app.models.tracker import Tracker

    def row_dict(obj: object) -> dict:
        data = {}
        for col in obj.__table__.columns:  # type: ignore[attr-defined]
            data[col.name] = _serialize_datetime(getattr(obj, col.name))
        return data

    tasks = db.query(Task).filter(Task.owner_user_id == user.id).order_by(Task.id.asc()).all()
    habits = db.query(Habit).filter(Habit.owner_user_id == user.id).order_by(Habit.id.asc()).all()
    goals = db.query(Goal).filter(Goal.owner_user_id == user.id).order_by(Goal.id.asc()).all()
    notes = (
        db.query(StickyNote)
        .filter(StickyNote.owner_user_id == user.id)
        .order_by(StickyNote.id.asc())
        .all()
    )
    trackers = (
        db.query(Tracker).filter(Tracker.owner_user_id == user.id).order_by(Tracker.id.asc()).all()
    )
    reviews = (
        db.query(DailyReview)
        .filter(DailyReview.owner_user_id == user.id)
        .order_by(DailyReview.id.asc())
        .all()
    )
    settings = (
        db.query(Setting).filter(Setting.owner_user_id == user.id).order_by(Setting.id.asc()).all()
    )
    journeys = (
        db.query(Journey).filter(Journey.owner_user_id == user.id).order_by(Journey.id.asc()).all()
    )

    return {
        "exported_at": get_utc_now(),
        "tasks": [
            {
                **row_dict(t),
                "priority": t.priority.value if hasattr(t.priority, "value") else t.priority,
            }
            for t in tasks
        ],
        "habits": [
            {**row_dict(h), "logs": [row_dict(log) for log in h.logs]}
            for h in habits
        ],
        "goals": [
            {**row_dict(g), "milestones": [row_dict(m) for m in g.milestones]}
            for g in goals
        ],
        "notes": [
            {**row_dict(n), "checklist_items": [row_dict(item) for item in n.checklist_items]}
            for n in notes
        ],
        "trackers": [
            {**row_dict(tr), "logs": [row_dict(log) for log in tr.logs]}
            for tr in trackers
        ],
        "daily_reviews": [row_dict(r) for r in reviews],
        "settings": [row_dict(s) for s in settings],
        "journeys": [
            {
                **row_dict(j),
                "pause_periods": [row_dict(p) for p in j.pause_periods],
                "templates": [row_dict(tpl) for tpl in j.templates],
                "day_plans": [
                    {
                        **row_dict(dp),
                        "commitments": [
                            {
                                **row_dict(c),
                                "execution_log": row_dict(c.execution_log)
                                if c.execution_log
                                else None,
                            }
                            for c in dp.commitments
                        ],
                    }
                    for dp in j.day_plans
                ],
            }
            for j in journeys
        ],
    }

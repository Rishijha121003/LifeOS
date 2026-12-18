"""Authoritative server-side timezone validation and date calculation."""
from datetime import date, datetime, timezone
import logging
import os
from typing import Any, Optional, Union
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError, available_timezones

logger = logging.getLogger(__name__)
DEFAULT_FALLBACK_TIMEZONE = "UTC"


def validate_iana_timezone(tz_name: str) -> str:
    """
    Validate and normalize an IANA timezone identifier using zoneinfo.ZoneInfo.
    Rejects empty strings, relative/traversal keys, and unknown timezone names.
    """
    if not isinstance(tz_name, str):
        raise ValueError("Timezone must be a string.")
    cleaned = tz_name.strip()
    if (
        not cleaned
        or len(cleaned) > 64
        or cleaned.startswith("/")
        or cleaned.endswith("/")
        or ".." in cleaned
        or "\\" in cleaned
        or any(ch.isspace() for ch in cleaned)
    ):
        raise ValueError(f"Invalid IANA timezone: {tz_name!r}")

    known = available_timezones()
    if known and cleaned != "UTC" and cleaned not in known:
        raise ValueError(f"Unknown IANA timezone: {tz_name!r}")

    try:
        ZoneInfo(cleaned)
    except (ZoneInfoNotFoundError, ValueError, KeyError) as err:
        raise ValueError(f"Invalid IANA timezone: {tz_name!r}") from err

    return cleaned


def get_default_timezone() -> str:
    """
    Resolve default timezone from LIFEOS_DEFAULT_TIMEZONE, falling back to UTC.
    """
    raw = os.getenv("LIFEOS_DEFAULT_TIMEZONE", "").strip()
    if not raw:
        return DEFAULT_FALLBACK_TIMEZONE
    try:
        return validate_iana_timezone(raw)
    except ValueError:
        logger.warning(
            "Invalid LIFEOS_DEFAULT_TIMEZONE configured; falling back to %s.",
            DEFAULT_FALLBACK_TIMEZONE,
        )
        return DEFAULT_FALLBACK_TIMEZONE


def get_utc_now(now_utc: Optional[datetime] = None) -> datetime:
    """Return a timezone-aware UTC datetime (from server clock when `now_utc` is None)."""
    if now_utc is None:
        return datetime.now(timezone.utc)
    if now_utc.tzinfo is None:
        return now_utc.replace(tzinfo=timezone.utc)
    return now_utc.astimezone(timezone.utc)


def get_authoritative_now(timezone_name: str, now_utc: Optional[datetime] = None) -> datetime:
    """Convert current server UTC instant into the user's validated IANA timezone."""
    valid_tz = validate_iana_timezone(timezone_name)
    utc_instant = get_utc_now(now_utc)
    return utc_instant.astimezone(ZoneInfo(valid_tz))


def get_authoritative_today(
    user_or_tz: Union[str, Any], now_utc: Optional[datetime] = None
) -> date:
    """
    Compute the server-side authoritative current calendar date for a user or IANA timezone.
    Clients must never override this value.
    """
    timezone_name = user_or_tz if isinstance(user_or_tz, str) else user_or_tz.timezone
    return get_authoritative_now(timezone_name, now_utc=now_utc).date()


def ensure_not_future_date(
    target_date: date,
    authoritative_today: date,
    field_name: str = "target_date",
) -> None:
    """Guard against future-date actions relative to authoritative server today."""
    if target_date > authoritative_today:
        raise ValueError(
            f"{field_name} ({target_date.isoformat()}) cannot be after authoritative today ({authoritative_today.isoformat()})."
        )

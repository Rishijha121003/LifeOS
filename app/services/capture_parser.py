"""Deterministic local natural-language parser for Capture Assistant (no external LLM)."""
import re
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Dict, Tuple
from zoneinfo import ZoneInfo

from app.schemas.capture import CaptureDraft


_AMOUNT_RE = re.compile(r"(?:₹|rs\.?|inr)\s*(\d+(?:\.\d{1,2})?)|(\d+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr)", re.IGNORECASE)
_SPENT_RE = re.compile(r"\b(?:spent|paid|bought|expense|cost)\b", re.IGNORECASE)
_TIME_RE = re.compile(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b", re.IGNORECASE)


def _extract_date(text: str, today: date) -> Tuple[date, str]:
    lower = text.lower()
    if "tomorrow" in lower:
        return today + timedelta(days=1), re.sub(r"\btomorrow\b", "", text, flags=re.IGNORECASE).strip()
    if "yesterday" in lower:
        return today - timedelta(days=1), re.sub(r"\byesterday\b", "", text, flags=re.IGNORECASE).strip()
    if "today" in lower:
        return today, re.sub(r"\btoday\b", "", text, flags=re.IGNORECASE).strip()
    return today, text


def _extract_priority(text: str) -> str:
    lower = text.lower()
    if any(w in lower for w in ("urgent", "high priority", "p1", "asap", "important")):
        return "high"
    if any(w in lower for w in ("low priority", "someday", "p3")):
        return "low"
    return "medium"


def _extract_time_block(text: str) -> str | None:
    lower = text.lower()
    if "morning" in lower:
        return "morning"
    if "afternoon" in lower:
        return "afternoon"
    if "evening" in lower or "night" in lower:
        return "evening"
    return None


def _guess_expense_category(text: str) -> str:
    lower = text.lower()
    for kw, cat in (
        ("lunch", "Food"),
        ("dinner", "Food"),
        ("breakfast", "Food"),
        ("coffee", "Food"),
        ("grocer", "Groceries"),
        ("milk", "Groceries"),
        ("uber", "Transport"),
        ("cab", "Transport"),
        ("metro", "Transport"),
        ("fuel", "Transport"),
        ("rent", "Housing"),
        ("bill", "Utilities"),
        ("internet", "Utilities"),
        ("medicine", "Health"),
        ("book", "Learning"),
    ):
        if kw in lower:
            return cat
    return "General"


def parse_capture_text(text: str, today: date, tz_name: str = "UTC") -> CaptureDraft:
    raw = text.strip()
    lower = raw.lower()

    # 1. Explicit prefixes
    if lower.startswith(("idea:", "thought:")):
        title = raw.split(":", 1)[1].strip() or raw
        return CaptureDraft(
            kind="idea",
            confidence=0.95,
            summary=f"Save idea \"{title}\" to Notebook",
            payload={"title": title, "content": "", "entry_type": "idea", "folder": "Ideas"},
        )

    if lower.startswith(("note:", "journal:")):
        title = raw.split(":", 1)[1].strip() or raw
        return CaptureDraft(
            kind="note",
            confidence=0.95,
            summary=f"Create sticky note \"{title}\"",
            payload={"title": title[:80], "content": title, "color": "yellow"},
        )

    if lower.startswith(("habit:", "new habit")):
        title = re.sub(r"^(?:habit:|new habit:?)\s*", "", raw, flags=re.IGNORECASE).strip() or raw
        return CaptureDraft(
            kind="habit",
            confidence=0.93,
            summary=f"Create daily habit \"{title}\"",
            payload={"title": title, "frequency_type": "daily", "target_days_per_week": 7, "priority": "medium"},
        )

    # 2. Expense detection (INR currency or spent/paid + number)
    amt_match = _AMOUNT_RE.search(raw)
    if amt_match or (_SPENT_RE.search(raw) and re.search(r"\b\d+(?:\.\d{1,2})?\b", raw)):
        if amt_match:
            amount = float(amt_match.group(1) or amt_match.group(2))
        else:
            num_m = re.search(r"\b(\d+(?:\.\d{1,2})?)\b", raw)
            amount = float(num_m.group(1)) if num_m else 0.0
        tx_date, _ = _extract_date(raw, today)
        category = _guess_expense_category(raw)
        if amount > 0:
            return CaptureDraft(
                kind="expense",
                confidence=0.92,
                summary=f"Log ₹{amount:.2f} {category} expense on {tx_date.isoformat()}",
                payload={
                    "tx_type": "expense",
                    "amount": amount,
                    "category": category,
                    "description": raw,
                    "tx_date": tx_date.isoformat(),
                },
            )

    # 3. Event / Reminder detection
    if any(w in lower for w in ("remind me", "reminder", "meeting", "appointment", "call ", "event:")):
        target_date, cleaned = _extract_date(raw, today)
        cleaned = re.sub(r"^(?:remind me(?:\s+to)?|reminder:|event:)\s*", "", cleaned, flags=re.IGNORECASE).strip()
        hour, minute = 9, 0
        t_match = _TIME_RE.search(lower)
        if t_match and (t_match.group(3) or t_match.group(2)):
            h = int(t_match.group(1))
            m = int(t_match.group(2) or 0)
            ampm = (t_match.group(3) or "").lower()
            if ampm == "pm" and h < 12:
                h += 12
            elif ampm == "am" and h == 12:
                h = 0
            if 0 <= h <= 23 and 0 <= m <= 59:
                hour, minute = h, m
        tz = ZoneInfo(tz_name or "UTC")
        remind_dt = datetime.combine(target_date, time(hour, minute), tzinfo=tz).astimezone(timezone.utc)
        title = cleaned or raw
        return CaptureDraft(
            kind="event",
            confidence=0.88,
            summary=f"Schedule reminder \"{title}\" for {target_date.isoformat()} {hour:02d}:{minute:02d}",
            payload={"title": title, "remind_at": remind_dt.isoformat(), "notes": raw},
        )

    # 4. Habit heuristic
    if any(w in lower for w in ("daily habit", "every day", "everyday")):
        return CaptureDraft(
            kind="habit",
            confidence=0.82,
            summary=f"Create daily habit \"{raw}\"",
            payload={"title": raw, "frequency_type": "daily", "target_days_per_week": 7, "priority": "medium"},
        )

    # 5. Default -> Task
    due_date, cleaned = _extract_date(raw, today)
    priority = _extract_priority(raw)
    time_block = _extract_time_block(raw)
    title = re.sub(r"\b(?:high priority|low priority|urgent)\b", "", cleaned, flags=re.IGNORECASE).strip() or raw
    return CaptureDraft(
        kind="task",
        confidence=0.85,
        summary=f"Add task \"{title}\" for {due_date.isoformat()} ({priority})",
        payload={
            "title": title,
            "due_date": due_date.isoformat(),
            "priority": priority,
            "time_block": time_block,
            "estimated_duration_minutes": 30,
        },
    )

"""
Pure deterministic scoring and intelligence calculations for Journey & Reality Engine.

Design rules:
- Zero database access or side effects.
- Equal commitment weighting by default across eligible (non-rescheduled) commitments.
- Time Realization = actual_duration / planned_duration * 100 across explicitly logged timed items
  (`actual_duration_minutes == 0` is valid; `None` means unlogged and is excluded).
- Time Efficiency is intentionally omitted from Phase 1.
"""
from dataclasses import dataclass
from datetime import date
from typing import Dict, List, Optional, Sequence, Tuple

from app.schemas.journey import (
    CategoryComparisonItem,
    DailyReportSummaryResponse,
    DayCountsResponse,
    TimeBlockInsightItem,
)


@dataclass(frozen=True)
class CommitmentSnapshotInput:
    id: int
    title: str
    category: str
    metric_type: str
    planned_target_value: Optional[float]
    planned_unit: Optional[str]
    planned_duration_minutes: Optional[int]
    planned_time_block: Optional[str]
    is_rescheduled_out: bool
    rescheduled_to_date: Optional[date]
    origin_plan_date: Optional[date]
    outcome: str
    actual_value: Optional[float]
    actual_duration_minutes: Optional[int]
    executed_time_block: Optional[str]
    blocker_tag: Optional[str]


@dataclass(frozen=True)
class DayScoreMetrics:
    execution_score: Optional[float]
    time_realization_pct: Optional[float]
    planned_minutes_total: int
    planned_minutes_for_logged: int
    actual_minutes_logged: Optional[int]
    timed_commitments_logged: int
    timed_commitments_planned: int
    counts: DayCountsResponse
    ratios_by_id: Dict[int, Optional[float]]


@dataclass(frozen=True)
class JourneyProgressMetrics:
    effective_completed_days: float
    journey_progress_pct: Optional[float]
    target_reached: bool
    target_reached_reason: Optional[str]
    deadline_at_risk: bool


def compute_commitment_ratio(item: CommitmentSnapshotInput) -> Optional[float]:
    """
    Compute per-commitment completion ratio in [0.0, 1.0], or None if rescheduled out.

    - Rescheduled out -> None (excluded from original day's denominator).
    - Missed / Skipped / Pending -> 0.0 (Skipped stays counted separately in counts).
    - Binary -> 1.0 if completed else 0.0.
    - Numeric / Duration -> min(1.0, max(0.0, actual_value / planned_target_value)).
    """
    if item.is_rescheduled_out or item.outcome == "rescheduled":
        return None
    if item.outcome in ("missed", "skipped", "pending"):
        return 0.0
    if item.metric_type == "binary":
        return 1.0 if item.outcome == "completed" else 0.0

    if item.planned_target_value is not None and item.planned_target_value > 0:
        if item.actual_value is not None:
            return min(1.0, max(0.0, float(item.actual_value) / float(item.planned_target_value)))
        return 1.0 if item.outcome == "completed" else 0.0

    return 1.0 if item.outcome == "completed" else 0.0


def compute_day_metrics(items: Sequence[CommitmentSnapshotInput]) -> DayScoreMetrics:
    """Compute daily counts, equal-weight Execution Score, and Time Realization metrics."""
    ratios_by_id: Dict[int, Optional[float]] = {}
    eligible_items: List[Tuple[CommitmentSnapshotInput, float]] = []

    completed = partial = missed = skipped = pending = rescheduled = 0
    for item in items:
        ratio = compute_commitment_ratio(item)
        ratios_by_id[item.id] = ratio
        if ratio is None:
            rescheduled += 1
            continue

        eligible_items.append((item, ratio))
        if item.outcome == "completed":
            completed += 1
        elif item.outcome == "partial":
            partial += 1
        elif item.outcome == "missed":
            missed += 1
        elif item.outcome == "skipped":
            skipped += 1
        else:
            pending += 1

    eligible_count = len(eligible_items)
    execution_score: Optional[float]
    if eligible_count == 0:
        execution_score = None
    else:
        total_ratio = sum(r for _, r in eligible_items)
        execution_score = round((total_ratio / eligible_count) * 100.0, 1)

    timed_planned = [
        item
        for item, _ in eligible_items
        if item.planned_duration_minutes is not None and item.planned_duration_minutes > 0
    ]
    timed_logged = [
        item for item in timed_planned if item.actual_duration_minutes is not None
    ]

    planned_minutes_total = sum(int(i.planned_duration_minutes or 0) for i in timed_planned)
    planned_minutes_for_logged = sum(int(i.planned_duration_minutes or 0) for i in timed_logged)

    if timed_logged:
        actual_minutes_logged: Optional[int] = sum(
            int(i.actual_duration_minutes or 0) for i in timed_logged
        )
        time_realization_pct: Optional[float] = round(
            (actual_minutes_logged / planned_minutes_for_logged) * 100.0, 1
        )
    else:
        actual_minutes_logged = None
        time_realization_pct = None

    counts = DayCountsResponse(
        planned=len(items),
        eligible=eligible_count,
        completed=completed,
        partial=partial,
        missed=missed,
        skipped=skipped,
        pending=pending,
        rescheduled=rescheduled,
    )
    return DayScoreMetrics(
        execution_score=execution_score,
        time_realization_pct=time_realization_pct,
        planned_minutes_total=planned_minutes_total,
        planned_minutes_for_logged=planned_minutes_for_logged,
        actual_minutes_logged=actual_minutes_logged,
        timed_commitments_logged=len(timed_logged),
        timed_commitments_planned=len(timed_planned),
        counts=counts,
        ratios_by_id=ratios_by_id,
    )


def compute_journey_progress(
    scored_day_scores: Sequence[float],
    target_active_days: Optional[int],
    active_day_number: int,
    target_end_date: Optional[date],
    authoritative_today: date,
    status: str,
) -> JourneyProgressMetrics:
    """
    Compute cumulative Journey Progress (`effective_completed_days / target_active_days * 100`)
    alongside non-blocking target-reached and deadline-at-risk signals.
    """
    effective_completed_days = round(sum(float(s) / 100.0 for s in scored_day_scores), 3)

    if target_active_days is not None and target_active_days >= 1:
        journey_progress_pct: Optional[float] = min(
            100.0,
            round((effective_completed_days / float(target_active_days)) * 100.0, 1),
        )
    else:
        journey_progress_pct = None

    target_reached = False
    target_reached_reason: Optional[str] = None
    if target_active_days is not None:
        if effective_completed_days >= float(target_active_days):
            target_reached = True
            target_reached_reason = "progress_completed"
        elif active_day_number >= target_active_days:
            target_reached = True
            target_reached_reason = "active_days_reached"
    if not target_reached and target_end_date is not None and authoritative_today > target_end_date:
        target_reached = True
        target_reached_reason = "deadline_passed"

    deadline_at_risk = False
    if (
        status in ("active", "paused")
        and target_end_date is not None
        and target_active_days is not None
    ):
        remaining_calendar_days = max(0, (target_end_date - authoritative_today).days + 1)
        remaining_active_days = max(0, target_active_days - active_day_number + 1)
        if remaining_calendar_days < remaining_active_days:
            deadline_at_risk = True

    return JourneyProgressMetrics(
        effective_completed_days=effective_completed_days,
        journey_progress_pct=journey_progress_pct,
        target_reached=target_reached,
        target_reached_reason=target_reached_reason,
        deadline_at_risk=deadline_at_risk,
    )


def compute_category_comparisons(
    items: Sequence[CommitmentSnapshotInput],
) -> List[CategoryComparisonItem]:
    """Group eligible commitments by snapshotted category and compute category execution/time metrics."""
    grouped: Dict[str, List[Tuple[CommitmentSnapshotInput, float]]] = {}
    for item in items:
        ratio = compute_commitment_ratio(item)
        if ratio is None:
            continue
        grouped.setdefault(item.category, []).append((item, ratio))

    results: List[CategoryComparisonItem] = []
    for category, entries in grouped.items():
        eligible = len(entries)
        completed_cnt = sum(1 for i, _ in entries if i.outcome == "completed")
        partial_cnt = sum(1 for i, _ in entries if i.outcome == "partial")
        missed_cnt = sum(1 for i, _ in entries if i.outcome == "missed")
        skipped_cnt = sum(1 for i, _ in entries if i.outcome == "skipped")
        score = round((sum(r for _, r in entries) / eligible) * 100.0, 1) if eligible else None

        timed_planned = [
            i for i, _ in entries if i.planned_duration_minutes is not None and i.planned_duration_minutes > 0
        ]
        timed_logged = [i for i in timed_planned if i.actual_duration_minutes is not None]
        planned_for_logged = sum(int(i.planned_duration_minutes or 0) for i in timed_logged)
        if timed_logged:
            actual_logged: Optional[int] = sum(
                int(i.actual_duration_minutes or 0) for i in timed_logged
            )
            realization: Optional[float] = round(
                (actual_logged / planned_for_logged) * 100.0, 1
            )
        else:
            actual_logged = None
            realization = None

        results.append(
            CategoryComparisonItem(
                category=category,
                execution_score=score,
                eligible_count=eligible,
                completed_count=completed_cnt,
                partial_count=partial_cnt,
                missed_count=missed_cnt,
                skipped_count=skipped_cnt,
                planned_minutes_for_logged=planned_for_logged,
                actual_minutes_logged=actual_logged,
                timed_commitments_logged=len(timed_logged),
                timed_commitments_planned=len(timed_planned),
                time_realization_pct=realization,
            )
        )
    return results


def compute_time_block_insights(
    items: Sequence[CommitmentSnapshotInput],
) -> Optional[List[TimeBlockInsightItem]]:
    """
    Compute time-of-day execution insights ONLY when explicit time-block data meets threshold
    (>= 3 eligible commitments across >= 2 distinct blocks in {morning, afternoon, evening}).
    """
    valid_blocks = ("morning", "afternoon", "evening")
    grouped: Dict[str, List[Tuple[CommitmentSnapshotInput, float]]] = {}

    for item in items:
        ratio = compute_commitment_ratio(item)
        if ratio is None:
            continue
        block = item.executed_time_block or (
            item.planned_time_block if item.planned_time_block in valid_blocks else None
        )
        if block not in valid_blocks:
            continue
        grouped.setdefault(block, []).append((item, ratio))

    total_tagged = sum(len(v) for v in grouped.values())
    if len(grouped) < 2 or total_tagged < 3:
        return None

    insights: List[TimeBlockInsightItem] = []
    for block in valid_blocks:
        entries = grouped.get(block)
        if not entries:
            continue
        eligible = len(entries)
        completed_cnt = sum(1 for i, _ in entries if i.outcome == "completed")
        score = round((sum(r for _, r in entries) / eligible) * 100.0, 1)
        insights.append(
            TimeBlockInsightItem(
                time_block=block,  # type: ignore[arg-type]
                eligible_count=eligible,
                completed_count=completed_cnt,
                execution_score=score,
            )
        )
    return insights


def _format_target_fragment(item: CommitmentSnapshotInput) -> str:
    if item.planned_target_value is not None:
        val = (
            int(item.planned_target_value)
            if float(item.planned_target_value).is_integer()
            else item.planned_target_value
        )
        unit = f" {item.planned_unit}" if item.planned_unit else ""
        return f"{val}{unit}"
    if item.planned_duration_minutes is not None:
        return f"{item.planned_duration_minutes}m"
    return "completed"


def build_day_observations(
    metrics: DayScoreMetrics,
    categories: Sequence[CategoryComparisonItem],
    time_block_insights: Optional[Sequence[TimeBlockInsightItem]],
) -> List[str]:
    """Generate strictly deterministic, factual observations from persisted day metrics."""
    observations: List[str] = []
    c = metrics.counts
    if c.eligible == 0:
        if c.rescheduled > 0:
            observations.append(
                f"All {c.rescheduled} planned commitment(s) were rescheduled to future dates."
            )
        return observations

    if metrics.timed_commitments_planned > 0:
        if metrics.timed_commitments_logged == 0:
            observations.append(
                f"Actual duration is not logged yet for {metrics.timed_commitments_planned} timed commitment(s)."
            )
        else:
            observations.append(
                f"Logged {metrics.actual_minutes_logged}m against {metrics.planned_minutes_for_logged}m planned "
                f"({metrics.time_realization_pct}% Time Realization across {metrics.timed_commitments_logged} of "
                f"{metrics.timed_commitments_planned} timed commitments)."
            )

    scored_cats = [cat for cat in categories if cat.execution_score is not None]
    if len(scored_cats) >= 2:
        best = max(scored_cats, key=lambda x: (x.execution_score or 0.0, x.eligible_count))
        observations.append(
            f"Strongest category: {best.category} ({best.execution_score}% across {best.eligible_count} commitment(s))."
        )

    if c.rescheduled > 0:
        observations.append(
            f"{c.rescheduled} commitment(s) rescheduled forward and excluded from today's missed count."
        )

    if time_block_insights:
        best_block = max(time_block_insights, key=lambda b: b.execution_score)
        observations.append(
            f"Highest tagged time-block execution: {best_block.time_block} ({best_block.execution_score}%)."
        )

    return observations


def build_daily_report_summary(
    items: Sequence[CommitmentSnapshotInput],
    biggest_win: Optional[str],
    quick_note: Optional[str],
) -> DailyReportSummaryResponse:
    """Build factual Daily Reality Report bullets from persisted commitment snapshots."""
    went_well: List[str] = []
    remained_incomplete: List[str] = []
    rescheduled_items: List[str] = []
    completed_candidates: List[CommitmentSnapshotInput] = []

    for item in items:
        if item.is_rescheduled_out or item.outcome == "rescheduled":
            dest = item.rescheduled_to_date.isoformat() if item.rescheduled_to_date else "a future date"
            rescheduled_items.append(f"{item.title} -> moved to {dest}")
            continue

        if item.outcome == "completed":
            completed_candidates.append(item)
            went_well.append(f"{item.title} ({_format_target_fragment(item)})")
        elif item.outcome == "partial":
            actual_str = (
                int(item.actual_value)
                if item.actual_value is not None and float(item.actual_value).is_integer()
                else item.actual_value
            )
            remained_incomplete.append(
                f"{item.title} (Partial: {actual_str if actual_str is not None else 0} of {_format_target_fragment(item)})"
            )
        elif item.outcome == "missed":
            remained_incomplete.append(f"{item.title} (Missed)")
        elif item.outcome == "skipped":
            remained_incomplete.append(f"{item.title} (Skipped)")

    derived_win: Optional[str] = None
    if completed_candidates:
        top = max(
            completed_candidates,
            key=lambda x: (x.planned_duration_minutes or 0, x.planned_target_value or 0.0),
        )
        derived_win = f"Completed {top.title} ({_format_target_fragment(top)})."

    return DailyReportSummaryResponse(
        biggest_win=biggest_win,
        derived_biggest_win=derived_win,
        what_went_well=went_well,
        what_remained_incomplete=remained_incomplete,
        rescheduled_items=rescheduled_items,
        quick_note=quick_note,
    )

"""Pydantic v2 request and response schemas for the Journey & Reality Engine."""
from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

JourneyStatusLiteral = Literal["active", "paused", "completed", "archived"]
MetricTypeLiteral = Literal["binary", "numeric", "duration"]
PlannedTimeBlockLiteral = Literal["morning", "afternoon", "evening", "anytime"]
ExecutedTimeBlockLiteral = Literal["morning", "afternoon", "evening"]
OutcomeUpdateLiteral = Literal["pending", "completed", "partial", "missed", "skipped"]
AllOutcomeLiteral = Literal["pending", "completed", "partial", "missed", "skipped", "rescheduled"]
DayStateLiteral = Literal[
    "scored",
    "all_rescheduled",
    "empty_plan",
    "paused",
    "no_record",
    "unmaterialized_today",
    "upcoming",
]


def normalize_recurrence_days(value: str) -> str:
    """Validate and canonicalize comma-separated ISO weekday digits ('1'..'7')."""
    if not isinstance(value, str) or not value.strip():
        raise ValueError("recurrence_days must specify at least one ISO weekday (1-7).")
    parts = [p.strip() for p in value.split(",") if p.strip()]
    if not parts:
        raise ValueError("recurrence_days cannot be empty.")
    days: set[int] = set()
    for part in parts:
        if not part.isdigit():
            raise ValueError(f"Invalid weekday token {part!r}; expected integers 1..7.")
        day_int = int(part)
        if day_int < 1 or day_int > 7:
            raise ValueError(f"Weekday {day_int} out of range 1..7.")
        days.add(day_int)
    return ",".join(str(d) for d in sorted(days))


class JourneyTemplateCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=140)
    description: Optional[str] = None
    category: str = Field(default="General", min_length=1, max_length=60)
    metric_type: MetricTypeLiteral = "binary"
    target_value: Optional[float] = Field(default=None, gt=0)
    unit: Optional[str] = Field(default=None, max_length=40)
    planned_duration_minutes: Optional[int] = Field(default=None, ge=1)
    planned_time_block: Optional[PlannedTimeBlockLiteral] = None
    recurrence_days: str = Field(default="1,2,3,4,5,6,7", max_length=32)
    sort_order: int = Field(default=0, ge=0)
    apply_to_today: bool = True

    @field_validator("title", "category")
    @classmethod
    def strip_required(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be whitespace.")
        return cleaned

    @field_validator("recurrence_days")
    @classmethod
    def check_recurrence(cls, v: str) -> str:
        return normalize_recurrence_days(v)

    @model_validator(mode="after")
    def validate_measurable_target(self):
        if self.metric_type in ("numeric", "duration") and self.target_value is None:
            raise ValueError("target_value is required for numeric and duration commitments.")
        if self.metric_type == "binary" and self.target_value is not None:
            raise ValueError("target_value must be omitted for binary commitments.")
        return self


class JourneyTemplateUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=140)
    description: Optional[str] = None
    category: Optional[str] = Field(default=None, min_length=1, max_length=60)
    metric_type: Optional[MetricTypeLiteral] = None
    target_value: Optional[float] = Field(default=None, gt=0)
    unit: Optional[str] = Field(default=None, max_length=40)
    planned_duration_minutes: Optional[int] = Field(default=None, ge=1)
    clear_planned_duration: bool = False
    planned_time_block: Optional[PlannedTimeBlockLiteral] = None
    clear_planned_time_block: bool = False
    recurrence_days: Optional[str] = Field(default=None, max_length=32)
    sort_order: Optional[int] = Field(default=None, ge=0)
    apply_to_today: bool = False

    @field_validator("title", "category")
    @classmethod
    def strip_optional(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be whitespace.")
        return cleaned

    @field_validator("recurrence_days")
    @classmethod
    def check_recurrence(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        return normalize_recurrence_days(v)


class JourneyCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    description: Optional[str] = None
    category: str = Field(default="General", min_length=1, max_length=60)
    color: str = Field(default="lavender", min_length=1, max_length=32)
    icon: str = Field(default="compass", min_length=1, max_length=40)
    start_date: Optional[date] = None
    target_active_days: Optional[int] = Field(default=None, ge=1)
    target_end_date: Optional[date] = None
    auto_extend_on_pause: bool = True
    goal_id: Optional[int] = None
    templates: List[JourneyTemplateCreate] = Field(default_factory=list)

    @field_validator("title", "category", "color", "icon")
    @classmethod
    def strip_required(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be whitespace.")
        return cleaned


class JourneyUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=120)
    description: Optional[str] = None
    category: Optional[str] = Field(default=None, min_length=1, max_length=60)
    color: Optional[str] = Field(default=None, min_length=1, max_length=32)
    icon: Optional[str] = Field(default=None, min_length=1, max_length=40)
    target_active_days: Optional[int] = Field(default=None, ge=1)
    target_end_date: Optional[date] = None
    clear_target_bounds: bool = False
    auto_extend_on_pause: Optional[bool] = None
    goal_id: Optional[int] = None
    status: Optional[Literal["active", "completed"]] = None

    @field_validator("title", "category", "color", "icon")
    @classmethod
    def strip_optional(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be whitespace.")
        return cleaned


class JourneyPauseRequest(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=240)


class JourneyRestoreRequest(BaseModel):
    restore_status: Literal["active", "paused"] = "active"


class JourneyPermanentDeleteRequest(BaseModel):
    confirm_permanent: bool
    confirm_title: str


class ExecutionLogUpdate(BaseModel):
    outcome: Optional[OutcomeUpdateLiteral] = None
    actual_value: Optional[float] = Field(default=None, ge=0)
    actual_duration_minutes: Optional[int] = Field(default=None, ge=0)
    clear_actual_duration: bool = False
    executed_time_block: Optional[ExecutedTimeBlockLiteral] = None
    clear_executed_time_block: bool = False
    blocker_tag: Optional[str] = Field(default=None, max_length=60)
    note: Optional[str] = None


class RescheduleCommitmentRequest(BaseModel):
    target_date: date
    reason: Optional[str] = Field(default=None, max_length=160)


class DayPlanNoteUpdate(BaseModel):
    biggest_win: Optional[str] = Field(default=None, max_length=240)
    quick_note: Optional[str] = None


class JourneyPausePeriodResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    paused_on_date: date
    resumed_on_date: Optional[date] = None
    reason: Optional[str] = None


class JourneyTemplateResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    journey_id: int
    title: str
    description: Optional[str] = None
    category: str
    metric_type: MetricTypeLiteral
    target_value: Optional[float] = None
    unit: Optional[str] = None
    planned_duration_minutes: Optional[int] = None
    planned_time_block: Optional[PlannedTimeBlockLiteral] = None
    recurrence_days: str
    sort_order: int
    active: bool
    effective_from_date: date
    retired_on_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime


class JourneyOverviewItem(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    category: str
    color: str
    icon: str
    status: JourneyStatusLiteral
    start_date: date
    original_target_end_date: Optional[date] = None
    target_end_date: Optional[date] = None
    target_active_days: Optional[int] = None
    auto_extend_on_pause: bool
    goal_id: Optional[int] = None
    archived_at: Optional[datetime] = None
    authoritative_today: date
    active_day_number: int
    total_paused_days: int
    active_days_logged: int
    effective_completed_days: float
    journey_progress_pct: Optional[float] = None
    target_reached: bool
    target_reached_reason: Optional[str] = None
    deadline_at_risk: bool
    today_execution_score: Optional[float] = None
    avg_execution_score: Optional[float] = None
    focus_summary: List[str]
    active_template_count: int
    created_at: datetime
    updated_at: datetime


class JourneyDetailResponse(BaseModel):
    overview: JourneyOverviewItem
    templates: List[JourneyTemplateResponse]
    pause_periods: List[JourneyPausePeriodResponse]


class DailyCommitmentItemResponse(BaseModel):
    id: int
    day_plan_id: int
    journey_id: int
    plan_date: date
    template_id: Optional[int] = None
    title: str
    category: str
    metric_type: MetricTypeLiteral
    planned_target_value: Optional[float] = None
    planned_unit: Optional[str] = None
    planned_duration_minutes: Optional[int] = None
    planned_time_block: Optional[PlannedTimeBlockLiteral] = None
    sort_order: int
    is_rescheduled_out: bool
    rescheduled_to_date: Optional[date] = None
    rescheduled_from_commitment_id: Optional[int] = None
    origin_plan_date: Optional[date] = None
    reschedule_reason: Optional[str] = None
    outcome: AllOutcomeLiteral
    actual_value: Optional[float] = None
    actual_duration_minutes: Optional[int] = None
    executed_time_block: Optional[ExecutedTimeBlockLiteral] = None
    blocker_tag: Optional[str] = None
    note: Optional[str] = None
    completion_ratio: Optional[float] = None


class DayCountsResponse(BaseModel):
    planned: int
    eligible: int
    completed: int
    partial: int
    missed: int
    skipped: int
    pending: int
    rescheduled: int


class CategoryComparisonItem(BaseModel):
    category: str
    execution_score: Optional[float] = None
    eligible_count: int
    completed_count: int
    partial_count: int
    missed_count: int
    skipped_count: int
    planned_minutes_for_logged: int
    actual_minutes_logged: Optional[int] = None
    timed_commitments_logged: int
    timed_commitments_planned: int
    time_realization_pct: Optional[float] = None


class TimeBlockInsightItem(BaseModel):
    time_block: ExecutedTimeBlockLiteral
    eligible_count: int
    completed_count: int
    execution_score: float


class DailyReportSummaryResponse(BaseModel):
    biggest_win: Optional[str] = None
    derived_biggest_win: Optional[str] = None
    what_went_well: List[str]
    what_remained_incomplete: List[str]
    rescheduled_items: List[str]
    quick_note: Optional[str] = None


class JourneyDayResponse(BaseModel):
    journey_id: int
    journey_title: str
    target_date: date
    authoritative_today: date
    day_state: DayStateLiteral
    materialized: bool
    needs_finalization: bool
    day_plan_id: Optional[int] = None
    day_plan_status: Optional[Literal["open", "finalized"]] = None
    active_day_number: Optional[int] = None
    execution_score: Optional[float] = None
    previous_day_delta: Optional[float] = None
    time_realization_pct: Optional[float] = None
    planned_minutes_total: int
    planned_minutes_for_logged: int
    actual_minutes_logged: Optional[int] = None
    timed_commitments_logged: int
    timed_commitments_planned: int
    counts: DayCountsResponse
    commitments: List[DailyCommitmentItemResponse]
    category_comparison: List[CategoryComparisonItem]
    observations: List[str]
    report_summary: DailyReportSummaryResponse


class WeeklyDayPoint(BaseModel):
    date: date
    day_state: DayStateLiteral
    active_day_number: Optional[int] = None
    execution_score: Optional[float] = None
    planned_minutes_for_logged: int
    actual_minutes_logged: Optional[int] = None
    time_realization_pct: Optional[float] = None
    completed_count: int
    eligible_count: int


class WeeklyIntelligenceResponse(BaseModel):
    journey_id: int
    start_date: date
    end_date: date
    authoritative_today: date
    days: List[WeeklyDayPoint]
    scored_days_count: int
    weekly_avg_execution_score: Optional[float] = None
    time_realization_pct: Optional[float] = None
    planned_minutes_total: int
    planned_minutes_for_logged: int
    actual_minutes_logged: Optional[int] = None
    timed_commitments_logged: int
    timed_commitments_planned: int
    category_breakdown: List[CategoryComparisonItem]
    most_consistent_category: Optional[str] = None
    most_consistent_category_score: Optional[float] = None
    frequently_missed_commitment: Optional[str] = None
    frequently_missed_count: int = 0
    time_block_insights: Optional[List[TimeBlockInsightItem]] = None
    pattern_insights: List[str]


class TimelineDayNode(BaseModel):
    date: date
    active_day_number: Optional[int] = None
    day_state: DayStateLiteral
    is_today: bool
    execution_score: Optional[float] = None
    completed_count: int
    partial_count: int
    missed_count: int
    skipped_count: int
    rescheduled_count: int
    planned_count: int
    actual_minutes_logged: Optional[int] = None
    highlight_text: Optional[str] = None


class JourneyTimelineResponse(BaseModel):
    journey_id: int
    anchor_date: date
    authoritative_today: date
    earliest_date: date
    window_start: date
    window_end: date
    has_earlier: bool
    has_later: bool
    nodes: List[TimelineDayNode]


class FinalizeOverdueResponse(BaseModel):
    finalized_plans_count: int
    marked_missed_count: int
    finalized_dates: List[date]


class DayTargetRequest(BaseModel):
    target_date: Optional[date] = None


class DayFinalizeResponse(BaseModel):
    day: JourneyDayResponse
    marked_missed_count: int


class RescheduleCommitmentResponse(BaseModel):
    source_day: JourneyDayResponse
    destination_commitment_id: int
    destination_date: date


class JourneyPermanentDeleteResponse(BaseModel):
    deleted: bool
    journey_id: int

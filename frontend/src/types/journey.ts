export type JourneyStatus = 'active' | 'paused' | 'completed' | 'archived';
export type MetricType = 'binary' | 'numeric' | 'duration';
export type PlannedTimeBlock = 'morning' | 'afternoon' | 'evening' | 'anytime';
export type ExecutedTimeBlock = 'morning' | 'afternoon' | 'evening';
export type OutcomeUpdate = 'pending' | 'completed' | 'partial' | 'missed' | 'skipped';
export type AllOutcome = OutcomeUpdate | 'rescheduled';
export type DayState =
  | 'scored'
  | 'all_rescheduled'
  | 'empty_plan'
  | 'paused'
  | 'no_record'
  | 'unmaterialized_today'
  | 'upcoming';

export interface JourneyTemplateCreatePayload {
  title: string;
  description?: string | null;
  category: string;
  metric_type: MetricType;
  target_value?: number | null;
  unit?: string | null;
  planned_duration_minutes?: number | null;
  planned_time_block?: PlannedTimeBlock | null;
  recurrence_days: string;
  sort_order?: number;
  apply_to_today?: boolean;
}

export interface JourneyTemplateUpdatePayload {
  title?: string;
  description?: string | null;
  category?: string;
  metric_type?: MetricType;
  target_value?: number | null;
  unit?: string | null;
  planned_duration_minutes?: number | null;
  clear_planned_duration?: boolean;
  planned_time_block?: PlannedTimeBlock | null;
  clear_planned_time_block?: boolean;
  recurrence_days?: string;
  sort_order?: number;
  apply_to_today?: boolean;
}

export interface JourneyTemplate {
  id: number;
  journey_id: number;
  title: string;
  description: string | null;
  category: string;
  metric_type: MetricType;
  target_value: number | null;
  unit: string | null;
  planned_duration_minutes: number | null;
  planned_time_block: PlannedTimeBlock | null;
  recurrence_days: string;
  sort_order: number;
  active: boolean;
  effective_from_date: string;
  retired_on_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface JourneyCreatePayload {
  title: string;
  description?: string | null;
  category: string;
  color: string;
  icon: string;
  start_date?: string | null;
  target_active_days?: number | null;
  target_end_date?: string | null;
  auto_extend_on_pause?: boolean;
  goal_id?: number | null;
  templates: JourneyTemplateCreatePayload[];
}

export interface JourneyUpdatePayload {
  title?: string;
  description?: string | null;
  category?: string;
  color?: string;
  icon?: string;
  target_active_days?: number | null;
  target_end_date?: string | null;
  clear_target_bounds?: boolean;
  auto_extend_on_pause?: boolean;
  goal_id?: number | null;
  status?: 'active' | 'completed';
}

export interface JourneyPausePeriod {
  id: number;
  paused_on_date: string;
  resumed_on_date: string | null;
  reason: string | null;
}

export interface JourneyOverviewItem {
  id: number;
  title: string;
  description: string | null;
  category: string;
  color: string;
  icon: string;
  status: JourneyStatus;
  start_date: string;
  original_target_end_date: string | null;
  target_end_date: string | null;
  target_active_days: number | null;
  auto_extend_on_pause: boolean;
  goal_id: number | null;
  archived_at: string | null;
  authoritative_today: string;
  active_day_number: number;
  total_paused_days: number;
  active_days_logged: number;
  effective_completed_days: number;
  journey_progress_pct: number | null;
  target_reached: boolean;
  target_reached_reason: string | null;
  deadline_at_risk: boolean;
  today_execution_score: number | null;
  avg_execution_score: number | null;
  focus_summary: string[];
  active_template_count: number;
  created_at: string;
  updated_at: string;
}

export interface JourneyDetailResponse {
  overview: JourneyOverviewItem;
  templates: JourneyTemplate[];
  pause_periods: JourneyPausePeriod[];
}

export interface DailyCommitmentItem {
  id: number;
  day_plan_id: number;
  journey_id: number;
  plan_date: string;
  template_id: number | null;
  title: string;
  category: string;
  metric_type: MetricType;
  planned_target_value: number | null;
  planned_unit: string | null;
  planned_duration_minutes: number | null;
  planned_time_block: PlannedTimeBlock | null;
  sort_order: number;
  is_rescheduled_out: boolean;
  rescheduled_to_date: string | null;
  rescheduled_from_commitment_id: number | null;
  origin_plan_date: string | null;
  reschedule_reason: string | null;
  outcome: AllOutcome;
  actual_value: number | null;
  actual_duration_minutes: number | null;
  executed_time_block: ExecutedTimeBlock | null;
  blocker_tag: string | null;
  note: string | null;
  completion_ratio: number | null;
}

export interface DayCounts {
  planned: number;
  eligible: number;
  completed: number;
  partial: number;
  missed: number;
  skipped: number;
  pending: number;
  rescheduled: number;
}

export interface CategoryComparisonItem {
  category: string;
  execution_score: number | null;
  eligible_count: number;
  completed_count: number;
  partial_count: number;
  missed_count: number;
  skipped_count: number;
  planned_minutes_for_logged: number;
  actual_minutes_logged: number | null;
  timed_commitments_logged: number;
  timed_commitments_planned: number;
  time_realization_pct: number | null;
}

export interface TimeBlockInsightItem {
  time_block: ExecutedTimeBlock;
  eligible_count: number;
  completed_count: number;
  execution_score: number;
}

export interface DailyReportSummary {
  biggest_win: string | null;
  derived_biggest_win: string | null;
  what_went_well: string[];
  what_remained_incomplete: string[];
  rescheduled_items: string[];
  quick_note: string | null;
}

export interface JourneyDayResponse {
  journey_id: number;
  journey_title: string;
  target_date: string;
  authoritative_today: string;
  day_state: DayState;
  materialized: boolean;
  needs_finalization: boolean;
  day_plan_id: number | null;
  day_plan_status: 'open' | 'finalized' | null;
  active_day_number: number | null;
  execution_score: number | null;
  previous_day_delta: number | null;
  time_realization_pct: number | null;
  planned_minutes_total: number;
  planned_minutes_for_logged: number;
  actual_minutes_logged: number | null;
  timed_commitments_logged: number;
  timed_commitments_planned: number;
  counts: DayCounts;
  commitments: DailyCommitmentItem[];
  category_comparison: CategoryComparisonItem[];
  observations: string[];
  report_summary: DailyReportSummary;
}

export interface ExecutionLogUpdatePayload {
  outcome?: OutcomeUpdate | null;
  actual_value?: number | null;
  actual_duration_minutes?: number | null;
  clear_actual_duration?: boolean;
  executed_time_block?: ExecutedTimeBlock | null;
  clear_executed_time_block?: boolean;
  blocker_tag?: string | null;
  note?: string | null;
}

export interface RescheduleCommitmentPayload {
  target_date: string;
  reason?: string | null;
}

export interface RescheduleCommitmentResponse {
  source_day: JourneyDayResponse;
  destination_commitment_id: number;
  destination_date: string;
}

export interface DayPlanNoteUpdatePayload {
  biggest_win?: string | null;
  quick_note?: string | null;
}

export interface DayFinalizeResponse {
  day: JourneyDayResponse;
  marked_missed_count: number;
}

export interface FinalizeOverdueResponse {
  finalized_plans_count: number;
  marked_missed_count: number;
  finalized_dates: string[];
}

export interface WeeklyDayPoint {
  date: string;
  day_state: DayState;
  active_day_number: number | null;
  execution_score: number | null;
  planned_minutes_for_logged: number;
  actual_minutes_logged: number | null;
  time_realization_pct: number | null;
  completed_count: number;
  eligible_count: number;
}

export interface WeeklyIntelligenceResponse {
  journey_id: number;
  start_date: string;
  end_date: string;
  authoritative_today: string;
  days: WeeklyDayPoint[];
  scored_days_count: number;
  weekly_avg_execution_score: number | null;
  time_realization_pct: number | null;
  planned_minutes_total: number;
  planned_minutes_for_logged: number;
  actual_minutes_logged: number | null;
  timed_commitments_logged: number;
  timed_commitments_planned: number;
  category_breakdown: CategoryComparisonItem[];
  most_consistent_category: string | null;
  most_consistent_category_score: number | null;
  frequently_missed_commitment: string | null;
  frequently_missed_count: number;
  time_block_insights: TimeBlockInsightItem[] | null;
  pattern_insights: string[];
}

export interface TimelineDayNode {
  date: string;
  active_day_number: number | null;
  day_state: DayState;
  is_today: boolean;
  execution_score: number | null;
  completed_count: number;
  partial_count: number;
  missed_count: number;
  skipped_count: number;
  rescheduled_count: number;
  planned_count: number;
  actual_minutes_logged: number | null;
  highlight_text: string | null;
}

export interface JourneyTimelineResponse {
  journey_id: number;
  anchor_date: string;
  authoritative_today: string;
  earliest_date: string;
  window_start: string;
  window_end: string;
  has_earlier: boolean;
  has_later: boolean;
  nodes: TimelineDayNode[];
}

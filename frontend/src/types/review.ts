export interface DailyReview {
  id: number;
  review_date: string; // YYYY-MM-DD
  productivity_rating: number | null;
  notes: string | null;
  what_went_well?: string | null;
  what_did_not_go_as_planned?: string | null;
  what_to_improve_tomorrow?: string | null;
  planned_tasks_count: number;
  completed_tasks_count: number;
  rescheduled_tasks_count: number;
  skipped_tasks_count: number;
  created_at: string;
}

export interface DailyReviewCreatePayload {
  review_date: string;
  productivity_rating: number | null;
  notes: string | null;
  what_went_well?: string | null;
  what_did_not_go_as_planned?: string | null;
  what_to_improve_tomorrow?: string | null;
}

export interface DailyReviewSummary {
  review_date: string;
  existing_review: DailyReview | null;
  actual_planned_tasks_count: number;
  actual_completed_tasks_count: number;
  actual_incomplete_tasks_count: number;
  actual_rescheduled_tasks_count: number;
  actual_skipped_tasks_count: number;
  completion_percentage: number;
}

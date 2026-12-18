import type { PriorityLevel } from './task';

export interface TaskRecommendation {
  id: number;
  title: string;
  priority: PriorityLevel;
  estimated_duration_minutes: number;
  due_time?: string | null;
  reason: string;
  score: number;
}

export interface ReplanSuggestion {
  current_time: string;
  day_end_time: string;
  available_minutes: number;
  summary: string;
  do_now: TaskRecommendation[];
  move_to_tomorrow: TaskRecommendation[];
}

export interface ApplyPlanRequest {
  reschedule_task_ids: number[];
  target_date: string;
}

export interface ApplyPlanResponse {
  status: string;
  updated_count: number;
}

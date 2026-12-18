export type PriorityLevel = 'low' | 'medium' | 'high';
export type TimeBlock = 'morning' | 'afternoon' | 'evening';

export interface Task {
  id: number;
  title: string;
  description?: string | null;
  due_date?: string | null; // YYYY-MM-DD
  due_time?: string | null; // HH:MM or HH:MM:SS
  priority: PriorityLevel;
  completed: boolean;
  skipped?: boolean;
  estimated_duration_minutes?: number;
  rescheduled_from_date?: string | null;
  rescheduled_count?: number;
  original_due_date?: string | null;
  goal_id?: number | null;
  time_block?: TimeBlock | null;
  plan_order?: number;
  created_at: string;
  updated_at: string;
}

export interface TaskCreatePayload {
  title: string;
  description?: string | null;
  due_date?: string | null;
  due_time?: string | null;
  priority: PriorityLevel;
  estimated_duration_minutes?: number;
  goal_id?: number | null;
  time_block?: TimeBlock | null;
  plan_order?: number;
}

export interface TaskUpdatePayload {
  title?: string;
  description?: string | null;
  due_date?: string | null;
  due_time?: string | null;
  priority?: PriorityLevel;
  completed?: boolean;
  skipped?: boolean;
  estimated_duration_minutes?: number;
  rescheduled_from_date?: string | null;
  rescheduled_count?: number;
  original_due_date?: string | null;
  goal_id?: number | null;
  time_block?: TimeBlock | null;
  plan_order?: number;
}

export interface TaskReorderItem {
  id: number;
  time_block: TimeBlock | null;
  plan_order: number;
}

export type ActiveTab =
  | 'today'
  | 'day'
  | 'health'
  | 'money'
  | 'ai'
  | 'notes'
  | 'reports'
  | 'growth'
  | 'settings'
  | 'dashboard'
  | 'planner'
  | 'journeys'
  | 'upcoming'
  | 'completed'
  | 'habits'
  | 'trackers'
  | 'goals'
  | 'progress';

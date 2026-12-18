export interface TrackerLog {
  id: number;
  tracker_id: number;
  logged_date: string;
  value: number;
  note?: string | null;
  created_at: string;
}

export interface TrackerDayPoint {
  date: string;
  total: number;
}

export interface Tracker {
  id: number;
  name: string;
  category: string;
  unit: string;
  target_value: number;
  step_value: number;
  icon: string;
  color: string;
  archived: boolean;
  today_total: number;
  target_percentage: number;
  weekly_series: TrackerDayPoint[];
  recent_logs: TrackerLog[];
  created_at: string;
  updated_at: string;
}

export interface TrackerCreatePayload {
  name: string;
  category: string;
  unit: string;
  target_value: number;
  step_value: number;
  icon: string;
  color: string;
}

export interface TrackerUpdatePayload {
  name?: string;
  category?: string;
  unit?: string;
  target_value?: number;
  step_value?: number;
  icon?: string;
  color?: string;
  archived?: boolean;
}

export interface TrackerLogCreatePayload {
  logged_date: string;
  value: number;
  note?: string | null;
}

export interface TrackerActivityDay {
  date: string;
  total: number;
  intensity_level: number; // 0..4
  log_count: number;
}

export interface TrackerActivityResponse {
  tracker_id: number;
  tracker_name: string;
  unit: string;
  target_value: number;
  color: string;
  start_date: string;
  end_date: string;
  active_days: number;
  total_value: number;
  days: TrackerActivityDay[];
}

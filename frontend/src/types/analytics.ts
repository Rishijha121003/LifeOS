export interface ProductivityInsight {
  id: string;
  type: 'warning' | 'info' | 'positive';
  title: string;
  explanation: string;
  supporting_data: Record<string, string | number>;
}

export interface CompletionRateStats {
  rate_7_days: number;
  rate_30_days: number;
  total_completed_7_days: number;
  total_scheduled_7_days: number;
  total_completed_30_days: number;
  total_scheduled_30_days: number;
}

export interface PriorityDistribution {
  high_completed: number;
  high_pending: number;
  medium_completed: number;
  medium_pending: number;
  low_completed: number;
  low_pending: number;
}

export interface WorkloadVsCapacityStats {
  estimated_workload_minutes_today: number;
  available_capacity_minutes_today: number;
  capacity_variance_minutes: number;
}

export interface HabitConsistencyStats {
  total_habits: number;
  active_habits: number;
  average_current_streak: number;
  overall_30_day_completion_rate: number;
}

export interface GoalProgressSummary {
  total_goals: number;
  active_goals: number;
  completed_goals: number;
  average_goal_progress_percentage: number;
}

export interface AnalyticsSummary {
  reference_date: string;
  completion_rates: CompletionRateStats;
  priority_distribution: PriorityDistribution;
  workload_vs_capacity: WorkloadVsCapacityStats;
  habit_consistency: HabitConsistencyStats;
  goal_progress: GoalProgressSummary;
  insights: ProductivityInsight[];
}

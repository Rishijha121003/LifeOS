from datetime import date
from typing import List, Dict, Optional, Union
from pydantic import BaseModel, Field

class ProductivityInsight(BaseModel):
    id: str
    type: str  # 'warning', 'info', 'positive'
    title: str
    explanation: str
    supporting_data: Dict[str, Union[str, int, float]]

class CompletionRateStats(BaseModel):
    rate_7_days: float
    rate_30_days: float
    total_completed_7_days: int
    total_scheduled_7_days: int
    total_completed_30_days: int
    total_scheduled_30_days: int

class PriorityDistribution(BaseModel):
    high_completed: int
    high_pending: int
    medium_completed: int
    medium_pending: int
    low_completed: int
    low_pending: int

class WorkloadVsCapacityStats(BaseModel):
    estimated_workload_minutes_today: int
    available_capacity_minutes_today: int
    capacity_variance_minutes: int

class HabitConsistencyStats(BaseModel):
    total_habits: int
    active_habits: int
    average_current_streak: float
    overall_30_day_completion_rate: float

class GoalProgressSummary(BaseModel):
    total_goals: int
    active_goals: int
    completed_goals: int
    average_goal_progress_percentage: float

class AnalyticsSummaryResponse(BaseModel):
    reference_date: date
    completion_rates: CompletionRateStats
    priority_distribution: PriorityDistribution
    workload_vs_capacity: WorkloadVsCapacityStats
    habit_consistency: HabitConsistencyStats
    goal_progress: GoalProgressSummary
    insights: List[ProductivityInsight]

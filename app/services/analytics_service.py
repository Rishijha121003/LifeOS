from datetime import date, timedelta, datetime
from typing import List, Optional
from sqlalchemy.orm import Session, selectinload
from sqlalchemy import select, func, and_

from app.models.task import Task, PriorityEnum
from app.models.habit import Habit
from app.models.goal import Goal
from app.models.daily_review import DailyReview
from app.schemas.analytics import (
    AnalyticsSummaryResponse, CompletionRateStats, PriorityDistribution,
    WorkloadVsCapacityStats, HabitConsistencyStats, GoalProgressSummary, ProductivityInsight
)
from app.services.habit_service import get_habit_stats
from app.services.goal_service import calculate_goal_progress
from app.services.planning_service import calculate_available_minutes, get_day_end_time_setting
from app.services.time_authority import get_utc_now


def compute_analytics_summary(
    db: Session,
    owner_user_id: int,
    reference_date: Optional[date] = None,
    current_time_str: Optional[str] = None,
) -> AnalyticsSummaryResponse:
    ref_date = reference_date if reference_date else get_utc_now().date()

    # 1. Completion Rates (7-day & 30-day)
    start_7 = ref_date - timedelta(days=6)
    start_30 = ref_date - timedelta(days=29)

    tasks_30 = list(
        db.scalars(
            select(Task).where(
                Task.owner_user_id == owner_user_id,
                Task.due_date >= start_30,
                Task.due_date <= ref_date,
            )
        ).all()
    )
    tasks_7 = [t for t in tasks_30 if t.due_date is not None and t.due_date >= start_7]
    scheduled_7 = len(tasks_7)
    completed_7 = sum(1 for t in tasks_7 if t.completed)
    rate_7 = round((completed_7 / float(scheduled_7)) * 100.0, 2) if scheduled_7 > 0 else 0.0

    scheduled_30 = len(tasks_30)
    completed_30 = sum(1 for t in tasks_30 if t.completed)
    rate_30 = round((completed_30 / float(scheduled_30)) * 100.0, 2) if scheduled_30 > 0 else 0.0

    completion_rates = CompletionRateStats(
        rate_7_days=rate_7,
        rate_30_days=rate_30,
        total_completed_7_days=completed_7,
        total_scheduled_7_days=scheduled_7,
        total_completed_30_days=completed_30,
        total_scheduled_30_days=scheduled_30,
    )

    # 2. Priority Distribution
    all_tasks = list(db.scalars(select(Task).where(Task.owner_user_id == owner_user_id)).all())
    p_dist = PriorityDistribution(
        high_completed=sum(1 for t in all_tasks if t.priority == PriorityEnum.HIGH and t.completed),
        high_pending=sum(1 for t in all_tasks if t.priority == PriorityEnum.HIGH and not t.completed),
        medium_completed=sum(1 for t in all_tasks if t.priority == PriorityEnum.MEDIUM and t.completed),
        medium_pending=sum(1 for t in all_tasks if t.priority == PriorityEnum.MEDIUM and not t.completed),
        low_completed=sum(1 for t in all_tasks if t.priority == PriorityEnum.LOW and t.completed),
        low_pending=sum(1 for t in all_tasks if t.priority == PriorityEnum.LOW and not t.completed),
    )

    # 3. Workload vs Capacity
    today_pending_tasks = list(db.scalars(
        select(Task).where(
            Task.owner_user_id == owner_user_id,
            Task.due_date <= ref_date,
            Task.completed == False,
            Task.skipped == False,
        )
    ).all())
    workload_mins = sum(t.estimated_duration_minutes for t in today_pending_tasks)

    # Current time calculation for capacity
    curr_time_str = current_time_str or get_utc_now().strftime("%H:%M")
    day_end_str = get_day_end_time_setting(db, owner_user_id=owner_user_id)
    avail_mins = calculate_available_minutes(curr_time_str, day_end_str)
    capacity_variance = avail_mins - workload_mins

    workload_vs_capacity = WorkloadVsCapacityStats(
        estimated_workload_minutes_today=workload_mins,
        available_capacity_minutes_today=avail_mins,
        capacity_variance_minutes=capacity_variance,
    )

    # 4. Habit Consistency
    habits = list(
        db.scalars(
            select(Habit)
            .options(selectinload(Habit.logs))
            .where(Habit.owner_user_id == owner_user_id)
        ).all()
    )
    active_habits = [h for h in habits if not h.archived]
    if active_habits:
        streaks = [get_habit_stats(h, ref_date).current_streak for h in active_habits]
        rates = [get_habit_stats(h, ref_date).completion_rate_30_days for h in active_habits]
        avg_streak = round(sum(streaks) / float(len(active_habits)), 1)
        avg_rate = round(sum(rates) / float(len(active_habits)), 2)
    else:
        avg_streak = 0.0
        avg_rate = 0.0

    habit_consistency = HabitConsistencyStats(
        total_habits=len(habits),
        active_habits=len(active_habits),
        average_current_streak=avg_streak,
        overall_30_day_completion_rate=avg_rate,
    )

    # 5. Goal Progress
    goals = list(
        db.scalars(
            select(Goal)
            .options(selectinload(Goal.milestones), selectinload(Goal.tasks))
            .where(Goal.owner_user_id == owner_user_id)
        ).all()
    )
    active_goals = [g for g in goals if g.status == "active"]
    completed_goals = [g for g in goals if g.status == "completed"]
    if active_goals:
        goal_progs = [calculate_goal_progress(g) for g in active_goals]
        avg_goal_prog = round(sum(goal_progs) / float(len(active_goals)), 2)
    else:
        avg_goal_prog = 0.0

    goal_progress = GoalProgressSummary(
        total_goals=len(goals),
        active_goals=len(active_goals),
        completed_goals=len(completed_goals),
        average_goal_progress_percentage=avg_goal_prog,
    )

    # 6. Deterministic Insights Engine
    insights: List[ProductivityInsight] = []

    # Insight A: Repeated Postponement
    postponed_tasks = [
        t for t in all_tasks
        if not t.completed and not getattr(t, "skipped", False) and t.rescheduled_count >= 3
    ]
    if postponed_tasks:
        insights.append(ProductivityInsight(
            id="repeat_postponement_warning",
            type="warning",
            title=f"{len(postponed_tasks)} Tasks Postponed Multiple Times",
            explanation=f"You have {len(postponed_tasks)} pending tasks that have been rescheduled 3 or more times. Consider reducing duration or re-evaluating priority.",
            supporting_data={"postponed_task_count": len(postponed_tasks), "max_rescheduled_count": max(t.rescheduled_count for t in postponed_tasks)}
        ))

    # Insight B: Daily Overload
    if workload_mins > avail_mins and avail_mins > 0:
        insights.append(ProductivityInsight(
            id="workload_overload_alert",
            type="warning",
            title="Today's Workload Exceeds Capacity",
            explanation=f"Your remaining workload ({workload_mins} mins) exceeds available time ({avail_mins} mins) before day-end.",
            supporting_data={"workload_minutes": workload_mins, "capacity_minutes": avail_mins, "deficit_minutes": workload_mins - avail_mins}
        ))

    # Insight C: High 7-Day Completion Rate
    if rate_7 >= 80.0 and scheduled_7 >= 5:
        insights.append(ProductivityInsight(
            id="high_completion_momentum",
            type="positive",
            title="High Completion Rate",
            explanation=f"Great momentum! You completed {rate_7}% of your scheduled tasks over the last 7 days.",
            supporting_data={"completion_rate_7_days": rate_7, "completed_tasks": completed_7}
        ))

    return AnalyticsSummaryResponse(
        reference_date=ref_date,
        completion_rates=completion_rates,
        priority_distribution=p_dist,
        workload_vs_capacity=workload_vs_capacity,
        habit_consistency=habit_consistency,
        goal_progress=goal_progress,
        insights=insights
    )

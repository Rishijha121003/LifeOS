import React, { useMemo } from 'react';
import type { Task } from '../../types/task';
import type { Habit } from '../../types/habit';
import type { GoalDetail } from '../../types/goal';
import { formatDuration, formatShortDate } from '../../utils/date';

interface DailyProgressOverviewProps {
  selectedDate: string;
  isToday: boolean;
  dayTasks: Task[];
  habits: Habit[];
  goals: GoalDetail[];
}

export const DailyProgressOverview: React.FC<DailyProgressOverviewProps> = ({
  selectedDate,
  isToday,
  dayTasks,
  habits,
  goals,
}) => {
  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);

  const completedTasksCount = useMemo(
    () => dayTasks.filter((t) => t.completed).length,
    [dayTasks]
  );
  const totalTasksCount = dayTasks.length;
  const remainingTasksCount = totalTasksCount - completedTasksCount;
  const remainingMinutes = useMemo(
    () =>
      dayTasks
        .filter((t) => !t.completed)
        .reduce((sum, t) => sum + (t.estimated_duration_minutes || 30), 0),
    [dayTasks]
  );

  const habitsCompletedCount = useMemo(
    () =>
      activeHabits.filter((h) => (h.completed_dates || []).includes(selectedDate)).length,
    [activeHabits, selectedDate]
  );
  const totalActiveHabits = activeHabits.length;

  const progressPercent = useMemo(() => {
    if (totalTasksCount > 0) {
      return Math.round((completedTasksCount / totalTasksCount) * 100);
    }
    if (totalActiveHabits > 0) {
      return Math.round((habitsCompletedCount / totalActiveHabits) * 100);
    }
    return 0;
  }, [totalTasksCount, completedTasksCount, totalActiveHabits, habitsCompletedCount]);

  const goalsById = useMemo(() => {
    const map: Record<number, GoalDetail> = {};
    for (const g of goals) map[g.id] = g;
    return map;
  }, [goals]);

  const categoryBreakdown = useMemo(() => {
    if (dayTasks.length > 0) {
      const counts: Record<string, { total: number; done: number }> = {};
      for (const task of dayTasks) {
        const cat = task.goal_id && goalsById[task.goal_id]
          ? goalsById[task.goal_id].category || 'General'
          : 'General';
        if (!counts[cat]) counts[cat] = { total: 0, done: 0 };
        counts[cat].total += 1;
        if (task.completed) counts[cat].done += 1;
      }
      return Object.entries(counts)
        .sort((a, b) => b[1].total - a[1].total)
        .slice(0, 3)
        .map(([name, c]) => ({
          name,
          label: `${c.done}/${c.total}`,
          pct: Math.round((c.done / c.total) * 100),
        }));
    }

    const activeGoals = goals.filter((g) => g.status === 'active');
    if (activeGoals.length > 0) {
      return activeGoals.slice(0, 3).map((g) => ({
        name: g.category || g.title,
        label: `${Math.round(g.progress_percentage || 0)}%`,
        pct: Math.round(g.progress_percentage || 0),
      }));
    }

    return [];
  }, [dayTasks, goals, goalsById]);

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progressPercent / 100) * circumference;

  return (
    <div className="editorial-card progress-overview-card">
      <div className="progress-overview-top">
        <div className="progress-ring-wrap" aria-label={`Daily completion ${progressPercent}%`}>
          <svg className="progress-ring-svg" viewBox="0 0 88 88">
            <circle className="progress-ring-track" cx="44" cy="44" r={radius} />
            <circle
              className="progress-ring-fill"
              cx="44"
              cy="44"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
            />
          </svg>
          <div className="progress-ring-center">
            <span className="progress-ring-pct">{progressPercent}%</span>
          </div>
        </div>

        <div className="progress-overview-meta">
          <div className="progress-overview-heading">
            {isToday ? "Today's progress" : `Progress · ${formatShortDate(selectedDate)}`}
          </div>
          <div className="progress-overview-counts">
            <span>
              <strong>{completedTasksCount}</strong> of <strong>{totalTasksCount}</strong>{' '}
              {totalTasksCount === 1 ? 'task' : 'tasks'} done
              {remainingTasksCount > 0 && ` · ${formatDuration(remainingMinutes)} left`}
            </span>
            {totalActiveHabits > 0 && (
              <span>
                <strong>{habitsCompletedCount}</strong> of <strong>{totalActiveHabits}</strong>{' '}
                {totalActiveHabits === 1 ? 'habit' : 'habits'} logged
              </span>
            )}
          </div>
        </div>
      </div>

      {categoryBreakdown.length > 0 ? (
        <div className="progress-categories-list">
          {categoryBreakdown.map((cat) => (
            <div key={cat.name} className="progress-cat-row">
              <div className="progress-cat-header">
                <span className="progress-cat-name">{cat.name}</span>
                <span>{cat.label}</span>
              </div>
              <div className="progress-cat-track">
                <div className="progress-cat-fill" style={{ width: `${cat.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="progress-categories-list">
          <span className="quiet-empty-note">
            Add tasks or link goals to track category progress here.
          </span>
        </div>
      )}
    </div>
  );
};

import React from 'react';
import type { Habit } from '../../types/habit';
import { getTodayLocalDate, getWeekDates, getWeekStartMonday, parseLocalDate } from '../../utils/date';
import { Flame, Trophy, Check, Edit3, Archive, ArchiveRestore, Trash2 } from 'lucide-react';

interface HabitCardProps {
  habit: Habit;
  isLoggedToday: boolean;
  onLogToday: (habitId: number) => void;
  onToggleDate?: (habit: Habit, dateStr: string) => void;
  onEdit: (habit: Habit) => void;
  onToggleArchive: (habit: Habit) => void;
  onDelete: (habitId: number) => void;
}

export const HabitCard: React.FC<HabitCardProps> = ({
  habit,
  isLoggedToday,
  onLogToday,
  onToggleDate,
  onEdit,
  onToggleArchive,
  onDelete,
}) => {
  const getPriorityBadgeClass = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'priority-badge priority-high';
      case 'medium':
        return 'priority-badge priority-medium';
      default:
        return 'priority-badge priority-low';
    }
  };

  const todayStr = getTodayLocalDate();
  const weekDates = getWeekDates(getWeekStartMonday(todayStr));
  const completedSet = new Set(habit.completed_dates || []);

  return (
    <div className={`habit-card ${habit.archived ? 'habit-archived' : ''}`}>
      <div className="habit-header">
        <div className="habit-title-area">
          <h3 className="habit-title">{habit.title}</h3>
          <div className="habit-badges-row">
            <span className={getPriorityBadgeClass(habit.priority)}>
              {habit.priority.charAt(0).toUpperCase() + habit.priority.slice(1)}
            </span>
            <span className="badge badge-indigo">
              {habit.frequency_type === 'daily' ? 'Daily' : `${habit.target_days_per_week}x / wk`}
            </span>
          </div>
        </div>

        <div className="habit-actions">
          <button
            type="button"
            className="task-action-btn"
            title="Edit habit"
            onClick={() => onEdit(habit)}
          >
            <Edit3 size={15} />
          </button>
          <button
            type="button"
            className="task-action-btn"
            title={habit.archived ? 'Unarchive habit' : 'Archive habit'}
            onClick={() => onToggleArchive(habit)}
          >
            {habit.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
          </button>
          <button
            type="button"
            className="task-action-btn task-action-delete"
            title="Delete habit"
            onClick={() => onDelete(habit.id)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {habit.description && <p className="habit-description">{habit.description}</p>}

      <div className="habit-metrics-grid">
        <div className="habit-metric-box">
          <span className="habit-metric-icon icon-flame"><Flame size={15} /></span>
          <div className="habit-metric-details">
            <span className="habit-metric-value">{habit.current_streak}</span>
            <span className="habit-metric-label">Current streak</span>
          </div>
        </div>

        <div className="habit-metric-box">
          <span className="habit-metric-icon icon-trophy"><Trophy size={15} /></span>
          <div className="habit-metric-details">
            <span className="habit-metric-value">{habit.best_streak}</span>
            <span className="habit-metric-label">Best streak</span>
          </div>
        </div>

        <div className="habit-metric-box">
          <span className="habit-metric-icon icon-total"><Check size={15} /></span>
          <div className="habit-metric-details">
            <span className="habit-metric-value">{habit.total_completions}</span>
            <span className="habit-metric-label">Total logs</span>
          </div>
        </div>
      </div>

      {!habit.archived && (
        <div className="habit-week-strip">
          <div className="habit-week-dots">
            {weekDates.map((d) => {
              const letter = parseLocalDate(d).toLocaleDateString('en-US', { weekday: 'narrow' });
              const filled = completedSet.has(d);
              return (
                <button
                  key={d}
                  type="button"
                  className={`habit-day-dot-btn ${filled ? 'filled' : ''} ${d === todayStr ? 'is-selected-day' : ''}`}
                  onClick={() => onToggleDate && onToggleDate(habit, d)}
                  aria-label={`${habit.title} on ${d}`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
          <span className="habit-week-ratio">
            {weekDates.filter((d) => completedSet.has(d)).length}/
            {habit.frequency_type === 'daily' ? 7 : habit.target_days_per_week} wk
          </span>
        </div>
      )}

      {!habit.archived && (
        <div className="habit-footer">
          <button
            type="button"
            className={`btn habit-log-btn ${isLoggedToday ? 'habit-logged' : 'btn-primary'}`}
            onClick={() => {
              if (onToggleDate) {
                onToggleDate(habit, todayStr);
              } else if (!isLoggedToday) {
                onLogToday(habit.id);
              }
            }}
          >
            {isLoggedToday ? (
              <>
                <Check size={16} /> Completed today (click to undo)
              </>
            ) : (
              <>
                <Flame size={16} /> Mark done today
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

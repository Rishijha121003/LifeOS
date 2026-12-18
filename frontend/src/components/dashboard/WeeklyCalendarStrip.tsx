import React from 'react';
import type { Task } from '../../types/task';
import type { Habit } from '../../types/habit';
import {
  addDays,
  formatReadableDate,
  formatShortDate,
  getWeekDates,
  parseLocalDate,
} from '../../utils/date';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface WeeklyCalendarStripProps {
  selectedDate: string;
  weekStart: string;
  todayStr: string;
  tasks: Task[];
  habits: Habit[];
  onSelectDate: (date: string) => void;
  onChangeWeek: (newWeekStart: string) => void;
  onJumpToday: () => void;
}

export const WeeklyCalendarStrip: React.FC<WeeklyCalendarStripProps> = ({
  selectedDate,
  weekStart,
  todayStr,
  tasks,
  habits,
  onSelectDate,
  onChangeWeek,
  onJumpToday,
}) => {
  const weekDates = getWeekDates(weekStart);
  const activeHabits = habits.filter((h) => !h.archived);
  const weekEnd = weekDates[6];
  const rangeLabel = `${formatShortDate(weekStart)} – ${formatShortDate(weekEnd)}`;
  const showTodayButton = selectedDate !== todayStr || !weekDates.includes(todayStr);

  return (
    <section className="weekly-calendar-section" aria-label="Weekly calendar">
      <div className="week-range-bar">
        <button
          type="button"
          className="week-circle-btn"
          onClick={() => onChangeWeek(addDays(weekStart, -7))}
          aria-label="Previous week"
        >
          <ChevronLeft size={14} />
        </button>

        <span className="week-range-pill">{rangeLabel}</span>

        <button
          type="button"
          className="week-circle-btn"
          onClick={() => onChangeWeek(addDays(weekStart, 7))}
          aria-label="Next week"
        >
          <ChevronRight size={14} />
        </button>

        {showTodayButton && (
          <button
            type="button"
            className="week-today-btn"
            onClick={onJumpToday}
          >
            Today
          </button>
        )}
      </div>

      <div className="weekly-cards-row">
        {weekDates.map((dateStr) => {
          const d = parseLocalDate(dateStr);
          const weekdayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
          const dayNum = d.getDate();

          const dayTasks = tasks.filter((t) => t.due_date === dateStr);
          const hasHighPending = dayTasks.some((t) => !t.completed && t.priority === 'high');
          const hasPending = dayTasks.some((t) => !t.completed);
          const hasCompleted = dayTasks.some((t) => t.completed);
          const hasHabitLog = activeHabits.some((h) => (h.completed_dates || []).includes(dateStr));
          const hasActivity = dayTasks.length > 0 || hasHabitLog;

          const isToday = dateStr === todayStr;
          const isPast = dateStr < todayStr;
          const isSelected = dateStr === selectedDate;

          return (
            <button
              key={dateStr}
              type="button"
              className={`week-card-item ${isPast ? 'is-past' : ''} ${
                isToday ? 'is-today' : ''
              } ${isSelected ? 'is-selected' : ''} ${hasActivity ? 'has-activity' : ''}`}
              onClick={() => onSelectDate(dateStr)}
              aria-pressed={isSelected}
              aria-label={`${formatReadableDate(dateStr)}, ${dayTasks.length} scheduled tasks`}
            >
              <span className="week-card-weekday">
                {weekdayLabel}
                {isToday && <span className="week-card-today-dot" aria-hidden="true" />}
              </span>

              <span className="week-card-num-ring">{dayNum}</span>

              <span className="week-card-dots" aria-hidden="true">
                {hasHighPending && <span className="week-mini-dot dot-high" />}
                {hasPending && !hasHighPending && <span className="week-mini-dot dot-pending" />}
                {hasCompleted && <span className="week-mini-dot dot-done" />}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};

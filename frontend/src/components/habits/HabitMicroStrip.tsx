import React from 'react';
import { Check } from 'lucide-react';

interface HabitMicroStripProps {
  dates: string[]; // 7 YYYY-MM-DD dates ending on todayStr
  completedDates: string[];
  todayStr: string;
  habitTitle: string;
  onToggleDate?: (dateStr: string) => void;
  disabled?: boolean;
}

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function getWeekdayInitial(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  return WEEKDAY_INITIALS[dt.getUTCDay()];
}

export const HabitMicroStrip: React.FC<HabitMicroStripProps> = ({
  dates,
  completedDates,
  todayStr,
  habitTitle,
  onToggleDate,
  disabled = false,
}) => {
  const completedSet = new Set(completedDates);
  const completedCount = dates.filter((d) => completedSet.has(d)).length;

  return (
    <div className="cc-habit-microstrip" aria-label={`${habitTitle} last 7 days consistency`}>
      <div className="cc-habit-microstrip-head">
        <span className="cc-habit-microstrip-caption">Last 7 days</span>
        <span className="cc-habit-microstrip-score">
          {completedCount}/{dates.length}
        </span>
      </div>

      <div className="cc-habit-microstrip-row">
        {dates.map((dateStr) => {
          const isDone = completedSet.has(dateStr);
          const isToday = dateStr === todayStr;
          const dayInitial = getWeekdayInitial(dateStr);

          return (
            <div key={dateStr} className="cc-habit-microstrip-cell">
              <button
                type="button"
                className={`cc-habit-microstrip-dot ${isDone ? 'is-done' : ''} ${
                  isToday ? 'is-today' : ''
                }`}
                onClick={() => onToggleDate?.(dateStr)}
                disabled={disabled || !onToggleDate}
                title={`${dateStr}${isToday ? ' (Today)' : ''}: ${
                  isDone ? 'Completed' : 'Not completed'
                }`}
                aria-label={`${habitTitle} on ${dateStr}: ${
                  isDone ? 'Completed' : 'Not completed'
                }`}
                aria-pressed={isDone}
              >
                {isDone && <Check size={10} strokeWidth={3} aria-hidden="true" />}
              </button>
              <span className={`cc-habit-microstrip-day ${isToday ? 'is-today' : ''}`}>
                {dayInitial}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

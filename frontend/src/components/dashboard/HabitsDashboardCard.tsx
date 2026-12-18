import React from 'react';
import type { Habit } from '../../types/habit';
import { formatShortDate, parseLocalDate } from '../../utils/date';
import { Check, Flame, Plus } from 'lucide-react';

interface HabitsDashboardCardProps {
  habits: Habit[];
  selectedDate: string;
  weekDates: string[];
  onToggleHabitForDate: (habit: Habit, dateStr: string) => Promise<void>;
  onOpenAddHabit: () => void;
  onViewAllHabits: () => void;
}

export const HabitsDashboardCard: React.FC<HabitsDashboardCardProps> = ({
  habits,
  selectedDate,
  weekDates,
  onToggleHabitForDate,
  onOpenAddHabit,
  onViewAllHabits,
}) => {
  const activeHabits = habits.filter((h) => !h.archived);
  const doneOnSelected = activeHabits.filter((h) =>
    (h.completed_dates || []).includes(selectedDate)
  ).length;

  return (
    <section className="planner-card planner-card-habits" aria-label="Habits">
      <div className="planner-card-header">
        <h2 className="planner-card-title">Habits</h2>
        <div className="planner-card-header-right">
          <span className="planner-ratio-label">
            {doneOnSelected}/{activeHabits.length}
          </span>
          <button
            type="button"
            className="circle-add-btn subtle"
            onClick={onOpenAddHabit}
            title="New habit"
            aria-label="Add habit"
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {activeHabits.length === 0 ? (
        <p className="quiet-empty-note">
          No recurring habits yet. Add a daily routine to track streaks.
        </p>
      ) : (
        <div>
          {activeHabits.map((habit) => {
            const datesSet = new Set(habit.completed_dates || []);
            const isDoneSelected = datesSet.has(selectedDate);
            const weekDoneCount = weekDates.filter((d) => datesSet.has(d)).length;
            const target = habit.frequency_type === 'daily' ? 7 : habit.target_days_per_week;

            return (
              <div key={habit.id} className="habit-mini-row">
                <div className="habit-mini-top">
                  <button
                    type="button"
                    className={`soft-check-btn ${isDoneSelected ? 'checked' : ''}`}
                    onClick={() => onToggleHabitForDate(habit, selectedDate)}
                    aria-label={`${isDoneSelected ? 'Unmark' : 'Mark'} ${habit.title} for ${selectedDate}`}
                  >
                    <Check size={12} strokeWidth={2.5} />
                  </button>

                  <span className="habit-mini-title">{habit.title}</span>

                  {habit.current_streak > 0 && (
                    <span className="habit-mini-streak">
                      <Flame size={10} /> {habit.current_streak}d
                    </span>
                  )}
                </div>

                <div className="habit-week-strip">
                  <div className="habit-week-dots">
                    {weekDates.map((dateStr) => {
                      const letter = parseLocalDate(dateStr)
                        .toLocaleDateString('en-US', { weekday: 'narrow' });
                      const filled = datesSet.has(dateStr);
                      const isSel = dateStr === selectedDate;
                      return (
                        <button
                          key={dateStr}
                          type="button"
                          className={`habit-day-dot-btn ${filled ? 'filled' : ''} ${
                            isSel ? 'is-selected-day' : ''
                          }`}
                          onClick={() => onToggleHabitForDate(habit, dateStr)}
                          title={`${habit.title} · ${formatShortDate(dateStr)}`}
                          aria-label={`${habit.title} on ${dateStr}: ${filled ? 'completed' : 'not completed'}`}
                        >
                          {letter}
                        </button>
                      );
                    })}
                  </div>
                  <span className="habit-week-ratio">
                    {weekDoneCount}/{target}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeHabits.length > 0 && (
        <div style={{ marginTop: 'auto', paddingTop: 8 }}>
          <button type="button" className="card-footer-link" style={{ marginTop: 0 }} onClick={onViewAllHabits}>
            Manage habits
          </button>
        </div>
      )}
    </section>
  );
};

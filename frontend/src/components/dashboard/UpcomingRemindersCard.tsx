import React, { useMemo, useState } from 'react';
import type { Task } from '../../types/task';
import type { GoalDetail } from '../../types/goal';
import type { AnalyticsSummary } from '../../types/analytics';
import { addDays, formatRelativeDayLabel, formatShortDate } from '../../utils/date';
import { Check, Plus } from 'lucide-react';

interface UpcomingRemindersCardProps {
  tasks: Task[];
  goals: GoalDetail[];
  selectedDate: string;
  todayStr: string;
  analytics: AnalyticsSummary | null;
  onToggleComplete: (task: Task) => Promise<void>;
  onRescheduleToToday: (task: Task) => Promise<void>;
  onQuickCreateReminder: (title: string) => Promise<void>;
  onSelectTask: (task: Task) => void;
  onViewUpcoming: () => void;
}

interface UpcomingDeadlineItem {
  key: string;
  title: string;
  sub: string;
  date: string;
  task?: Task;
}

export const UpcomingRemindersCard: React.FC<UpcomingRemindersCardProps> = ({
  tasks,
  goals,
  selectedDate,
  todayStr,
  analytics,
  onToggleComplete,
  onRescheduleToToday,
  onQuickCreateReminder,
  onSelectTask,
  onViewUpcoming,
}) => {
  const [showReminderInput, setShowReminderInput] = useState(false);
  const [reminderTitle, setReminderTitle] = useState('');
  const [isAddingReminder, setIsAddingReminder] = useState(false);

  const overdueTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed && t.due_date && t.due_date < todayStr)
        .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '')),
    [tasks, todayStr]
  );

  // Persistent unscheduled reminders stay until checked off or scheduled
  const persistentReminders = useMemo(
    () => tasks.filter((t) => !t.completed && !t.due_date),
    [tasks]
  );

  const upcomingItems = useMemo(() => {
    const horizon = addDays(selectedDate, 7);
    const items: UpcomingDeadlineItem[] = [];

    for (const t of tasks) {
      if (!t.completed && t.due_date && t.due_date > selectedDate && t.due_date <= horizon) {
        items.push({
          key: `task-${t.id}`,
          title: t.title,
          sub: `${t.priority} priority`,
          date: t.due_date,
          task: t,
        });
      }
    }

    for (const g of goals) {
      if (g.status !== 'active') continue;
      if (g.target_date && g.target_date > selectedDate && g.target_date <= horizon) {
        items.push({
          key: `goal-${g.id}`,
          title: g.title,
          sub: `Tracker · ${g.category}`,
          date: g.target_date,
        });
      }
      for (const m of g.milestones || []) {
        if (!m.completed && m.due_date && m.due_date > selectedDate && m.due_date <= horizon) {
          items.push({
            key: `ms-${m.id}`,
            title: m.title,
            sub: `Milestone · ${g.title}`,
            date: m.due_date,
          });
        }
      }
    }

    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  }, [tasks, goals, selectedDate]);

  const openRemindersCount = overdueTasks.length + persistentReminders.length;
  const insights = analytics?.insights || [];

  const handleReminderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reminderTitle.trim() || isAddingReminder) return;
    setIsAddingReminder(true);
    try {
      await onQuickCreateReminder(reminderTitle.trim());
      setReminderTitle('');
      setShowReminderInput(false);
    } finally {
      setIsAddingReminder(false);
    }
  };

  return (
    <>
      {/* Card 1: Coming up */}
      <section className="planner-card planner-card-coming" aria-label="Coming up">
        <div className="planner-card-header">
          <h2 className="planner-card-title">Coming up</h2>
          <button type="button" className="planner-ratio-label" onClick={onViewUpcoming}>
            {upcomingItems.length} due
          </button>
        </div>

        {upcomingItems.length === 0 ? (
          <p className="quiet-empty-note">Nothing in the next 7 days</p>
        ) : (
          <div>
            {upcomingItems.map((item) => (
              <div key={item.key} className="coming-up-row">
                <div className="coming-up-left">
                  {item.task ? (
                    <button
                      type="button"
                      className="coming-up-title"
                      onClick={() => onSelectTask(item.task!)}
                    >
                      {item.title}
                    </button>
                  ) : (
                    <span className="coming-up-title">{item.title}</span>
                  )}
                  <span className="coming-up-sub">{item.sub}</span>
                </div>
                <span className="coming-up-date-pill">
                  {formatRelativeDayLabel(item.date, todayStr)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Card 2: Reminders */}
      <section className="planner-card planner-card-reminders" aria-label="Reminders">
        <div className="planner-card-header">
          <h2 className="planner-card-title">Reminders</h2>
          <div className="planner-card-header-right">
            <span className="planner-ratio-label">{openRemindersCount} open</span>
            <button
              type="button"
              className="circle-add-btn subtle"
              onClick={() => setShowReminderInput((prev) => !prev)}
              title="Add reminder"
              aria-label="Add reminder"
              aria-expanded={showReminderInput}
            >
              <Plus size={13} />
            </button>
          </div>
        </div>

        {openRemindersCount === 0 ? (
          <p className="quiet-empty-note">
            Nothing to remember. Add something and it stays every day until you check it off.
          </p>
        ) : (
          <div>
            {overdueTasks.slice(0, 3).map((task) => (
              <div key={task.id} className="reminder-row is-overdue">
                <button
                  type="button"
                  className="soft-check-btn"
                  onClick={() => onToggleComplete(task)}
                  aria-label={`Complete ${task.title}`}
                >
                  <Check size={11} />
                </button>
                <div className="reminder-text-col">
                  <button
                    type="button"
                    className="reminder-title-btn"
                    onClick={() => onSelectTask(task)}
                  >
                    {task.title}
                  </button>
                  <span className="reminder-meta">
                    Overdue · {task.due_date ? formatShortDate(task.due_date) : ''}
                  </span>
                </div>
                <button
                  type="button"
                  className="reminder-action-chip"
                  onClick={() => onRescheduleToToday(task)}
                >
                  Today
                </button>
              </div>
            ))}

            {persistentReminders.slice(0, 4).map((task) => (
              <div key={task.id} className="reminder-row">
                <button
                  type="button"
                  className="soft-check-btn"
                  onClick={() => onToggleComplete(task)}
                  aria-label={`Complete reminder ${task.title}`}
                >
                  <Check size={11} />
                </button>
                <div className="reminder-text-col">
                  <button
                    type="button"
                    className="reminder-title-btn"
                    onClick={() => onSelectTask(task)}
                  >
                    {task.title}
                  </button>
                  <span className="reminder-meta">Persistent reminder</span>
                </div>
                <button
                  type="button"
                  className="reminder-action-chip"
                  onClick={() => onRescheduleToToday(task)}
                  title="Schedule for today"
                >
                  Today
                </button>
              </div>
            ))}
          </div>
        )}

        {showReminderInput && (
          <form className="inline-reminder-form" onSubmit={handleReminderSubmit}>
            <input
              type="text"
              className="inline-reminder-input"
              placeholder="Write a persistent reminder..."
              value={reminderTitle}
              onChange={(e) => setReminderTitle(e.target.value)}
              disabled={isAddingReminder}
              autoFocus
              aria-label="Add persistent reminder"
            />
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!reminderTitle.trim() || isAddingReminder}
            >
              Save
            </button>
          </form>
        )}

        {insights.length > 0 && (
          <div className={`insight-mini-box ${insights[0].type === 'positive' ? 'positive' : ''}`}>
            <strong>{insights[0].title}:</strong> {insights[0].explanation}
          </div>
        )}
      </section>
    </>
  );
};

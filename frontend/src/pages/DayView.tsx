import React, { useEffect, useMemo, useState } from 'react';
import type { Task, TimeBlock } from '../types/task';
import { PlannerView } from './PlannerView';
import {
  addDays,
  formatDuration,
  formatTimeLower12h,
  parseLocalDate,
} from '../utils/date';
import {
  createReminder,
  deleteReminder,
  fetchFocusSessions,
  fetchReminders,
  startFocusSession,
  updateFocusSession,
  updateReminder,
  type FocusSession,
  type ReminderItem,
} from '../api/hybrid';

type PlannerProps = React.ComponentProps<typeof PlannerView>;

interface DayViewProps {
  todayStr: string;
  tasks: Task[];
  plannerProps: PlannerProps;
  showToast: (text: string, type?: 'success' | 'info') => void;
  initialSubTab?: 'planner' | 'focus' | 'reminders';
}

export const DayView: React.FC<DayViewProps> = ({
  todayStr,
  tasks,
  plannerProps,
  showToast,
  initialSubTab = 'planner',
}) => {
  const [subTab, setSubTab] = useState<'planner' | 'focus' | 'reminders' | 'upcoming' | 'completed'>(initialSubTab);
  const [planDate, setPlanDate] = useState<string>(todayStr);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Focus Timer state
  const [focusTitle, setFocusTitle] = useState('');
  const [focusTaskId, setFocusTaskId] = useState<string>('');
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [sessions, setSessions] = useState<FocusSession[]>([]);

  // Reminders state
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [remTitle, setRemTitle] = useState('');
  const [remAt, setRemAt] = useState(() => `${todayStr}T09:00`);
  const [remTaskId, setRemTaskId] = useState<string>('');
  const [loadingDayTools, setLoadingDayTools] = useState(true);

  const pendingTasks = useMemo(() => tasks.filter((t) => !t.completed && !t.skipped), [tasks]);
  const dayTasks = useMemo(
    () => tasks.filter((t) => t.due_date === planDate && !t.skipped),
    [tasks, planDate],
  );
  const inboxTasks = useMemo(
    () => tasks.filter((t) => !t.due_date && !t.completed && !t.skipped),
    [tasks],
  );
  const upcomingTasks = useMemo(
    () =>
      tasks
        .filter((t) => Boolean(t.due_date) && (t.due_date as string) > todayStr && !t.completed && !t.skipped)
        .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '')),
    [tasks, todayStr],
  );
  const completedTasks = useMemo(
    () => tasks.filter((t) => t.completed && !t.skipped),
    [tasks],
  );

  const totalDayMinutes = useMemo(
    () => dayTasks.reduce((s, t) => s + (t.estimated_duration_minutes || 30), 0),
    [dayTasks],
  );
  const pendingReminders = useMemo(
    () => reminders.filter((r) => r.status === 'pending'),
    [reminders],
  );

  const dateHeading = useMemo(() => {
    return parseLocalDate(planDate).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [planDate]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchFocusSessions(), fetchReminders()])
      .then(([fs, rem]) => {
        if (!active) return;
        setSessions(fs);
        setReminders(rem);
        const running = fs.find((s) => s.status === 'running' || s.status === 'paused');
        if (running) {
          setActiveSession(running);
          setRemainingSec(Math.max(0, running.duration_minutes * 60 - running.elapsed_seconds));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDayTools(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'running') return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession]);

  const handleStartQuickFocus = async (minutes: number, titleOverride?: string, taskId?: number | null) => {
    try {
      const created = await startFocusSession({
        title: titleOverride || 'Focused Work Block',
        task_id: taskId ?? null,
        duration_minutes: minutes,
      });
      setActiveSession(created);
      setRemainingSec(created.duration_minutes * 60);
      setSessions((prev) => [created, ...prev]);
      showToast('Focus session started');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to start focus session', 'info');
    }
  };

  const handleStartFocus = async (e: React.FormEvent) => {
    e.preventDefault();
    const linked = focusTaskId ? pendingTasks.find((t) => t.id === Number(focusTaskId)) : undefined;
    const title = focusTitle.trim() || linked?.title || 'Focused Work Block';
    await handleStartQuickFocus(focusMinutes, title, linked ? linked.id : null);
    setFocusTitle('');
  };

  const handleFinishFocus = async (nextStatus: 'completed' | 'cancelled' | 'paused' | 'running') => {
    if (!activeSession) return;
    const elapsed = Math.max(0, activeSession.duration_minutes * 60 - remainingSec);
    try {
      const updated = await updateFocusSession(activeSession.id, {
        status: nextStatus,
        elapsed_seconds: elapsed,
      });
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      if (nextStatus === 'completed' || nextStatus === 'cancelled') {
        setActiveSession(null);
        setRemainingSec(focusMinutes * 60);
        showToast(nextStatus === 'completed' ? 'Focus session completed!' : 'Focus session cancelled', 'info');
      } else {
        setActiveSession(updated);
      }
    } catch {
      showToast('Could not update focus session', 'info');
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    try {
      const iso = new Date(remAt).toISOString();
      const created = await createReminder({
        title: remTitle.trim(),
        remind_at: iso,
        linked_task_id: remTaskId ? Number(remTaskId) : null,
      });
      setReminders((prev) => [created, ...prev]);
      setRemTitle('');
      showToast('Reminder scheduled');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create reminder', 'info');
    }
  };

  const handleReminderStatus = async (item: ReminderItem, status: 'completed' | 'snoozed') => {
    try {
      const snoozed =
        status === 'snoozed' ? new Date(Date.now() + 60 * 60 * 1000).toISOString() : undefined;
      const updated = await updateReminder(item.id, { status, snoozed_until: snoozed });
      setReminders((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showToast(status === 'completed' ? 'Reminder completed' : 'Snoozed for 1 hour', 'info');
    } catch {
      showToast('Failed to update reminder', 'info');
    }
  };

  const handleDeleteReminder = async (id: number) => {
    try {
      await deleteReminder(id);
      setReminders((prev) => prev.filter((r) => r.id !== id));
    } catch {
      showToast('Failed to delete reminder', 'info');
    }
  };

  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');

  const blockGroups: { id: TimeBlock; label: string; slotLabel: string }[] = [
    { id: 'morning', label: 'Morning', slotLabel: '07:30 AM' },
    { id: 'afternoon', label: 'Afternoon', slotLabel: '12:30 PM' },
    { id: 'evening', label: 'Evening', slotLabel: '05:30 PM' },
  ];

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-gutter-lg">
      {/* Burnt-Orange Gradient Header */}
      <header
        aria-label="Day planner header"
        className="bg-gradient-to-r from-accent-deep via-accent-deep to-sidebar text-on-accent-deep rounded-xl px-gutter-lg py-gutter-lg lg:px-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs max-w-xl">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => setPlanDate(addDays(planDate, -1))}
              className="w-7 h-7 rounded-full bg-sidebar-surface text-on-sidebar border border-sidebar-border inline-flex items-center justify-center hover:bg-sidebar transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_left</span>
            </button>
            <span className="font-mono text-mono-sm text-on-accent-deep uppercase tracking-wider tabular-nums">
              {dateHeading}
            </span>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => setPlanDate(addDays(planDate, 1))}
              className="w-7 h-7 rounded-full bg-sidebar-surface text-on-sidebar border border-sidebar-border inline-flex items-center justify-center hover:bg-sidebar transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">chevron_right</span>
            </button>
          </div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-accent-deep text-balance">
            Day Planner
          </h1>
          <p className="font-body text-body-md text-on-accent-deep text-pretty tabular-nums">
            {dayTasks.length} time block{dayTasks.length === 1 ? '' : 's'} · {formatDuration(totalDayMinutes)} scheduled · {pendingReminders.length} reminder{pendingReminders.length === 1 ? '' : 's'} due.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => setPlanDate(todayStr)}
            className="inline-flex items-center gap-gutter-xs bg-sidebar-surface text-on-sidebar border border-sidebar-border font-label text-label-sm px-gutter-md py-2.5 rounded-full transition-colors duration-state-change hover:bg-sidebar"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">today</span>
            <span>Jump to Today</span>
          </button>

          {plannerProps.onOpenAddTask && (
            <button
              type="button"
              id="add-block-btn"
              onClick={() => plannerProps.onOpenAddTask?.(planDate)}
              className="inline-flex items-center justify-center gap-gutter-sm bg-surface text-on-surface font-label text-label-lg px-gutter-lg py-2.5 rounded-full transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface"
            >
              <span className="material-symbols-outlined text-[18px] text-accent-text" aria-hidden="true">add</span>
              <span>Add Time Block</span>
            </button>
          )}
        </div>
      </header>

      {/* Day Sub-Navigation Tabs */}
      <nav aria-label="Day sub-views" className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline pb-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist">
          {(
            [
              { id: 'planner', label: 'Planner', icon: 'schedule' },
              { id: 'focus', label: 'Focus Timer', icon: 'timer' },
              { id: 'reminders', label: 'Reminders', icon: 'notifications_active', badge: pendingReminders.length },
              { id: 'upcoming', label: 'Upcoming', icon: 'upcoming' },
              { id: 'completed', label: 'Completed', icon: 'task_alt' },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={
                  active
                    ? 'inline-flex items-center gap-gutter-xs bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2 rounded-full'
                    : 'inline-flex items-center gap-gutter-xs text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle font-label text-label-sm px-gutter-md py-2 rounded-full'
                }
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{t.icon}</span>
                <span>{t.label}</span>
                {'badge' in t && t.badge > 0 && (
                  <span className={`font-mono text-mono-sm tabular-nums ${active ? 'text-accent' : 'text-accent-text'}`}>
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Stitch 65% / 35% Asymmetric Planner View */}
      {subTab === 'planner' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* LEFT 8 COLS: Hourly Day Timeline */}
          <section
            aria-labelledby="timeline-heading"
            className="lg:col-span-8 bg-surface text-on-surface border border-outline rounded-xl p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg"
          >
            <header className="flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 id="timeline-heading" className="font-headline text-headline-lg text-on-surface">
                  Today&apos;s Timeline
                </h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Intentional blocks with breathing room between deep work and calls.
                </p>
              </div>
              <span className="font-mono text-mono-sm text-on-surface-muted bg-surface-subtle px-gutter-md py-1.5 rounded-full tabular-nums">
                7:00 AM – 9:30 PM
              </span>
            </header>

            <div className="flex flex-col divide-y divide-outline">
              {blockGroups.map((blk) => {
                const blockTasks = dayTasks.filter(
                  (t) => (t.time_block || 'morning') === blk.id,
                );
                return (
                  <div key={blk.id} className="py-gutter-md first:pt-0 flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-on-surface-muted uppercase">
                        {blk.slotLabel} · {blk.label}
                      </span>
                      {plannerProps.onOpenAddTask && (
                        <button
                          type="button"
                          onClick={() => plannerProps.onOpenAddTask?.(planDate)}
                          className="font-label text-label-sm text-accent-text hover:underline"
                        >
                          + Add to {blk.label}
                        </button>
                      )}
                    </div>

                    {blockTasks.length === 0 ? (
                      <div className="border border-dashed border-outline-strong rounded-lg p-gutter-md flex items-center justify-between gap-gutter-sm">
                        <span className="font-body text-body-md text-on-surface-muted">
                          Open {blk.label.toLowerCase()} buffer — assign a task from Ready to Slot
                        </span>
                        {plannerProps.onOpenAddTask && (
                          <button
                            type="button"
                            onClick={() => plannerProps.onOpenAddTask?.(planDate)}
                            className="inline-flex items-center gap-1 font-label text-label-sm text-accent-text bg-accent-soft px-gutter-md py-1.5 rounded-full hover:underline shrink-0"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">add</span>
                            <span>Assign</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-gutter-sm">
                        {blockTasks.map((task, idx) => (
                          <div
                            key={task.id}
                            className={
                              task.completed
                                ? 'bg-surface-subtle rounded-lg p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm'
                                : idx === 0 && blk.id === 'morning'
                                  ? 'bg-accent-soft border border-accent rounded-lg p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md'
                                  : 'bg-surface border border-outline rounded-lg p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm'
                            }
                          >
                            <div className="flex items-start gap-gutter-sm min-w-0">
                              <input
                                type="checkbox"
                                checked={task.completed}
                                onChange={() => plannerProps.onToggleComplete?.(task)}
                                aria-label={`Complete ${task.title}`}
                                className="mt-1 w-4 h-4 rounded-sm border-outline-strong text-accent focus:ring-accent cursor-pointer shrink-0"
                              />
                              <div className="flex flex-col gap-gutter-xs min-w-0">
                                <button
                                  type="button"
                                  onClick={() => plannerProps.onEditTask(task)}
                                  className={`text-left font-title text-title-md ${
                                    task.completed ? 'text-on-surface-muted line-through' : 'text-on-surface'
                                  }`}
                                >
                                  {task.title}
                                </button>
                                <span className="font-body text-body-md text-on-surface-muted tabular-nums">
                                  {task.due_time ? `${formatTimeLower12h(task.due_time)} · ` : ''}
                                  {formatDuration(task.estimated_duration_minutes)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-gutter-xs shrink-0">
                              <select
                                value={task.time_block || blk.id}
                                onChange={(e) =>
                                  void plannerProps.onAssignTaskToPlan(
                                    task,
                                    planDate,
                                    e.target.value as TimeBlock,
                                  )
                                }
                                aria-label={`Move ${task.title} time block`}
                                className="rounded-full border border-outline bg-surface px-2.5 py-1 text-label-sm text-on-surface"
                              >
                                <option value="morning">Morning</option>
                                <option value="afternoon">Afternoon</option>
                                <option value="evening">Evening</option>
                              </select>
                              {task.completed ? (
                                <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-sm py-1 rounded-full">
                                  Done
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleStartQuickFocus(focusMinutes, task.title, task.id)}
                                  className="inline-flex items-center gap-gutter-xs bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-1.5 rounded-full hover:bg-sidebar-surface"
                                >
                                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">play_arrow</span>
                                  <span>Focus</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* RIGHT 4 COLS: Dark Pomodoro + Reminders + Ready to Slot */}
          <aside aria-label="Focus timer, reminders, and unscheduled tasks" className="lg:col-span-4 flex flex-col gap-gutter-lg">
            {/* Dark Charcoal Pomodoro */}
            <section
              aria-labelledby="day-pomodoro-heading"
              className="bg-sidebar text-on-sidebar border border-sidebar-border rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-2 h-2 rounded-full bg-accent inline-block" aria-hidden="true" />
                  <h2 id="day-pomodoro-heading" className="font-title text-title-md text-on-sidebar">
                    Pomodoro
                  </h2>
                </div>
                <span className="font-mono text-mono-sm text-on-sidebar-muted truncate max-w-[140px]">
                  {activeSession ? activeSession.title : 'Ready'}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm py-gutter-xs">
                <span className="font-mono text-display-lg text-on-sidebar tabular-nums">
                  {mins}:{secs}
                </span>
                <div className="inline-flex items-center gap-1 bg-sidebar-surface border border-sidebar-border rounded-full p-0.5">
                  {([25, 45, 5] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={Boolean(activeSession)}
                      onClick={() => {
                        setFocusMinutes(m);
                        setRemainingSec(m * 60);
                      }}
                      className={
                        focusMinutes === m
                          ? 'font-mono text-mono-sm bg-accent text-on-accent px-gutter-sm py-0.5 rounded-full'
                          : 'font-mono text-mono-sm text-on-sidebar-muted hover:text-on-sidebar px-gutter-sm py-0.5 rounded-full'
                      }
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-gutter-sm">
                {activeSession ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        void handleFinishFocus(activeSession.status === 'running' ? 'paused' : 'running')
                      }
                      className="flex-1 inline-flex items-center justify-center gap-gutter-xs bg-accent text-on-accent font-label text-label-sm px-gutter-lg py-2.5 rounded-full"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        {activeSession.status === 'running' ? 'pause' : 'play_arrow'}
                      </span>
                      <span>{activeSession.status === 'running' ? 'Pause' : 'Resume'}</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Complete Pomodoro"
                      onClick={() => void handleFinishFocus('completed')}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-sidebar-surface border border-sidebar-border text-on-sidebar"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => void handleStartQuickFocus(focusMinutes)}
                      className="flex-1 inline-flex items-center justify-center gap-gutter-xs bg-accent text-on-accent font-label text-label-sm px-gutter-lg py-2.5 rounded-full hover:bg-accent-soft hover:text-on-accent-soft transition-colors duration-state-change"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">play_arrow</span>
                      <span>Start Focus</span>
                    </button>
                    <button
                      type="button"
                      aria-label="Reset Pomodoro timer"
                      onClick={() => setRemainingSec(focusMinutes * 60)}
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-sidebar-surface border border-sidebar-border text-on-sidebar hover:bg-sidebar-border"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>
                    </button>
                  </>
                )}
              </div>
            </section>

            {/* Today's Reminders */}
            <section
              aria-labelledby="reminders-heading"
              className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2 id="reminders-heading" className="font-headline text-headline-md text-on-surface">
                  Reminders
                </h2>
                <button
                  type="button"
                  onClick={() => setSubTab('reminders')}
                  className="font-mono text-mono-sm text-accent-text hover:underline tabular-nums"
                >
                  {pendingReminders.length} due
                </button>
              </header>

              {pendingReminders.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No pending reminders. Open Reminders tab to schedule one.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {pendingReminders.slice(0, 4).map((r) => (
                    <label
                      key={r.id}
                      className="py-gutter-sm first:pt-0 last:pb-0 flex items-center gap-gutter-sm cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        onChange={() => void handleReminderStatus(r, 'completed')}
                        className="w-4 h-4 rounded-sm border-outline-strong text-accent focus:ring-accent cursor-pointer shrink-0"
                      />
                      <div className="flex flex-col">
                        <span className="font-body text-body-md text-on-surface">{r.title}</span>
                        <span className="font-mono text-mono-sm text-accent-text tabular-nums">
                          {new Date(r.remind_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              )}
            </section>

            {/* Unscheduled Queue (Ready to Slot) */}
            <section
              aria-labelledby="queue-heading"
              className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2 id="queue-heading" className="font-headline text-headline-md text-on-surface">
                  Ready to Slot
                </h2>
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {inboxTasks.length} items
                </span>
              </header>

              {inboxTasks.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  Inbox is clear — all tasks are scheduled.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {inboxTasks.slice(0, 5).map((task) => (
                    <div
                      key={task.id}
                      className="py-gutter-sm first:pt-0 last:pb-0 flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-body-md text-on-surface truncate">{task.title}</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {task.priority.toUpperCase()} · {formatDuration(task.estimated_duration_minutes)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void plannerProps.onAssignTaskToPlan(task, planDate, 'morning')}
                        className="font-label text-label-sm text-accent-text bg-accent-soft px-gutter-sm py-1 rounded-full hover:underline shrink-0"
                      >
                        + Slot
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      )}

      {subTab === 'focus' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-6 bg-sidebar text-on-sidebar border border-sidebar-border rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-sidebar">Deep Work Focus Timer</h2>
            <div className="font-mono text-[48px] leading-none font-medium text-on-sidebar tabular-nums py-2">
              {mins}:{secs}
            </div>
            {activeSession ? (
              <div className="flex flex-col gap-gutter-md">
                <p className="font-body text-body-md text-on-sidebar-muted">
                  Active: <strong className="text-on-sidebar">{activeSession.title}</strong> ({activeSession.status})
                </p>
                <div className="flex flex-wrap gap-gutter-sm">
                  {activeSession.status === 'running' ? (
                    <button
                      type="button"
                      className="bg-sidebar-surface border border-sidebar-border text-on-sidebar px-gutter-md py-2 rounded-full text-label-sm"
                      onClick={() => void handleFinishFocus('paused')}
                    >
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="bg-accent text-on-accent px-gutter-md py-2 rounded-full text-label-sm"
                      onClick={() => void handleFinishFocus('running')}
                    >
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    className="bg-accent text-on-accent px-gutter-md py-2 rounded-full text-label-sm"
                    onClick={() => void handleFinishFocus('completed')}
                  >
                    Complete Session
                  </button>
                  <button
                    type="button"
                    className="bg-sidebar-surface border border-sidebar-border text-on-sidebar-muted px-gutter-md py-2 rounded-full text-label-sm"
                    onClick={() => void handleFinishFocus('cancelled')}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <form className="flex flex-col gap-gutter-md" onSubmit={handleStartFocus}>
                <input
                  type="text"
                  className="rounded-DEFAULT bg-sidebar-surface border border-sidebar-border px-3 py-2 text-body-md text-on-sidebar"
                  value={focusTitle}
                  onChange={(e) => setFocusTitle(e.target.value)}
                  placeholder="What are you focusing on?"
                />
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <select
                    className="rounded-DEFAULT bg-sidebar-surface border border-sidebar-border px-3 py-2 text-body-md text-on-sidebar"
                    value={focusTaskId}
                    onChange={(e) => setFocusTaskId(e.target.value)}
                  >
                    <option value="">Link task (optional)</option>
                    {pendingTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                  <select
                    className="rounded-DEFAULT bg-sidebar-surface border border-sidebar-border px-3 py-2 text-body-md text-on-sidebar"
                    value={focusMinutes}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setFocusMinutes(v);
                      setRemainingSec(v * 60);
                    }}
                  >
                    <option value={15}>15 minutes</option>
                    <option value={25}>25 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="bg-accent text-on-accent font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
                >
                  Start Focus Session
                </button>
              </form>
            )}
          </section>

          <section className="lg:col-span-6 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Recent Focus Sessions</h2>
            {loadingDayTools ? (
              <p className="font-body text-body-md text-on-surface-muted">Loading sessions…</p>
            ) : sessions.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">No focus sessions recorded yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline">
                {sessions.slice(0, 8).map((s) => (
                  <li key={s.id} className="py-gutter-sm flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-on-surface">{s.title}</span>
                      <span className="font-mono text-mono-sm text-on-surface-muted">
                        {s.duration_minutes}m · {s.status}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                      {Math.round(s.elapsed_seconds / 60)}m logged
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {subTab === 'reminders' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-5 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Create Reminder</h2>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleCreateReminder}>
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Reminder title (e.g. Call mentor at 5 PM)"
                required
              />
              <input
                type="datetime-local"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                value={remAt}
                onChange={(e) => setRemAt(e.target.value)}
                required
              />
              <select
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                value={remTaskId}
                onChange={(e) => setRemTaskId(e.target.value)}
              >
                <option value="">Optional linked task</option>
                {pendingTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="bg-sidebar text-on-sidebar font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
              >
                Add Reminder
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Scheduled Reminders</h2>
            {reminders.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">No reminders scheduled.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline">
                {reminders.map((r) => (
                  <li key={r.id} className="py-gutter-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                    <div className="flex flex-col">
                      <span className="font-title text-title-md text-on-surface">{r.title}</span>
                      <span className="font-mono text-mono-sm text-on-surface-muted">
                        {new Date(r.remind_at).toLocaleString()} · {r.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      {r.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleReminderStatus(r, 'completed')}
                            className="font-label text-label-sm bg-status-calm-bg text-status-calm-text px-gutter-sm py-1 rounded-full"
                          >
                            Done
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleReminderStatus(r, 'snoozed')}
                            className="font-label text-label-sm bg-surface-subtle text-on-surface px-gutter-sm py-1 rounded-full"
                          >
                            +1h
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteReminder(r.id)}
                        className="font-label text-label-sm text-status-overdue-text px-2"
                      >
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {subTab === 'upcoming' && (
        <section className="bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">Upcoming Tasks</h2>
          {upcomingTasks.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-muted">No upcoming tasks scheduled after today.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline">
              {upcomingTasks.map((t) => (
                <li key={t.id} className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                  <button
                    type="button"
                    onClick={() => plannerProps.onEditTask(t)}
                    className="font-title text-title-md text-on-surface text-left hover:underline"
                  >
                    {t.title}
                  </button>
                  <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums shrink-0">
                    {t.due_date}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {subTab === 'completed' && (
        <section className="bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">Completed Tasks</h2>
          {completedTasks.length === 0 ? (
            <p className="font-body text-body-md text-on-surface-muted">No completed tasks yet.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-outline">
              {completedTasks.map((t) => (
                <li key={t.id} className="py-gutter-sm flex items-center justify-between gap-gutter-md">
                  <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked
                      onChange={() => plannerProps.onToggleComplete?.(t)}
                      className="w-4 h-4 rounded-sm border-outline-strong text-accent"
                    />
                    <span className="font-body text-body-md text-on-surface-muted line-through">
                      {t.title}
                    </span>
                  </label>
                  <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-sm py-0.5 rounded-full">
                    Done
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
};

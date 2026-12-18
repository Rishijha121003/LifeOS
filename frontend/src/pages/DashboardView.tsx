import React, { useEffect, useMemo, useState } from 'react';
import type { ActiveTab, Task } from '../types/task';
import type { Habit } from '../types/habit';
import type { GoalDetail } from '../types/goal';
import type { Tracker } from '../types/tracker';
import { fetchTrackers } from '../api/trackers';
import { fetchFocusSessions, type FocusSession } from '../api/hybrid';
import {
  formatDuration,
  formatLocalDate,
  formatTimeLower12h,
  getGreetingForHour,
  getTodayLocalDate,
  getWeekDates,
  parseLocalDate,
} from '../utils/date';
import {
  addTopPriorityId,
  removeTopPriorityId,
  replaceTopPriorityId,
  resolveTopPrioritySlots,
} from '../utils/topPriorities';

export interface DashboardViewProps {
  userName: string;
  tasks: Task[];
  habits?: Habit[];
  goals?: GoalDetail[];
  loading?: boolean;
  loadError?: string | null;
  topPriorityIds: number[];
  onUpdateTopPriorityIds: (nextIds: number[]) => void;
  onToggleComplete: (task: Task) => void;
  onToggleHabitForDate?: (habit: Habit, dateStr: string) => void;
  onSelectTask: (task: Task) => void;
  onOpenAddTask: () => void;
  onOpenRecovery: () => void;
  onRescheduleTask: (task: Task, targetDate: string | null) => Promise<void>;
  onSkipTask: (task: Task) => Promise<void>;
  onOpenPlanner: () => void;
  onOpenFocusTimer: () => void;
  onNavigateTab?: (tab: ActiveTab) => void;
}

const WEEK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  userName,
  tasks,
  habits = [],
  goals = [],
  loading = false,
  loadError = null,
  topPriorityIds,
  onUpdateTopPriorityIds,
  onToggleComplete,
  onToggleHabitForDate,
  onSelectTask,
  onOpenAddTask,
  onOpenRecovery,
  onRescheduleTask,
  onSkipTask,
  onOpenPlanner,
  onOpenFocusTimer,
  onNavigateTab,
}) => {
  const todayStr = getTodayLocalDate();
  const greeting = getGreetingForHour(new Date().getHours());
  const weekDates = useMemo(() => getWeekDates(todayStr), [todayStr]);

  const [overdueExpanded, setOverdueExpanded] = useState(true);
  const [editingPriorities, setEditingPriorities] = useState(false);
  const [editingSlotIndex, setEditingSlotIndex] = useState<number | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);
  const [pomoMinutes, setPomoMinutes] = useState<25 | 45 | 5>(25);
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchTrackers(false), fetchFocusSessions()])
      .then(([tr, fs]) => {
        if (!active) return;
        setTrackers(tr);
        setFocusSessions(fs);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  const todayFormatted = useMemo(() => {
    return parseLocalDate(todayStr).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [todayStr]);

  const overdueTasks = useMemo(() => {
    return tasks
      .filter((t) => Boolean(t.due_date) && (t.due_date as string) < todayStr && !t.completed && !t.skipped)
      .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
  }, [tasks, todayStr]);

  const prioritySlots = useMemo(
    () => resolveTopPrioritySlots(topPriorityIds, tasks),
    [topPriorityIds, tasks],
  );

  const filledPriorities = prioritySlots.filter((t): t is Task => Boolean(t));
  const completedPrioritiesCount = filledPriorities.filter((t) => t.completed).length;

  const selectableTasks = useMemo(() => {
    const selectedSet = new Set(topPriorityIds);
    return tasks
      .filter((t) => !t.completed && !t.skipped && !selectedSet.has(t.id))
      .sort((a, b) => {
        const aToday = a.due_date === todayStr ? 0 : 1;
        const bToday = b.due_date === todayStr ? 0 : 1;
        if (aToday !== bToday) return aToday - bToday;
        return (a.due_date || '9999-12-31').localeCompare(b.due_date || '9999-12-31');
      });
  }, [tasks, topPriorityIds, todayStr]);

  const nextUpTasks = useMemo(() => {
    const topSet = new Set(topPriorityIds);
    return tasks
      .filter((t) => t.due_date === todayStr && !t.completed && !t.skipped && !topSet.has(t.id))
      .slice(0, 2);
  }, [tasks, todayStr, topPriorityIds]);

  const activeGoals = useMemo(
    () => goals.filter((g) => g.status === 'active').slice(0, 3),
    [goals],
  );

  const recentWins = useMemo(() => {
    return tasks
      .filter((t) => t.completed && !t.skipped)
      .slice(0, 3)
      .map((t) => ({
        id: `task-${t.id}`,
        tag: t.due_date === todayStr ? 'TODAY · TASK' : `${t.due_date || 'RECENT'} · TASK`,
        title: t.title,
      }));
  }, [tasks, todayStr]);

  const focusMinutesByDay = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of weekDates) map[d] = 0;
    for (const s of focusSessions) {
      const parsed = new Date(s.started_at);
      const dStr = Number.isNaN(parsed.getTime()) ? s.started_at.slice(0, 10) : formatLocalDate(parsed);
      if (dStr in map) {
        map[dStr] += s.elapsed_seconds > 0 ? s.elapsed_seconds / 60 : s.status === 'completed' ? s.duration_minutes : 0;
      }
    }
    return weekDates.map((d) => {
      const mins = map[d] || 0;
      const doneCount =
        tasks.filter((t) => t.due_date === d && t.completed).length +
        habits.filter((h) => (h.completed_dates || []).includes(d)).length;
      return { date: d, mins, doneCount };
    });
  }, [weekDates, focusSessions, tasks, habits]);

  const totalWeekFocusMinutes = Math.round(
    focusMinutesByDay.reduce((sum, item) => sum + item.mins, 0),
  );
  const weekHabitsLogged = useMemo(() => {
    const weekSet = new Set(weekDates);
    return habits.reduce(
      (sum, h) => sum + (h.completed_dates || []).filter((d) => weekSet.has(d)).length,
      0,
    );
  }, [habits, weekDates]);

  const habitsDoneTodayCount = habits.filter((h) => (h.completed_dates || []).includes(todayStr)).length;

  const handleSelectForSlot = (slotIndex: number, taskId: number) => {
    const existingTask = prioritySlots[slotIndex];
    const nextIds = existingTask
      ? replaceTopPriorityId(topPriorityIds, slotIndex, taskId)
      : addTopPriorityId(topPriorityIds, taskId);
    onUpdateTopPriorityIds(nextIds);
    setEditingSlotIndex(null);
  };

  const handleRemoveSlot = (taskId: number) => {
    onUpdateTopPriorityIds(removeTopPriorityId(topPriorityIds, taskId));
    setEditingSlotIndex(null);
  };

  const handleMoveOverdueToToday = async (task: Task) => {
    setBusyTaskId(task.id);
    try {
      await onRescheduleTask(task, todayStr);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleSkipOverdue = async (task: Task) => {
    setBusyTaskId(task.id);
    try {
      await onSkipTask(task);
    } finally {
      setBusyTaskId(null);
    }
  };

  const primaryTracker = trackers[0] ?? null;

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-gutter-lg">
      {/* A. Compact Burnt-Orange Gradient Header / Hero */}
      <header
        aria-label="Daily greeting and planning"
        className="bg-gradient-to-r from-accent-deep via-accent-deep to-sidebar text-on-accent-deep rounded-xl px-gutter-lg py-gutter-lg lg:px-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs max-w-xl">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-mono text-mono-sm text-on-accent-deep uppercase tracking-wider tabular-nums">
              {todayFormatted}
            </span>
          </div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-accent-deep text-balance">
            {greeting}{userName ? `, ${userName}.` : '.'}
          </h1>
          <p className="font-body text-body-md text-on-accent-deep text-pretty">
            {filledPriorities.length} priorities selected for Today · {completedPrioritiesCount} of {filledPriorities.length} complete
            {totalWeekFocusMinutes > 0 ? ` · ${formatDuration(totalWeekFocusMinutes)} focus this week.` : '.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          {overdueTasks.length > 0 && (
            <button
              type="button"
              id="overdue-toggle-btn"
              aria-expanded={overdueExpanded}
              aria-controls="overdue-drawer"
              onClick={() => setOverdueExpanded((v) => !v)}
              className="inline-flex items-center gap-gutter-xs bg-sidebar-surface text-on-sidebar border border-sidebar-border font-label text-label-sm px-gutter-md py-2.5 rounded-full transition-colors duration-state-change hover:bg-sidebar"
            >
              <span className="w-2 h-2 rounded-full bg-accent inline-block" aria-hidden="true" />
              <span>{overdueTasks.length} overdue</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                {overdueExpanded ? 'expand_less' : 'expand_more'}
              </span>
            </button>
          )}

          <button
            type="button"
            id="plan-day-btn"
            onClick={onOpenPlanner}
            className="inline-flex items-center justify-center gap-gutter-sm bg-surface text-on-surface font-label text-label-lg px-gutter-lg py-2.5 rounded-full transition-colors duration-state-change hover:bg-surface-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface"
          >
            <span className="material-symbols-outlined text-[18px] text-accent-text" aria-hidden="true">wb_twilight</span>
            <span>Plan My Day</span>
          </button>
        </div>
      </header>

      {loadError && (
        <div className="bg-status-overdue-bg border border-outline text-status-overdue-text rounded-lg px-gutter-md py-gutter-sm text-body-md" role="alert">
          {loadError}
        </div>
      )}

      {/* 65% / 35% Asymmetric Composition (8 cols Execution / 4 cols Growth & Progress) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* LEFT ~65% (8 cols): Daily Execution Workspace */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* D. Calm Overdue Recovery Panel (User-Controlled, Never Auto-Rescheduled) */}
          {overdueTasks.length > 0 ? (
            overdueExpanded && (
              <section
                id="overdue-drawer"
                aria-labelledby="overdue-heading"
                className="bg-status-overdue-bg border border-outline rounded-xl px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="material-symbols-outlined text-[18px] text-status-overdue-text" aria-hidden="true">
                      history
                    </span>
                    <h2 id="overdue-heading" className="font-title text-title-md text-status-overdue-text">
                      Carryovers from earlier
                    </h2>
                  </div>
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-mono text-mono-sm text-status-overdue-text">
                      {overdueTasks.length} item{overdueTasks.length === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      onClick={onOpenRecovery}
                      className="font-label text-label-sm text-accent-text bg-surface border border-outline px-gutter-sm py-1 rounded-full hover:bg-surface-subtle"
                    >
                      Smart Recovery
                    </button>
                  </div>
                </div>

                <div className="flex flex-col divide-y divide-outline">
                  {overdueTasks.map((task) => {
                    const isBusy = busyTaskId === task.id;
                    return (
                      <div
                        key={task.id}
                        className="py-gutter-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTask(task)}
                          className="font-body text-body-md text-on-surface text-left hover:underline"
                        >
                          {task.title}
                        </button>
                        <div className="flex items-center gap-gutter-sm shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleMoveOverdueToToday(task)}
                            className="font-label text-label-sm text-accent-text bg-surface border border-outline px-gutter-sm py-1 rounded-full hover:bg-surface-subtle"
                          >
                            Schedule today
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleSkipOverdue(task)}
                            className="font-label text-label-sm text-on-surface-muted hover:text-on-surface"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )
          ) : (
            <section
              id="overdue-drawer"
              aria-label="Overdue tasks status"
              className="bg-status-calm-bg border border-outline rounded-xl px-gutter-lg py-gutter-sm flex items-center gap-gutter-sm text-status-calm-text"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check_circle</span>
              <span className="font-body text-body-md">All caught up — no overdue tasks.</span>
            </section>
          )}

          {/* B. Today's Focus (Central Action Area: Top 3 User-Selected Priorities) */}
          <article
            aria-labelledby="priorities-heading"
            className="bg-surface text-on-surface border border-outline rounded-xl p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg"
          >
            <header className="flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h2 id="priorities-heading" className="font-headline text-headline-lg text-on-surface">
                  Today&apos;s Focus
                </h2>
                <p className="font-body text-body-md text-on-surface-muted">
                  Up to three user-selected priorities. Start a focus block directly from any item.
                </p>
              </div>
              <button
                type="button"
                id="edit-priorities-btn"
                onClick={() => {
                  setEditingPriorities((v) => !v);
                  setEditingSlotIndex(null);
                }}
                className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-accent-text bg-accent-soft px-gutter-md py-1.5 rounded-full hover:underline shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">tune</span>
                <span>{editingPriorities ? 'Done Editing' : 'Edit Top 3'}</span>
              </button>
            </header>

            {loading && tasks.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">Loading your priorities…</p>
            ) : (
              <ol className="flex flex-col divide-y divide-outline">
                {prioritySlots.map((task, slotIndex) => {
                  const isPicking = editingSlotIndex === slotIndex;
                  const pLabel = `P${slotIndex + 1}`;
                  const pBadgeClass = task?.completed
                    ? 'text-status-calm-text bg-status-calm-bg'
                    : slotIndex === 0
                      ? 'text-accent-text bg-accent-soft'
                      : 'text-on-surface-muted bg-surface-subtle';

                  return (
                    <li
                      key={task ? `slot-${slotIndex}-${task.id}` : `empty-${slotIndex}`}
                      className="py-gutter-md first:pt-0 last:pb-0 flex flex-col gap-gutter-sm"
                    >
                      {task ? (
                        <div className="flex items-center justify-between gap-gutter-md">
                          <div className="flex items-start gap-gutter-md min-w-0">
                            <span className={`font-mono text-mono-sm px-gutter-sm py-0.5 rounded-sm mt-0.5 tabular-nums shrink-0 ${pBadgeClass}`}>
                              {pLabel}
                            </span>
                            <label className="inline-flex items-start gap-gutter-md cursor-pointer select-none min-w-0">
                              <input
                                type="checkbox"
                                checked={task.completed}
                                onChange={() => onToggleComplete(task)}
                                className="priority-check mt-0.5 w-5 h-5 rounded-sm border-outline-strong text-accent focus:ring-accent cursor-pointer shrink-0"
                              />
                              <div className="flex flex-col gap-gutter-xs min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onSelectTask(task)}
                                  className={`text-left font-title text-title-lg ${
                                    task.completed ? 'text-on-surface-muted line-through' : 'text-on-surface'
                                  }`}
                                >
                                  {task.title}
                                </button>
                                <span className="font-body text-body-md text-on-surface-muted tabular-nums">
                                  {task.time_block ? `${task.time_block} · ` : ''}
                                  Est. {formatDuration(task.estimated_duration_minutes)}
                                  {task.completed ? ' · Completed' : ''}
                                </span>
                              </div>
                            </label>
                          </div>

                          <div className="flex items-center gap-gutter-xs shrink-0">
                            {editingPriorities && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setEditingSlotIndex(isPicking ? null : slotIndex)}
                                  className="font-label text-label-sm text-accent-text bg-accent-soft px-gutter-sm py-1 rounded-full"
                                >
                                  {isPicking ? 'Cancel' : 'Replace'}
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Remove ${task.title}`}
                                  onClick={() => handleRemoveSlot(task.id)}
                                  className="text-on-surface-muted hover:text-on-surface px-1.5"
                                >
                                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
                                </button>
                              </>
                            )}
                            {task.completed ? (
                              <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-md py-1 rounded-full">
                                Done
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={onOpenFocusTimer}
                                className={
                                  slotIndex === 0
                                    ? 'inline-flex items-center gap-gutter-xs bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-1.5 rounded-full hover:bg-sidebar-surface transition-colors duration-state-change'
                                    : 'inline-flex items-center gap-gutter-xs bg-surface-subtle text-on-surface border border-outline font-label text-label-sm px-gutter-md py-1.5 rounded-full hover:bg-surface-muted transition-colors duration-state-change'
                                }
                              >
                                <span
                                  className={`material-symbols-outlined text-[15px] ${slotIndex === 0 ? 'text-accent' : ''}`}
                                  aria-hidden="true"
                                >
                                  play_arrow
                                </span>
                                <span>Focus</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-gutter-md">
                          <div className="flex items-center gap-gutter-md">
                            <span className="font-mono text-mono-sm text-on-surface-muted bg-surface-subtle px-gutter-sm py-0.5 rounded-sm tabular-nums">
                              {pLabel}
                            </span>
                            <span className="font-body text-body-md text-on-surface-muted">
                              Priority slot {slotIndex + 1} — available
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingSlotIndex(isPicking ? null : slotIndex)}
                            className="inline-flex items-center gap-1 font-label text-label-sm text-accent-text bg-accent-soft px-gutter-md py-1.5 rounded-full hover:underline shrink-0"
                          >
                            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">add</span>
                            <span>{isPicking ? 'Close' : 'Select Task'}</span>
                          </button>
                        </div>
                      )}

                      {isPicking && (
                        <div className="pl-10 pt-1">
                          {selectableTasks.length === 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSlotIndex(null);
                                onOpenAddTask();
                              }}
                              className="font-label text-label-sm text-accent-text underline"
                            >
                              + Create a new task to assign
                            </button>
                          ) : (
                            <select
                              className="w-full rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                              defaultValue=""
                              aria-label={`Select task for priority slot ${slotIndex + 1}`}
                              onChange={(e) => {
                                const id = Number(e.target.value);
                                if (id > 0) handleSelectForSlot(slotIndex, id);
                              }}
                            >
                              <option value="" disabled>
                                Choose an existing task…
                              </option>
                              {selectableTasks.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                  {c.due_date ? ` (${c.due_date === todayStr ? 'Today' : c.due_date})` : ''}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </article>

          {/* C. Next Up (1-2 Scheduled Activities) + E. Habits Today */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
            {/* C. Next Up */}
            <section
              aria-labelledby="next-up-heading"
              className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2 id="next-up-heading" className="font-headline text-headline-md text-on-surface">
                  Next Up
                </h2>
                <button
                  type="button"
                  onClick={onOpenPlanner}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-accent-text hover:underline"
                >
                  <span>Day Planner</span>
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_outward</span>
                </button>
              </header>

              {nextUpTasks.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No additional blocks scheduled today. Use Day Planner to assign time blocks.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {nextUpTasks.map((task, idx) => (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onSelectTask(task)}
                      className={
                        idx === 0
                          ? 'bg-surface-subtle rounded-lg p-gutter-md flex items-start justify-between gap-gutter-sm text-left'
                          : 'border border-outline rounded-lg p-gutter-md flex items-start justify-between gap-gutter-sm text-left'
                      }
                    >
                      <div className="flex flex-col gap-gutter-xs">
                        <span className={`font-mono text-mono-sm tabular-nums ${idx === 0 ? 'text-accent-text' : 'text-on-surface-muted'}`}>
                          {task.due_time ? formatTimeLower12h(task.due_time) : task.time_block || 'Scheduled today'}
                        </span>
                        <span className="font-title text-title-md text-on-surface">{task.title}</span>
                        <span className="font-body text-body-md text-on-surface-muted">
                          Est. {formatDuration(task.estimated_duration_minutes)}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* E. Habits Today */}
            <section
              aria-labelledby="habits-heading"
              className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-gutter-sm">
                <h2 id="habits-heading" className="font-headline text-headline-md text-on-surface">
                  Habits Today
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab?.('health')}
                  className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-accent-text hover:underline"
                >
                  <span>Health</span>
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_outward</span>
                </button>
              </header>

              {habits.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No active habits yet. Add daily habits inside Health.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {habits.slice(0, 3).map((habit) => {
                    const done = (habit.completed_dates || []).includes(todayStr);
                    return (
                      <label
                        key={habit.id}
                        className="py-gutter-sm first:pt-0 last:pb-0 flex items-center justify-between gap-gutter-sm cursor-pointer select-none"
                      >
                        <span className="inline-flex items-center gap-gutter-sm">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() => onToggleHabitForDate?.(habit, todayStr)}
                            className="w-4 h-4 rounded-sm border-outline-strong text-accent focus:ring-accent cursor-pointer"
                          />
                          <span className="font-body text-body-md text-on-surface">{habit.title}</span>
                        </span>
                        {done ? (
                          <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-sm py-0.5 rounded-full">
                            Done
                          </span>
                        ) : (
                          <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                            {habit.current_streak}d streak
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="pt-gutter-xs border-t border-outline flex items-center justify-between">
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {habitsDoneTodayCount} OF {habits.length} TODAY
                </span>
              </div>
            </section>
          </div>

          {/* Dedicated Dark Charcoal Pomodoro Timer */}
          <section
            aria-labelledby="pomodoro-heading"
            className="bg-sidebar text-on-sidebar border border-sidebar-border rounded-xl px-gutter-xl py-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-lg"
          >
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-sm">
                <span className="w-2 h-2 rounded-full bg-accent inline-block" aria-hidden="true" />
                <h2 id="pomodoro-heading" className="font-title text-title-md text-on-sidebar">
                  Pomodoro
                </h2>
                {filledPriorities[0] && (
                  <span className="font-mono text-mono-sm text-on-sidebar-muted">
                    · {filledPriorities[0].title}
                  </span>
                )}
              </div>
              <div
                className="inline-flex items-center gap-1 bg-sidebar-surface border border-sidebar-border rounded-full p-0.5 self-start"
                role="group"
                aria-label="Pomodoro duration"
              >
                {([25, 45, 5] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPomoMinutes(m)}
                    className={
                      pomoMinutes === m
                        ? 'font-mono text-mono-sm bg-accent text-on-accent px-gutter-sm py-0.5 rounded-full'
                        : 'font-mono text-mono-sm text-on-sidebar-muted hover:text-on-sidebar px-gutter-sm py-0.5 rounded-full'
                    }
                  >
                    {m}m
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-gutter-lg">
              <span className="font-mono text-display-lg text-on-sidebar tabular-nums">
                {String(pomoMinutes).padStart(2, '0')}:00
              </span>
              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={onOpenFocusTimer}
                  className="inline-flex items-center gap-gutter-xs bg-accent text-on-accent font-label text-label-sm px-gutter-lg py-2.5 rounded-full hover:bg-accent-soft hover:text-on-accent-soft transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">play_arrow</span>
                  <span>Start</span>
                </button>
                <button
                  type="button"
                  aria-label="Reset Pomodoro"
                  onClick={() => setPomoMinutes(25)}
                  className="w-10 h-10 rounded-full bg-sidebar-surface border border-sidebar-border text-on-sidebar flex items-center justify-center hover:bg-sidebar-border transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">refresh</span>
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT ~35% (4 cols): Progress & Personal Growth Workspace */}
        <aside aria-label="Progress and personal growth" className="lg:col-span-4 flex flex-col gap-gutter-lg">
          {/* F. Week Mirror */}
          <section
            aria-labelledby="week-mirror-heading"
            className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-accent-text uppercase">WEEK MIRROR</span>
                <h2 id="week-mirror-heading" className="font-headline text-headline-md text-on-surface">
                  This Week
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-sm py-0.5 rounded-full tabular-nums">
                {formatDuration(totalWeekFocusMinutes)} focus
              </span>
            </header>

            <div className="grid grid-cols-7 gap-gutter-xs items-end h-24 pt-gutter-xs">
              {focusMinutesByDay.map((day, idx) => {
                const isToday = day.date === todayStr;
                const pct =
                  day.mins > 0
                    ? Math.min(100, Math.max(18, Math.round((day.mins / 120) * 100)))
                    : day.doneCount > 0
                      ? 30
                      : 8;
                const label =
                  day.mins > 0 ? `${(day.mins / 60).toFixed(1)}h` : day.doneCount > 0 ? `${day.doneCount}` : '—';
                return (
                  <div key={day.date} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className={`font-mono text-mono-sm tabular-nums ${isToday ? 'text-accent-text' : 'text-on-surface-muted'}`}>
                      {label}
                    </span>
                    <div className={`w-full rounded-sm flex items-end h-14 ${isToday ? 'bg-accent-soft' : 'bg-surface-subtle'}`}>
                      <div
                        className={`w-full rounded-sm ${isToday ? 'bg-accent' : day.mins > 0 || day.doneCount > 0 ? 'bg-sidebar' : 'bg-outline'}`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <span className={`font-mono text-mono-sm ${isToday ? 'text-accent-text' : 'text-on-surface-muted'}`}>
                      {WEEK_LABELS[idx]}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-outline pt-gutter-sm flex items-center justify-between gap-gutter-sm">
              <span className="font-body text-body-md text-on-surface-muted tabular-nums">
                {tasks.filter((t) => t.completed).length} done · {weekHabitsLogged} habits logged
              </span>
            </div>
          </section>

          {/* G. Continue Learning */}
          <section
            aria-labelledby="learning-heading"
            className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <span className="font-mono text-mono-sm text-accent-text uppercase">CONTINUE LEARNING</span>
                <h2 id="learning-heading" className="font-title text-title-lg text-on-surface">
                  {primaryTracker ? primaryTracker.name : 'Learning Trackers'}
                </h2>
              </div>
              {primaryTracker && (
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {primaryTracker.unit}
                </span>
              )}
            </header>

            <div className="bg-surface-subtle rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-mono text-mono-sm text-on-surface-muted">
                {primaryTracker ? `CATEGORY: ${primaryTracker.category.toUpperCase()}` : 'NO TRACKERS YET'}
              </span>
              <span className="font-title text-title-md text-on-surface">
                {primaryTracker
                  ? `Target: ${primaryTracker.target_value} ${primaryTracker.unit} / day (${primaryTracker.today_total} today)`
                  : 'Create a tracker in Growth to log daily study sessions'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab?.('growth')}
              className="w-full inline-flex items-center justify-center gap-gutter-xs bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2.5 rounded-full hover:bg-sidebar-surface transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[16px] text-accent" aria-hidden="true">play_arrow</span>
              <span>Resume Session</span>
            </button>
          </section>

          {/* H. Active Goals */}
          <section
            aria-labelledby="goals-heading"
            className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 id="goals-heading" className="font-headline text-headline-md text-on-surface">
                Active Goals
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab?.('growth')}
                className="font-label text-label-sm text-accent-text hover:underline"
              >
                Growth
              </button>
            </header>

            {activeGoals.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">
                No active goals yet. Set one in Growth.
              </p>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {activeGoals.map((goal, idx) => {
                  const pct = Math.min(100, Math.max(0, Math.round(goal.progress_percentage ?? 0)));
                  const filledSegments = Math.round((pct / 100) * 4);
                  return (
                    <div key={goal.id} className="flex flex-col gap-gutter-xs">
                      <div className="flex items-baseline justify-between gap-gutter-sm">
                        <span className="font-title text-title-md text-on-surface">{goal.title}</span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums shrink-0">
                          {pct}%
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[0, 1, 2, 3].map((seg) => (
                          <div
                            key={seg}
                            className={`h-1.5 rounded-full ${
                              seg < filledSegments
                                ? idx === 1
                                  ? 'bg-accent'
                                  : 'bg-sidebar'
                                : 'bg-surface-muted'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* I. Recent Wins */}
          <section
            aria-labelledby="wins-heading"
            className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-sm"
          >
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 id="wins-heading" className="font-headline text-headline-md text-on-surface">
                Recent Wins
              </h2>
              <span className="font-mono text-mono-sm text-on-surface-muted">LOG</span>
            </header>

            {recentWins.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">
                Complete a task or habit today to record your first win.
              </p>
            ) : (
              <ol className="flex flex-col gap-gutter-sm border-l border-outline pl-gutter-md ml-gutter-xs">
                {recentWins.map((win, idx) => (
                  <li key={win.id} className="flex flex-col">
                    <span className={`font-mono text-mono-sm ${idx === 0 ? 'text-accent-text' : 'text-on-surface-muted'}`}>
                      {win.tag}
                    </span>
                    <span className="font-body text-body-md text-on-surface">{win.title}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};

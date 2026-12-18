import React, { useEffect, useMemo, useState } from 'react';
import { fetchFocusSessions, type FocusSession } from '../api/hybrid';
import { fetchTrackers } from '../api/trackers';
import type { AnalyticsSummary } from '../types/analytics';
import type { GoalDetail } from '../types/goal';
import type { Habit } from '../types/habit';
import type { StickyNote } from '../types/note';
import type { DailyReviewSummary } from '../types/review';
import type { Task } from '../types/task';
import type { Tracker } from '../types/tracker';
import { addDays, getTodayLocalDate } from '../utils/date';
import { GrowthView } from './GrowthView';

export type ReportsSubView = 'overview' | 'periods' | 'history' | 'goals_journeys';
export type ReportPeriodKey = 'today' | 'week' | 'month' | 'last_month' | 'year' | 'custom' | 'all_time';

interface ReportsViewProps {
  initialSubView?: ReportsSubView;
  initialGoalsSection?: 'learning' | 'goals' | 'progress' | 'journeys';
  tasks: Task[];
  habits: Habit[];
  goals: GoalDetail[];
  notes: StickyNote[];
  analytics: AnalyticsSummary | null;
  reviewSummary: DailyReviewSummary | null;
  showToast: (msg: string) => void;
  goalsProps: React.ComponentProps<typeof GrowthView>['goalsProps'];
  trackersProps: React.ComponentProps<typeof GrowthView>['trackersProps'];
  progressProps: React.ComponentProps<typeof GrowthView>['progressProps'];
}

interface HistoryEntry {
  id: string;
  date: string;
  title: string;
  module: 'Tasks & Focus' | 'Habits' | 'Goals' | 'Notes & Reflections';
  provenance: 'Auto-recorded' | 'Self-reported';
  meta: string;
}

const PERIOD_OPTIONS: { id: ReportPeriodKey; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom Range' },
  { id: 'all_time', label: 'All Time' },
];

const toISODateOnly = (isoOrDate?: string | null): string => {
  if (!isoOrDate) return '';
  return isoOrDate.slice(0, 10);
};

export const ReportsView: React.FC<ReportsViewProps> = ({
  initialSubView = 'overview',
  initialGoalsSection = 'learning',
  tasks,
  habits,
  goals,
  notes,
  showToast,
  goalsProps,
  trackersProps,
  progressProps,
}) => {
  const [subView, setSubView] = useState<ReportsSubView>(initialSubView);
  const [period, setPeriod] = useState<ReportPeriodKey>('all_time');
  const [periodGranularity, setPeriodGranularity] = useState<'weekly' | 'monthly' | 'yearly' | 'custom'>('monthly');
  const today = getTodayLocalDate();
  const [customStart, setCustomStart] = useState(addDays(today, -29));
  const [customEnd, setCustomEnd] = useState(today);
  const [historyFilter, setHistoryFilter] = useState<'all' | HistoryEntry['module']>('all');
  const [historySearch, setHistorySearch] = useState('');

  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [trackers, setTrackers] = useState<Tracker[]>([]);

  useEffect(() => {
    setSubView(initialSubView);
  }, [initialSubView]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchFocusSessions().catch(() => [] as FocusSession[]),
      fetchTrackers().catch(() => [] as Tracker[]),
    ]).then(([sessions, trackerList]) => {
      if (!active) return;
      setFocusSessions(sessions);
      setTrackers(trackerList);
    });
    return () => {
      active = false;
    };
  }, []);

  const dateBounds = useMemo((): { start: string | null; end: string | null; label: string } => {
    const year = Number(today.slice(0, 4));
    const month = Number(today.slice(5, 7));
    if (period === 'today') return { start: today, end: today, label: 'Today' };
    if (period === 'week') return { start: addDays(today, -6), end: today, label: 'Last 7 Days' };
    if (period === 'month') {
      const monthStart = `${today.slice(0, 7)}-01`;
      return { start: monthStart, end: today, label: 'This Month' };
    }
    if (period === 'last_month') {
      const prevMonth = month === 1 ? 12 : month - 1;
      const prevYear = month === 1 ? year - 1 : year;
      const mm = String(prevMonth).padStart(2, '0');
      const lastDay = new Date(prevYear, prevMonth, 0).getDate();
      return {
        start: `${prevYear}-${mm}-01`,
        end: `${prevYear}-${mm}-${String(lastDay).padStart(2, '0')}`,
        label: 'Last Month',
      };
    }
    if (period === 'year') return { start: `${year}-01-01`, end: today, label: `${year}` };
    if (period === 'custom') return { start: customStart, end: customEnd, label: `${customStart} → ${customEnd}` };
    return { start: null, end: null, label: 'All Time' };
  }, [period, today, customStart, customEnd]);

  const inBounds = (dateStr: string): boolean => {
    if (!dateStr) return false;
    if (dateBounds.start && dateStr < dateBounds.start) return false;
    if (dateBounds.end && dateStr > dateBounds.end) return false;
    return true;
  };

  const completedTasksInPeriod = useMemo(
    () => tasks.filter((t) => t.completed && inBounds(toISODateOnly(t.updated_at || t.due_date || t.created_at))),
    [tasks, dateBounds],
  );

  const focusMinutesInPeriod = useMemo(
    () =>
      focusSessions
        .filter((s) => s.status === 'completed' && inBounds(toISODateOnly(s.started_at)))
        .reduce((acc, s) => acc + (s.duration_minutes || 0), 0),
    [focusSessions, dateBounds],
  );

  const habitCheckinsInPeriod = useMemo(() => {
    let total = 0;
    for (const h of habits) {
      for (const d of h.completed_dates ?? []) {
        if (inBounds(d)) total += 1;
      }
    }
    if (total === 0 && period === 'all_time') {
      total = habits.reduce((acc, h) => acc + (h.total_completions || 0), 0);
    }
    return total;
  }, [habits, dateBounds, period]);

  const notesInPeriod = useMemo(
    () => notes.filter((n) => inBounds(toISODateOnly(n.updated_at || n.created_at))),
    [notes, dateBounds],
  );

  // Build chronological activity history from real records
  const activityHistory = useMemo<HistoryEntry[]>(() => {
    const entries: HistoryEntry[] = [];

    for (const t of tasks) {
      if (t.completed) {
        const d = toISODateOnly(t.updated_at || t.due_date || t.created_at);
        entries.push({
          id: `task-${t.id}`,
          date: d,
          title: t.title,
          module: 'Tasks & Focus',
          provenance: 'Auto-recorded',
          meta: `${t.estimated_duration_minutes ?? 25}m est · ${t.priority} priority`,
        });
      }
    }

    for (const s of focusSessions) {
      if (s.status === 'completed') {
        entries.push({
          id: `focus-${s.id}`,
          date: toISODateOnly(s.started_at),
          title: `${s.duration_minutes}m Deep Focus Session`,
          module: 'Tasks & Focus',
          provenance: 'Auto-recorded',
          meta: `${s.duration_minutes}m logged`,
        });
      }
    }

    for (const h of habits) {
      for (const d of h.completed_dates ?? []) {
        entries.push({
          id: `habit-${h.id}-${d}`,
          date: d,
          title: h.title,
          module: 'Habits',
          provenance: 'Self-reported',
          meta: `${h.frequency_type} habit check-in`,
        });
      }
    }

    for (const g of goals) {
      entries.push({
        id: `goal-${g.id}`,
        date: toISODateOnly(g.updated_at || g.created_at),
        title: g.title,
        module: 'Goals',
        provenance: 'Self-reported',
        meta: `${Math.round(g.progress_percentage ?? 0)}% progress`,
      });
    }

    for (const n of notes) {
      entries.push({
        id: `note-${n.id}`,
        date: toISODateOnly(n.updated_at || n.created_at),
        title: n.title || 'Sticky Note',
        module: 'Notes & Reflections',
        provenance: 'Self-reported',
        meta: (n.content ?? '').slice(0, 80),
      });
    }

    return entries.sort((a, b) => b.date.localeCompare(a.date));
  }, [tasks, focusSessions, habits, goals, notes]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return activityHistory.filter((item) => {
      if (historyFilter !== 'all' && item.module !== historyFilter) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.meta.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activityHistory, historyFilter, historySearch]);

  const groupedHistory = useMemo(() => {
    const groups = new Map<string, HistoryEntry[]>();
    for (const entry of filteredHistory.slice(0, 80)) {
      const list = groups.get(entry.date) ?? [];
      list.push(entry);
      groups.set(entry.date, list);
    }
    return Array.from(groups.entries());
  }, [filteredHistory]);

  // 7-day chart for Period Reports
  const last7DaysBars = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, -(6 - i));
      const tasksDone = tasks.filter((t) => t.completed && toISODateOnly(t.updated_at || t.due_date) === d).length;
      const focusMins = focusSessions
        .filter((s) => s.status === 'completed' && toISODateOnly(s.started_at) === d)
        .reduce((acc, s) => acc + (s.duration_minutes || 0), 0);
      return {
        date: d,
        label: new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short' }),
        tasksDone,
        focusMins,
      };
    });
  }, [today, tasks, focusSessions]);

  const maxDayScore = Math.max(1, ...last7DaysBars.map((b) => b.tasksDone * 25 + b.focusMins));

  const autoCount = completedTasksInPeriod.length + focusSessions.filter((s) => s.status === 'completed' && inBounds(toISODateOnly(s.started_at))).length;
  const selfCount = habitCheckinsInPeriod + notesInPeriod.length;

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-6">
      {/* Burnt-Orange Gradient Header */}
      <header className="bg-gradient-to-r from-accent-deep via-accent-deep to-sidebar text-on-accent-deep rounded-xl px-6 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-[11px] uppercase tracking-wider text-on-accent-deep/85">
            REPORTS & LIFEOS RECORD
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-on-accent-deep">
            Your LifeOS Record
          </h1>
          <p className="text-sm text-on-accent-deep/90">
            {completedTasksInPeriod.length} tasks completed · {Math.round((focusMinutesInPeriod / 60) * 10) / 10}h focus ·{' '}
            {habitCheckinsInPeriod} habit check-ins ({dateBounds.label})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'overview', label: 'Overview & All-Time', icon: 'dashboard' },
            { id: 'periods', label: 'Period Reports', icon: 'calendar_month' },
            { id: 'history', label: 'Activity History', icon: 'history' },
            { id: 'goals_journeys', label: 'Goals & Journeys', icon: 'flag' },
          ].map((tab) => {
            const active = subView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubView(tab.id as ReportsSubView)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition-colors ${
                  active
                    ? 'bg-surface text-on-surface shadow-sm'
                    : 'bg-sidebar-surface/80 text-on-sidebar border border-sidebar-border hover:bg-sidebar-surface'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* SUBVIEW: GOALS, TRACKERS & JOURNEYS (Preserved GrowthView) */}
      {subView === 'goals_journeys' && (
        <GrowthView
          initialSection={initialGoalsSection}
          goals={goals}
          showToast={showToast}
          goalsProps={goalsProps}
          trackersProps={trackersProps}
          progressProps={progressProps}
        />
      )}

      {/* SUBVIEW: OVERVIEW & ALL-TIME */}
      {subView === 'overview' && (
        <div className="flex flex-col gap-6">
          {/* 7-Period Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  period === opt.id
                    ? 'bg-sidebar text-on-sidebar border-sidebar'
                    : 'bg-surface text-on-surface-muted border-outline hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="bg-surface border border-outline rounded-xl p-4 flex flex-wrap items-center gap-3">
              <label className="text-xs text-on-surface-muted flex items-center gap-2">
                <span>From</span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded-lg border border-outline px-2.5 py-1.5 text-xs text-on-surface"
                />
              </label>
              <label className="text-xs text-on-surface-muted flex items-center gap-2">
                <span>To</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded-lg border border-outline px-2.5 py-1.5 text-xs text-on-surface"
                />
              </label>
            </div>
          )}

          {/* 4 Factual Accomplishment Counts */}
          <section aria-label="Factual accomplishments" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <article className="bg-surface border border-outline rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-muted">Tasks Completed</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-status-calm-bg text-status-calm-text">
                  Auto-recorded
                </span>
              </div>
              <p className="font-headline text-3xl font-semibold text-on-surface tabular-nums">
                {completedTasksInPeriod.length}
              </p>
              <p className="text-xs text-on-surface-muted">{tasks.filter((t) => !t.completed).length} currently open</p>
            </article>

            <article className="bg-surface border border-outline rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-muted">Focus Logged</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-status-calm-bg text-status-calm-text">
                  Auto-recorded
                </span>
              </div>
              <p className="font-headline text-3xl font-semibold text-on-surface tabular-nums">
                {focusMinutesInPeriod >= 60
                  ? `${Math.floor(focusMinutesInPeriod / 60)}h ${focusMinutesInPeriod % 60}m`
                  : `${focusMinutesInPeriod}m`}
              </p>
              <p className="text-xs text-on-surface-muted">From persisted Focus Sessions</p>
            </article>

            <article className="bg-surface border border-outline rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-muted">Habit Check-ins</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-accent-soft text-accent-text">
                  Self-reported
                </span>
              </div>
              <p className="font-headline text-3xl font-semibold text-on-surface tabular-nums">
                {habitCheckinsInPeriod}
              </p>
              <p className="text-xs text-on-surface-muted">Across {habits.length} active habits</p>
            </article>

            <article className="bg-surface border border-outline rounded-xl p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-wider text-on-surface-muted">Notes & Reflections</span>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-accent-soft text-accent-text">
                  Self-reported
                </span>
              </div>
              <p className="font-headline text-3xl font-semibold text-on-surface tabular-nums">
                {notesInPeriod.length}
              </p>
              <p className="text-xs text-on-surface-muted">Sticky notes & ideas recorded</p>
            </article>
          </section>

          {/* Skills & Trackers + Goals & Journeys */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-surface border border-outline rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-medium text-on-surface">Skills & Learning Trackers</h2>
                <button
                  type="button"
                  onClick={() => setSubView('goals_journeys')}
                  className="text-xs font-medium text-accent-text hover:underline"
                >
                  Open Trackers →
                </button>
              </div>
              {trackers.length === 0 ? (
                <p className="text-sm text-on-surface-muted py-4">No learning trackers created yet.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {trackers.slice(0, 5).map((tr) => {
                    const pct = tr.target_value ? Math.min(100, Math.round(((tr.today_total ?? 0) / tr.target_value) * 100)) : 0;
                    return (
                      <div key={tr.id} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-on-surface">{tr.name}</span>
                          <span className="font-mono text-on-surface-muted tabular-nums">
                            {tr.today_total ?? 0} / {tr.target_value ?? 0} {tr.unit || ''}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                          <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-surface border border-outline rounded-xl p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-medium text-on-surface">Goals & Journeys</h2>
                <button
                  type="button"
                  onClick={() => setSubView('goals_journeys')}
                  className="text-xs font-medium text-accent-text hover:underline"
                >
                  Manage All →
                </button>
              </div>
              {goals.length === 0 ? (
                <p className="text-sm text-on-surface-muted py-4">No active goals yet.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {goals.slice(0, 5).map((g) => (
                    <div key={g.id} className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-on-surface">{g.title}</span>
                        <span className="font-mono text-on-surface-muted tabular-nums">
                          {Math.round(g.progress_percentage ?? 0)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full bg-sidebar rounded-full"
                          style={{ width: `${Math.min(100, Math.round(g.progress_percentage ?? 0))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Provenance Card */}
          <section className="bg-surface border border-outline rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-base font-medium text-on-surface">Record Provenance</h2>
              <p className="text-xs text-on-surface-muted">
                Separates system-verified execution from manual check-ins — never fabricated.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="px-3 py-1.5 rounded-full bg-status-calm-bg text-status-calm-text">
                {autoCount} Auto-recorded
              </span>
              <span className="px-3 py-1.5 rounded-full bg-accent-soft text-accent-text">
                {selfCount} Self-reported
              </span>
            </div>
          </section>
        </div>
      )}

      {/* SUBVIEW: PERIOD REPORTS */}
      {subView === 'periods' && (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            {(['weekly', 'monthly', 'yearly', 'custom'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setPeriodGranularity(g);
                  if (g === 'weekly') setPeriod('week');
                  if (g === 'monthly') setPeriod('month');
                  if (g === 'yearly') setPeriod('year');
                  if (g === 'custom') setPeriod('custom');
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize border ${
                  periodGranularity === g
                    ? 'bg-sidebar text-on-sidebar border-sidebar'
                    : 'bg-surface text-on-surface-muted border-outline hover:text-on-surface'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-xl font-medium text-on-surface">Tasks & Focus by Day</h2>
                <p className="text-xs text-on-surface-muted">Last 7 days real completed tasks & focus minutes</p>
              </div>
              <span className="font-mono text-xs text-on-surface-muted">
                {last7DaysBars.reduce((acc, b) => acc + b.tasksDone, 0)} tasks ·{' '}
                {last7DaysBars.reduce((acc, b) => acc + b.focusMins, 0)}m focus
              </span>
            </div>

            <div className="grid grid-cols-7 gap-3 pt-4 items-end h-44">
              {last7DaysBars.map((bar) => {
                const score = bar.tasksDone * 25 + bar.focusMins;
                const heightPct = score === 0 ? 6 : Math.max(14, Math.round((score / maxDayScore) * 100));
                const isToday = bar.date === today;
                return (
                  <div key={bar.date} className="flex flex-col items-center gap-2 h-full justify-end">
                    <span className="font-mono text-[10px] text-on-surface-muted tabular-nums">
                      {bar.tasksDone > 0 || bar.focusMins > 0 ? `${bar.tasksDone}t · ${bar.focusMins}m` : '—'}
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all ${
                          isToday ? 'bg-accent' : score > 0 ? 'bg-sidebar' : 'bg-surface-subtle'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className={`font-mono text-[11px] ${isToday ? 'text-accent-text font-semibold' : 'text-on-surface-muted'}`}>
                      {bar.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* SUBVIEW: DETAILED ACTIVITY HISTORY */}
      {subView === 'history' && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'Tasks & Focus', 'Habits', 'Goals', 'Notes & Reflections'] as const).map((mod) => (
                <button
                  key={mod}
                  type="button"
                  onClick={() => setHistoryFilter(mod)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border ${
                    historyFilter === mod
                      ? 'bg-sidebar text-on-sidebar border-sidebar'
                      : 'bg-surface text-on-surface-muted border-outline hover:text-on-surface'
                  }`}
                >
                  {mod === 'all' ? 'All Modules' : mod}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search activity history..."
              className="rounded-full border border-outline bg-surface px-4 py-1.5 text-xs text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-accent"
            />
          </div>

          {groupedHistory.length === 0 ? (
            <div className="bg-surface border border-outline rounded-xl p-8 text-center text-sm text-on-surface-muted">
              No matching activity records found.
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {groupedHistory.map(([dateKey, items]) => (
                <section key={dateKey} className="bg-surface border border-outline rounded-xl p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between border-b border-outline pb-2">
                    <h2 className="font-headline text-base font-medium text-on-surface">{dateKey}</h2>
                    <span className="font-mono text-xs text-on-surface-muted">{items.length} entries</span>
                  </div>
                  <div className="divide-y divide-outline">
                    {items.map((entry) => (
                      <div key={entry.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-on-surface">{entry.title}</p>
                          <p className="text-xs text-on-surface-muted truncate">{entry.meta}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-muted">
                            {entry.module}
                          </span>
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded-full ${
                              entry.provenance === 'Auto-recorded'
                                ? 'bg-status-calm-bg text-status-calm-text'
                                : 'bg-accent-soft text-accent-text'
                            }`}
                          >
                            {entry.provenance}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

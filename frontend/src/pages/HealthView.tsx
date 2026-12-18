import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Habit } from '../types/habit';
import {
  createHabit,
  fetchHabits,
  logHabitCompletion,
  unlogHabitCompletion,
} from '../api/habits';
import {
  createHealthRoutine,
  deleteHealthRoutine,
  fetchHealthCheckins,
  fetchHealthRoutines,
  logHealthRoutine,
  upsertHealthCheckin,
  type HealthCheckin,
  type HealthRoutine,
} from '../api/hybrid';
import { getTodayLocalDate, getWeekDates } from '../utils/date';

interface HealthViewProps {
  onHabitsChanged: () => Promise<void>;
  showToast: (text: string, type?: 'success' | 'info') => void;
}

export const HealthView: React.FC<HealthViewProps> = ({
  onHabitsChanged,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<'habits' | 'routines' | 'wellbeing'>('habits');
  const today = getTodayLocalDate();
  const weekDates = useMemo(() => getWeekDates(today), [today]);

  // Habits
  const [habits, setHabits] = useState<Habit[]>([]);
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [showAddHabit, setShowAddHabit] = useState(false);
  const [calendarMonths, setCalendarMonths] = useState<3 | 6 | 12>(6);
  const [selectedCalDate, setSelectedCalDate] = useState<string>(() => getTodayLocalDate());

  // Routines
  const [routines, setRoutines] = useState<HealthRoutine[]>([]);
  const [routineTitle, setRoutineTitle] = useState('');
  const [routineType, setRoutineType] = useState<'morning' | 'evening' | 'custom'>('morning');
  const [routineItemsText, setRoutineItemsText] = useState('');

  // Wellbeing (Check-ins)
  const [checkins, setCheckins] = useState<HealthCheckin[]>([]);
  const [energy, setEnergy] = useState(4);
  const [mood, setMood] = useState<'great' | 'good' | 'okay' | 'low' | 'stressed'>('good');
  const [sleepHours, setSleepHours] = useState('7.5');
  const [waterLiters, setWaterLiters] = useState('2.5');
  const [checkinNotes, setCheckinNotes] = useState('');

  const loadAllHealth = useCallback(async () => {
    try {
      const [hList, rs, chks] = await Promise.all([
        fetchHabits(false),
        fetchHealthRoutines(),
        fetchHealthCheckins(),
      ]);
      setHabits(hList);
      setRoutines(rs);
      setCheckins(chks);
      const todayChk = chks.find((c) => c.checkin_date === today);
      if (todayChk) {
        setEnergy(todayChk.energy_level);
        setMood((todayChk.mood as typeof mood) || 'good');
        if (todayChk.sleep_hours != null) setSleepHours(String(todayChk.sleep_hours));
        if (todayChk.water_liters != null) setWaterLiters(String(todayChk.water_liters));
        if (todayChk.notes) setCheckinNotes(todayChk.notes);
      }
    } catch {
      // Non-blocking
    }
  }, [today]);

  useEffect(() => {
    void loadAllHealth();
  }, [loadAllHealth]);

  const handleToggleHabitDate = async (habit: Habit, dateStr: string) => {
    const done = (habit.completed_dates || []).includes(dateStr);
    try {
      if (done) {
        await unlogHabitCompletion(habit.id, dateStr);
      } else {
        await logHabitCompletion(habit.id, dateStr);
      }
      const updated = await fetchHabits(false);
      setHabits(updated);
      await onHabitsChanged();
    } catch {
      showToast('Could not update habit', 'info');
    }
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;
    try {
      await createHabit({ title: newHabitTitle.trim(), target_days_per_week: 7 });
      setNewHabitTitle('');
      setShowAddHabit(false);
      const updated = await fetchHabits(false);
      setHabits(updated);
      await onHabitsChanged();
      showToast('Habit added');
    } catch {
      showToast('Failed to add habit', 'info');
    }
  };

  const handleAddRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineTitle.trim()) return;
    const items = routineItemsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const created = await createHealthRoutine({
        title: routineTitle.trim(),
        routine_type: routineType,
        items: items.length > 0 ? items : ['Complete routine'],
      });
      setRoutines((prev) => [...prev, created]);
      setRoutineTitle('');
      setRoutineItemsText('');
      showToast('Routine added');
    } catch {
      showToast('Failed to create routine', 'info');
    }
  };

  const handleToggleRoutineStep = async (routine: HealthRoutine, step: string) => {
    const exists = routine.today_completed_items.includes(step);
    const next = exists
      ? routine.today_completed_items.filter((i) => i !== step)
      : [...routine.today_completed_items, step];
    const allDone = routine.items.length > 0 && routine.items.every((i) => next.includes(i));
    try {
      const updated = await logHealthRoutine(routine.id, {
        log_date: today,
        completed_items: next,
        completed: allDone,
      });
      setRoutines((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    } catch {
      showToast('Could not update routine progress', 'info');
    }
  };

  const handleSaveCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const saved = await upsertHealthCheckin({
        checkin_date: today,
        energy_level: energy,
        mood,
        sleep_hours: sleepHours ? Number(sleepHours) : null,
        water_liters: waterLiters ? Number(waterLiters) : null,
        notes: checkinNotes.trim() || undefined,
      });
      setCheckins((prev) => [saved, ...prev.filter((c) => c.checkin_date !== saved.checkin_date)]);
      showToast('Wellbeing check-in saved');
    } catch {
      showToast('Failed to save wellbeing check-in', 'info');
    }
  };

  const todayCheckin = checkins.find((c) => c.checkin_date === today);
  const habitsDoneToday = habits.filter((h) => (h.completed_dates || []).includes(today)).length;

  const calendarData = useMemo(() => {
    const days = calendarMonths === 3 ? 91 : calendarMonths === 6 ? 182 : 364;
    const countsByDate = new Map<string, number>();
    for (const h of habits) {
      for (const d of h.completed_dates || []) {
        countsByDate.set(d, (countsByDate.get(d) || 0) + 1);
      }
    }
    const end = new Date(`${today}T12:00:00`);
    const cells: { date: string; count: number; dow: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const dt = new Date(end);
      dt.setDate(end.getDate() - i);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const dayNum = String(dt.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${dayNum}`;
      const dow = (dt.getDay() + 6) % 7; // Mon=0..Sun=6
      cells.push({ date: iso, count: countsByDate.get(iso) || 0, dow });
    }
    const weeks: ({ date: string; count: number; dow: number } | null)[][] = [];
    let currentWeek: ({ date: string; count: number; dow: number } | null)[] = Array(7).fill(null);
    for (const cell of cells) {
      if (cell.dow === 0 && currentWeek.some(Boolean)) {
        weeks.push(currentWeek);
        currentWeek = Array(7).fill(null);
      }
      currentWeek[cell.dow] = cell;
    }
    if (currentWeek.some(Boolean)) weeks.push(currentWeek);
    const totalCompletions = cells.reduce((s, c) => s + c.count, 0);
    return { weeks, totalCompletions, countsByDate };
  }, [habits, calendarMonths, today]);

  const selectedDayDoneCount = calendarData.countsByDate.get(selectedCalDate) || 0;
  const selectedDayPendingCount = Math.max(0, habits.length - selectedDayDoneCount);
  const selectedDayPct = habits.length > 0 ? Math.round((selectedDayDoneCount / habits.length) * 100) : 0;
  const todayPct = habits.length > 0 ? Math.round((habitsDoneToday / habits.length) * 100) : 0;

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-gutter-lg">
      {/* Burnt-Orange Gradient Header */}
      <header
        aria-label="Health overview header"
        className="bg-gradient-to-r from-accent-deep via-accent-deep to-sidebar text-on-accent-deep rounded-xl px-gutter-lg py-gutter-lg lg:px-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs max-w-xl">
          <span className="font-mono text-mono-sm text-on-accent-deep uppercase tracking-wider tabular-nums">
            Health &amp; Wellbeing · {today}
          </span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-accent-deep text-balance">
            Steady Energy
          </h1>
          <p className="font-body text-body-md text-on-accent-deep text-pretty tabular-nums">
            {todayCheckin?.sleep_hours != null ? `${todayCheckin.sleep_hours}h sleep · ` : ''}
            {habitsDoneToday} of {habits.length} habits today · {checkins.length} wellbeing check-in{checkins.length === 1 ? '' : 's'} logged.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('routines')}
            className="inline-flex items-center gap-gutter-xs bg-sidebar-surface text-on-sidebar border border-sidebar-border font-label text-label-sm px-gutter-md py-2.5 rounded-full hover:bg-sidebar transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">wb_sunny</span>
            <span>Routines</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('wellbeing')}
            className="inline-flex items-center justify-center gap-gutter-sm bg-surface text-on-surface font-label text-label-lg px-gutter-lg py-2.5 rounded-full hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px] text-accent-text" aria-hidden="true">mood</span>
            <span>Log Wellbeing</span>
          </button>
        </div>
      </header>

      {/* Health Sub-Navigation Tabs — Exactly 3 sections: Habits, Routines, Wellbeing */}
      <nav aria-label="Health sub-views" className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline pb-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist">
          {(
            [
              { id: 'habits', label: 'Habits', icon: 'check_circle' },
              { id: 'routines', label: 'Routines', icon: 'wb_sunny' },
              { id: 'wellbeing', label: 'Wellbeing', icon: 'ecg_heart' },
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
              </button>
            );
          })}
        </div>
        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
          {weekDates[0]} – {weekDates[6]}
        </span>
      </nav>

      {/* Habits Tab — Stitch 65% / 35% Asymmetric Layout */}
      {subTab === 'habits' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* LEFT 8 COLS: Weekly Habit Matrix + Morning & Wind-Down Routines */}
          <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
            <section
              aria-labelledby="habits-matrix-heading"
              className="bg-surface border border-outline rounded-xl p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md"
            >
              <header className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h2 id="habits-matrix-heading" className="font-headline text-headline-lg text-on-surface">
                      Habits
                    </h2>
                    <span className="font-mono text-mono-sm text-on-surface-muted">{today}</span>
                    <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-sm py-0.5 rounded-full tabular-nums">
                      {habitsDoneToday} / {habits.length} today · {todayPct}%
                    </span>
                  </div>
                  <p className="font-body text-body-md text-on-surface-muted">
                    {habitsDoneToday} completed · {Math.max(0, habits.length - habitsDoneToday)} pending today — every completed habit adds to the unified calendar below.
                  </p>
                </div>

                <div className="flex flex-col items-end gap-gutter-xs shrink-0">
                  <div className="inline-flex items-center gap-1 bg-surface-subtle border border-outline rounded-full p-0.5">
                    {([3, 6, 12] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCalendarMonths(m)}
                        className={
                          calendarMonths === m
                            ? 'font-mono text-mono-sm bg-sidebar text-on-sidebar px-gutter-sm py-1 rounded-full'
                            : 'font-mono text-mono-sm text-on-surface-muted hover:text-on-surface px-gutter-sm py-1 rounded-full'
                        }
                      >
                        {m}M
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddHabit((v) => !v)}
                    className="inline-flex items-center gap-1 font-label text-label-sm bg-accent text-white px-gutter-md py-1.5 rounded-full hover:opacity-95"
                  >
                    + Add Habit
                  </button>
                </div>
              </header>

              {/* Daily Progress Bar */}
              <div className="h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${todayPct}%` }} />
              </div>

              {showAddHabit && (
                <form onSubmit={handleCreateHabit} className="flex items-center gap-gutter-sm">
                  <input
                    type="text"
                    value={newHabitTitle}
                    onChange={(e) => setNewHabitTitle(e.target.value)}
                    placeholder="New habit name (e.g. Morning Mobility)"
                    className="flex-1 rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                    required
                  />
                  <button
                    type="submit"
                    className="bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2 rounded-full"
                  >
                    Save
                  </button>
                </form>
              )}

              {/* Unified Contribution Calendar */}
              <div className="bg-surface-subtle border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex items-start gap-gutter-sm overflow-x-auto pb-1">
                  <div className="grid grid-rows-7 gap-1 font-mono text-[10px] text-on-surface-muted shrink-0 pr-1 pt-0.5">
                    <span>Mon</span>
                    <span></span>
                    <span>Wed</span>
                    <span></span>
                    <span>Fri</span>
                    <span></span>
                    <span>Sun</span>
                  </div>
                  <div className="flex gap-1">
                    {calendarData.weeks.map((week, wIdx) => (
                      <div key={wIdx} className="grid grid-rows-7 gap-1">
                        {week.map((cell, dIdx) =>
                          cell ? (
                            <button
                              key={cell.date}
                              type="button"
                              onClick={() => setSelectedCalDate(cell.date)}
                              title={`${cell.date}: ${cell.count} completed`}
                              className={`w-3 h-3 rounded-[3px] transition-transform ${
                                cell.date === selectedCalDate ? 'ring-1 ring-sidebar scale-110' : ''
                              }`}
                              style={{
                                backgroundColor:
                                  cell.count === 0
                                    ? '#E8E8EC'
                                    : cell.count === 1
                                      ? '#FFD8CC'
                                      : cell.count === 2
                                        ? '#FFA88C'
                                        : cell.count <= 4
                                          ? '#F25C2A'
                                          : '#B83B12',
                              }}
                            />
                          ) : (
                            <span key={dIdx} className="w-3 h-3" />
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-1 font-mono text-[11px] text-on-surface-muted">
                  <span className="tabular-nums">
                    {calendarData.totalCompletions} habit completions in last {calendarMonths} months
                  </span>
                  <div className="inline-flex items-center gap-1">
                    <span>Less</span>
                    {['#E8E8EC', '#FFD8CC', '#FFA88C', '#F25C2A', '#B83B12'].map((hex) => (
                      <span key={hex} className="w-2.5 h-2.5 rounded-[2px] inline-block" style={{ backgroundColor: hex }} />
                    ))}
                    <span>More (5+)</span>
                  </div>
                </div>
              </div>

              {/* Selected Date Summary Box */}
              <div className="border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-[3px] bg-accent inline-block" />
                  <strong className="font-title text-title-md text-on-surface">{selectedCalDate}</strong>
                </div>
                <div className="inline-flex items-center gap-2 font-mono text-mono-sm text-accent-text bg-accent-soft px-gutter-sm py-1 rounded-md self-start tabular-nums">
                  <span>
                    {habits.length} scheduled · {selectedDayDoneCount} completed · {selectedDayPendingCount} pending · {selectedDayPct}%
                  </span>
                </div>
              </div>

              {/* Today's Habits List */}
              <div className="flex items-center justify-between pt-1">
                <span className="font-title text-title-md text-on-surface">
                  {selectedCalDate === today ? "Today's Habits" : `Habits on ${selectedCalDate}`}
                </span>
                <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                  {habits.length} active habit{habits.length === 1 ? '' : 's'}
                </span>
              </div>

              {habits.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No habits yet. Click &ldquo;+ Add Habit&rdquo; above to create your first daily habit.
                </p>
              ) : (
                <div className="flex flex-col divide-y divide-outline">
                  {habits.map((habit) => {
                    const done = (habit.completed_dates || []).includes(selectedCalDate);
                    return (
                      <label
                        key={habit.id}
                        className="py-gutter-sm first:pt-0 last:pb-0 flex items-center justify-between gap-gutter-sm cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-gutter-sm">
                          <input
                            type="checkbox"
                            checked={done}
                            onChange={() => void handleToggleHabitDate(habit, selectedCalDate)}
                            className="w-4 h-4 rounded-sm border-outline-strong text-accent focus:ring-accent"
                          />
                          <span className={`font-body text-body-md ${done ? 'line-through text-on-surface-muted' : 'text-on-surface'}`}>
                            {habit.title}
                          </span>
                        </span>
                        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                          {habit.current_streak}d streak
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Morning & Wind-Down Routines */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
              {(['morning', 'evening'] as const).map((rtype) => {
                const matching = routines.filter((r) => r.routine_type === rtype);
                const heading = rtype === 'morning' ? 'Morning Routine' : 'Wind-Down';
                const totalSteps = matching.reduce((s, r) => s + r.items.length, 0);
                const doneSteps = matching.reduce((s, r) => s + r.today_completed_items.length, 0);
                return (
                  <section
                    key={rtype}
                    className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col justify-between gap-gutter-md"
                  >
                    <header className="flex items-center justify-between">
                      <h2 className="font-headline text-headline-md text-on-surface">{heading}</h2>
                      {totalSteps > 0 ? (
                        <span className="font-mono text-mono-sm text-status-calm-text bg-status-calm-bg px-gutter-sm py-0.5 rounded-full tabular-nums">
                          {doneSteps} / {totalSteps}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSubTab('routines')}
                          className="font-label text-label-sm text-accent-text hover:underline"
                        >
                          + Add
                        </button>
                      )}
                    </header>

                    {matching.length === 0 ? (
                      <p className="font-body text-body-md text-on-surface-muted">
                        No {heading.toLowerCase()} configured yet.
                      </p>
                    ) : (
                      <div className="flex flex-col divide-y divide-outline">
                        {matching.flatMap((r) =>
                          r.items.map((step) => {
                            const done = r.today_completed_items.includes(step);
                            return (
                              <label
                                key={`${r.id}-${step}`}
                                className="py-gutter-sm first:pt-0 last:pb-0 flex items-center gap-gutter-sm cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={done}
                                  onChange={() => void handleToggleRoutineStep(r, step)}
                                  className="w-4 h-4 rounded-sm border-outline-strong text-accent focus:ring-accent"
                                />
                                <span
                                  className={`font-body text-body-md ${
                                    done ? 'text-on-surface-muted line-through' : 'text-on-surface'
                                  }`}
                                >
                                  {step}
                                </span>
                              </label>
                            );
                          }),
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </div>

          {/* RIGHT 4 COLS: Dark Daily Wellbeing Card + Wellbeing History */}
          <aside aria-label="Daily wellbeing and history" className="lg:col-span-4 flex flex-col gap-gutter-lg">
            <section
              aria-labelledby="wellbeing-card-heading"
              className="bg-sidebar text-on-sidebar border border-sidebar-border rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between">
                <h2 id="wellbeing-card-heading" className="font-title text-title-md text-on-sidebar">
                  Daily Wellbeing
                </h2>
                <span className="font-mono text-mono-sm text-accent tabular-nums">
                  {todayCheckin ? todayCheckin.checkin_date : 'Today'}
                </span>
              </div>

              {todayCheckin ? (
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <div className="bg-sidebar-surface border border-sidebar-border rounded-lg p-gutter-sm flex flex-col gap-0.5">
                    <span className="font-mono text-mono-sm text-on-sidebar-muted">MOOD</span>
                    <span className="font-title text-title-md text-on-sidebar capitalize">{todayCheckin.mood}</span>
                  </div>
                  <div className="bg-sidebar-surface border border-sidebar-border rounded-lg p-gutter-sm flex flex-col gap-0.5">
                    <span className="font-mono text-mono-sm text-on-sidebar-muted">ENERGY</span>
                    <span className="font-title text-title-md text-on-sidebar tabular-nums">{todayCheckin.energy_level} / 5</span>
                  </div>
                  <div className="bg-sidebar-surface border border-sidebar-border rounded-lg p-gutter-sm flex flex-col gap-0.5">
                    <span className="font-mono text-mono-sm text-on-sidebar-muted">SLEEP</span>
                    <span className="font-title text-title-md text-on-sidebar tabular-nums">
                      {todayCheckin.sleep_hours != null ? `${todayCheckin.sleep_hours}h` : '—'}
                    </span>
                  </div>
                  <div className="bg-sidebar-surface border border-sidebar-border rounded-lg p-gutter-sm flex flex-col gap-0.5">
                    <span className="font-mono text-mono-sm text-on-sidebar-muted">WATER</span>
                    <span className="font-title text-title-md text-on-sidebar tabular-nums">
                      {todayCheckin.water_liters != null ? `${todayCheckin.water_liters}L` : '—'}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="font-body text-body-md text-on-sidebar-muted">
                  No wellbeing check-in logged today yet. Track mood, energy, sleep, and water.
                </p>
              )}

              <button
                type="button"
                onClick={() => setSubTab('wellbeing')}
                className="w-full inline-flex items-center justify-center gap-gutter-xs bg-accent text-on-accent font-label text-label-sm px-gutter-md py-2 rounded-full"
              >
                <span>{todayCheckin ? 'Update Wellbeing' : 'Log Wellbeing'}</span>
              </button>
            </section>

            <section
              aria-labelledby="wellbeing-history-heading"
              className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between">
                <h2 id="wellbeing-history-heading" className="font-headline text-headline-md text-on-surface">
                  Recent Wellbeing
                </h2>
                <button
                  type="button"
                  onClick={() => setSubTab('wellbeing')}
                  className="font-label text-label-sm text-accent-text hover:underline"
                >
                  View all
                </button>
              </header>

              {checkins.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No check-in history yet.
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-outline">
                  {checkins.slice(0, 4).map((c) => (
                    <li key={c.id} className="py-gutter-xs flex items-center justify-between gap-gutter-sm">
                      <span className="font-title text-title-md text-on-surface capitalize">{c.mood}</span>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        {c.checkin_date} · {c.energy_level}/5
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      )}

      {subTab === 'routines' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-5 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Create Routine</h2>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleAddRoutine}>
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={routineTitle}
                onChange={(e) => setRoutineTitle(e.target.value)}
                placeholder="e.g. Morning Reset or Evening Wind-Down"
                required
              />
              <select
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={routineType}
                onChange={(e) => setRoutineType(e.target.value as 'morning' | 'evening' | 'custom')}
              >
                <option value="morning">Morning Routine</option>
                <option value="evening">Evening Routine</option>
                <option value="custom">Custom Routine</option>
              </select>
              <input
                type="text"
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md"
                value={routineItemsText}
                onChange={(e) => setRoutineItemsText(e.target.value)}
                placeholder="Steps comma-separated (e.g. Water, Stretch, Reading)"
              />
              <button
                type="submit"
                className="bg-sidebar text-on-sidebar font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
              >
                Add Routine
              </button>
            </form>
          </section>

          <section className="lg:col-span-7 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Today&apos;s Routines</h2>
            {routines.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">No routines yet. Create one to start tracking.</p>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {routines.map((r) => (
                  <div key={r.id} className="border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <strong className="font-title text-title-md text-on-surface">{r.title}</strong>
                        <span className="ml-2 font-mono text-mono-sm text-on-surface-muted uppercase">{r.routine_type}</span>
                      </div>
                      <button
                        type="button"
                        className="font-label text-label-sm text-status-overdue-text"
                        onClick={async () => {
                          await deleteHealthRoutine(r.id);
                          setRoutines((prev) => prev.filter((it) => it.id !== r.id));
                        }}
                      >
                        Delete
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-gutter-xs">
                      {r.items.map((step) => {
                        const done = r.today_completed_items.includes(step);
                        return (
                          <button
                            key={step}
                            type="button"
                            className={
                              done
                                ? 'bg-status-calm-bg text-status-calm-text font-label text-label-sm px-gutter-md py-1 rounded-full'
                                : 'bg-surface-subtle text-on-surface border border-outline font-label text-label-sm px-gutter-md py-1 rounded-full'
                            }
                            onClick={() => void handleToggleRoutineStep(r, step)}
                          >
                            {done ? '✓ ' : ''}
                            {step}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {subTab === 'wellbeing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-6 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Daily Wellbeing Check-in ({today})</h2>
            <form className="flex flex-col gap-gutter-md" onSubmit={handleSaveCheckin}>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1 text-label-sm text-on-surface-muted">
                  Energy (1–5)
                  <input
                    type="number"
                    min={1}
                    max={5}
                    className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                    value={energy}
                    onChange={(e) => setEnergy(Number(e.target.value))}
                  />
                </label>
                <label className="flex flex-col gap-1 text-label-sm text-on-surface-muted">
                  Mood
                  <select
                    className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                    value={mood}
                    onChange={(e) => setMood(e.target.value as typeof mood)}
                  >
                    <option value="great">Great</option>
                    <option value="good">Good</option>
                    <option value="okay">Okay</option>
                    <option value="low">Low</option>
                    <option value="stressed">Stressed</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-1 text-label-sm text-on-surface-muted">
                  Sleep (hours)
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={24}
                    className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                  />
                </label>
                <label className="flex flex-col gap-1 text-label-sm text-on-surface-muted">
                  Water (liters)
                  <input
                    type="number"
                    step="0.25"
                    min={0}
                    max={20}
                    className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                    value={waterLiters}
                    onChange={(e) => setWaterLiters(e.target.value)}
                  />
                </label>
              </div>
              <textarea
                className="rounded-DEFAULT border border-outline bg-surface px-3 py-2 text-body-md text-on-surface"
                rows={3}
                value={checkinNotes}
                onChange={(e) => setCheckinNotes(e.target.value)}
                placeholder="How are you feeling today?"
              />
              <button
                type="submit"
                className="bg-sidebar text-on-sidebar font-label text-label-lg px-gutter-lg py-2.5 rounded-full self-start"
              >
                Save Wellbeing Check-in
              </button>
            </form>
          </section>

          <section className="lg:col-span-6 bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-headline text-headline-md text-on-surface">Wellbeing History</h2>
            {checkins.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-muted">No wellbeing check-ins recorded yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline">
                {checkins.map((c) => (
                  <li key={c.id} className="py-gutter-sm flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="font-title text-title-md text-on-surface capitalize">
                        {c.checkin_date} · {c.mood}
                      </span>
                      <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
                        Energy {c.energy_level}/5 · Sleep {c.sleep_hours ?? '—'}h · Water {c.water_liters ?? '—'}L
                      </span>
                    </div>
                    {c.notes && <p className="font-body text-body-md text-on-surface-muted">{c.notes}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

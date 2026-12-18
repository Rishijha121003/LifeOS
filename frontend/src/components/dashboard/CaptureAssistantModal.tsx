import React, { useEffect, useState } from 'react';
import {
  startFocusSession,
  updateFocusSession,
  upsertHealthCheckin,
  type FocusSession,
} from '../../api/hybrid';
import { createNote } from '../../api/notes';
import { createTask } from '../../api/tasks';
import type { PriorityLevel } from '../../types/task';
import { addDays, getTodayLocalDate } from '../../utils/date';

export type QuickActionType = 'task' | 'focus' | 'event' | 'note' | 'checkin' | 'ai';

interface CaptureAssistantModalProps {
  isOpen: boolean;
  initialType?: QuickActionType | null;
  onClose: () => void;
  onCaptured: (message: string) => Promise<void>;
}

const QUICK_ACTIONS: {
  id: QuickActionType;
  label: string;
  icon: string;
  badge?: string;
}[] = [
  { id: 'task', label: 'Add Task', icon: 'task_alt' },
  { id: 'focus', label: 'Start Focus', icon: 'timer' },
  { id: 'event', label: 'Add Event', icon: 'event' },
  { id: 'note', label: 'Quick Note', icon: 'edit_note' },
  { id: 'checkin', label: 'Daily Check-in', icon: 'favorite' },
  { id: 'ai', label: 'Ask LifeOS AI', icon: 'auto_awesome', badge: 'Upcoming' },
];

const MOODS = ['Calm', 'Focused', 'Energized', 'Tired', 'Stressed'] as const;

export const CaptureAssistantModal: React.FC<CaptureAssistantModalProps> = ({
  isOpen,
  initialType = null,
  onClose,
  onCaptured,
}) => {
  const [activeAction, setActiveAction] = useState<QuickActionType | null>(initialType);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Add Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDueOption, setTaskDueOption] = useState<'today' | 'tomorrow' | 'none'>('today');
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>('medium');

  // Start Focus state
  const [focusTitle, setFocusTitle] = useState('Deep Focus');
  const [focusMinutes, setFocusMinutes] = useState<25 | 45 | 60>(25);
  const [activeSession, setActiveSession] = useState<FocusSession | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);

  // Add Event state
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState(getTodayLocalDate());
  const [eventTime, setEventTime] = useState('14:00');

  // Quick Note state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');

  // Daily Check-in state
  const [mood, setMood] = useState<string>('Calm');
  const [energyLevel, setEnergyLevel] = useState<number>(4);
  const [sleepHours, setSleepHours] = useState<string>('7.5');
  const [waterLiters, setWaterLiters] = useState<string>('2.0');
  const [checkinNote, setCheckinNote] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveAction(initialType ?? null);
      setError('');
    }
  }, [isOpen, initialType]);

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession]);

  const resetAndClose = () => {
    setActiveAction(null);
    setError('');
    setTaskTitle('');
    setTaskDueOption('today');
    setTaskPriority('medium');
    setEventTitle('');
    setEventDate(getTodayLocalDate());
    setEventTime('14:00');
    setNoteTitle('');
    setNoteBody('');
    setCheckinNote('');
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (activeAction) {
          setActiveAction(null);
          setError('');
        } else {
          resetAndClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, activeAction]);

  if (!isOpen) return null;

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setLoading(true);
    setError('');
    try {
      const today = getTodayLocalDate();
      const dueDate =
        taskDueOption === 'today' ? today : taskDueOption === 'tomorrow' ? addDays(today, 1) : null;
      await createTask({
        title: taskTitle.trim(),
        due_date: dueDate,
        priority: taskPriority,
      });
      await onCaptured(`Added task "${taskTitle.trim()}"`);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setLoading(false);
    }
  };

  const handleStartFocus = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const session = await startFocusSession({
        title: focusTitle.trim() || 'Deep Focus',
        duration_minutes: focusMinutes,
      });
      setActiveSession(session);
      setSecondsLeft(focusMinutes * 60);
      await onCaptured(`Started ${focusMinutes}m focus session`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start focus session');
    } finally {
      setLoading(false);
    }
  };

  const handleFinishFocus = async (status: 'completed' | 'cancelled') => {
    if (!activeSession) return;
    setLoading(true);
    setError('');
    try {
      const elapsed = Math.max(0, activeSession.duration_minutes * 60 - secondsLeft);
      await updateFocusSession(activeSession.id, { status, elapsed_seconds: elapsed });
      setActiveSession(null);
      await onCaptured(status === 'completed' ? 'Focus session completed' : 'Focus session cancelled');
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update focus session');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim()) return;
    setLoading(true);
    setError('');
    try {
      await createTask({
        title: eventTitle.trim(),
        due_date: eventDate || getTodayLocalDate(),
        due_time: eventTime || null,
        priority: 'medium',
        estimated_duration_minutes: 45,
      });
      await onCaptured(`Scheduled "${eventTitle.trim()}"`);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to schedule event');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() && !noteBody.trim()) return;
    setLoading(true);
    setError('');
    try {
      await createNote({
        title: noteTitle.trim() || 'Quick Note',
        content: noteBody.trim() || noteTitle.trim(),
        color: 'yellow',
      });
      await onCaptured(`Saved note "${noteTitle.trim() || 'Quick Note'}"`);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await upsertHealthCheckin({
        checkin_date: getTodayLocalDate(),
        energy_level: energyLevel,
        mood,
        sleep_hours: sleepHours ? Number(sleepHours) : null,
        water_liters: waterLiters ? Number(waterLiters) : null,
        notes: checkinNote.trim() || undefined,
      });
      await onCaptured(`Saved today's check-in (${mood}, energy ${energyLevel}/5)`);
      resetAndClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save check-in');
    } finally {
      setLoading(false);
    }
  };

  const activeMeta = QUICK_ACTIONS.find((a) => a.id === activeAction);
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-start lg:justify-start bg-sidebar/40 lg:bg-transparent p-0 lg:pt-20 lg:pl-64"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-actions-heading"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="w-full lg:w-[380px] bg-surface text-on-surface border border-outline rounded-t-2xl lg:rounded-xl shadow-2xl overflow-hidden">
        {/* Mobile bottom-sheet drag handle */}
        <div className="lg:hidden flex justify-center pt-2.5 pb-1">
          <span className="w-10 h-1 rounded-full bg-outline-strong" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="px-4 py-3.5 bg-sidebar text-on-sidebar border-b border-sidebar-border flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeAction ? (
              <button
                type="button"
                onClick={() => {
                  setActiveAction(null);
                  setError('');
                }}
                aria-label="Back to Quick Actions"
                className="w-7 h-7 rounded-full bg-sidebar-surface hover:bg-sidebar-border flex items-center justify-center text-on-sidebar"
              >
                <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              </button>
            ) : (
              <span className="w-7 h-7 rounded-lg bg-sidebar-surface border border-accent flex items-center justify-center shrink-0">
                <span
                  className="material-symbols-outlined text-[16px] text-accent"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  bolt
                </span>
              </span>
            )}
            <div className="min-w-0">
              <h2 id="quick-actions-heading" className="text-sm font-semibold text-on-sidebar truncate">
                {activeMeta ? activeMeta.label : 'Quick Actions'}
              </h2>
              <p className="text-[11px] text-on-sidebar-muted truncate">
                {activeMeta ? 'Complete without leaving this page' : 'What would you like to do?'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close Quick Actions"
            className="w-7 h-7 rounded-full hover:bg-sidebar-surface flex items-center justify-center text-on-sidebar-muted hover:text-on-sidebar"
          >
            <span className="material-symbols-outlined text-[17px]">close</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4">
          {error && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-status-overdue-bg text-status-overdue-text text-xs font-medium">
              {error}
            </div>
          )}

          {/* Main 6-Action Compact Grid */}
          {!activeAction && (
            <div className="grid grid-cols-2 gap-2">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => setActiveAction(action.id)}
                  className="group flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-outline bg-surface hover:bg-accent-soft/40 hover:border-accent/60 text-left transition-colors"
                >
                  <span className="w-8 h-8 rounded-lg bg-surface-subtle group-hover:bg-accent-soft text-on-surface group-hover:text-accent-text flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]">{action.icon}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="block text-xs font-medium text-on-surface truncate">{action.label}</span>
                    {action.badge && (
                      <span className="inline-block font-mono text-[9px] uppercase tracking-wider text-accent-text">
                        {action.badge}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* 1. Add Task */}
          {activeAction === 'task' && (
            <form onSubmit={handleSaveTask} className="flex flex-col gap-3">
              <input
                type="text"
                autoFocus
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Task title..."
                className="w-full rounded-lg border border-outline bg-surface-subtle px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-accent"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Due date"
                  value={taskDueOption}
                  onChange={(e) => setTaskDueOption(e.target.value as 'today' | 'tomorrow' | 'none')}
                  className="rounded-lg border border-outline bg-surface px-2.5 py-2 text-xs text-on-surface focus:outline-none focus:border-accent"
                >
                  <option value="today">Today</option>
                  <option value="tomorrow">Tomorrow</option>
                  <option value="none">No due date</option>
                </select>
                <select
                  aria-label="Priority"
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as PriorityLevel)}
                  className="rounded-lg border border-outline bg-surface px-2.5 py-2 text-xs text-on-surface focus:outline-none focus:border-accent"
                >
                  <option value="high">High priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="low">Low priority</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-3.5 py-1.5 rounded-full border border-outline text-xs text-on-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !taskTitle.trim()}
                  className="px-4 py-1.5 rounded-full bg-sidebar text-on-sidebar text-xs font-medium disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Add Task'}
                </button>
              </div>
            </form>
          )}

          {/* 2. Start Focus */}
          {activeAction === 'focus' && (
            <div className="flex flex-col gap-3">
              {activeSession ? (
                <div className="bg-sidebar text-on-sidebar rounded-xl p-4 flex flex-col items-center gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-on-sidebar-muted">
                    {activeSession.title}
                  </span>
                  <span className="font-mono text-3xl font-semibold tabular-nums">
                    {mins}:{secs}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleFinishFocus('cancelled')}
                      className="px-3.5 py-1.5 rounded-full border border-sidebar-border text-xs text-on-sidebar-muted hover:text-on-sidebar"
                    >
                      Stop
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleFinishFocus('completed')}
                      className="px-4 py-1.5 rounded-full bg-accent text-on-accent-deep text-xs font-medium"
                    >
                      Complete
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleStartFocus} className="flex flex-col gap-3">
                  <input
                    type="text"
                    autoFocus
                    value={focusTitle}
                    onChange={(e) => setFocusTitle(e.target.value)}
                    placeholder="Focus session label..."
                    className="w-full rounded-lg border border-outline bg-surface-subtle px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-accent"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    {([25, 45, 60] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setFocusMinutes(m)}
                        className={`py-2 rounded-lg border text-xs font-medium ${
                          focusMinutes === m
                            ? 'bg-sidebar text-on-sidebar border-sidebar'
                            : 'bg-surface border-outline text-on-surface-muted'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={resetAndClose}
                      className="px-3.5 py-1.5 rounded-full border border-outline text-xs text-on-surface-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-4 py-1.5 rounded-full bg-accent text-on-accent-deep text-xs font-medium"
                    >
                      {loading ? 'Starting...' : `Start ${focusMinutes}m`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* 3. Add Event */}
          {activeAction === 'event' && (
            <form onSubmit={handleSaveEvent} className="flex flex-col gap-3">
              <input
                type="text"
                autoFocus
                required
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="Event title..."
                className="w-full rounded-lg border border-outline bg-surface-subtle px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-accent"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  aria-label="Event date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="rounded-lg border border-outline bg-surface px-2.5 py-2 text-xs text-on-surface focus:outline-none focus:border-accent"
                />
                <input
                  type="time"
                  aria-label="Event time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="rounded-lg border border-outline bg-surface px-2.5 py-2 text-xs text-on-surface focus:outline-none focus:border-accent"
                />
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-3.5 py-1.5 rounded-full border border-outline text-xs text-on-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !eventTitle.trim()}
                  className="px-4 py-1.5 rounded-full bg-sidebar text-on-sidebar text-xs font-medium disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Add Event'}
                </button>
              </div>
            </form>
          )}

          {/* 4. Quick Note */}
          {activeAction === 'note' && (
            <form onSubmit={handleSaveNote} className="flex flex-col gap-3">
              <input
                type="text"
                autoFocus
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title..."
                className="w-full rounded-lg border border-outline bg-surface-subtle px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-accent"
              />
              <textarea
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Write a quick note..."
                className="w-full rounded-lg border border-outline bg-surface-subtle px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-accent resize-none"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-3.5 py-1.5 rounded-full border border-outline text-xs text-on-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || (!noteTitle.trim() && !noteBody.trim())}
                  className="px-4 py-1.5 rounded-full bg-sidebar text-on-sidebar text-xs font-medium disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Note'}
                </button>
              </div>
            </form>
          )}

          {/* 5. Daily Check-in */}
          {activeAction === 'checkin' && (
            <form onSubmit={handleSaveCheckin} className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border ${
                      mood === m
                        ? 'bg-sidebar text-on-sidebar border-sidebar'
                        : 'bg-surface border-outline text-on-surface-muted'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1 text-[11px] text-on-surface-muted">
                  <span>Energy (1–5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={energyLevel}
                    onChange={(e) => setEnergyLevel(Math.min(5, Math.max(1, Number(e.target.value) || 1)))}
                    className="rounded-lg border border-outline bg-surface px-2.5 py-1.5 text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-on-surface-muted">
                  <span>Sleep (h)</span>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    max={24}
                    value={sleepHours}
                    onChange={(e) => setSleepHours(e.target.value)}
                    className="rounded-lg border border-outline bg-surface px-2.5 py-1.5 text-xs text-on-surface"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[11px] text-on-surface-muted">
                  <span>Water (L)</span>
                  <input
                    type="number"
                    step="0.25"
                    min={0}
                    max={15}
                    value={waterLiters}
                    onChange={(e) => setWaterLiters(e.target.value)}
                    className="rounded-lg border border-outline bg-surface px-2.5 py-1.5 text-xs text-on-surface"
                  />
                </label>
              </div>
              <input
                type="text"
                value={checkinNote}
                onChange={(e) => setCheckinNote(e.target.value)}
                placeholder="Optional reflection..."
                className="w-full rounded-lg border border-outline bg-surface-subtle px-3 py-2 text-xs text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-accent"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-3.5 py-1.5 rounded-full border border-outline text-xs text-on-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-1.5 rounded-full bg-sidebar text-on-sidebar text-xs font-medium disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Check-in'}
                </button>
              </div>
            </form>
          )}

          {/* 6. Ask LifeOS AI (Upcoming) */}
          {activeAction === 'ai' && (
            <div className="flex flex-col gap-3 py-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-surface">
                  <span className="material-symbols-outlined text-[16px] text-accent-text">auto_awesome</span>
                  Ask LifeOS AI
                </span>
                <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-soft text-accent-text">
                  Upcoming
                </span>
              </div>
              <p className="text-xs text-on-surface-muted leading-relaxed">
                LifeOS AI is upcoming. Soon you will be able to ask questions and plan your day directly from Quick Actions.
              </p>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="px-4 py-1.5 rounded-full bg-sidebar text-on-sidebar text-xs font-medium"
                >
                  Got it
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

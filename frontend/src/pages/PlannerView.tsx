import React, { useMemo, useState } from 'react';
import type { Task, TaskCreatePayload, TaskReorderItem, PriorityLevel, TimeBlock } from '../types/task';
import type {
  StickyNote,
  StickyNoteCreatePayload,
  StickyNoteUpdatePayload,
  NoteChecklistItem,
  ConvertChecklistToTaskPayload,
} from '../types/note';
import type { GoalDetail } from '../types/goal';
import type { Habit } from '../types/habit';
import type { FocusSession } from '../api/hybrid';
import { StickyPinboard, type ChecklistDragPayload } from '../components/dashboard/StickyPinboard';
import { SmartPlanWidget } from '../components/dashboard/SmartPlanWidget';
import {
  addDays,
  formatDuration,
  formatLocalDate,
  formatShortDate,
  formatTimeLower12h,
  getGreetingForHour,
  getTodayLocalDate,
  getWeekDates,
} from '../utils/date';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  GripVertical,
  Moon,
  Plus,
  Sparkles,
  StickyNote as StickyNoteIcon,
  Sun,
  Sunset,
  Trash2,
} from 'lucide-react';

interface PlannerViewProps {
  tasks: Task[];
  notes: StickyNote[];
  archivedNotes?: StickyNote[];
  goalsById: Record<number, GoalDetail>;
  onCreateTask: (payload: TaskCreatePayload) => Promise<void>;
  onToggleComplete?: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onOpenAddTask?: (defaultDate?: string) => void;
  onOpenScheduleEvent?: (defaultDate?: string) => void;
  onAssignTaskToPlan: (task: Task, dueDate: string, timeBlock: TimeBlock) => Promise<void>;
  onUnscheduleTask: (task: Task) => Promise<void>;
  onReorderTasks: (items: TaskReorderItem[]) => Promise<void>;
  onCreateNote: (payload: StickyNoteCreatePayload) => Promise<void>;
  onUpdateNote: (noteId: number, payload: StickyNoteUpdatePayload) => Promise<void>;
  onDeleteNote: (noteId: number) => Promise<void>;
  onDuplicateNote: (noteId: number) => Promise<void>;
  onAddChecklistItem: (noteId: number, text: string) => Promise<void>;
  onToggleChecklistItem: (item: NoteChecklistItem) => Promise<void>;
  onDeleteChecklistItem: (itemId: number) => Promise<void>;
  onConvertChecklistToTask: (itemId: number, payload: ConvertChecklistToTaskPayload) => Promise<void>;
  userName?: string;
  habits?: Habit[];
  topPriorityIds?: number[];
  focusSessions?: FocusSession[];
  activeFocusSession?: FocusSession | null;
  focusRemainingSec?: number;
  onQuickStartFocus?: (minutes: number) => void;
  onOpenRecovery?: () => void;
  onRescheduleTask?: (task: Task, targetDate: string | null) => Promise<void>;
  onSkipTask?: (task: Task) => Promise<void>;
  onJumpToBoard?: () => void;
  onPlanApplied?: () => Promise<void>;
  showToast?: (text: string, type?: 'success' | 'info') => void;
}

const TIME_BLOCKS: { id: TimeBlock; label: string; range: string; tone: string; icon: React.ReactNode }[] = [
  { id: 'morning', label: 'Morning Focus', range: '7:00 AM – 12:00 PM', tone: 'is-morning', icon: <Sun size={16} style={{ color: '#D97706' }} /> },
  { id: 'afternoon', label: 'Afternoon Deep Work', range: '12:00 PM – 5:30 PM', tone: 'is-afternoon', icon: <Sunset size={16} style={{ color: '#F25C2A' }} /> },
  { id: 'evening', label: 'Evening Wind Down', range: '5:30 PM – 9:30 PM', tone: 'is-evening', icon: <Moon size={16} style={{ color: '#E14964' }} /> },
];

export const PlannerView: React.FC<PlannerViewProps> = ({
  tasks,
  notes,
  archivedNotes = [],
  goalsById,
  onCreateTask,
  onToggleComplete,
  onEditTask,
  onOpenAddTask,
  onOpenScheduleEvent,
  onAssignTaskToPlan,
  onUnscheduleTask,
  onReorderTasks,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onDuplicateNote,
  onAddChecklistItem,
  onToggleChecklistItem,
  onDeleteChecklistItem,
  onConvertChecklistToTask,
  userName = '',
  habits = [],
  topPriorityIds = [],
  focusSessions = [],
  activeFocusSession = null,
  focusRemainingSec = 0,
  onQuickStartFocus,
  onOpenRecovery,
  onRescheduleTask,
  onSkipTask,
  onJumpToBoard,
  onPlanApplied,
  showToast,
}) => {
  const todayStr = getTodayLocalDate();
  const tomorrowStr = addDays(todayStr, 1);

  const [planDate, setPlanDate] = useState<string>(todayStr);
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');
  const [sideTab, setSideTab] = useState<'summary' | 'notes'>('summary');
  const [showOverdueList, setShowOverdueList] = useState(false);
  const [inboxDateDrafts, setInboxDateDrafts] = useState<Record<number, string>>({});
  const [overdueDateDrafts, setOverdueDateDrafts] = useState<Record<number, string>>({});
  const [selectedFocusMin, setSelectedFocusMin] = useState<25 | 45 | 60>(25);
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [draggingChecklistItem, setDraggingChecklistItem] = useState<ChecklistDragPayload | null>(null);
  const [dragOverBlock, setDragOverBlock] = useState<TimeBlock | null>(null);

  const [blockInputs, setBlockInputs] = useState<Record<TimeBlock, string>>({
    morning: '',
    afternoon: '',
    evening: '',
  });
  const [blockTimes, setBlockTimes] = useState<Record<TimeBlock, string>>({
    morning: '',
    afternoon: '',
    evening: '',
  });
  const [blockPriorities, setBlockPriorities] = useState<Record<TimeBlock, PriorityLevel>>({
    morning: 'medium',
    afternoon: 'medium',
    evening: 'medium',
  });
  const [showTimeInput, setShowTimeInput] = useState<Record<TimeBlock, boolean>>({
    morning: false,
    afternoon: false,
    evening: false,
  });

  const plannedTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.due_date === planDate && !t.skipped)
        .sort((a, b) => (a.plan_order ?? 0) - (b.plan_order ?? 0) || a.id - b.id),
    [tasks, planDate],
  );

  const tasksByBlock = useMemo(() => {
    const grouped: Record<TimeBlock, Task[]> = { morning: [], afternoon: [], evening: [] };
    for (const t of plannedTasks) {
      if (t.time_block === 'morning' || t.time_block === 'afternoon' || t.time_block === 'evening') {
        grouped[t.time_block].push(t);
      }
    }
    return grouped;
  }, [plannedTasks]);

  const completedCount = plannedTasks.filter((t) => t.completed).length;
  const completionPct =
    plannedTasks.length > 0 ? Math.round((completedCount / plannedTasks.length) * 100) : 0;

  const totalMinutes = useMemo(
    () => plannedTasks.reduce((sum, t) => sum + (t.estimated_duration_minutes || 30), 0),
    [plannedTasks],
  );
  const isOverloaded = totalMinutes > 360 || plannedTasks.length > 6;

  // Separate Overdue tasks (due before today, incomplete, not skipped)
  const overdueTasks = useMemo(
    () =>
      tasks
        .filter((t) => Boolean(t.due_date) && (t.due_date as string) < todayStr && !t.completed && !t.skipped)
        .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '')),
    [tasks, todayStr],
  );

  // Inbox: strictly unscheduled tasks (no due_date, incomplete, not skipped)
  const inboxTasks = useMemo(
    () => tasks.filter((t) => !t.due_date && !t.completed && !t.skipped),
    [tasks],
  );

  const nextDayStr = addDays(planDate, 1);
  const nextDayAllTasks = useMemo(
    () => tasks.filter((t) => t.due_date === nextDayStr && !t.skipped),
    [tasks, nextDayStr],
  );
  const nextDayMinutes = useMemo(
    () => nextDayAllTasks.reduce((s, t) => s + (t.estimated_duration_minutes || 30), 0),
    [nextDayAllTasks],
  );

  const weekDates = useMemo(() => getWeekDates(planDate), [planDate]);

  // Real 7-day focus trend for Daily Overview sparkline
  const weekFocusMinutes = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of weekDates) map[d] = 0;
    for (const s of focusSessions) {
      const dt = new Date(s.started_at);
      const dStr = Number.isNaN(dt.getTime()) ? s.started_at.slice(0, 10) : formatLocalDate(dt);
      if (dStr in map) {
        map[dStr] +=
          s.elapsed_seconds > 0
            ? s.elapsed_seconds / 60
            : s.status === 'completed'
              ? s.duration_minutes
              : 0;
      }
    }
    return weekDates.map((d) => Math.round(map[d] || 0));
  }, [focusSessions, weekDates]);

  const topStreak = useMemo(() => {
    const active = habits.filter((h) => !h.archived);
    return active.length > 0 ? Math.max(...active.map((h) => h.current_streak || 0)) : 0;
  }, [habits]);

  const remainingCapacityMinutes = useMemo(() => {
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const dayEndMins = 22 * 60;
    return Math.max(0, dayEndMins - currentMins);
  }, []);

  const handleQuickAddBlock = async (e: React.FormEvent, block: TimeBlock) => {
    e.preventDefault();
    const title = blockInputs[block].trim();
    if (!title) return;
    const nextOrder = tasksByBlock[block].length;
    await onCreateTask({
      title,
      due_date: planDate,
      due_time: blockTimes[block] || null,
      time_block: block,
      plan_order: nextOrder,
      priority: blockPriorities[block],
      estimated_duration_minutes: 30,
    });
    setBlockInputs((prev) => ({ ...prev, [block]: '' }));
    setBlockTimes((prev) => ({ ...prev, [block]: '' }));
    setShowTimeInput((prev) => ({ ...prev, [block]: false }));
  };

  const handleMoveWithinBlock = async (block: TimeBlock, index: number, direction: -1 | 1) => {
    const list = [...tasksByBlock[block]];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);
    const updates: TaskReorderItem[] = list.map((t, idx) => ({
      id: t.id,
      time_block: block,
      plan_order: idx,
    }));
    await onReorderTasks(updates);
  };

  const handleDropOnBlock = async (
    e: React.DragEvent,
    targetBlock: TimeBlock,
    beforeTaskId?: number,
  ) => {
    const rawChecklist = e.dataTransfer?.getData('application/x-lifeos-checklist-item');
    if (rawChecklist || draggingChecklistItem) {
      let itemId: number | null = draggingChecklistItem?.itemId ?? null;
      if (rawChecklist) {
        try {
          const parsed = JSON.parse(rawChecklist) as ChecklistDragPayload;
          itemId = parsed.itemId;
        } catch {
          // ignore malformed payload
        }
      }
      setDragOverBlock(null);
      setDraggingChecklistItem(null);
      if (itemId !== null) {
        await onConvertChecklistToTask(itemId, {
          due_date: planDate,
          time_block: targetBlock,
          priority: 'medium',
          estimated_duration_minutes: 30,
        });
      }
      return;
    }

    if (draggedTaskId === null) return;
    const dragged = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    setDragOverBlock(null);
    if (!dragged) return;

    // Dropped from Unscheduled backlog / another date
    if (dragged.due_date !== planDate || !dragged.time_block) {
      await onAssignTaskToPlan(dragged, planDate, targetBlock);
      return;
    }

    const updates: TaskReorderItem[] = [];
    const sourceBlock = dragged.time_block;

    if (sourceBlock && sourceBlock !== targetBlock) {
      tasksByBlock[sourceBlock]
        .filter((t) => t.id !== dragged.id)
        .forEach((t, idx) => updates.push({ id: t.id, time_block: sourceBlock, plan_order: idx }));
    }

    const destList = tasksByBlock[targetBlock].filter((t) => t.id !== dragged.id);
    if (beforeTaskId !== undefined) {
      const insertIdx = destList.findIndex((t) => t.id === beforeTaskId);
      if (insertIdx >= 0) destList.splice(insertIdx, 0, dragged);
      else destList.push(dragged);
    } else {
      destList.push(dragged);
    }

    destList.forEach((t, idx) => {
      updates.push({ id: t.id, time_block: targetBlock, plan_order: idx });
    });

    await onReorderTasks(updates);
  };

  return (
    <div className="cc-page">
      {/* A. Header */}
      <div className="cc-page-header dp-hero-header">
        <div className="cc-page-title-block">
          <h1 className="cc-page-title">
            {getGreetingForHour(new Date().getHours())}{userName ? `, ${userName}` : ''}!
          </h1>
          <p className="cc-page-subtitle">
            Plan your day, stay focused, and make progress.
          </p>
        </div>

        <div className="dp-header-cta-group">
          {onOpenAddTask && (
            <button
              type="button"
              className="cc-btn-primary"
              onClick={() => onOpenAddTask(planDate)}
            >
              <Plus size={14} /> Plan My Day
            </button>
          )}
          {onJumpToBoard && (
            <button
              type="button"
              className="cc-btn-secondary"
              onClick={onJumpToBoard}
            >
              Jump to Board
            </button>
          )}
        </div>
      </div>

      {/* Compact Date & View Bar */}
      <div className="dp-date-toolbar">
        <div className="dp-date-toolbar-left">
          <div className="cc-segment-group">
            <button
              type="button"
              className="cc-segment-btn"
              onClick={() => setPlanDate(addDays(planDate, -1))}
              aria-label="Previous day"
              style={{ padding: '5px 8px' }}
            >
              <ChevronLeft size={14} />
            </button>
            <input
              type="date"
              className="lfm-input"
              style={{
                background: 'transparent',
                border: 'none',
                padding: '3px 6px',
                fontSize: 12.5,
                fontWeight: 700,
                width: 128,
              }}
              value={planDate}
              onChange={(e) => e.target.value && setPlanDate(e.target.value)}
              aria-label="Choose date to plan"
            />
            <button
              type="button"
              className="cc-segment-btn"
              onClick={() => setPlanDate(addDays(planDate, 1))}
              aria-label="Next day"
              style={{ padding: '5px 8px' }}
            >
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="cc-segment-group">
            <button
              type="button"
              className={`cc-segment-btn ${planDate === todayStr ? 'active' : ''}`}
              onClick={() => setPlanDate(todayStr)}
            >
              Today
            </button>
            <button
              type="button"
              className={`cc-segment-btn ${planDate === tomorrowStr ? 'active' : ''}`}
              onClick={() => setPlanDate(tomorrowStr)}
            >
              Tomorrow
            </button>
          </div>
        </div>

        <div className="dp-date-toolbar-right">
          <div className="cc-segment-group" role="tablist" aria-label="Planner view">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'day'}
              className={`cc-segment-btn ${viewMode === 'day' ? 'active' : ''}`}
              onClick={() => setViewMode('day')}
            >
              Day
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'week'}
              className={`cc-segment-btn ${viewMode === 'week' ? 'active' : ''}`}
              onClick={() => setViewMode('week')}
            >
              Week
            </button>
          </div>

          {onOpenScheduleEvent && (
            <button
              type="button"
              className="cc-btn-secondary"
              onClick={() => onOpenScheduleEvent(planDate)}
            >
              <span>Add Event</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* B. Unified Daily Overview Bar */}
      <section className="dp-overview-bar" aria-label="Daily overview">
        <div className="dp-ov-cell">
          <svg width="46" height="46" viewBox="0 0 46 46" className="dp-ov-ring">
            <circle cx="23" cy="23" r="18" fill="none" stroke="#F1F1F3" strokeWidth="5" />
            <circle
              cx="23"
              cy="23"
              r="18"
              fill="none"
              stroke="#22C55E"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 18}
              strokeDashoffset={2 * Math.PI * 18 * (1 - completionPct / 100)}
              transform="rotate(-90 23 23)"
            />
            <text x="23" y="27" textAnchor="middle" className="dp-ov-ring-txt">
              {completionPct}%
            </text>
          </svg>
          <div>
            <span className="dp-overview-label">Today&apos;s Progress</span>
            <strong className="dp-overview-value tabular-nums">
              {completedCount} / {plannedTasks.length} tasks
            </strong>
          </div>
        </div>

        <div className="dp-ov-cell">
          <span className="dp-ov-icon"><Clock size={18} /></span>
          <div>
            <strong className="dp-overview-value tabular-nums">{formatDuration(remainingCapacityMinutes)}</strong>
            <span className="dp-overview-sub" style={{ display: 'block' }}>
              Time Left · {formatDuration(totalMinutes)} planned
            </span>
          </div>
        </div>

        <div className="dp-ov-cell">
          <span className={`dp-ov-icon ${overdueTasks.length > 0 ? 'is-coral' : ''}`}>
            <AlertTriangle size={18} />
          </span>
          <div>
            <strong className={`dp-overview-value tabular-nums ${overdueTasks.length > 0 ? 'is-coral' : ''}`}>
              {overdueTasks.length} Overdue
            </strong>
            {overdueTasks.length > 0 ? (
              <button
                type="button"
                className="dp-ov-link"
                onClick={() => setShowOverdueList(true)}
              >
                View →
              </button>
            ) : (
              <span className="dp-overview-sub" style={{ display: 'block' }}>All caught up</span>
            )}
          </div>
        </div>

        <div className="dp-ov-cell dp-ov-trend-cell">
          <span className="dp-overview-label">Focus Trend</span>
          <div className="dp-ov-bars" aria-label="7-day focus trend">
            {weekFocusMinutes.map((mins, idx) => {
              const maxM = Math.max(30, ...weekFocusMinutes);
              const h = mins > 0 ? Math.max(18, Math.round((mins / maxM) * 100)) : 12;
              return (
                <span
                  key={weekDates[idx]}
                  className={`dp-ov-bar ${mins > 0 ? 'is-active' : ''}`}
                  style={{ height: `${h}%` }}
                  title={`${weekDates[idx]}: ${formatDuration(mins)}`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* C. Overdue Tasks Banner (Strictly separate from Inbox, never auto-rescheduled) */}
      {overdueTasks.length > 0 && (
        <section className="dp-overdue-banner" aria-label="Overdue tasks">
          <div className="dp-overdue-head">
            <div className="dp-overdue-title-row">
              <AlertTriangle size={16} color="#EA580C" />
              <div>
                <strong>{overdueTasks.length} Overdue Task{overdueTasks.length === 1 ? '' : 's'}</strong>
                <span className="dp-overdue-sub"> — Choose what to reschedule, move to today, or skip.</span>
              </div>
            </div>
            <div className="dp-overdue-actions">
              <button
                type="button"
                className="cc-btn-soft"
                onClick={() => setShowOverdueList((v) => !v)}
              >
                {showOverdueList ? 'Hide List' : 'Review Inline'}
              </button>
              {onOpenRecovery && (
                <button
                  type="button"
                  className="cc-btn-primary"
                  onClick={onOpenRecovery}
                >
                  Recover Now
                </button>
              )}
            </div>
          </div>

          {showOverdueList && (
            <div className="dp-overdue-list">
              {overdueTasks.map((ot) => (
                <div key={ot.id} className="dp-overdue-row">
                  <div className="dp-overdue-info">
                    <strong>{ot.title}</strong>
                    <span className="cc-muted-small">Due {ot.due_date}</span>
                  </div>
                  <div className="dp-overdue-row-btns">
                    {onRescheduleTask && (
                      <>
                        <button
                          type="button"
                          className="cc-btn-soft"
                          onClick={() => void onRescheduleTask(ot, todayStr)}
                        >
                          Schedule Today
                        </button>
                        <input
                          type="date"
                          className="lfm-input dp-date-mini"
                          value={overdueDateDrafts[ot.id] || tomorrowStr}
                          onChange={(e) => {
                            const next = e.target.value;
                            setOverdueDateDrafts((prev) => ({ ...prev, [ot.id]: next }));
                            if (next) void onRescheduleTask(ot, next);
                          }}
                          aria-label={`Move ${ot.title} to date`}
                        />
                      </>
                    )}
                    {onSkipTask && (
                      <button
                        type="button"
                        className="cc-btn-ghost"
                        onClick={() => void onSkipTask(ot)}
                      >
                        Skip
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {isOverloaded && (
        <div
          className="lfm-error-banner"
          style={{
            background: '#FFF5E1',
            borderColor: 'rgba(234, 179, 8, 0.35)',
            color: '#854D0E',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <AlertTriangle size={14} />
          <span>
            <strong>Heavy workload ({formatDuration(totalMinutes)}):</strong> Consider moving low-priority tasks to keep healthy margin.
          </span>
        </div>
      )}

      {viewMode === 'week' ? (
        <section className="cc-card" aria-label="Weekly schedule overview">
          <div className="cc-week-board">
            {weekDates.map((d) => {
              const dt = new Date(`${d}T12:00:00`);
              const label = dt.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' });
              const dayItems = tasks.filter((t) => t.due_date === d && !t.skipped);
              return (
                <div
                  key={d}
                  className={`cc-week-col ${d === planDate ? 'is-selected' : ''}`}
                  onClick={() => {
                    setPlanDate(d);
                    setViewMode('day');
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: 13.5, color: '#141416' }}>{label}</strong>
                    <span className="cc-pill is-neutral">{dayItems.length}</span>
                  </div>
                  {dayItems.length === 0 ? (
                    <span style={{ fontSize: 12, color: '#8A819A', marginTop: 6 }}>No tasks</span>
                  ) : (
                    dayItems.slice(0, 6).map((t) => (
                      <div
                        key={t.id}
                        className={`cc-pill ${t.priority === 'high' ? 'is-work' : t.priority === 'medium' ? 'is-study' : 'is-projects'}`}
                        style={{ justifyContent: 'flex-start', overflow: 'hidden', textOverflow: 'ellipsis' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditTask(t);
                        }}
                      >
                        {t.completed ? '✓ ' : ''}
                        {t.due_time ? `${formatTimeLower12h(t.due_time)} ` : ''}
                        {t.title}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="cc-planner-grid">
          {/* Left Column: 3 Time Block Columns + Bottom Workspace Cards */}
          <div className="dp-main-col">
            <div className="dp-blocks-3col">
            {TIME_BLOCKS.map((block) => {
              const items = tasksByBlock[block.id];
              const blockMins = items.reduce((s, t) => s + (t.estimated_duration_minutes || 30), 0);

              return (
                <section
                  key={block.id}
                  className={`cc-block-card dp-block-col ${block.tone} ${
                    dragOverBlock === block.id ? 'is-drop-target' : ''
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverBlock(block.id);
                  }}
                  onDragLeave={() => setDragOverBlock(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnBlock(e, block.id);
                  }}
                  aria-label={`${block.label} block`}
                >
                  {draggingChecklistItem && (
                    <div className="planner-drop-banner">
                      Drop &ldquo;{draggingChecklistItem.text}&rdquo; to schedule in {block.label}
                    </div>
                  )}

                  <div className="cc-block-head">
                    <span className="cc-block-title">
                      {block.icon} {block.label}
                    </span>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: '#71717A' }}>
                      {block.range}
                      {items.length > 0 ? ` · ${formatDuration(blockMins)}` : ''}
                    </span>
                  </div>

                  {onOpenAddTask && (
                    <button
                      type="button"
                      className="dp-col-add-btn"
                      onClick={() => onOpenAddTask(planDate)}
                    >
                      <Plus size={14} /> Add Task
                    </button>
                  )}

                  {items.length === 0 ? (
                    <p style={{ margin: '4px 0 10px', fontSize: 12.5, color: '#8A819A' }}>
                      Drop a task or sticky checklist item here, or add one below.
                    </p>
                  ) : (
                    <div className="cc-timeline-items">
                      {items.map((task, idx) => {
                        const goal = task.goal_id ? goalsById[task.goal_id] : undefined;
                        return (
                          <div
                            key={task.id}
                            className={`cc-schedule-item ${task.completed ? 'is-done' : ''} is-${task.priority}`}
                            draggable
                            onDragStart={() => setDraggedTaskId(task.id)}
                            onDragEnd={() => {
                              setDraggedTaskId(null);
                              setDragOverBlock(null);
                            }}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleDropOnBlock(e, block.id, task.id);
                            }}
                          >
                            <div className="dp-task-top">
                              <GripVertical size={14} style={{ color: '#B4ACC4', cursor: 'grab', flexShrink: 0, marginTop: 2 }} />

                              {onToggleComplete && (
                                <button
                                  type="button"
                                  className={`cc-task-check ${task.completed ? 'checked' : ''}`}
                                  onClick={() => onToggleComplete(task)}
                                  aria-label={task.completed ? 'Reopen task' : 'Complete task'}
                                >
                                  {task.completed && <Check size={12} strokeWidth={3} />}
                                </button>
                              )}

                              <div className="cc-schedule-main">
                                <button
                                  type="button"
                                  className="cc-schedule-title"
                                  onClick={() => onEditTask(task)}
                                >
                                  {task.title}
                                  {topPriorityIds.includes(task.id) && (
                                    <span className="cc-pill is-work" style={{ marginLeft: 6, fontSize: 10 }}>
                                      Must Do
                                    </span>
                                  )}
                                </button>
                                <div style={{ fontSize: 11.5, color: '#71717A', marginTop: 2 }}>
                                  {task.due_time ? `${formatTimeLower12h(task.due_time)} · ` : ''}
                                  {formatDuration(task.estimated_duration_minutes)}
                                  {goal ? ` · ${goal.title}` : ''}
                                  {task.description ? ` · ${task.description}` : ''}
                                </div>
                              </div>

                              <span
                                className={`cc-pill ${
                                  task.priority === 'high'
                                    ? 'is-work'
                                    : task.priority === 'medium'
                                      ? 'is-study'
                                      : 'is-projects'
                                }`}
                                style={{ textTransform: 'capitalize', flexShrink: 0 }}
                              >
                                {goal ? goal.category : task.priority}
                              </span>
                            </div>

                            <div className="dp-task-bottom">
                              <select
                                className="dp-block-select"
                                value={task.time_block || block.id}
                                onChange={(e) =>
                                  void onAssignTaskToPlan(
                                    task,
                                    planDate,
                                    e.target.value as TimeBlock,
                                  )
                                }
                                aria-label={`Move ${task.title} to time block`}
                              >
                                <option value="morning">Morning</option>
                                <option value="afternoon">Afternoon</option>
                                <option value="evening">Evening</option>
                              </select>
                              <div className="planner-task-controls">
                                <button
                                  type="button"
                                  className="task-action-btn"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveWithinBlock(block.id, idx, -1)}
                                  aria-label={`Move ${task.title} up`}
                                >
                                  <ArrowUp size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="task-action-btn"
                                  disabled={idx === items.length - 1}
                                  onClick={() => handleMoveWithinBlock(block.id, idx, 1)}
                                  aria-label={`Move ${task.title} down`}
                                >
                                  <ArrowDown size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="task-action-btn"
                                  onClick={() => onEditTask(task)}
                                  aria-label={`Edit ${task.title}`}
                                >
                                  <Edit3 size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="task-action-btn task-action-delete"
                                  onClick={() => onUnscheduleTask(task)}
                                  aria-label={`Unschedule ${task.title}`}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Quick Add for Block */}
                  <form className="sleek-quick-add-wrap" onSubmit={(e) => handleQuickAddBlock(e, block.id)}>
                    <div className="sleek-quick-add-row">
                      <input
                        type="text"
                        className="sleek-quick-input"
                        placeholder={`+ Add to ${block.label.toLowerCase()}...`}
                        value={blockInputs[block.id]}
                        onChange={(e) =>
                          setBlockInputs((prev) => ({ ...prev, [block.id]: e.target.value }))
                        }
                        aria-label={`Add task to ${block.label}`}
                      />
                      <button
                        type="button"
                        className={`sleek-quick-icon-btn ${
                          showTimeInput[block.id] || blockTimes[block.id] ? 'active' : ''
                        }`}
                        onClick={() =>
                          setShowTimeInput((prev) => ({ ...prev, [block.id]: !prev[block.id] }))
                        }
                        aria-label="Toggle optional time and priority"
                      >
                        <Clock size={14} />
                      </button>
                      <button
                        type="submit"
                        className="cc-btn-primary"
                        style={{ padding: '6px 13px', fontSize: 12 }}
                        disabled={!blockInputs[block.id].trim()}
                      >
                        Add
                      </button>
                    </div>

                    {showTimeInput[block.id] && (
                      <div className="sleek-quick-extras">
                        <input
                          type="time"
                          className="sleek-quick-time"
                          value={blockTimes[block.id]}
                          onChange={(e) =>
                            setBlockTimes((prev) => ({ ...prev, [block.id]: e.target.value }))
                          }
                          aria-label="Optional start time"
                        />
                        <select
                          className="sleek-quick-priority"
                          value={blockPriorities[block.id]}
                          onChange={(e) =>
                            setBlockPriorities((prev) => ({
                              ...prev,
                              [block.id]: e.target.value as PriorityLevel,
                            }))
                          }
                          aria-label="Task priority"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </div>
                    )}
                  </form>
                </section>
              );
            })}
            </div>

            {/* Bottom Workspace Sections (Focus Timer, Smart Plan / Capacity, Daily Summary) */}
            <section className="dp-bottom-grid" aria-label="Focus, capacity, and daily summary">
              <article className="cc-card dp-bottom-card">
                <div className="cc-card-head">
                  <h2 className="cc-card-title"><Clock size={15} /> Focus Timer</h2>
                  {activeFocusSession && (
                    <span className="cc-pill-badge">
                      Active · {Math.ceil(focusRemainingSec / 60)}m left
                    </span>
                  )}
                </div>
                <p className="cc-muted-small">
                  {activeFocusSession
                    ? `Running "${activeFocusSession.title}"`
                    : 'Pick a duration and start a deep focus block.'}
                </p>
                <div className="dp-focus-presets">
                  {([25, 45, 60] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      className={`cc-subnav-pill ${selectedFocusMin === mins ? 'active' : ''}`}
                      onClick={() => setSelectedFocusMin(mins)}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="cc-btn-primary"
                  style={{ marginTop: 'auto' }}
                  onClick={() => onQuickStartFocus?.(selectedFocusMin)}
                >
                  Start Focus ({selectedFocusMin}m)
                </button>
              </article>

              <div className="dp-smart-wrap">
                {onPlanApplied && showToast ? (
                  <SmartPlanWidget
                    tasks={tasks}
                    onPlanApplied={onPlanApplied}
                    showToast={showToast}
                    defaultExpanded
                  />
                ) : (
                  <article className="cc-card dp-bottom-card">
                    <h2 className="cc-card-title">Capacity Check</h2>
                    <p className="cc-muted-small">
                      {formatDuration(remainingCapacityMinutes)} remaining vs {formatDuration(totalMinutes)} planned.
                    </p>
                  </article>
                )}
              </div>

              <article className="cc-card dp-bottom-card">
                <div className="cc-card-head">
                  <h2 className="cc-card-title">Daily Summary</h2>
                  <span className="cc-pill-badge">This Week</span>
                </div>
                <p className="cc-muted-small">
                  {completedCount > 0
                    ? 'Great consistency — keep your momentum going.'
                    : 'Start with one focused task to build momentum.'}
                </p>
                <div className="dp-summary-tiles">
                  <div className="dp-summary-tile">
                    <strong className="tabular-nums">{topStreak}</strong>
                    <span>day streak</span>
                  </div>
                  <div className="dp-summary-tile">
                    <strong className="tabular-nums">{completionPct}%</strong>
                    <span>{completedCount}/{plannedTasks.length} tasks done</span>
                  </div>
                </div>
              </article>
            </section>
          </div>

          {/* Right Column: Summary + Unscheduled + Tomorrow Preview OR Quick Sticky Pinboard */}
          <aside className="cc-planner-side" aria-label="Planner companion tools">
            <div className="cc-segment-group" style={{ width: '100%', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <button
                type="button"
                className={`cc-segment-btn ${sideTab === 'summary' ? 'active' : ''}`}
                onClick={() => setSideTab('summary')}
              >
                <Sparkles size={13} style={{ marginRight: 5 }} /> Summary &amp; Tray
              </button>
              <button
                type="button"
                className={`cc-segment-btn ${sideTab === 'notes' ? 'active' : ''}`}
                onClick={() => setSideTab('notes')}
              >
                <StickyNoteIcon size={13} style={{ marginRight: 5 }} /> Sticky Board
              </button>
            </div>

            {sideTab === 'notes' ? (
              <StickyPinboard
                mode="compact"
                notes={notes}
                archivedNotes={archivedNotes}
                planDate={planDate}
                todayStr={todayStr}
                tomorrowStr={tomorrowStr}
                onCreateNote={onCreateNote}
                onUpdateNote={onUpdateNote}
                onDeleteNote={onDeleteNote}
                onDuplicateNote={onDuplicateNote}
                onAddChecklistItem={onAddChecklistItem}
                onToggleChecklistItem={onToggleChecklistItem}
                onDeleteChecklistItem={onDeleteChecklistItem}
                onConvertChecklistToTask={onConvertChecklistToTask}
                onStartChecklistDrag={setDraggingChecklistItem}
              />
            ) : (
              <>
                <article className="cc-card">
                  <div className="cc-card-head">
                    <h2 className="cc-card-title">Inbox ({inboxTasks.length})</h2>
                    <span style={{ fontSize: 12, color: '#71717A', fontWeight: 600 }}>Unscheduled</span>
                  </div>
                  {inboxTasks.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13, color: '#71717A' }}>Inbox is clear — all tasks have a date.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {inboxTasks.slice(0, 6).map((task) => (
                        <div
                          key={task.id}
                          className="cc-unscheduled-item"
                          draggable
                          onDragStart={() => setDraggedTaskId(task.id)}
                          onDragEnd={() => setDraggedTaskId(null)}
                          style={{ flexWrap: 'wrap', gap: 6 }}
                        >
                          <GripVertical size={13} style={{ color: '#A1A1AA', cursor: 'grab' }} />
                          <span style={{ flex: 1, minWidth: 100 }}>{task.title}</span>
                          <div style={{ display: 'inline-flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                            {TIME_BLOCKS.map((b) => (
                              <button
                                key={b.id}
                                type="button"
                                className="reminder-action-chip"
                                onClick={() => onAssignTaskToPlan(task, planDate, b.id)}
                                title={`Assign to ${b.label}`}
                              >
                                {b.id === 'morning' ? 'AM' : b.id === 'afternoon' ? 'PM' : 'Eve'}
                              </button>
                            ))}
                            <input
                              type="date"
                              className="lfm-input dp-date-mini"
                              value={inboxDateDrafts[task.id] || planDate}
                              onChange={(e) => {
                                const next = e.target.value;
                                setInboxDateDrafts((prev) => ({ ...prev, [task.id]: next }));
                                if (next) void onAssignTaskToPlan(task, next, 'morning');
                              }}
                              aria-label={`Assign ${task.title} to date`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

                <article className="cc-card">
                  <div className="cc-card-head">
                    <h2 className="cc-card-title"><StickyNoteIcon size={15} /> Quick Notes</h2>
                    <button
                      type="button"
                      className="cc-view-all-btn"
                      onClick={() => setSideTab('notes')}
                    >
                      Open All →
                    </button>
                  </div>
                  {notes.filter((n) => !n.archived).length === 0 ? (
                    <p className="cc-muted-small">No quick notes yet — open Sticky Board to jot one down.</p>
                  ) : (
                    <div className="dp-quick-notes-mini">
                      {notes
                        .filter((n) => !n.archived)
                        .slice(0, 2)
                        .map((n) => (
                          <div key={n.id} className="dp-quick-note-chip">
                            <strong>{n.title || 'Quick Note'}</strong>
                            {n.content && <p className="cc-muted-small">{n.content}</p>}
                          </div>
                        ))}
                    </div>
                  )}
                </article>

                <article
                  className="cc-card dp-tomorrow-compact"
                  onClick={() => setPlanDate(nextDayStr)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="cc-card-head" style={{ marginBottom: 4 }}>
                    <div className="cc-card-title-group">
                      <span className="cc-card-head-icon is-gold"><Moon size={15} /></span>
                      <h2 className="cc-card-title">Tomorrow Preview</h2>
                    </div>
                    <ArrowRight size={15} color="#71717A" />
                  </div>
                  <p className="cc-muted-small" style={{ margin: 0 }}>
                    {nextDayAllTasks.length} task{nextDayAllTasks.length === 1 ? '' : 's'} · {formatDuration(nextDayMinutes)} ({formatShortDate(nextDayStr)})
                  </p>
                </article>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
};

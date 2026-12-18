import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Task } from '../types/task';
import type { GoalDetail } from '../types/goal';
import type { AnalyticsSummary } from '../types/analytics';
import type { Tracker, TrackerActivityResponse, TrackerCreatePayload } from '../types/tracker';
import {
  createTracker,
  deleteTracker,
  deleteTrackerEntry,
  fetchTrackerActivity,
  fetchTrackers,
  logTrackerEntry,
  updateTracker,
} from '../api/trackers';
import { AddTrackerModal } from '../components/dashboard/AddTrackerModal';
import { TrackerContributionGrid } from '../components/trackers/TrackerContributionGrid';
import { SmartPlanWidget } from '../components/dashboard/SmartPlanWidget';
import { UpcomingRemindersCard } from '../components/dashboard/UpcomingRemindersCard';
import { formatShortDate, getTodayLocalDate } from '../utils/date';
import {
  readTrackerGridVisible,
  writeTrackerGridVisible,
} from '../utils/trackerGridHelpers';
import {
  Activity,
  ArrowRight,
  BarChart2,
  BookOpen,
  CalendarDays,
  Clock,
  Droplets,
  Dumbbell,
  Edit3,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  TrendingUp,
} from 'lucide-react';

interface TrackersViewProps {
  tasks: Task[];
  goals: GoalDetail[];
  analytics: AnalyticsSummary | null;
  onPlanApplied: () => Promise<void>;
  onToggleComplete: (task: Task) => Promise<void>;
  onRescheduleToToday: (task: Task) => Promise<void>;
  onQuickCreateReminder: (title: string) => Promise<void>;
  onSelectTask: (task: Task) => void;
  onViewUpcoming: () => void;
  showToast: (text: string, type?: 'success' | 'info') => void;
}

function getTrackerIcon(iconId: string) {
  switch (iconId) {
    case 'droplets':
      return <Droplets size={17} />;
    case 'clock':
      return <Clock size={17} />;
    case 'dumbbell':
      return <Dumbbell size={17} />;
    case 'book':
      return <BookOpen size={17} />;
    case 'smartphone':
      return <Smartphone size={17} />;
    default:
      return <Activity size={17} />;
  }
}

export const TrackersView: React.FC<TrackersViewProps> = ({
  tasks,
  goals,
  analytics,
  onPlanApplied,
  onToggleComplete,
  onRescheduleToToday,
  onQuickCreateReminder,
  onSelectTask,
  onViewUpcoming,
  showToast,
}) => {
  const todayStr = getTodayLocalDate();

  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTracker, setEditingTracker] = useState<Tracker | null>(null);
  const [customValInput, setCustomValInput] = useState('');
  const [customNoteInput, setCustomNoteInput] = useState('');
  const [submittingLog, setSubmittingLog] = useState(false);

  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [gridRangeDays, setGridRangeDays] = useState<number>(180);
  const [selectedLogDate, setSelectedLogDate] = useState<string>(todayStr);
  const [activity, setActivity] = useState<TrackerActivityResponse | null>(null);
  const [activityLoading, setActivityLoading] = useState<boolean>(false);
  const activitySeqRef = useRef(0);
  const activityAbortRef = useRef<AbortController | null>(null);

  const loadTrackerActivity = useCallback(
    async (trackerId: number, days: number) => {
      activityAbortRef.current?.abort();
      const ctrl = new AbortController();
      activityAbortRef.current = ctrl;
      const seq = ++activitySeqRef.current;
      setActivityLoading(true);
      try {
        const res = await fetchTrackerActivity(trackerId, days, todayStr, ctrl.signal);
        if (seq !== activitySeqRef.current) return;
        setActivity(res);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        if (seq !== activitySeqRef.current) return;
      } finally {
        if (seq === activitySeqRef.current) {
          setActivityLoading(false);
        }
      }
    },
    [todayStr],
  );

  const loadTrackers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchTrackers(false, todayStr);
      setTrackers(data);
      setSelectedId((prev) => {
        const nextId = prev && data.some((t) => t.id === prev) ? prev : data[0]?.id ?? null;
        if (nextId !== null) {
          setShowGrid(readTrackerGridVisible(nextId));
        }
        return nextId;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load personal trackers.');
    } finally {
      setLoading(false);
    }
  }, [todayStr]);

  useEffect(() => {
    loadTrackers();
    return () => {
      activityAbortRef.current?.abort();
    };
  }, [loadTrackers]);

  const handleSaveTracker = async (payload: TrackerCreatePayload, editingId?: number) => {
    if (editingId) {
      await updateTracker(editingId, payload);
      showToast('Tracker updated');
    } else {
      const created = await createTracker(payload);
      setSelectedId(created.id);
      setShowGrid(readTrackerGridVisible(created.id));
      showToast('Tracker created');
    }
    await loadTrackers();
  };

  const handleQuickStep = async (tracker: Tracker, delta: number) => {
    try {
      await logTrackerEntry(tracker.id, { logged_date: todayStr, value: delta });
      await loadTrackers();
      if (showGrid && selectedTracker?.id === tracker.id) {
        void loadTrackerActivity(tracker.id, gridRangeDays);
      }
      showToast(
        delta > 0
          ? `Logged +${delta} ${tracker.unit} to ${tracker.name}`
          : `Adjusted ${tracker.name}`,
      );
    } catch {
      showToast('Failed to log tracker entry', 'info');
    }
  };

  const handleCustomLogSubmit = async (e: React.FormEvent, tracker: Tracker) => {
    e.preventDefault();
    const num = parseFloat(customValInput);
    if (!Number.isFinite(num) || num === 0 || submittingLog) return;
    setSubmittingLog(true);
    const targetDate = selectedLogDate || todayStr;
    try {
      await logTrackerEntry(tracker.id, {
        logged_date: targetDate,
        value: num,
        note: customNoteInput.trim() || null,
      });
      setCustomValInput('');
      setCustomNoteInput('');
      await loadTrackers();
      if (showGrid) {
        void loadTrackerActivity(tracker.id, gridRangeDays);
      }
      showToast(
        targetDate === todayStr
          ? `Logged ${num} ${tracker.unit} to ${tracker.name}`
          : `Logged ${num} ${tracker.unit} on ${formatShortDate(targetDate)}`,
      );
    } catch {
      showToast('Failed to save log entry', 'info');
    } finally {
      setSubmittingLog(false);
    }
  };

  const handleDeleteLog = async (logId: number) => {
    try {
      await deleteTrackerEntry(logId);
      await loadTrackers();
      if (showGrid && selectedTracker) {
        void loadTrackerActivity(selectedTracker.id, gridRangeDays);
      }
      showToast('Log entry removed', 'info');
    } catch {
      showToast('Failed to remove log entry', 'info');
    }
  };

  const handleDeleteTracker = async (trackerId: number) => {
    try {
      await deleteTracker(trackerId);
      await loadTrackers();
      showToast('Tracker deleted', 'info');
    } catch {
      showToast('Failed to delete tracker', 'info');
    }
  };

  const categories = useMemo(() => {
    const unique = Array.from(new Set(trackers.map((t) => t.category)));
    return ['All', ...unique];
  }, [trackers]);

  const filteredTrackers = useMemo(
    () =>
      categoryFilter === 'All'
        ? trackers
        : trackers.filter((t) => t.category === categoryFilter),
    [trackers, categoryFilter],
  );

  const selectedTracker =
    filteredTrackers.find((t) => t.id === selectedId) || filteredTrackers[0] || null;

  useEffect(() => {
    if (!selectedTracker || !showGrid) return;
    void loadTrackerActivity(selectedTracker.id, gridRangeDays);
  }, [selectedTracker, showGrid, gridRangeDays, loadTrackerActivity]);

  const handleSelectTracker = (trackerId: number) => {
    setSelectedId(trackerId);
    setSelectedLogDate(todayStr);
    const pref = readTrackerGridVisible(trackerId);
    setShowGrid(pref);
  };

  const handleToggleGrid = () => {
    if (!selectedTracker) return;
    const next = !showGrid;
    setShowGrid(next);
    writeTrackerGridVisible(selectedTracker.id, next);
    if (!next) {
      setSelectedLogDate(todayStr);
    }
  };

  const loggedTodayCount = trackers.filter((t) => t.today_total > 0).length;
  const avgTargetPct =
    trackers.length > 0
      ? Math.round(trackers.reduce((s, t) => s + t.target_percentage, 0) / trackers.length)
      : 0;
  const weeklyLogCount = trackers.reduce(
    (s, t) => s + t.weekly_series.filter((p) => p.total > 0).length,
    0,
  );

  return (
    <div className="cc-page">
      <div className="cc-page-header">
        <div className="cc-page-title-block">
          <h1 className="cc-page-title">Personal Trackers</h1>
          <p className="cc-page-subtitle">
            Log daily health, focus, reading, and quantitative targets with 7-day history charts.
          </p>
        </div>

        <button
          type="button"
          className="cc-btn-primary"
          onClick={() => {
            setEditingTracker(null);
            setIsModalOpen(true);
          }}
        >
          <Plus size={15} /> <span>Add Tracker</span> <ArrowRight size={14} />
        </button>
      </div>

      {/* 4 Overview Strip Cards */}
      <div className="cc-kpi-row">
        <div className="cc-kpi-card is-pink">
          <div className="cc-kpi-icon is-pink"><BarChart2 size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{trackers.length}</div>
            <div className="cc-kpi-label">Active Trackers</div>
            <div className="cc-kpi-delta">{loggedTodayCount} logged today</div>
          </div>
        </div>

        <div className="cc-kpi-card is-green">
          <div className="cc-kpi-icon is-green"><Droplets size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{loggedTodayCount}</div>
            <div className="cc-kpi-label">Updated Today</div>
            <div className="cc-kpi-delta is-positive">Real-time daily log</div>
          </div>
        </div>

        <div className="cc-kpi-card is-lavender">
          <div className="cc-kpi-icon is-lavender"><TrendingUp size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{avgTargetPct}%</div>
            <div className="cc-kpi-label">Avg Target Hit</div>
            <div className="cc-kpi-delta is-purple">Across active metrics</div>
          </div>
        </div>

        <div className="cc-kpi-card is-peach">
          <div className="cc-kpi-icon is-peach"><Clock size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{weeklyLogCount}</div>
            <div className="cc-kpi-label">7-Day Check-ins</div>
            <div className="cc-kpi-delta is-positive">Recorded days</div>
          </div>
        </div>
      </div>

      {categories.length > 1 && (
        <div className="cc-chip-row">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`cc-chip ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div className="view-loading-state">
          <div className="loading-spinner" />
          <span>Loading personal trackers...</span>
        </div>
      )}

      {!loading && error && (
        <div className="view-error-state">
          <p>{error}</p>
          <button type="button" className="cc-btn-secondary" onClick={loadTrackers}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {!loading && !error && filteredTrackers.length === 0 && (
        <div className="cc-habit-empty-card" style={{ padding: '36px 24px' }}>
          <span
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: '#EFE7FE',
              color: '#F25C2A',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BarChart2 size={24} />
          </span>
          <h3 style={{ margin: 0, fontSize: 17, color: '#141416' }}>No quantitative trackers yet</h3>
          <p style={{ margin: 0, fontSize: 13.5, maxWidth: 440 }}>
            Add trackers like Water Intake (Liters), Focus Hours, Exercise, or Reading Time to log daily progress and inspect 7-day trends.
          </p>
          <button
            type="button"
            className="cc-btn-primary"
            onClick={() => {
              setEditingTracker(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={15} /> Add First Tracker <ArrowRight size={14} />
          </button>
        </div>
      )}

      {!loading && !error && filteredTrackers.length > 0 && selectedTracker && (
        <div className="cc-split-2col">
          {/* Active Trackers Cards */}
          <div className="cc-trackers-cards">
            {filteredTrackers.map((tr) => (
              <article
                key={tr.id}
                className={`cc-tracker-card ${selectedTracker.id === tr.id ? 'active' : ''}`}
                onClick={() => handleSelectTracker(tr.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 11,
                      background: `${tr.color}1C`,
                      color: tr.color,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {getTrackerIcon(tr.icon)}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <span className="cc-pill is-study">{tr.category}</span>
                    <button
                      type="button"
                      className="task-action-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingTracker(tr);
                        setIsModalOpen(true);
                      }}
                      aria-label={`Edit ${tr.name}`}
                    >
                      <Edit3 size={12} />
                    </button>
                    <button
                      type="button"
                      className="task-action-btn task-action-delete"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteTracker(tr.id);
                      }}
                      aria-label={`Delete ${tr.name}`}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 750, color: '#141416' }}>{tr.name}</div>
                  <div style={{ fontSize: 12.5, color: '#71717A', marginTop: 2 }}>
                    <strong style={{ color: '#141416', fontSize: 15 }}>{tr.today_total}</strong> / {tr.target_value} {tr.unit}
                  </div>
                </div>

                <div className="cc-goal-bar-track">
                  <div
                    style={{
                      width: `${Math.min(100, tr.target_percentage)}%`,
                      height: '100%',
                      borderRadius: 999,
                      background: tr.color,
                    }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: tr.color }}>
                    {Math.round(tr.target_percentage)}% target
                  </span>
                  <div className="cc-stepper" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="cc-step-btn"
                      disabled={tr.today_total <= 0}
                      onClick={() => handleQuickStep(tr, -tr.step_value)}
                      aria-label={`Decrease ${tr.name}`}
                    >
                      −
                    </button>
                    <button
                      type="button"
                      className="cc-step-btn"
                      onClick={() => handleQuickStep(tr, tr.step_value)}
                      aria-label={`Increase ${tr.name}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Right Selected Tracker Detail + Weekly Chart + Quick Log + History */}
          <article className="cc-card" style={{ gap: 14 }}>
            <div className="cc-card-head" style={{ marginBottom: 0 }}>
              <div className="cc-card-title-group">
                <span
                  className="cc-card-head-icon"
                  style={{ background: `${selectedTracker.color}1C`, color: selectedTracker.color }}
                >
                  {getTrackerIcon(selectedTracker.icon)}
                </span>
                <div>
                  <h2 className="cc-card-title">{selectedTracker.name} — 7-Day Trend</h2>
                  <div style={{ fontSize: 12, color: '#71717A' }}>
                    {selectedTracker.category} · Daily target: {selectedTracker.target_value} {selectedTracker.unit}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className={`cc-chip ${showGrid ? 'active' : ''}`}
                aria-pressed={showGrid}
                onClick={handleToggleGrid}
              >
                <CalendarDays size={13} aria-hidden="true" /> Contribution Grid
              </button>
            </div>

            {/* 7-Day Real Bar Chart */}
            <div style={{ background: '#FAF6F2', borderRadius: 16, padding: '16px 14px 10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10, height: 124, alignItems: 'end' }}>
                {selectedTracker.weekly_series.map((pt, idx) => {
                  const maxVal = Math.max(
                    selectedTracker.target_value,
                    ...selectedTracker.weekly_series.map((p) => p.total),
                    1,
                  );
                  const hPct = pt.total > 0 ? Math.max(10, Math.round((pt.total / maxVal) * 100)) : 4;
                  return (
                    <div
                      key={pt.date}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                        height: '100%',
                        justifyContent: 'flex-end',
                      }}
                    >
                      <span style={{ fontSize: 10.5, fontWeight: 700, color: '#5D5472' }}>
                        {pt.total > 0 ? pt.total : ''}
                      </span>
                      <div
                        style={{
                          width: '68%',
                          height: `${hPct}%`,
                          borderRadius: '8px 8px 4px 4px',
                          background: pt.total > 0
                            ? idx === selectedTracker.weekly_series.length - 1
                              ? selectedTracker.color
                              : '#D4C5FA'
                            : '#EAE4F0',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(7, 1fr)',
                  gap: 10,
                  textAlign: 'center',
                  fontSize: 10.5,
                  color: '#71717A',
                  marginTop: 6,
                }}
              >
                {selectedTracker.weekly_series.map((pt) => (
                  <span key={pt.date}>{formatShortDate(pt.date)}</span>
                ))}
              </div>
            </div>

            {/* Optional GitHub-style Individual Contribution Grid */}
            {showGrid && (
              <TrackerContributionGrid
                activity={
                  activity && activity.tracker_id === selectedTracker.id ? activity : null
                }
                loading={activityLoading}
                rangeDays={gridRangeDays}
                onChangeRangeDays={(days) => setGridRangeDays(days)}
                selectedDate={selectedLogDate}
                onSelectDate={(dateIso) => setSelectedLogDate(dateIso)}
              />
            )}

            {/* Custom Log Form */}
            <form
              onSubmit={(e) => handleCustomLogSubmit(e, selectedTracker)}
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              {selectedLogDate !== todayStr && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="cc-tracker-date-pill">
                    Logging for {formatShortDate(selectedLogDate)}
                  </span>
                  <button
                    type="button"
                    className="cc-btn-secondary"
                    style={{ padding: '2px 9px', fontSize: 11.5 }}
                    onClick={() => setSelectedLogDate(todayStr)}
                  >
                    Reset to Today
                  </button>
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="number"
                  step="any"
                  className="lfm-input"
                  style={{ width: 96, padding: '8px 10px' }}
                  placeholder={`+${selectedTracker.step_value}`}
                  value={customValInput}
                  onChange={(e) => setCustomValInput(e.target.value)}
                  aria-label="Custom log value"
                />
                <input
                  type="text"
                  className="lfm-input"
                  style={{ flex: 1, minWidth: 120, padding: '8px 10px' }}
                  placeholder="Optional note..."
                  value={customNoteInput}
                  onChange={(e) => setCustomNoteInput(e.target.value)}
                  aria-label="Optional tracker note"
                />
                <button
                  type="submit"
                  className="cc-btn-primary"
                  style={{ padding: '8px 14px' }}
                  disabled={!customValInput || submittingLog}
                >
                  Log
                </button>
              </div>
            </form>

            {/* Recent Historical Entries */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 750, color: '#2B243B', marginBottom: 8 }}>
                Recent Entries ({selectedTracker.recent_logs.length})
              </div>
              {selectedTracker.recent_logs.length === 0 ? (
                <div className="lfm-item-card" style={{ fontSize: 12.5, color: '#71717A' }}>
                  No entries recorded yet. Click + to log today&apos;s first value.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
                  {selectedTracker.recent_logs.map((entry) => (
                    <div
                      key={entry.id}
                      className="lfm-item-card"
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}
                    >
                      <div>
                        <span style={{ color: '#6E667E' }}>{formatShortDate(entry.logged_date)}</span>
                        {entry.note && <span style={{ color: '#4D4361', marginLeft: 8 }}>· {entry.note}</span>}
                      </div>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <strong style={{ color: '#141416' }}>
                          {entry.value > 0 ? `+${entry.value}` : entry.value} {selectedTracker.unit}
                        </strong>
                        <button
                          type="button"
                          className="task-action-btn task-action-delete"
                          onClick={() => handleDeleteLog(entry.id)}
                          aria-label="Delete log entry"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </article>
        </div>
      )}

      {/* Existing Planning Assistant & Persistent Reminders preserved neatly */}
      <div className="cc-trackers-grid">
        <SmartPlanWidget tasks={tasks} onPlanApplied={onPlanApplied} showToast={showToast} />
        <UpcomingRemindersCard
          tasks={tasks}
          goals={goals}
          selectedDate={todayStr}
          todayStr={todayStr}
          analytics={analytics}
          onToggleComplete={onToggleComplete}
          onRescheduleToToday={onRescheduleToToday}
          onQuickCreateReminder={onQuickCreateReminder}
          onSelectTask={onSelectTask}
          onViewUpcoming={onViewUpcoming}
        />
      </div>

      <AddTrackerModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTracker(null);
        }}
        onSubmit={handleSaveTracker}
        trackerToEdit={editingTracker}
      />
    </div>
  );
};

import React, { useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ListChecks,
  Play,
  SkipForward,
} from 'lucide-react';
import type {
  DailyCommitmentItem,
  ExecutedTimeBlock,
  ExecutionLogUpdatePayload,
  JourneyDayResponse,
} from '../../types/journey';
import {
  formatLongDate,
  getCategoryTone,
  getDayStateBadge,
  getOutcomeMeta,
} from '../../utils/journeyHelpers';

type FilterTab = 'all' | 'completed' | 'partial' | 'missed';

interface TodaysRealitySectionProps {
  day: JourneyDayResponse | null;
  loading: boolean;
  mutating: boolean;
  onMaterializeToday: () => void;
  onManageTemplates: () => void;
  onFinalizeDay: (targetDate: string) => void;
  onUpdateExecution: (commitmentId: number, payload: ExecutionLogUpdatePayload) => Promise<void>;
  onOpenReschedule: (commitment: DailyCommitmentItem) => void;
}

function formatPlannedTarget(c: DailyCommitmentItem): string {
  if (c.planned_target_value !== null && c.planned_target_value !== undefined) {
    const val = Number.isInteger(c.planned_target_value)
      ? String(c.planned_target_value)
      : String(c.planned_target_value);
    return c.planned_unit ? `${val} ${c.planned_unit}` : val;
  }
  if (c.planned_duration_minutes !== null && c.planned_duration_minutes !== undefined) {
    return `${c.planned_duration_minutes} minutes`;
  }
  return 'Binary task';
}

function formatActualResult(c: DailyCommitmentItem): { text: string; muted: boolean } {
  if (c.outcome === 'rescheduled') {
    return {
      text: c.rescheduled_to_date ? `Moved to ${c.rescheduled_to_date}` : 'Rescheduled',
      muted: true,
    };
  }
  if (c.outcome === 'missed') {
    return { text: 'Not done', muted: true };
  }
  if (c.outcome === 'skipped') {
    return { text: 'Skipped', muted: true };
  }
  if (c.outcome === 'pending') {
    return { text: 'Pending', muted: true };
  }
  if (c.actual_value !== null && c.actual_value !== undefined) {
    const unit = c.planned_unit ? ` ${c.planned_unit}` : '';
    return { text: `${c.actual_value}${unit}`, muted: false };
  }
  if (c.actual_duration_minutes !== null && c.actual_duration_minutes !== undefined) {
    return { text: `${c.actual_duration_minutes} minutes`, muted: false };
  }
  return { text: 'Done', muted: false };
}

export const TodaysRealitySection: React.FC<TodaysRealitySectionProps> = ({
  day,
  loading,
  mutating,
  onMaterializeToday,
  onManageTemplates,
  onFinalizeDay,
  onUpdateExecution,
  onOpenReschedule,
}) => {
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [draftValue, setDraftValue] = useState<string>('');
  const [draftDuration, setDraftDuration] = useState<string>('');
  const [draftBlock, setDraftBlock] = useState<ExecutedTimeBlock | ''>('');

  if (loading && !day) {
    return (
      <section id="section-reality" className="jrn-card">
        <p style={{ margin: 0, color: '#6E6780' }}>Loading daily reality...</p>
      </section>
    );
  }

  if (!day) {
    return null;
  }

  const isToday = day.target_date === day.authoritative_today;
  const headingTitle = isToday ? "Today's Reality" : 'Historical Day Reality';
  const dayBadgeText = day.active_day_number
    ? `${day.journey_title} — Day ${day.active_day_number}`
    : day.journey_title;
  const stateBadge = getDayStateBadge(day.day_state);

  const openEditor = (c: DailyCommitmentItem) => {
    if (expandedId === c.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(c.id);
    setDraftValue(
      c.actual_value !== null && c.actual_value !== undefined ? String(c.actual_value) : '',
    );
    setDraftDuration(
      c.actual_duration_minutes !== null && c.actual_duration_minutes !== undefined
        ? String(c.actual_duration_minutes)
        : '',
    );
    setDraftBlock(c.executed_time_block ?? '');
  };

  const handleQuickDone = async (c: DailyCommitmentItem) => {
    // 1-tap Done marks completed WITHOUT copying planned_duration_minutes into actual_duration_minutes
    await onUpdateExecution(c.id, { outcome: 'completed' });
    if (expandedId === c.id) setExpandedId(null);
  };

  const handleSaveInline = async (
    c: DailyCommitmentItem,
    explicitOutcome?: ExecutionLogUpdatePayload['outcome'],
  ) => {
    const trimmedDur = draftDuration.trim();
    const hasDur = trimmedDur !== '';
    const parsedDur = hasDur ? Number(trimmedDur) : null;
    if (hasDur && (Number.isNaN(parsedDur) || (parsedDur ?? -1) < 0)) {
      return;
    }

    const trimmedVal = draftValue.trim();
    const hasVal = trimmedVal !== '';
    const parsedVal = hasVal ? Number(trimmedVal) : null;

    const payload: ExecutionLogUpdatePayload = {
      outcome: explicitOutcome ?? (hasVal ? undefined : c.outcome === 'pending' ? 'completed' : undefined),
      actual_value: parsedVal,
      actual_duration_minutes: parsedDur,
      clear_actual_duration: !hasDur && c.actual_duration_minutes !== null,
      executed_time_block: draftBlock || null,
      clear_executed_time_block: !draftBlock && c.executed_time_block !== null,
    };

    await onUpdateExecution(c.id, payload);
    setExpandedId(null);
  };

  const filteredCommitments = day.commitments.filter((c) => {
    if (filterTab === 'all') return true;
    return c.outcome === filterTab;
  });

  const scorePct = day.execution_score ?? 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (Math.min(100, Math.max(0, scorePct)) / 100) * circumference;

  const canFinalizeThisDay =
    day.materialized &&
    day.day_plan_status === 'open' &&
    day.target_date <= day.authoritative_today &&
    day.day_state !== 'paused';

  return (
    <section id="section-reality" className="jrn-card" aria-label="Today's Reality">
      <div className="jrn-card-header">
        <div>
          <div className="jrn-header-title-wrap">
            <h2 className="jrn-section-title">{headingTitle}</h2>
            <span className="jrn-badge-lavender">{dayBadgeText}</span>
            {!day.materialized && (
              <span className={`jrn-outcome-badge tone-${stateBadge.tone}`}>{stateBadge.label}</span>
            )}
          </div>
          <p className="jrn-section-sub">
            {formatLongDate(day.target_date)} · Live execution log &amp; real-time commitment reconciliation
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {day.materialized && (
            <div className="jrn-filter-group" role="tablist" aria-label="Filter commitments">
              {(
                [
                  { id: 'all', label: `All (${day.counts.planned})` },
                  { id: 'completed', label: 'Completed' },
                  { id: 'partial', label: 'Partial' },
                  { id: 'missed', label: 'Missed' },
                ] as { id: FilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filterTab === tab.id}
                  className={`jrn-filter-btn ${filterTab === tab.id ? 'is-active' : ''}`}
                  onClick={() => setFilterTab(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          <button type="button" className="jrn-btn-secondary" onClick={onManageTemplates}>
            <ListChecks size={14} aria-hidden="true" />
            <span>Manage Commitments</span>
          </button>

          {canFinalizeThisDay && (
            <button
              type="button"
              className="jrn-btn-violet"
              disabled={mutating}
              onClick={() => onFinalizeDay(day.target_date)}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Finalize Day</span>
            </button>
          )}
        </div>
      </div>

      {!day.materialized ? (
        <div className="jrn-state-box">
          {day.day_state === 'unmaterialized_today' && (
            <>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
                Ready to start today&apos;s planned commitments
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570', maxWidth: 480 }}>
                LifeOS never writes daily plans silently on page load. Click below to snapshot your
                active commitment templates for today.
              </p>
              <button
                type="button"
                className="jrn-btn-violet"
                disabled={mutating}
                onClick={onMaterializeToday}
              >
                <Play size={14} aria-hidden="true" />
                <span>Start Today&apos;s Plan</span>
              </button>
            </>
          )}
          {day.day_state === 'no_record' && (
            <>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>No Record</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570', maxWidth: 460 }}>
                No daily plan was materialized for {day.target_date}. Unrecorded past days stay
                honestly marked as No Record and are never converted to 0% or Missed.
              </p>
            </>
          )}
          {day.day_state === 'paused' && (
            <>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Journey Paused</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570', maxWidth: 460 }}>
                {day.target_date} falls inside a pause period. Active day count is frozen and paused
                days do not penalize your Journey Progress or Execution Score.
              </p>
            </>
          )}
          {day.day_state === 'upcoming' && (
            <>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Upcoming Day</h3>
              <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570', maxWidth: 460 }}>
                {day.target_date} is in the future. Scheduled templates will snapshot when this day
                arrives or when you reschedule an uncompleted commitment here.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="jrn-reality-split">
          {/* Left Score Summary Column */}
          <div className="jrn-score-panel">
            <div className="jrn-score-panel-top">
              <span>EXECUTION SCORE</span>
              <span className="jrn-badge-lavender">
                {day.active_day_number ? `Day ${day.active_day_number} Reality` : stateBadge.label}
              </span>
            </div>

            <div className="jrn-donut-wrap">
              <svg width="154" height="154" viewBox="0 0 154 154" aria-hidden="true">
                <circle
                  cx="77"
                  cy="77"
                  r={radius}
                  fill="none"
                  stroke="#EFEBF7"
                  strokeWidth="14"
                />
                {day.execution_score !== null && (
                  <circle
                    cx="77"
                    cy="77"
                    r={radius}
                    fill="none"
                    stroke="#EA580C"
                    strokeWidth="14"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeOffset}
                    transform="rotate(-90 77 77)"
                  />
                )}
              </svg>
              <div className="jrn-donut-center">
                <span className="jrn-donut-value">
                  {day.execution_score !== null ? `${day.execution_score}%` : '—'}
                </span>
                <span className="jrn-donut-label">
                  {day.day_state === 'all_rescheduled'
                    ? 'All Rescheduled'
                    : day.day_state === 'empty_plan'
                      ? 'No Commitments'
                      : 'Completed'}
                </span>
                {day.previous_day_delta !== null && day.previous_day_delta !== undefined && (
                  <span
                    className={`jrn-delta-pill ${day.previous_day_delta < 0 ? 'is-negative' : ''}`}
                  >
                    {day.previous_day_delta >= 0 ? `+${day.previous_day_delta}` : day.previous_day_delta}%
                    vs prev scored
                  </span>
                )}
              </div>
            </div>

            <div className="jrn-stat-stack">
              <div className="jrn-stat-row">
                <span>Planned</span>
                <strong>{day.counts.planned} commitments</strong>
              </div>
              <div className="jrn-stat-row tone-completed">
                <span>Completed</span>
                <strong>{day.counts.completed}</strong>
              </div>
              <div className="jrn-stat-row tone-partial">
                <span>Partial</span>
                <strong>{day.counts.partial}</strong>
              </div>
              <div className="jrn-stat-row tone-missed">
                <span>Missed</span>
                <strong>{day.counts.missed}</strong>
              </div>
              {day.counts.skipped > 0 && (
                <div className="jrn-stat-row">
                  <span>Skipped</span>
                  <strong>{day.counts.skipped}</strong>
                </div>
              )}
              {day.counts.rescheduled > 0 && (
                <div className="jrn-stat-row tone-rescheduled">
                  <span>Rescheduled (excluded)</span>
                  <strong>{day.counts.rescheduled}</strong>
                </div>
              )}
            </div>

            <p style={{ margin: 0, fontSize: 11.5, color: '#6E6780', lineHeight: 1.45 }}>
              Click <strong>Done</strong> for 1-tap completion or <strong>Update</strong> to record
              partial progress, actual minutes, or reschedule.
            </p>
          </div>

          {/* Right Reconciliation Table / Touch Cards */}
          <div className="jrn-table-wrap">
            {day.commitments.length === 0 ? (
              <div className="jrn-state-box">
                <p style={{ margin: 0, fontWeight: 700 }}>No Commitments Scheduled</p>
                <p style={{ margin: 0, fontSize: 13, color: '#5C5570' }}>
                  No recurring templates matched this date. Add a commitment template or adjust
                  recurrence days.
                </p>
                <button type="button" className="jrn-btn-secondary" onClick={onManageTemplates}>
                  Manage Commitment Templates
                </button>
              </div>
            ) : (
              <>
                <div className="jrn-table-head">
                  <span>Commitment</span>
                  <span>Planned Target</span>
                  <span>Actual Result</span>
                  <span>Status</span>
                  <span style={{ textAlign: 'right' }}>Quick Action</span>
                </div>

                <div className="jrn-commit-list">
                  {filteredCommitments.map((c) => {
                    const outcomeMeta = getOutcomeMeta(c.outcome);
                    const actual = formatActualResult(c);
                    const isExpanded = expandedId === c.id;
                    const canReschedule =
                      !c.is_rescheduled_out &&
                      day.day_plan_status !== 'finalized' &&
                      c.outcome !== 'completed' &&
                      c.outcome !== 'missed' &&
                      c.outcome !== 'skipped' &&
                      c.outcome !== 'rescheduled';

                    return (
                      <div key={c.id} className="jrn-commit-item">
                        <div className="jrn-commit-row">
                          <div className="jrn-commit-title-cell">
                            <span className={`jrn-dot tone-${outcomeMeta.tone}`} aria-hidden="true" />
                            <div>
                              <div className="jrn-commit-name">{c.title}</div>
                              <div className="jrn-cat-chips">
                                <span className={`jrn-cat-pill ${getCategoryTone(c.category)}`}>
                                  {c.category}
                                </span>
                                {c.origin_plan_date && (
                                  <span className="jrn-cat-pill cat-general">
                                    From {c.origin_plan_date}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="jrn-cell-target">
                            {formatPlannedTarget(c)}
                            {c.planned_duration_minutes && (
                              <span className="jrn-time-hint">
                                {c.planned_duration_minutes}m planned
                              </span>
                            )}
                          </div>

                          <div className={`jrn-cell-actual ${actual.muted ? 'is-muted' : ''}`}>
                            {actual.text}
                            {c.planned_duration_minutes ? (
                              <span className="jrn-time-hint">
                                {c.actual_duration_minutes !== null &&
                                c.actual_duration_minutes !== undefined
                                  ? `${c.actual_duration_minutes}m actual`
                                  : 'Time not logged'}
                              </span>
                            ) : null}
                          </div>

                          <div>
                            <span className={`jrn-outcome-badge tone-${outcomeMeta.tone}`}>
                              ● {outcomeMeta.label}
                            </span>
                          </div>

                          <div className="jrn-row-actions">
                            {!c.is_rescheduled_out && c.outcome !== 'completed' && (
                              <button
                                type="button"
                                className="jrn-done-btn"
                                disabled={mutating}
                                onClick={() => handleQuickDone(c)}
                              >
                                <Check size={13} aria-hidden="true" />
                                <span>Done</span>
                              </button>
                            )}
                            {!c.is_rescheduled_out && (
                              <button
                                type="button"
                                className="jrn-update-btn"
                                onClick={() => openEditor(c)}
                              >
                                {isExpanded ? 'Close' : 'Update'}
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && !c.is_rescheduled_out && (
                          <div className="jrn-inline-drawer">
                            <div className="jrn-inline-grid">
                              {c.metric_type !== 'binary' && (
                                <div>
                                  <label
                                    className="jrn-inline-label"
                                    htmlFor={`actual-val-${c.id}`}
                                  >
                                    Actual Value ({c.planned_unit || c.metric_type})
                                  </label>
                                  <input
                                    id={`actual-val-${c.id}`}
                                    type="number"
                                    min="0"
                                    step="any"
                                    className="jrn-inline-input"
                                    value={draftValue}
                                    placeholder={
                                      c.planned_target_value
                                        ? `Target: ${c.planned_target_value}`
                                        : 'Enter value'
                                    }
                                    onChange={(e) => setDraftValue(e.target.value)}
                                  />
                                  {c.planned_target_value && (
                                    <div className="jrn-preset-chips">
                                      {[0.25, 0.5, 0.75, 1].map((frac) => {
                                        const val = Math.round(
                                          c.planned_target_value! * frac * 100,
                                        ) / 100;
                                        return (
                                          <button
                                            key={frac}
                                            type="button"
                                            className="jrn-chip-btn"
                                            onClick={() => setDraftValue(String(val))}
                                          >
                                            {Math.round(frac * 100)}% ({val})
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}

                              <div>
                                <label
                                  className="jrn-inline-label"
                                  htmlFor={`actual-dur-${c.id}`}
                                >
                                  Actual Duration (mins — optional; 0 valid, blank = unlogged)
                                </label>
                                <input
                                  id={`actual-dur-${c.id}`}
                                  type="number"
                                  min="0"
                                  step="1"
                                  className="jrn-inline-input"
                                  value={draftDuration}
                                  placeholder="Leave blank if not logged"
                                  onChange={(e) => setDraftDuration(e.target.value)}
                                />
                              </div>

                              <div>
                                <span className="jrn-inline-label">Time Block (Optional)</span>
                                <div className="jrn-preset-chips">
                                  {(['morning', 'afternoon', 'evening'] as ExecutedTimeBlock[]).map(
                                    (blk) => (
                                      <button
                                        key={blk}
                                        type="button"
                                        className={`jrn-chip-btn ${draftBlock === blk ? 'is-active' : ''}`}
                                        onClick={() =>
                                          setDraftBlock(draftBlock === blk ? '' : blk)
                                        }
                                      >
                                        {blk}
                                      </button>
                                    ),
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="jrn-inline-footer">
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  className="jrn-btn-secondary"
                                  disabled={mutating}
                                  onClick={() => handleSaveInline(c, 'skipped')}
                                >
                                  <SkipForward size={13} aria-hidden="true" />
                                  <span>Mark Skipped</span>
                                </button>
                                <button
                                  type="button"
                                  className="jrn-btn-secondary"
                                  disabled={mutating || !canReschedule}
                                  title={
                                    canReschedule
                                      ? 'Move to a future date'
                                      : 'Completed, missed, skipped, or finalized commitments cannot be rescheduled'
                                  }
                                  onClick={() => onOpenReschedule(c)}
                                >
                                  <CalendarClock size={13} aria-hidden="true" />
                                  <span>Reschedule</span>
                                </button>
                              </div>

                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="jrn-btn-secondary"
                                  onClick={() => setExpandedId(null)}
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  className="jrn-btn-violet"
                                  disabled={mutating}
                                  onClick={() => handleSaveInline(c)}
                                >
                                  Save Reality
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="jrn-table-footer">
                  <span>All changes sync automatically with Plan vs Reality &amp; Daily Report.</span>
                  <div className="jrn-legend-list">
                    <span>Legend:</span>
                    <span className="jrn-outcome-badge tone-completed">Completed</span>
                    <span className="jrn-outcome-badge tone-partial">Partial</span>
                    <span className="jrn-outcome-badge tone-missed">Missed</span>
                    <span className="jrn-outcome-badge tone-skipped">Skipped</span>
                    <span className="jrn-outcome-badge tone-rescheduled">Rescheduled</span>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

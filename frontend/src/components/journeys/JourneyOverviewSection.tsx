import React from 'react';
import {
  Archive,
  CheckCircle2,
  Compass,
  Edit3,
  ListChecks,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { JourneyOverviewItem } from '../../types/journey';
import { formatJourneyProgressSummary } from '../../utils/journeyHelpers';

interface JourneyOverviewSectionProps {
  journeys: JourneyOverviewItem[];
  selectedJourneyId: number | null;
  showArchived: boolean;
  onToggleShowArchived: () => void;
  onSelectJourney: (journeyId: number) => void;
  onCreateJourney: () => void;
  onEditJourney: (journey: JourneyOverviewItem) => void;
  onManageTemplates: (journeyId: number) => void;
  onPauseJourney: (journeyId: number) => void;
  onResumeJourney: (journeyId: number) => void;
  onCompleteJourney: (journey: JourneyOverviewItem) => void;
  onArchiveJourney: (journey: JourneyOverviewItem) => void;
  onRestoreJourney: (journeyId: number) => void;
  onPermanentDelete: (journey: JourneyOverviewItem) => void;
}

const TONE_MAP: Record<string, string> = {
  lavender: 'tone-lavender',
  mint: 'tone-mint',
  green: 'tone-mint',
  rose: 'tone-rose',
  pink: 'tone-rose',
  amber: 'tone-amber',
};

export const JourneyOverviewSection: React.FC<JourneyOverviewSectionProps> = ({
  journeys,
  selectedJourneyId,
  showArchived,
  onToggleShowArchived,
  onSelectJourney,
  onCreateJourney,
  onEditJourney,
  onManageTemplates,
  onPauseJourney,
  onResumeJourney,
  onCompleteJourney,
  onArchiveJourney,
  onRestoreJourney,
  onPermanentDelete,
}) => {
  const selected = journeys.find((j) => j.id === selectedJourneyId) ?? null;

  return (
    <section id="section-overview" aria-label="Journey Overview">
      <div className="jrn-overview-toolbar">
        <div>
          <span className="jrn-eyebrow">ACTIVE JOURNEYS</span>
        </div>
        <button
          type="button"
          className="jrn-btn-secondary"
          onClick={onToggleShowArchived}
        >
          <Archive size={14} aria-hidden="true" />
          <span>{showArchived ? 'Hide Archived' : 'Show Archived'}</span>
        </button>
      </div>

      {journeys.length === 0 ? (
        <div className="jrn-state-box" style={{ marginTop: 12 }}>
          <Compass size={32} color="#EA580C" aria-hidden="true" />
          <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>No active journeys yet</h3>
          <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570', maxWidth: 460 }}>
            Create a personal Journey with daily measurable commitments, then track your lived reality
            honestly without pressure or fake streaks.
          </p>
          <button type="button" className="jrn-btn-create" onClick={onCreateJourney}>
            <Plus size={15} aria-hidden="true" />
            <span>Create Your First Journey</span>
          </button>
        </div>
      ) : (
        <div className="jrn-overview-grid">
          {journeys.map((j) => {
            const isSelected = j.id === selectedJourneyId;
            const toneClass = TONE_MAP[j.color.toLowerCase()] ?? 'tone-lavender';
            const { dayCounter, progressLabel, progressPct } = formatJourneyProgressSummary(j);
            const filledSegments =
              progressPct !== null ? Math.round((progressPct / 100) * 8) : 0;

            return (
              <div
                key={j.id}
                role="button"
                tabIndex={0}
                className={`jrn-overview-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => onSelectJourney(j.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectJourney(j.id);
                  }
                }}
                aria-pressed={isSelected}
              >
                <div className="jrn-overview-top">
                  <div className="jrn-overview-identity">
                    <span className={`jrn-icon-badge ${toneClass}`} aria-hidden="true">
                      <Compass size={17} />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <h3 className="jrn-card-name">{j.title}</h3>
                      <div className="jrn-card-day-counter">{dayCounter}</div>
                    </div>
                  </div>
                  <span className={`jrn-status-pill is-${j.status}`}>
                    {j.status === 'active'
                      ? 'Active Focus'
                      : j.status === 'paused'
                        ? 'Paused'
                        : j.status === 'completed'
                          ? 'Completed'
                          : 'Archived'}
                  </span>
                </div>

                <div className="jrn-focus-line">
                  <strong>Focus:</strong>{' '}
                  {j.focus_summary.length > 0
                    ? j.focus_summary.join(', ')
                    : `${j.category} · No commitments defined yet`}
                </div>

                <div className="jrn-progress-block">
                  <div className="jrn-progress-meta">
                    <span>Journey Progress</span>
                    <span className="jrn-progress-pct">{progressLabel}</span>
                  </div>
                  {progressPct !== null ? (
                    <>
                      <div className="jrn-progress-track">
                        <div
                          className={`jrn-progress-fill ${toneClass}`}
                          style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
                        />
                      </div>
                      <div className="jrn-segments-row" aria-hidden="true">
                        {Array.from({ length: 8 }).map((_, idx) => (
                          <span
                            key={idx}
                            className={`jrn-segment-cell ${toneClass} ${idx < filledSegments ? 'is-filled' : ''}`}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 11.5, color: '#6E6780' }}>
                      Open-ended journey · {j.active_template_count} active commitment template
                      {j.active_template_count === 1 ? '' : 's'}
                    </div>
                  )}
                </div>

                {j.deadline_at_risk && (
                  <div className="jrn-risk-tag">
                    Calendar deadline is tighter than remaining active days
                  </div>
                )}

                <div
                  className="jrn-card-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="jrn-mini-btn"
                    onClick={() => onManageTemplates(j.id)}
                  >
                    <ListChecks size={12} aria-hidden="true" />
                    <span>Templates ({j.active_template_count})</span>
                  </button>

                  {j.status !== 'archived' && (
                    <button
                      type="button"
                      className="jrn-mini-btn"
                      onClick={() => onEditJourney(j)}
                    >
                      <Edit3 size={12} aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                  )}

                  {j.status === 'active' && (
                    <button
                      type="button"
                      className="jrn-mini-btn"
                      onClick={() => onPauseJourney(j.id)}
                    >
                      <Pause size={12} aria-hidden="true" />
                      <span>Pause</span>
                    </button>
                  )}

                  {j.status === 'paused' && (
                    <button
                      type="button"
                      className="jrn-mini-btn"
                      onClick={() => onResumeJourney(j.id)}
                    >
                      <Play size={12} aria-hidden="true" />
                      <span>Resume</span>
                    </button>
                  )}

                  {j.status !== 'archived' ? (
                    <button
                      type="button"
                      className="jrn-mini-btn"
                      onClick={() => onArchiveJourney(j)}
                      title="Archive journey (preserves all history)"
                    >
                      <Archive size={12} aria-hidden="true" />
                      <span>Archive</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="jrn-mini-btn"
                        onClick={() => onRestoreJourney(j.id)}
                      >
                        <RotateCcw size={12} aria-hidden="true" />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        className="jrn-mini-btn is-danger"
                        onClick={() => onPermanentDelete(j)}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>Delete Permanently</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selected && selected.target_reached && selected.status === 'active' && (
        <div className="jrn-target-banner" style={{ marginTop: 14 }}>
          <div>
            <strong>Target milestone reached</strong> for <em>{selected.title}</em> — your
            journey stays open so you can finish logging or decide what is next.
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="jrn-btn-secondary"
              onClick={() => onCompleteJourney(selected)}
            >
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Mark Journey Completed</span>
            </button>
            <button
              type="button"
              className="jrn-btn-secondary"
              onClick={() => onEditJourney(selected)}
            >
              <span>Extend / Adjust Bounds</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};

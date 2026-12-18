import React from 'react';
import type { WeeklyIntelligenceResponse } from '../../types/journey';
import {
  formatMinutesCompact,
  formatShortDateRange,
  getDayStateBadge,
} from '../../utils/journeyHelpers';

interface WeeklyIntelligenceSectionProps {
  weekly: WeeklyIntelligenceResponse | null;
  selectedDate: string | null;
  onSelectDate: (isoDate: string) => void;
}

function getWeekdayShort(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short' });
}

export const WeeklyIntelligenceSection: React.FC<WeeklyIntelligenceSectionProps> = ({
  weekly,
  selectedDate,
  onSelectDate,
}) => {
  if (!weekly) return null;

  const rangeLabel = formatShortDateRange(weekly.start_date, weekly.end_date);
  const timeSummaryText =
    weekly.timed_commitments_logged > 0 && weekly.actual_minutes_logged !== null
      ? `${formatMinutesCompact(weekly.actual_minutes_logged)} / ${formatMinutesCompact(weekly.planned_minutes_for_logged)} (${weekly.time_realization_pct}%)`
      : 'Time not logged';

  return (
    <section
      id="section-weekly"
      className="jrn-card"
      aria-label="Weekly Reality Intelligence"
    >
      <div className="jrn-card-header">
        <div>
          <span className="jrn-eyebrow">PATTERN RECOGNITION</span>
          <h2 className="jrn-section-title">Weekly Reality Intelligence</h2>
        </div>

        <span className="jrn-realization-pill">{rangeLabel}</span>
      </div>

      <div className="jrn-weekly-bars-box">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#141416' }}>
            Daily Execution Rate (%)
          </span>
          <span style={{ fontSize: 13, fontWeight: 800, color: '#EA580C' }}>
            {weekly.weekly_avg_execution_score !== null
              ? `Weekly Avg: ${weekly.weekly_avg_execution_score}%`
              : 'No scored days yet'}
          </span>
        </div>

        <div className="jrn-weekly-bars-grid">
          {weekly.days.map((pt) => {
            const isToday = pt.date === weekly.authoritative_today;
            const isSelected = pt.date === selectedDate;
            const isNoRecord =
              pt.day_state === 'no_record' ||
              pt.day_state === 'paused' ||
              pt.day_state === 'unmaterialized_today' ||
              pt.day_state === 'upcoming' ||
              pt.execution_score === null;
            const score = pt.execution_score ?? 0;
            const barTone = score >= 80 ? 'is-high' : score >= 50 ? 'is-mid' : 'is-low';
            const stateBadge = getDayStateBadge(pt.day_state);

            return (
              <button
                key={pt.date}
                type="button"
                className="jrn-bar-col"
                onClick={() => onSelectDate(pt.date)}
                title={`${pt.date}: ${pt.execution_score !== null ? `${pt.execution_score}%` : stateBadge.label}`}
              >
                <span className="jrn-bar-pct">
                  {pt.execution_score !== null
                    ? `${Math.round(pt.execution_score)}%`
                    : pt.day_state === 'paused'
                      ? 'Paused'
                      : pt.day_state === 'all_rescheduled'
                        ? 'Moved'
                        : '—'}
                </span>
                <div
                  className={`jrn-bar-shell ${isToday || isSelected ? 'is-today' : ''} ${isNoRecord ? 'is-no-record' : ''}`}
                >
                  {isNoRecord ? (
                    <span style={{ fontSize: 9.5, color: '#9CA3AF', fontWeight: 700 }}>
                      {pt.day_state === 'paused' ? 'P' : 'N/R'}
                    </span>
                  ) : (
                    <div
                      className={`jrn-bar-fill ${barTone}`}
                      style={{ height: `${Math.max(8, Math.min(100, score))}%` }}
                    />
                  )}
                </div>
                <span className="jrn-bar-day">{getWeekdayShort(pt.date)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="jrn-weekly-tiles">
        <div className="jrn-weekly-tile tone-mint">
          <div>Most Consistent</div>
          <div className="jrn-weekly-tile-val">
            {weekly.most_consistent_category
              ? `${weekly.most_consistent_category} (${weekly.most_consistent_category_score}%)`
              : 'No data yet'}
          </div>
        </div>

        <div className="jrn-weekly-tile tone-rose">
          <div>Frequently Missed</div>
          <div className="jrn-weekly-tile-val">
            {weekly.frequently_missed_commitment
              ? `${weekly.frequently_missed_commitment} (${weekly.frequently_missed_count}×)`
              : 'None recorded'}
          </div>
        </div>

        <div className="jrn-weekly-tile tone-lavender">
          <div>Time Realization</div>
          <div className="jrn-weekly-tile-val">{timeSummaryText}</div>
        </div>
      </div>

      {weekly.time_block_insights && weekly.time_block_insights.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {weekly.time_block_insights.map((tb) => (
            <span key={tb.time_block} className="jrn-badge-lavender">
              {tb.time_block}: {tb.execution_score}% ({tb.completed_count}/{tb.eligible_count})
            </span>
          ))}
        </div>
      )}

      <div className="jrn-report-section-box" style={{ background: '#FFFDF6' }}>
        <h4>Pattern Insights</h4>
        <ul>
          {weekly.pattern_insights.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};

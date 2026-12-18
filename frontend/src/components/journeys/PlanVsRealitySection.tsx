import React from 'react';
import { Check, ClipboardList } from 'lucide-react';
import type { JourneyDayResponse } from '../../types/journey';
import {
  formatMinutesCompact,
  formatTimeRealizationLabel,
  getCategoryTone,
} from '../../utils/journeyHelpers';

interface PlanVsRealitySectionProps {
  day: JourneyDayResponse | null;
}

export const PlanVsRealitySection: React.FC<PlanVsRealitySectionProps> = ({ day }) => {
  if (!day) return null;

  const timeRealizationText = formatTimeRealizationLabel(
    day.time_realization_pct,
    day.actual_minutes_logged,
    day.planned_minutes_for_logged,
    day.timed_commitments_logged,
    day.timed_commitments_planned,
  );

  const keyTargets = day.commitments
    .filter((c) => c.planned_target_value !== null && c.planned_unit)
    .slice(0, 3)
    .map((c) => `${c.planned_target_value} ${c.planned_unit}`)
    .join(' • ');

  return (
    <section id="section-comparison" className="jrn-card" aria-label="Plan vs Reality Comparison">
      <div className="jrn-card-header">
        <div>
          <span className="jrn-eyebrow">INTENTION VS EXECUTION</span>
          <h2 className="jrn-section-title">Plan vs Reality Comparison</h2>
        </div>

        <div className="jrn-realization-pill">
          {timeRealizationText}
        </div>
      </div>

      {!day.materialized ? (
        <div className="jrn-state-box">
          <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570' }}>
            {day.day_state === 'no_record'
              ? 'No materialized plan exists for this date, so Plan vs Reality comparison has no record.'
              : 'Plan vs Reality comparison will appear once commitments for this day are materialized.'}
          </p>
        </div>
      ) : (
        <>
          <div className="jrn-pvr-grid">
            {/* MY PLAN */}
            <div className="jrn-blueprint-card is-plan">
              <div className="jrn-blueprint-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <span className="jrn-icon-badge tone-lavender" aria-hidden="true">
                    <ClipboardList size={16} />
                  </span>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#5B21B6' }}>MY PLAN</div>
                    <div style={{ fontSize: 12, color: '#6E6780' }}>
                      Snapshotted commitments for {day.target_date}
                    </div>
                  </div>
                </div>
                <span className="jrn-badge-lavender">Daily Blueprint</span>
              </div>

              <div className="jrn-blueprint-tiles">
                <div className="jrn-mini-tile">
                  <div className="jrn-mini-tile-label">Planned Time</div>
                  <div className="jrn-mini-tile-val">
                    {day.planned_minutes_total > 0
                      ? formatMinutesCompact(day.planned_minutes_total)
                      : 'Untimed'}
                  </div>
                </div>
                <div className="jrn-mini-tile">
                  <div className="jrn-mini-tile-label">Commitments</div>
                  <div className="jrn-mini-tile-val">{day.counts.planned} items</div>
                </div>
                <div className="jrn-mini-tile">
                  <div className="jrn-mini-tile-label">Key Targets</div>
                  <div className="jrn-mini-tile-val" style={{ fontSize: 13 }}>
                    {keyTargets || `${day.counts.eligible} active`}
                  </div>
                </div>
              </div>
            </div>

            {/* MY REALITY */}
            <div className="jrn-blueprint-card is-reality">
              <div className="jrn-blueprint-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <span className="jrn-icon-badge tone-mint" aria-hidden="true">
                    <Check size={16} />
                  </span>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#166534' }}>MY REALITY</div>
                    <div style={{ fontSize: 12, color: '#4D6B5A' }}>
                      Verified execution from persisted logs
                    </div>
                  </div>
                </div>
                <span className="jrn-status-pill is-completed">Verified Execution</span>
              </div>

              <div className="jrn-blueprint-tiles">
                <div className="jrn-mini-tile">
                  <div className="jrn-mini-tile-label">Actual Time</div>
                  <div
                    className="jrn-mini-tile-val"
                    style={{
                      color: day.actual_minutes_logged !== null ? '#15803D' : '#6E6780',
                      fontSize: day.actual_minutes_logged !== null ? 17 : 13,
                    }}
                  >
                    {formatMinutesCompact(day.actual_minutes_logged)}
                  </div>
                </div>
                <div className="jrn-mini-tile">
                  <div className="jrn-mini-tile-label">Completed</div>
                  <div className="jrn-mini-tile-val">
                    {day.counts.completed} / {day.counts.eligible}
                  </div>
                </div>
                <div className="jrn-mini-tile">
                  <div className="jrn-mini-tile-label">Missed / Partial / Skip</div>
                  <div className="jrn-mini-tile-val" style={{ fontSize: 13, color: '#9A3412' }}>
                    {day.counts.missed} Missed · {day.counts.partial} Part
                    {day.counts.skipped > 0 ? ` · ${day.counts.skipped} Skip` : ''}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Lower 2 Columns: Category Comparison + Reality Engine Observation */}
          <div className="jrn-pvr-lower">
            <div className="jrn-subcard">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 750 }}>
                  Planned vs Actual by Life Category
                </h3>
                <span style={{ fontSize: 11.5, color: '#6E6780' }}>
                  Planned track · Actual bar
                </span>
              </div>

              {day.category_comparison.length === 0 ? (
                <p style={{ margin: '14px 0 0', fontSize: 13, color: '#6E6780' }}>
                  No eligible commitments in categories yet.
                </p>
              ) : (
                <div className="jrn-cat-bars">
                  {day.category_comparison.map((cat) => {
                    const catTone = getCategoryTone(cat.category);
                    const pct = cat.execution_score ?? 0;
                    const rightLabel =
                      cat.timed_commitments_logged > 0 && cat.actual_minutes_logged !== null
                        ? `${formatMinutesCompact(cat.actual_minutes_logged)} / ${formatMinutesCompact(cat.planned_minutes_for_logged)}`
                        : `${cat.completed_count} of ${cat.eligible_count} completed`;

                    return (
                      <div key={cat.category} className="jrn-cat-bar-row">
                        <div className="jrn-cat-bar-top">
                          <strong>{cat.category}</strong>
                          <span>
                            <strong>{cat.execution_score ?? 0}%</strong> ({rightLabel})
                          </span>
                        </div>
                        <div className="jrn-dual-track">
                          <div className="jrn-dual-plan" />
                          <div className="jrn-dual-actual-wrap">
                            <div
                              className={`jrn-dual-actual-fill ${catTone}`}
                              style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="jrn-subcard is-observation">
              <span className="jrn-risk-tag" style={{ background: '#FEF3C7', color: '#92400E' }}>
                Reality Engine Observation
              </span>

              {day.observations.length === 0 ? (
                <p style={{ margin: '12px 0 0', fontSize: 13, color: '#6E6780' }}>
                  Log execution results or actual durations to surface factual day observations.
                </p>
              ) : (
                <div className="jrn-obs-list">
                  {day.observations.map((obs, idx) => (
                    <div key={idx} className="jrn-obs-item">
                      {obs}
                    </div>
                  ))}
                </div>
              )}

              <div
                style={{
                  marginTop: 12,
                  fontSize: 11.5,
                  color: '#78716C',
                  display: 'flex',
                  justifyContent: 'space-between',
                }}
              >
                <span>Tone: Objective &amp; non-judgmental</span>
                <span>{day.observations.length} observation(s)</span>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
};

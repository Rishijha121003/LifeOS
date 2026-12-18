import React from 'react';
import { Edit3, Sparkles } from 'lucide-react';
import type { JourneyDayResponse } from '../../types/journey';

interface DailyRealityReportSectionProps {
  day: JourneyDayResponse | null;
  onEditNote: () => void;
}

export const DailyRealityReportSection: React.FC<DailyRealityReportSectionProps> = ({
  day,
  onEditNote,
}) => {
  if (!day) return null;

  const winText =
    day.report_summary.biggest_win ||
    day.report_summary.derived_biggest_win ||
    null;

  return (
    <section id="section-report" className="jrn-card" aria-label="Daily Reality Report">
      <div className="jrn-card-header">
        <div>
          <span className="jrn-eyebrow">PERSONAL EXECUTION LOG</span>
          <h2 className="jrn-section-title">
            {day.active_day_number
              ? `Day ${day.active_day_number} — Daily Reality Report`
              : `${day.target_date} — Daily Reality Report`}
          </h2>
        </div>

        <div
          style={{
            background: '#F5F3FF',
            border: '1px solid #DDD6FE',
            borderRadius: 12,
            padding: '7px 14px',
            textAlign: 'right',
          }}
        >
          <div style={{ fontSize: 11, color: '#EA580C', fontWeight: 700 }}>Execution Score</div>
          <div style={{ fontSize: 20, fontWeight: 850, color: '#5B21B6' }}>
            {day.execution_score !== null ? `${day.execution_score}%` : '—'}
          </div>
        </div>
      </div>

      {!day.materialized ? (
        <div className="jrn-state-box">
          <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570' }}>
            {day.day_state === 'no_record'
              ? 'No Record — no daily plan was captured for this date.'
              : day.day_state === 'paused'
                ? 'Paused day — excluded from execution averages.'
                : 'Daily Reality Report populates automatically once today has commitments.'}
          </p>
        </div>
      ) : (
        <>
          <div className="jrn-win-box">
            <Sparkles size={18} color="#15803D" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#15803D', letterSpacing: '0.06em' }}>
                BIGGEST WIN
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#141416', marginTop: 2 }}>
                {winText || 'Complete any commitment or add an optional win note.'}
              </div>
            </div>
          </div>

          <div className="jrn-report-section-box">
            <h4>What went well</h4>
            {day.report_summary.what_went_well.length === 0 ? (
              <p style={{ margin: 0, fontSize: 12.5, color: '#6E6780' }}>
                No completed commitments recorded for this day yet.
              </p>
            ) : (
              <ul>
                {day.report_summary.what_went_well.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>

          <div className="jrn-report-section-box">
            <h4>What remained incomplete</h4>
            {day.report_summary.what_remained_incomplete.length === 0 ? (
              <p style={{ margin: 0, fontSize: 12.5, color: '#15803D' }}>
                Nothing left missed, partial, or skipped.
              </p>
            ) : (
              <ul>
                {day.report_summary.what_remained_incomplete.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>

          {day.report_summary.rescheduled_items.length > 0 && (
            <div className="jrn-report-section-box">
              <h4>Rescheduled (excluded from missed)</h4>
              <ul>
                {day.report_summary.rescheduled_items.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          )}

          {day.report_summary.quick_note && (
            <div className="jrn-report-section-box">
              <h4>Note</h4>
              <p style={{ margin: 0, fontSize: 12.5, color: '#4D4663' }}>
                {day.report_summary.quick_note}
              </p>
            </div>
          )}

          <div className="jrn-report-footer">
            <span>
              {day.day_plan_status === 'finalized' ? 'Finalized record' : 'Open live record'} ·{' '}
              {day.target_date}
            </span>
            <button type="button" className="jrn-btn-secondary" onClick={onEditNote}>
              <Edit3 size={13} aria-hidden="true" />
              <span>Edit Day Note</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
};

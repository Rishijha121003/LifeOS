import React, { useMemo, useState } from 'react';
import type { TrackerActivityDay, TrackerActivityResponse } from '../../types/tracker';
import {
  buildTrackerGridColumns,
  formatTrackerAmount,
  getTrackerCellStyle,
} from '../../utils/trackerGridHelpers';
import { formatShortDate } from '../../utils/date';

interface TrackerContributionGridProps {
  activity: TrackerActivityResponse | null;
  loading: boolean;
  rangeDays: number;
  onChangeRangeDays: (days: number) => void;
  selectedDate: string;
  onSelectDate: (dateIso: string) => void;
}

const RANGE_OPTIONS = [
  { days: 90, label: '90d' },
  { days: 180, label: '180d' },
  { days: 365, label: '1y' },
];

export const TrackerContributionGrid: React.FC<TrackerContributionGridProps> = ({
  activity,
  loading,
  rangeDays,
  onChangeRangeDays,
  selectedDate,
  onSelectDate,
}) => {
  const [hoveredDay, setHoveredDay] = useState<TrackerActivityDay | null>(null);

  const columns = useMemo(
    () => (activity ? buildTrackerGridColumns(activity.days) : []),
    [activity],
  );

  const color = activity?.color || '#7C3AED';
  const unit = activity?.unit || '';

  return (
    <section
      className="cc-tracker-grid-card"
      aria-label={`${activity?.tracker_name || 'Tracker'} contribution grid`}
    >
      <div className="cc-tracker-grid-head">
        <div className="cc-tracker-grid-meta">
          {activity ? (
            <>
              <strong style={{ color: '#1F192E' }}>{activity.active_days}</strong> active days ·{' '}
              <strong style={{ color: '#1F192E' }}>
                {formatTrackerAmount(activity.total_value, unit)}
              </strong>{' '}
              in {rangeDays}d
            </>
          ) : (
            <span>Loading contribution history…</span>
          )}
        </div>

        <div className="cc-tracker-grid-ranges" role="group" aria-label="Activity range">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.days}
              type="button"
              className={`cc-tracker-grid-range-btn ${rangeDays === opt.days ? 'active' : ''}`}
              onClick={() => onChangeRangeDays(opt.days)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading && !activity ? (
        <div style={{ fontSize: 12, color: '#7D748E', padding: '14px 0' }}>
          Building activity grid…
        </div>
      ) : columns.length === 0 ? (
        <div style={{ fontSize: 12, color: '#7D748E', padding: '10px 0' }}>
          No activity history available yet.
        </div>
      ) : (
        <div className="cc-tracker-grid-scroll">
          <div className="cc-tracker-grid-layout">
            <div className="cc-tracker-grid-weekdays" aria-hidden="true">
              <span />
              <span>Mon</span>
              <span />
              <span>Wed</span>
              <span />
              <span>Fri</span>
              <span />
              <span />
            </div>

            <div className="cc-tracker-grid-weeks" role="grid" aria-label="Daily activity grid">
              {columns.map((col) => (
                <div key={col.weekStartIso} className="cc-tracker-grid-col" role="row">
                  <span className="cc-tracker-grid-month">{col.monthLabel ?? ''}</span>
                  {col.days.map((day, idx) => {
                    if (!day) {
                      return (
                        <span
                          key={`${col.weekStartIso}-empty-${idx}`}
                          className="cc-tracker-grid-cell-spacer"
                          aria-hidden="true"
                        />
                      );
                    }
                    const isSelected = day.date === selectedDate;
                    const label = `${formatShortDate(day.date)}: ${
                      day.total > 0
                        ? formatTrackerAmount(day.total, unit)
                        : `0 ${unit}`
                    }`;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        role="gridcell"
                        className={`cc-tracker-grid-cell ${isSelected ? 'is-selected' : ''}`}
                        style={getTrackerCellStyle(day.intensity_level, color)}
                        title={label}
                        aria-label={label}
                        aria-pressed={isSelected}
                        onMouseEnter={() => setHoveredDay(day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onFocus={() => setHoveredDay(day)}
                        onClick={() => onSelectDate(day.date)}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="cc-tracker-grid-foot">
        <span>
          {hoveredDay ? (
            <>
              <strong>{formatShortDate(hoveredDay.date)}</strong>:{' '}
              {hoveredDay.total > 0
                ? `${formatTrackerAmount(hoveredDay.total, unit)} (${hoveredDay.log_count} ${
                    hoveredDay.log_count === 1 ? 'entry' : 'entries'
                  })`
                : `No activity logged`}
            </>
          ) : (
            <span>Click any day square to log for that date</span>
          )}
        </span>

        <div className="cc-tracker-grid-legend" aria-label="Activity intensity legend">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <span
              key={lvl}
              className="cc-tracker-grid-legend-dot"
              style={getTrackerCellStyle(lvl, color)}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </section>
  );
};

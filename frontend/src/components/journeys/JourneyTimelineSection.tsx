import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { JourneyTimelineResponse, TimelineDayNode } from '../../types/journey';
import { formatMinutesCompact, getDayStateBadge } from '../../utils/journeyHelpers';

interface JourneyTimelineSectionProps {
  journeyTitle: string;
  timeline: JourneyTimelineResponse | null;
  selectedDate: string | null;
  onSelectDate: (isoDate: string) => void;
  onPaginateWindow: (newAnchorDate: string) => void;
}

function getNodeVisualTone(node: TimelineDayNode): string {
  if (node.day_state === 'paused' || node.day_state === 'no_record') {
    return 'tone-no-record';
  }
  if (node.day_state === 'upcoming' || node.day_state === 'unmaterialized_today') {
    return 'tone-upcoming';
  }
  if (node.execution_score !== null) {
    if (node.execution_score >= 80) return 'tone-completed';
    if (node.execution_score >= 40) return 'tone-partial';
    return 'tone-missed';
  }
  return 'tone-no-record';
}

export const JourneyTimelineSection: React.FC<JourneyTimelineSectionProps> = ({
  journeyTitle,
  timeline,
  selectedDate,
  onSelectDate,
  onPaginateWindow,
}) => {
  if (!timeline) return null;

  const selectedNode =
    timeline.nodes.find((n) => n.date === selectedDate) ??
    timeline.nodes.find((n) => n.is_today) ??
    timeline.nodes[timeline.nodes.length - 1] ??
    null;

  const shiftAnchor = (daysDelta: number) => {
    const [y, m, d] = timeline.anchor_date.split('-').map(Number);
    const shifted = new Date(Date.UTC(y, m - 1, d + daysDelta)).toISOString().slice(0, 10);
    onPaginateWindow(shifted);
  };

  return (
    <section id="section-timeline" className="jrn-card" aria-label="Journey Timeline">
      <div className="jrn-card-header">
        <div>
          <span className="jrn-eyebrow">CONTINUITY &amp; HISTORICAL CONTEXT</span>
          <h2 className="jrn-section-title">{journeyTitle} Timeline</h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="jrn-legend-list" style={{ fontSize: 11.5, color: '#5C5570' }}>
            <span>● Completed</span>
            <span>● Partial</span>
            <span>● Missed</span>
            <span>● No Record</span>
            <span>● Today</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="jrn-btn-secondary"
              disabled={!timeline.has_earlier}
              onClick={() => shiftAnchor(-7)}
              aria-label="Earlier timeline days"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span>Earlier</span>
            </button>
            <button
              type="button"
              className="jrn-btn-secondary"
              disabled={!timeline.has_later}
              onClick={() => shiftAnchor(7)}
              aria-label="Later timeline days"
            >
              <span>Later</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="jrn-timeline-strip">
        {timeline.nodes.map((node) => {
          const isSelected = node.date === selectedDate;
          const toneClass = getNodeVisualTone(node);
          const badge = getDayStateBadge(node.day_state);

          return (
            <button
              key={node.date}
              type="button"
              className={`jrn-day-node ${toneClass} ${isSelected ? 'is-selected' : ''}`}
              onClick={() => onSelectDate(node.date)}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  gap: 6,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 750, color: '#141416' }}>
                  {node.active_day_number ? `Day ${node.active_day_number}` : node.date}
                </span>
                <span className={`jrn-outcome-badge tone-${badge.tone}`} style={{ fontSize: 10.5 }}>
                  {node.is_today
                    ? 'Today'
                    : node.day_state === 'scored' && node.execution_score !== null
                      ? node.execution_score >= 80
                        ? 'Completed'
                        : node.execution_score >= 40
                          ? 'Partial'
                          : 'Missed'
                      : badge.label}
                </span>
              </div>

              <div className="jrn-node-score">
                {node.execution_score !== null
                  ? `${node.execution_score}%`
                  : node.day_state === 'upcoming'
                    ? `${node.planned_count} Planned`
                    : badge.label}
              </div>

              <div className="jrn-node-meta">
                {node.planned_count > 0 && node.day_state !== 'upcoming' ? (
                  <>
                    <div>
                      {node.completed_count}/{node.planned_count} done
                      {node.actual_minutes_logged !== null
                        ? ` · ${formatMinutesCompact(node.actual_minutes_logged)}`
                        : ''}
                    </div>
                    {node.highlight_text && (
                      <div
                        style={{
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {node.highlight_text}
                      </div>
                    )}
                  </>
                ) : (
                  <div>{node.date}</div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {selectedNode && (
        <div className="jrn-timeline-footer-bar">
          <div>
            <span className="jrn-badge-lavender" style={{ marginRight: 8 }}>
              Viewing {selectedNode.active_day_number ? `Day ${selectedNode.active_day_number}` : ''} (
              {selectedNode.date}
              {selectedNode.is_today ? ' · Today' : ''})
            </span>
            <span>
              {selectedNode.planned_count > 0
                ? `${selectedNode.planned_count} planned · ${selectedNode.completed_count} completed, ${selectedNode.partial_count} partial, ${selectedNode.missed_count} missed${
                    selectedNode.rescheduled_count > 0
                      ? `, ${selectedNode.rescheduled_count} rescheduled`
                      : ''
                  }`
                : getDayStateBadge(selectedNode.day_state).label}
            </span>
          </div>
          <span style={{ color: '#6E6780', fontSize: 12 }}>
            Click any day node to inspect its immutable snapshot
          </span>
        </div>
      )}
    </section>
  );
};

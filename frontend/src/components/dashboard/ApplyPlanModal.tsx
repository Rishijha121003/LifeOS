import React from 'react';
import type { TaskRecommendation } from '../../types/planning';
import { ArrowRight, CalendarDays, Clock } from 'lucide-react';
import { FormFooter, LifeOSFormModal } from '../forms';

interface ApplyPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  tasksToMove: TaskRecommendation[];
  targetDate: string;
  isApplying: boolean;
}

export const ApplyPlanModal: React.FC<ApplyPlanModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  tasksToMove,
  targetDate,
  isApplying,
}) => {
  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="event"
      badgeIcon={<CalendarDays size={16} />}
      title="Move Tasks to Tomorrow?"
      subtitle={`Rescheduling ${tasksToMove.length} task${tasksToMove.length === 1 ? '' : 's'} to ${targetDate} to keep today balanced.`}
      disabled={isApplying}
      labelledBy="apply-modal-title"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 9, maxHeight: 280, overflowY: 'auto' }}>
        {tasksToMove.map((task) => (
          <div key={task.id} className="lfm-item-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontSize: 13.5, fontWeight: 700, color: '#141416' }}>{task.title}</span>
              <span className="lfm-pill-choice active" style={{ fontSize: 10.5, padding: '3px 9px' }}>
                {task.priority.toUpperCase()}
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: '#6E667E', marginTop: 4 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Clock size={12} /> {task.estimated_duration_minutes} min
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <ArrowRight size={12} /> Target: {targetDate}
              </span>
            </div>
            <p style={{ margin: '5px 0 0', fontSize: 12, color: '#554C6B' }}>{task.reason}</p>
          </div>
        ))}
      </div>

      <FormFooter
        onCancel={onClose}
        primaryType="button"
        primaryLabel={isApplying ? 'Applying Plan...' : 'Confirm & Apply'}
        onPrimaryClick={onConfirm}
        submitting={isApplying}
      />
    </LifeOSFormModal>
  );
};

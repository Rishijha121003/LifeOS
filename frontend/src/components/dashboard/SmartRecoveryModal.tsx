import React, { useState, useEffect, useMemo } from 'react';
import type { Task } from '../../types/task';
import { addDays, formatDuration, formatShortDate, getTodayLocalDate } from '../../utils/date';
import { AlertTriangle, BookOpen, CalendarClock, CheckCircle2 } from 'lucide-react';
import { FormFooter, LifeOSFormModal } from '../forms';

export type RecoveryChoice =
  | { action: 'keep' }
  | { action: 'tomorrow' }
  | { action: 'date'; targetDate: string }
  | { action: 'skip' };

interface SmartRecoveryModalProps {
  isOpen: boolean;
  tasks: Task[];
  onClose: () => void;
  onApplyRecovery: (choices: Record<number, RecoveryChoice>) => Promise<void>;
  onOpenDailyReview: () => void;
}

export const SmartRecoveryModal: React.FC<SmartRecoveryModalProps> = ({
  isOpen,
  tasks,
  onClose,
  onApplyRecovery,
  onOpenDailyReview,
}) => {
  const todayStr = getTodayLocalDate();
  const tomorrowStr = addDays(todayStr, 1);

  const incompleteTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          !t.completed &&
          !t.skipped &&
          t.due_date &&
          t.due_date <= todayStr,
      ),
    [tasks, todayStr],
  );

  const existingTomorrowTasks = useMemo(
    () => tasks.filter((t) => !t.completed && !t.skipped && t.due_date === tomorrowStr),
    [tasks, tomorrowStr],
  );

  const [choices, setChoices] = useState<Record<number, RecoveryChoice>>({});
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const initial: Record<number, RecoveryChoice> = {};
    for (const t of incompleteTasks) {
      initial[t.id] = { action: 'keep' };
    }
    setChoices(initial);
  }, [isOpen, incompleteTasks]);

  const addedToTomorrow = incompleteTasks.filter(
    (t) => choices[t.id]?.action === 'tomorrow',
  );
  const projectedTomorrowCount = existingTomorrowTasks.length + addedToTomorrow.length;
  const projectedTomorrowMins =
    existingTomorrowTasks.reduce((s, t) => s + (t.estimated_duration_minutes || 30), 0) +
    addedToTomorrow.reduce((s, t) => s + (t.estimated_duration_minutes || 30), 0);
  const isTomorrowHeavy = projectedTomorrowMins > 360 || projectedTomorrowCount > 6;

  const setChoice = (taskId: number, choice: RecoveryChoice) => {
    setChoices((prev) => ({ ...prev, [taskId]: choice }));
  };

  const handleApply = async () => {
    setApplying(true);
    try {
      await onApplyRecovery(choices);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="quick"
      badgeIcon={<CalendarClock size={17} />}
      size="wide"
      title="End-of-Day Recovery"
      subtitle="Reschedule or resolve open tasks cleanly"
      disabled={applying}
      labelledBy="smart-recovery-title"
    >
      <div className="lfm-meta-grid">
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Incomplete Tasks</span>
          <span className="lfm-meta-value">
            {incompleteTasks.length} {incompleteTasks.length === 1 ? 'task' : 'tasks'} remaining
          </span>
        </div>
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Tomorrow Load ({formatShortDate(tomorrowStr)})</span>
          <span className="lfm-meta-value">
            {projectedTomorrowCount} tasks · {formatDuration(projectedTomorrowMins)}
          </span>
        </div>
      </div>

      {isTomorrowHeavy && (
        <div className="lfm-error-banner" style={{ background: '#FFF5E1', borderColor: 'rgba(234, 179, 8, 0.35)', color: '#854D0E' }}>
          <AlertTriangle size={13} style={{ display: 'inline', marginRight: 6 }} />
          <strong>Tomorrow looks heavy:</strong> {projectedTomorrowCount} tasks ({formatDuration(projectedTomorrowMins)}) planned. Consider spreading some out.
        </div>
      )}

      {incompleteTasks.length === 0 ? (
        <div className="lfm-item-card" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CheckCircle2 size={18} style={{ color: '#27AC89' }} />
          <span style={{ fontSize: 13.5, fontWeight: 600, color: '#2B243B' }}>
            No incomplete tasks to recover today. Everything is clear!
          </span>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto' }}>
          {incompleteTasks.map((task) => {
            const current = choices[task.id] || { action: 'keep' };
            const customDateVal =
              current.action === 'date' ? current.targetDate : addDays(tomorrowStr, 1);

            return (
              <div key={task.id} className="lfm-item-card">
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#141416' }}>{task.title}</div>
                <div style={{ fontSize: 11.5, color: '#7D748E', marginTop: 2, marginBottom: 8 }}>
                  {task.original_due_date
                    ? `Originally ${formatShortDate(task.original_due_date)}`
                    : task.due_date
                      ? `Planned ${formatShortDate(task.due_date)}`
                      : ''}
                  {task.rescheduled_count ? ` · Moved ${task.rescheduled_count}x` : ''}
                  {` · ${formatDuration(task.estimated_duration_minutes)}`}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`lfm-pill-choice ${current.action === 'tomorrow' ? 'active' : ''}`}
                    onClick={() => setChoice(task.id, { action: 'tomorrow' })}
                  >
                    Move to tomorrow
                  </button>
                  <button
                    type="button"
                    className={`lfm-pill-choice ${current.action === 'date' ? 'active' : ''}`}
                    onClick={() => setChoice(task.id, { action: 'date', targetDate: customDateVal })}
                  >
                    Choose date
                  </button>
                  <button
                    type="button"
                    className={`lfm-pill-choice is-danger ${current.action === 'skip' ? 'active' : ''}`}
                    onClick={() => setChoice(task.id, { action: 'skip' })}
                  >
                    Skip / cancel
                  </button>
                  <button
                    type="button"
                    className={`lfm-pill-choice ${current.action === 'keep' ? 'active' : ''}`}
                    onClick={() => setChoice(task.id, { action: 'keep' })}
                  >
                    Keep
                  </button>
                </div>

                {current.action === 'date' && (
                  <div style={{ marginTop: 8 }}>
                    <input
                      type="date"
                      className="lfm-input"
                      style={{ maxWidth: 180, padding: '7px 11px' }}
                      value={current.targetDate}
                      onChange={(e) =>
                        e.target.value &&
                        setChoice(task.id, { action: 'date', targetDate: e.target.value })
                      }
                      aria-label={`Choose date for ${task.title}`}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <FormFooter
        onCancel={onClose}
        cancelLabel="Close"
        primaryType="button"
        primaryLabel={incompleteTasks.length > 0 ? (applying ? 'Applying...' : 'Apply Recovery') : undefined}
        onPrimaryClick={handleApply}
        submitting={applying}
        leftSlot={
          <button
            type="button"
            className="lfm-btn-cancel"
            onClick={() => {
              onClose();
              onOpenDailyReview();
            }}
            disabled={applying}
          >
            <BookOpen size={14} /> Daily Review
          </button>
        }
      />
    </LifeOSFormModal>
  );
};

import React, { useEffect, useState } from 'react';
import type { Task } from '../../types/task';
import type { GoalDetail } from '../../types/goal';
import {
  addDays,
  formatDuration,
  formatReadableDate,
  formatShortDate,
  formatTime12h,
  getTodayLocalDate,
} from '../../utils/date';
import {
  CalendarClock,
  CheckCircle2,
  Edit3,
  RotateCcw,
  Slash,
  Target,
  Trash2,
} from 'lucide-react';
import { FormField, FormFooter, LifeOSFormModal } from '../forms';

interface TaskDetailModalProps {
  task: Task | null;
  goal?: GoalDetail;
  onClose: () => void;
  onToggleComplete: (task: Task) => Promise<void>;
  onSkipTask: (task: Task) => Promise<void>;
  onEdit: (task: Task) => void;
  onDelete: (taskId: number) => Promise<void>;
  onReschedule: (task: Task, targetDate: string | null) => Promise<void>;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  goal,
  onClose,
  onToggleComplete,
  onSkipTask,
  onEdit,
  onDelete,
  onReschedule,
}) => {
  const todayStr = getTodayLocalDate();
  const [customDate, setCustomDate] = useState(addDays(todayStr, 1));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (task?.due_date) {
      setCustomDate(addDays(task.due_date, 1));
    } else {
      setCustomDate(addDays(todayStr, 1));
    }
  }, [task, todayStr]);

  if (!task) return null;

  const statusText = task.completed ? 'Completed' : task.skipped ? 'Skipped' : 'Pending';
  const subtitle = `${statusText} · ${task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority${
    task.time_block ? ` · ${task.time_block}` : ''
  }`;

  return (
    <LifeOSFormModal
      isOpen={Boolean(task)}
      onClose={onClose}
      variant="edit-task"
      badgeIcon={<Edit3 size={16} />}
      size="wide"
      title={task.title}
      subtitle={subtitle}
      disabled={busy}
      labelledBy="task-detail-title"
    >
      <div className="lfm-meta-grid">
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Scheduled Date</span>
          <span className="lfm-meta-value">
            {task.due_date ? formatReadableDate(task.due_date) : 'Persistent reminder'}
          </span>
        </div>

        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Time &amp; Duration</span>
          <span className="lfm-meta-value">
            {task.due_time ? formatTime12h(task.due_time) : 'Flexible'} ·{' '}
            {formatDuration(task.estimated_duration_minutes)}
          </span>
        </div>

        {(Boolean(task.rescheduled_count && task.rescheduled_count > 0) || task.original_due_date) && (
          <div className="lfm-meta-card">
            <span className="lfm-meta-label">History</span>
            <span className="lfm-meta-value">
              {task.original_due_date ? `Origin ${formatShortDate(task.original_due_date)}` : ''}
              {task.rescheduled_count ? ` · Moved ${task.rescheduled_count}x` : ''}
            </span>
          </div>
        )}

        {goal && (
          <div className="lfm-meta-card">
            <span className="lfm-meta-label">Linked Tracker</span>
            <span className="lfm-meta-value" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Target size={13} /> {goal.title} ({Math.round(goal.progress_percentage)}%)
            </span>
          </div>
        )}
      </div>

      {task.description && (
        <div className="lfm-item-card" style={{ fontSize: 13.5, color: '#3D344F', lineHeight: 1.5 }}>
          {task.description}
        </div>
      )}

      {!task.completed && !task.skipped && (
        <FormField label="Reschedule">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="lfm-pill-choice"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onReschedule(task, addDays(todayStr, 1));
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
            >
              <CalendarClock size={12} /> Tomorrow
            </button>

            <button
              type="button"
              className="lfm-pill-choice"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onReschedule(task, addDays(todayStr, 7));
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
            >
              Next week
            </button>

            <input
              type="date"
              className="lfm-input"
              style={{ maxWidth: 155, padding: '7px 11px' }}
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              aria-label="Custom reschedule date"
              disabled={busy}
            />

            <button
              type="button"
              className="lfm-pill-choice active"
              disabled={busy}
              onClick={async () => {
                if (!customDate) return;
                setBusy(true);
                try {
                  await onReschedule(task, customDate);
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
            >
              Move
            </button>
          </div>
        </FormField>
      )}

      <FormFooter
        primaryType="button"
        primaryLabel={task.completed || task.skipped ? 'Restore Task' : 'Mark Complete'}
        onPrimaryClick={async () => {
          setBusy(true);
          try {
            await onToggleComplete(task);
            onClose();
          } finally {
            setBusy(false);
          }
        }}
        submitting={busy}
        leftSlot={
          <>
            <button
              type="button"
              className="lfm-btn-soft-danger"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onDelete(task.id);
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Trash2 size={13} /> Delete
            </button>

            {!task.completed && !task.skipped && (
              <>
                <button
                  type="button"
                  className="lfm-btn-cancel"
                  style={{ padding: '8px 13px' }}
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onSkipTask(task);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Slash size={13} /> Skip
                </button>
                <button
                  type="button"
                  className="lfm-btn-cancel"
                  style={{ padding: '8px 14px' }}
                  disabled={busy}
                  onClick={() => {
                    const target = task;
                    onClose();
                    onEdit(target);
                  }}
                >
                  <Edit3 size={13} /> Edit
                </button>
              </>
            )}

            {(task.completed || task.skipped) && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: '#6D657E' }}>
                {task.completed ? <CheckCircle2 size={14} /> : <RotateCcw size={14} />}
                {statusText}
              </span>
            )}
          </>
        }
      />
    </LifeOSFormModal>
  );
};

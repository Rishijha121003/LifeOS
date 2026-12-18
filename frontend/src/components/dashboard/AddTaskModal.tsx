import React, { useState, useEffect } from 'react';
import type { Task, TaskCreatePayload, PriorityLevel, TimeBlock } from '../../types/task';
import type { Goal } from '../../types/goal';
import { fetchGoals } from '../../api/goals';
import { getTodayLocalDate } from '../../utils/date';
import { Calendar, Check, Clock, Edit3, Flag, Target } from 'lucide-react';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface AddTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: TaskCreatePayload, editingTaskId?: number) => Promise<void> | void;
  taskToEdit?: Task | null;
  defaultDueDate?: string;
  goals?: Goal[];
  mode?: 'task' | 'event';
}

export const AddTaskModal: React.FC<AddTaskModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  taskToEdit,
  defaultDueDate,
  goals,
  mode = 'task',
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [timeBlock, setTimeBlock] = useState<TimeBlock | ''>('');
  const [estimatedDuration, setEstimatedDuration] = useState<number>(30);
  const [goalId, setGoalId] = useState<number | null>(null);
  const [availableGoals, setAvailableGoals] = useState<Goal[]>([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (goals) {
      setAvailableGoals(goals.filter((g) => g.status === 'active'));
    } else {
      fetchGoals(undefined, 'active')
        .then((rows) => setAvailableGoals(rows))
        .catch(() => setAvailableGoals([]));
    }
  }, [isOpen, goals]);

  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setDescription(taskToEdit.description || '');
      setPriority(taskToEdit.priority);
      setDueDate(taskToEdit.due_date || defaultDueDate || getTodayLocalDate());
      setDueTime(taskToEdit.due_time ? taskToEdit.due_time.slice(0, 5) : '');
      setTimeBlock(taskToEdit.time_block || '');
      setEstimatedDuration(taskToEdit.estimated_duration_minutes || 30);
      setGoalId(taskToEdit.goal_id || null);
    } else {
      setTitle('');
      setDescription('');
      setPriority('medium');
      setDueDate(defaultDueDate || getTodayLocalDate());
      setDueTime(mode === 'event' ? '10:00' : '');
      setTimeBlock('');
      setEstimatedDuration(mode === 'event' ? 60 : 30);
      setGoalId(null);
    }
    setError('');
  }, [taskToEdit, isOpen, defaultDueDate, mode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(mode === 'event' ? 'Event title is required' : 'Task title is required');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit(
        {
          title: title.trim(),
          description: description.trim() || null,
          priority,
          due_date: dueDate || null,
          due_time: dueTime || null,
          time_block: timeBlock || null,
          estimated_duration_minutes: Number(estimatedDuration) || 30,
          goal_id: goalId,
        },
        taskToEdit?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setSubmitting(false);
    }
  };

  const isEventMode = !taskToEdit && mode === 'event';
  const variant = taskToEdit ? 'edit-task' : isEventMode ? 'event' : 'task';
  const modalTitle = taskToEdit ? 'Edit Task' : isEventMode ? 'Add Event' : 'Create New Task';
  const modalSubtitle = taskToEdit
    ? 'Update your task details'
    : isEventMode
      ? "Plan what's next"
      : 'Add a new task to your day';
  const primaryLabel = submitting
    ? taskToEdit
      ? 'Saving...'
      : isEventMode
        ? 'Scheduling...'
        : 'Creating...'
    : taskToEdit
      ? 'Update Task'
      : isEventMode
        ? 'Add Event'
        : 'Create Task';

  const priorityFlagColor =
    priority === 'high' ? '#EF4444' : priority === 'low' ? '#10B981' : '#F59E0B';

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant={variant}
      badgeIcon={
        taskToEdit ? (
          <Edit3 size={16} />
        ) : isEventMode ? (
          <Calendar size={16} />
        ) : (
          <Check size={17} strokeWidth={2.8} />
        )
      }
      title={modalTitle}
      subtitle={modalSubtitle}
      disabled={submitting}
      labelledBy="lfm-task-modal-title"
    >
      <form onSubmit={handleSubmit} className="lfm-form">
        <FormErrorBanner message={error} />

        <FormField
          label={isEventMode ? 'Event Title' : 'Task Title'}
          htmlFor="task-title"
          required
        >
          <input
            id="task-title"
            type="text"
            className="lfm-input"
            placeholder={isEventMode ? 'e.g. Team Standup' : 'e.g. Complete DSA practice'}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
            disabled={submitting}
            autoFocus
          />
        </FormField>

        <FormField label="Description" htmlFor="task-description" optional>
          <textarea
            id="task-description"
            className="lfm-textarea"
            placeholder={isEventMode ? 'Add event details...' : 'Add more details...'}
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
          />
        </FormField>

        <div className="lfm-row-task-meta">
          <FormField label="Priority" htmlFor="task-priority">
            <div className="lfm-input-with-icon">
              <span className="lfm-prefix-icon" style={{ color: priorityFlagColor }}>
                <Flag size={13} fill={priorityFlagColor} />
              </span>
              <select
                id="task-priority"
                className="lfm-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                disabled={submitting}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </FormField>

          <FormField label="Due Date" htmlFor="task-date">
            <div className="lfm-input-with-icon">
              <span className="lfm-prefix-icon">
                <Calendar size={14} />
              </span>
              <input
                id="task-date"
                type="date"
                className="lfm-input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                disabled={submitting}
              />
            </div>
          </FormField>

          <FormField label="Duration" htmlFor="task-duration">
            <select
              id="task-duration"
              className="lfm-select"
              value={estimatedDuration}
              onChange={(e) => setEstimatedDuration(parseInt(e.target.value, 10))}
              disabled={submitting}
            >
              <option value={15}>15 min</option>
              <option value={30}>30 min</option>
              <option value={45}>45 min</option>
              <option value={60}>1 hour</option>
              <option value={90}>1.5 hours</option>
              <option value={120}>2 hours</option>
            </select>
          </FormField>
        </div>

        <div className="lfm-row-2">
          <FormField label="Time Block" htmlFor="task-block" optional>
            <select
              id="task-block"
              className="lfm-select"
              value={timeBlock}
              onChange={(e) => setTimeBlock(e.target.value as TimeBlock | '')}
              disabled={submitting}
            >
              <option value="">Anytime</option>
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
            </select>
          </FormField>

          <FormField label="Start Time" htmlFor="task-time" optional>
            <div className="lfm-input-with-icon">
              <span className="lfm-prefix-icon">
                <Clock size={14} />
              </span>
              <input
                id="task-time"
                type="time"
                className="lfm-input"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                disabled={submitting}
              />
            </div>
          </FormField>
        </div>

        <FormField label="Link to Goal / Tracker" htmlFor="task-goal" optional>
          <div className="lfm-input-with-icon">
            <span className="lfm-prefix-icon" style={{ color: '#F25C2A' }}>
              <Target size={14} />
            </span>
            <select
              id="task-goal"
              className="lfm-select"
              value={goalId || ''}
              onChange={(e) => {
                const val = e.target.value;
                setGoalId(val ? parseInt(val, 10) : null);
              }}
              disabled={submitting}
            >
              <option value="">Standalone {isEventMode ? 'event' : 'task'}</option>
              {availableGoals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.category}: {g.title}
                </option>
              ))}
            </select>
          </div>
        </FormField>

        <FormFooter
          onCancel={onClose}
          primaryLabel={primaryLabel}
          submitting={submitting}
        />
      </form>
    </LifeOSFormModal>
  );
};

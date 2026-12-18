import React, { useState, useEffect } from 'react';
import type { Habit, HabitCreatePayload, HabitFrequency, HabitPriority } from '../../types/habit';
import { Flame, Star } from 'lucide-react';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface AddHabitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: HabitCreatePayload, editingHabitId?: number) => Promise<void>;
  habitToEdit?: Habit | null;
}

export const AddHabitModal: React.FC<AddHabitModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  habitToEdit,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [frequencyType, setFrequencyType] = useState<HabitFrequency>('daily');
  const [targetDaysPerWeek, setTargetDaysPerWeek] = useState<number>(7);
  const [priority, setPriority] = useState<HabitPriority>('medium');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (habitToEdit) {
      setTitle(habitToEdit.title);
      setDescription(habitToEdit.description || '');
      setFrequencyType(habitToEdit.frequency_type);
      setTargetDaysPerWeek(habitToEdit.target_days_per_week);
      setPriority(habitToEdit.priority);
    } else {
      setTitle('');
      setDescription('');
      setFrequencyType('daily');
      setTargetDaysPerWeek(7);
      setPriority('medium');
    }
    setError(null);
  }, [habitToEdit, isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Habit title is required.');
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      await onSubmit(
        {
          title: title.trim(),
          description: description.trim() || null,
          frequency_type: frequencyType,
          target_days_per_week: targetDaysPerWeek,
          priority,
        },
        habitToEdit ? habitToEdit.id : undefined,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save habit.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="habit"
      badgeIcon={<Flame size={17} />}
      title={habitToEdit ? 'Edit Habit Routine' : 'Create New Habit'}
      subtitle="Build a routine, one day at a time."
      disabled={submitting}
      labelledBy="lfm-habit-modal-title"
    >
      <form onSubmit={handleSubmit} className="lfm-form">
        <FormErrorBanner message={error} />

        <FormField label="Habit Title" htmlFor="habit-title" required>
          <input
            id="habit-title"
            type="text"
            className="lfm-input"
            placeholder="e.g. Daily Exercise"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            disabled={submitting}
            autoFocus
          />
        </FormField>

        <FormField label="Description / Intention" htmlFor="habit-desc" optional>
          <textarea
            id="habit-desc"
            className="lfm-textarea"
            placeholder="Why is this habit important?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            disabled={submitting}
          />
        </FormField>

        <div className="lfm-row-2">
          <FormField label="Frequency" htmlFor="habit-freq">
            <select
              id="habit-freq"
              className="lfm-select"
              value={frequencyType}
              onChange={(e) => {
                const val = e.target.value as HabitFrequency;
                setFrequencyType(val);
                if (val === 'daily') setTargetDaysPerWeek(7);
              }}
              disabled={submitting}
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly Target</option>
            </select>
          </FormField>

          <FormField label="Target Days / Week" htmlFor="habit-target">
            <input
              id="habit-target"
              type="number"
              min={1}
              max={7}
              className="lfm-input"
              value={targetDaysPerWeek}
              onChange={(e) => setTargetDaysPerWeek(parseInt(e.target.value, 10) || 1)}
              disabled={submitting || frequencyType === 'daily'}
            />
          </FormField>
        </div>

        <FormField label="Priority" htmlFor="habit-priority">
          <div className="lfm-input-with-icon">
            <span className="lfm-prefix-icon" style={{ color: '#F59E0B' }}>
              <Star size={14} fill="#F59E0B" />
            </span>
            <select
              id="habit-priority"
              className="lfm-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as HabitPriority)}
              disabled={submitting}
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
            </select>
          </div>
        </FormField>

        <FormFooter
          onCancel={onClose}
          primaryLabel={submitting ? 'Saving...' : habitToEdit ? 'Update Habit' : 'Create Habit'}
          submitting={submitting}
        />
      </form>
    </LifeOSFormModal>
  );
};

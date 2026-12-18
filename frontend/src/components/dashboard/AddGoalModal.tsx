import React, { useState, useEffect } from 'react';
import type { GoalDetail, GoalCreatePayload, GoalStatus } from '../../types/goal';
import { BarChart2, Calendar, Plus, Target, Trash2 } from 'lucide-react';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface AddGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: GoalCreatePayload, editingGoalId?: number) => Promise<void>;
  goalToEdit?: GoalDetail | null;
  mode?: 'goal' | 'tracker';
}

const PRESET_CATEGORIES = [
  'Study / DSA',
  'Coding',
  'Projects',
  'Reading',
  'Career',
  'Health',
  'Personal',
];

export const AddGoalModal: React.FC<AddGoalModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  goalToEdit,
  mode = 'goal',
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categorySelect, setCategorySelect] = useState('Study / DSA');
  const [customCategory, setCustomCategory] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [status, setStatus] = useState<GoalStatus>('active');
  const [initialMilestones, setInitialMilestones] = useState<string[]>([]);
  const [newMilestoneInput, setNewMilestoneInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (goalToEdit) {
      setTitle(goalToEdit.title);
      setDescription(goalToEdit.description || '');
      const existingCat = goalToEdit.category || 'Career';
      if (PRESET_CATEGORIES.includes(existingCat)) {
        setCategorySelect(existingCat);
        setCustomCategory('');
      } else {
        setCategorySelect('Custom');
        setCustomCategory(existingCat);
      }
      setTargetDate(goalToEdit.target_date || '');
      setStatus(goalToEdit.status);
      setInitialMilestones([]);
    } else {
      setTitle('');
      setDescription('');
      setCategorySelect(mode === 'tracker' ? 'Health' : 'Career');
      setCustomCategory('');
      setTargetDate('');
      setStatus('active');
      setInitialMilestones([]);
    }
    setNewMilestoneInput('');
    setError(null);
  }, [goalToEdit, isOpen, mode]);

  const handleAddInitialMilestone = () => {
    if (!newMilestoneInput.trim()) return;
    setInitialMilestones([...initialMilestones, newMilestoneInput.trim()]);
    setNewMilestoneInput('');
  };

  const handleRemoveInitialMilestone = (idx: number) => {
    setInitialMilestones(initialMilestones.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(mode === 'tracker' ? 'Tracker name is required.' : 'Goal title is required.');
      return;
    }

    const finalCategory =
      categorySelect === 'Custom'
        ? customCategory.trim() || 'General'
        : categorySelect;

    setError(null);
    setSubmitting(true);

    try {
      await onSubmit(
        {
          title: title.trim(),
          description: description.trim() || null,
          category: finalCategory,
          target_date: targetDate || null,
          status,
          milestones: initialMilestones.map((m, idx) => ({ title: m, order_index: idx + 1 })),
        },
        goalToEdit ? goalToEdit.id : undefined,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setSubmitting(false);
    }
  };

  const isTracker = mode === 'tracker';
  const modalTitle = goalToEdit
    ? isTracker
      ? 'Edit Tracker'
      : 'Edit Goal'
    : isTracker
      ? 'Add Tracker'
      : 'Create Goal';
  const modalSubtitle = isTracker
    ? 'Track what matters to you'
    : 'Set a goal. Achieve more.';

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant={isTracker ? 'tracker' : 'goal'}
      badgeIcon={isTracker ? <BarChart2 size={16} /> : <Target size={16} />}
      title={modalTitle}
      subtitle={modalSubtitle}
      disabled={submitting}
      labelledBy="lfm-goal-modal-title"
    >
      <form onSubmit={handleSubmit} className="lfm-form">
        <FormErrorBanner message={error} />

        <FormField
          label={isTracker ? 'Tracker Name' : 'Goal Title'}
          htmlFor="goal-title"
          required
        >
          <input
            id="goal-title"
            type="text"
            className="lfm-input"
            placeholder={isTracker ? 'e.g. Water Intake' : 'e.g. Master DSA'}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError(null);
            }}
            disabled={submitting}
            autoFocus
          />
        </FormField>

        <div className="lfm-row-2">
          <FormField label="Target Date" htmlFor="goal-target" optional>
            <div className="lfm-input-with-icon">
              <span className="lfm-prefix-icon">
                <Calendar size={14} />
              </span>
              <input
                id="goal-target"
                type="date"
                className="lfm-input"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                disabled={submitting}
              />
            </div>
          </FormField>

          <FormField label="Category" htmlFor="goal-category">
            <div className="lfm-input-with-icon">
              <span className="lfm-prefix-icon">
                <span className="lfm-dot" style={{ background: '#3B82F6' }} />
              </span>
              <select
                id="goal-category"
                className="lfm-select"
                value={categorySelect}
                onChange={(e) => setCategorySelect(e.target.value)}
                disabled={submitting}
              >
                {PRESET_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="Custom">Custom...</option>
              </select>
            </div>
          </FormField>
        </div>

        {categorySelect === 'Custom' && (
          <FormField label="Custom Category Name" htmlFor="goal-custom-cat">
            <input
              id="goal-custom-cat"
              type="text"
              className="lfm-input"
              placeholder="e.g. Writing, Music, Fitness"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              disabled={submitting}
            />
          </FormField>
        )}

        <FormField label="Description" htmlFor="goal-desc" optional>
          <input
            id="goal-desc"
            type="text"
            className="lfm-input"
            placeholder="Add more details..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={submitting}
          />
        </FormField>

        {goalToEdit && (
          <FormField label="Status" htmlFor="goal-status">
            <select
              id="goal-status"
              className="lfm-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as GoalStatus)}
              disabled={submitting}
            >
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </FormField>
        )}

        {!goalToEdit && (
          <FormField
            label={isTracker ? 'Tracking Milestones' : 'Initial Milestones'}
            optional
          >
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="lfm-input"
                placeholder="Add a key milestone..."
                value={newMilestoneInput}
                onChange={(e) => setNewMilestoneInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddInitialMilestone();
                  }
                }}
                disabled={submitting}
              />
              <button
                type="button"
                className="lfm-btn-cancel"
                onClick={handleAddInitialMilestone}
                disabled={submitting || !newMilestoneInput.trim()}
                style={{ flexShrink: 0 }}
              >
                <Plus size={14} /> Add
              </button>
            </div>

            {initialMilestones.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {initialMilestones.map((m, idx) => (
                  <span key={idx} className="lfm-pill-choice active" style={{ gap: 6 }}>
                    <span>
                      {idx + 1}. {m}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveInitialMilestone(idx)}
                      aria-label={`Remove milestone ${m}`}
                      style={{ color: '#FFFFFF', display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </FormField>
        )}

        <FormFooter
          onCancel={onClose}
          primaryLabel={
            submitting
              ? 'Saving...'
              : goalToEdit
                ? isTracker
                  ? 'Update Tracker'
                  : 'Update Goal'
                : isTracker
                  ? 'Create Tracker'
                  : 'Create Goal'
          }
          submitting={submitting}
        />
      </form>
    </LifeOSFormModal>
  );
};

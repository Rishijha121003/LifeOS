import React, { useEffect, useState } from 'react';
import type { Tracker, TrackerCreatePayload } from '../../types/tracker';
import {
  Activity,
  BarChart2,
  BookOpen,
  Check,
  Clock,
  Droplets,
  Dumbbell,
  Smartphone,
} from 'lucide-react';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface AddTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: TrackerCreatePayload, editingId?: number) => Promise<void>;
  trackerToEdit?: Tracker | null;
}

const UNIT_PRESETS = ['Liters (L)', 'Hours', 'Minutes', 'Pages', 'Steps', 'Count', 'Custom'];
const TRACKER_CATEGORIES = ['Health', 'Study', 'Fitness', 'Growth', 'Mindful', 'Projects'];
const TRACKER_COLORS = ['#3B82F6', '#7C3AED', '#16A34A', '#D97706', '#E14964', '#0EA5E9'];
const TRACKER_ICONS: { id: string; label: string; Icon: React.FC<{ size?: number }> }[] = [
  { id: 'droplets', label: 'Water', Icon: Droplets },
  { id: 'clock', label: 'Focus', Icon: Clock },
  { id: 'dumbbell', label: 'Exercise', Icon: Dumbbell },
  { id: 'book', label: 'Reading', Icon: BookOpen },
  { id: 'smartphone', label: 'Screen', Icon: Smartphone },
  { id: 'activity', label: 'Wellness', Icon: Activity },
];

export const AddTrackerModal: React.FC<AddTrackerModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  trackerToEdit,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Health');
  const [unitPreset, setUnitPreset] = useState('Liters (L)');
  const [customUnit, setCustomUnit] = useState('');
  const [targetValue, setTargetValue] = useState<string>('3');
  const [stepValue, setStepValue] = useState<string>('0.5');
  const [icon, setIcon] = useState('droplets');
  const [color, setColor] = useState('#3B82F6');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (trackerToEdit) {
      setName(trackerToEdit.name);
      setCategory(trackerToEdit.category);
      if (UNIT_PRESETS.includes(trackerToEdit.unit)) {
        setUnitPreset(trackerToEdit.unit);
        setCustomUnit('');
      } else {
        setUnitPreset('Custom');
        setCustomUnit(trackerToEdit.unit);
      }
      setTargetValue(String(trackerToEdit.target_value));
      setStepValue(String(trackerToEdit.step_value));
      setIcon(trackerToEdit.icon || 'droplets');
      setColor(trackerToEdit.color || '#3B82F6');
    } else {
      setName('');
      setCategory('Health');
      setUnitPreset('Liters (L)');
      setCustomUnit('');
      setTargetValue('3');
      setStepValue('0.5');
      setIcon('droplets');
      setColor('#3B82F6');
    }
    setError(null);
  }, [isOpen, trackerToEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Tracker name is required.');
      return;
    }
    const targetNum = parseFloat(targetValue);
    const stepNum = parseFloat(stepValue);
    if (!Number.isFinite(targetNum) || targetNum <= 0) {
      setError('Daily target must be greater than 0.');
      return;
    }
    if (!Number.isFinite(stepNum) || stepNum <= 0) {
      setError('Quick step increment must be greater than 0.');
      return;
    }
    const resolvedUnit = unitPreset === 'Custom' ? customUnit.trim() || 'units' : unitPreset;

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(
        {
          name: name.trim(),
          category,
          unit: resolvedUnit,
          target_value: targetNum,
          step_value: stepNum,
          icon,
          color,
        },
        trackerToEdit?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save tracker.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="tracker"
      badgeIcon={<BarChart2 size={16} />}
      title={trackerToEdit ? 'Edit Tracker' : 'Add Tracker'}
      subtitle="Track what matters to you"
      disabled={submitting}
      labelledBy="lfm-tracker-modal-title"
    >
      <form onSubmit={handleSubmit} className="lfm-form">
        <FormErrorBanner message={error} />

        <FormField label="Tracker Name" htmlFor="tracker-name" required>
          <input
            id="tracker-name"
            type="text"
            className="lfm-input"
            placeholder="e.g. Water Intake"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            disabled={submitting}
            autoFocus
          />
        </FormField>

        <div className="lfm-row-2">
          <FormField label="Unit" htmlFor="tracker-unit">
            <select
              id="tracker-unit"
              className="lfm-select"
              value={unitPreset}
              onChange={(e) => setUnitPreset(e.target.value)}
              disabled={submitting}
            >
              {UNIT_PRESETS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Category" htmlFor="tracker-category">
            <div className="lfm-input-with-icon">
              <span className="lfm-prefix-icon">
                <span className="lfm-dot" style={{ background: color }} />
              </span>
              <select
                id="tracker-category"
                className="lfm-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={submitting}
              >
                {TRACKER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </FormField>
        </div>

        {unitPreset === 'Custom' && (
          <FormField label="Custom Unit" htmlFor="tracker-custom-unit">
            <input
              id="tracker-custom-unit"
              type="text"
              className="lfm-input"
              placeholder="e.g. km, kcal, chapters"
              value={customUnit}
              onChange={(e) => setCustomUnit(e.target.value)}
              disabled={submitting}
            />
          </FormField>
        )}

        <div className="lfm-row-2">
          <FormField label="Daily Target" htmlFor="tracker-target" required>
            <input
              id="tracker-target"
              type="number"
              step="any"
              min="0.1"
              className="lfm-input"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              disabled={submitting}
            />
          </FormField>

          <FormField label="Quick Step (+ / −)" htmlFor="tracker-step">
            <input
              id="tracker-step"
              type="number"
              step="any"
              min="0.1"
              className="lfm-input"
              value={stepValue}
              onChange={(e) => setStepValue(e.target.value)}
              disabled={submitting}
            />
          </FormField>
        </div>

        <div className="lfm-row-2">
          <FormField label="Icon">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {TRACKER_ICONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`lfm-pill-choice ${icon === id ? 'active' : ''}`}
                  style={{ padding: '7px 9px' }}
                  onClick={() => setIcon(id)}
                  title={label}
                  aria-label={label}
                >
                  <Icon size={14} />
                </button>
              ))}
            </div>
          </FormField>

          <FormField label="Accent Color">
            <div className="lfm-color-swatches" style={{ paddingTop: 4 }}>
              {TRACKER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`lfm-swatch ${color === c ? 'active' : ''}`}
                  style={{ backgroundColor: c, color: '#FFFFFF' }}
                  onClick={() => setColor(c)}
                  aria-label={`Select color ${c}`}
                >
                  {color === c && <Check size={12} strokeWidth={3} />}
                </button>
              ))}
            </div>
          </FormField>
        </div>

        <FormFooter
          onCancel={onClose}
          primaryLabel={submitting ? 'Saving...' : trackerToEdit ? 'Update Tracker' : 'Create Tracker'}
          submitting={submitting}
        />
      </form>
    </LifeOSFormModal>
  );
};

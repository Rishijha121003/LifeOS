import React, { useEffect, useState } from 'react';
import { Compass, Plus, Trash2 } from 'lucide-react';
import type { GoalDetail } from '../../types/goal';
import type {
  JourneyCreatePayload,
  JourneyOverviewItem,
  JourneyTemplateCreatePayload,
  JourneyUpdatePayload,
  MetricType,
} from '../../types/journey';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface JourneyFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingJourney: JourneyOverviewItem | null;
  authoritativeToday: string;
  goals: GoalDetail[];
  onCreate: (payload: JourneyCreatePayload) => Promise<void>;
  onUpdate: (journeyId: number, payload: JourneyUpdatePayload) => Promise<void>;
}

const COLORS = [
  { id: 'lavender', label: 'Lavender' },
  { id: 'mint', label: 'Mint' },
  { id: 'rose', label: 'Rose' },
  { id: 'amber', label: 'Amber' },
];

const CATEGORIES = ['Learning', 'Projects', 'Health', 'Personal Growth', 'General'];

export const JourneyFormModal: React.FC<JourneyFormModalProps> = ({
  isOpen,
  onClose,
  editingJourney,
  authoritativeToday,
  goals,
  onCreate,
  onUpdate,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Learning');
  const [color, setColor] = useState('lavender');
  const [startDate, setStartDate] = useState('');
  const [horizonMode, setHorizonMode] = useState<'bounded' | 'open'>('bounded');
  const [targetActiveDays, setTargetActiveDays] = useState('30');
  const [targetEndDate, setTargetEndDate] = useState('');
  const [autoExtendOnPause, setAutoExtendOnPause] = useState(true);
  const [goalId, setGoalId] = useState<string>('');

  // Quick initial commitment builder (create mode)
  const [templates, setTemplates] = useState<JourneyTemplateCreatePayload[]>([]);
  const [tplTitle, setTplTitle] = useState('');
  const [tplCategory, setTplCategory] = useState('Learning');
  const [tplMetric, setTplMetric] = useState<MetricType>('binary');
  const [tplTarget, setTplTarget] = useState('');
  const [tplUnit, setTplUnit] = useState('');
  const [tplDuration, setTplDuration] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingJourney) {
      setTitle(editingJourney.title);
      setDescription(editingJourney.description || '');
      setCategory(editingJourney.category || 'Learning');
      setColor(editingJourney.color || 'lavender');
      setStartDate(editingJourney.start_date);
      const isBounded =
        editingJourney.target_active_days !== null || editingJourney.target_end_date !== null;
      setHorizonMode(isBounded ? 'bounded' : 'open');
      setTargetActiveDays(
        editingJourney.target_active_days ? String(editingJourney.target_active_days) : '',
      );
      setTargetEndDate(editingJourney.target_end_date || '');
      setAutoExtendOnPause(editingJourney.auto_extend_on_pause);
      setGoalId(editingJourney.goal_id ? String(editingJourney.goal_id) : '');
      setTemplates([]);
    } else {
      setTitle('');
      setDescription('');
      setCategory('Learning');
      setColor('lavender');
      setStartDate(authoritativeToday);
      setHorizonMode('bounded');
      setTargetActiveDays('30');
      setTargetEndDate('');
      setAutoExtendOnPause(true);
      setGoalId('');
      setTemplates([]);
    }
    setTplTitle('');
    setTplCategory('Learning');
    setTplMetric('binary');
    setTplTarget('');
    setTplUnit('');
    setTplDuration('');
    setError(null);
  }, [editingJourney, isOpen, authoritativeToday]);

  const handleAddInitialTemplate = () => {
    if (!tplTitle.trim()) return;
    if (tplMetric !== 'binary' && (!tplTarget || Number(tplTarget) <= 0)) {
      setError('Measurable commitment target value must be greater than 0.');
      return;
    }
    if (tplDuration && Number(tplDuration) <= 0) {
      setError('Planned duration must be greater than 0 minutes.');
      return;
    }
    setError(null);
    setTemplates((prev) => [
      ...prev,
      {
        title: tplTitle.trim(),
        category: tplCategory,
        metric_type: tplMetric,
        target_value: tplMetric === 'binary' ? null : Number(tplTarget),
        unit: tplUnit.trim() || null,
        planned_duration_minutes: tplDuration ? Number(tplDuration) : null,
        recurrence_days: '1,2,3,4,5,6,7',
        sort_order: prev.length,
      },
    ]);
    setTplTitle('');
    setTplTarget('');
    setTplUnit('');
    setTplDuration('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Journey title is required.');
      return;
    }

    const parsedDays =
      horizonMode === 'bounded' && targetActiveDays.trim()
        ? Number(targetActiveDays)
        : null;
    if (horizonMode === 'bounded' && parsedDays !== null && (Number.isNaN(parsedDays) || parsedDays < 1)) {
      setError('Target active days must be at least 1.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      if (editingJourney) {
        const payload: JourneyUpdatePayload = {
          title: title.trim(),
          description: description.trim() || null,
          category,
          color,
          auto_extend_on_pause: autoExtendOnPause,
          goal_id: goalId ? Number(goalId) : null,
          clear_target_bounds: horizonMode === 'open',
          target_active_days: horizonMode === 'bounded' ? parsedDays : null,
          target_end_date:
            horizonMode === 'bounded' && targetEndDate.trim() ? targetEndDate.trim() : null,
        };
        await onUpdate(editingJourney.id, payload);
      } else {
        const payload: JourneyCreatePayload = {
          title: title.trim(),
          description: description.trim() || null,
          category,
          color,
          icon: 'compass',
          start_date: startDate || authoritativeToday,
          target_active_days: horizonMode === 'bounded' ? parsedDays : null,
          target_end_date:
            horizonMode === 'bounded' && targetEndDate.trim() ? targetEndDate.trim() : null,
          auto_extend_on_pause: autoExtendOnPause,
          goal_id: goalId ? Number(goalId) : null,
          templates,
        };
        await onCreate(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save journey.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="goal"
      surfaceVariant="notebook"
      badgeIcon={<Compass size={17} />}
      badgeTone="lavender"
      sideTone="lavender"
      size="wide"
      title={editingJourney ? 'Edit Journey' : 'Create New Journey'}
      subtitle={
        editingJourney
          ? 'Adjust future horizon without rewriting historical reality snapshots'
          : 'Define your structured journey horizon and daily commitments'
      }
      disabled={submitting}
    >
      <form className="lfm-form" onSubmit={handleSubmit}>
        <FormErrorBanner message={error} />

        <div className="lfm-row">
          <FormField label="Journey Title" htmlFor="jrn-title" required>
            <input
              id="jrn-title"
              className="lfm-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Developer Journey"
              disabled={submitting}
            />
          </FormField>

          <FormField label="Primary Category" htmlFor="jrn-cat">
            <select
              id="jrn-cat"
              className="lfm-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={submitting}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <FormField label="Description / Intention" htmlFor="jrn-desc" optional>
          <textarea
            id="jrn-desc"
            className="lfm-textarea"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Small commitments. Real progress."
            disabled={submitting}
          />
        </FormField>

        <div className="lfm-row">
          <FormField label="Horizon Mode">
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`jrn-chip-btn ${horizonMode === 'bounded' ? 'is-active' : ''}`}
                onClick={() => setHorizonMode('bounded')}
              >
                Bounded Target
              </button>
              <button
                type="button"
                className={`jrn-chip-btn ${horizonMode === 'open' ? 'is-active' : ''}`}
                onClick={() => setHorizonMode('open')}
              >
                Open-Ended (Ongoing)
              </button>
            </div>
          </FormField>

          <FormField label="Accent Color" htmlFor="jrn-color">
            <select
              id="jrn-color"
              className="lfm-select"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              disabled={submitting}
            >
              {COLORS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        {horizonMode === 'bounded' && (
          <div className="lfm-row">
            <FormField label="Target Active Days" htmlFor="jrn-days">
              <input
                id="jrn-days"
                type="number"
                min="1"
                className="lfm-input"
                value={targetActiveDays}
                onChange={(e) => setTargetActiveDays(e.target.value)}
                placeholder="e.g. 90"
                disabled={submitting}
              />
            </FormField>

            <FormField label="Calendar Deadline" htmlFor="jrn-end-date" optional>
              <input
                id="jrn-end-date"
                type="date"
                className="lfm-input"
                value={targetEndDate}
                onChange={(e) => setTargetEndDate(e.target.value)}
                disabled={submitting}
              />
            </FormField>
          </div>
        )}

        <div className="lfm-row">
          {!editingJourney && (
            <FormField label="Start Date" htmlFor="jrn-start-date">
              <input
                id="jrn-start-date"
                type="date"
                className="lfm-input"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={submitting}
              />
            </FormField>
          )}

          {goals.length > 0 && (
            <FormField label="Link Existing Goal" htmlFor="jrn-goal" optional>
              <select
                id="jrn-goal"
                className="lfm-select"
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                disabled={submitting}
              >
                <option value="">None</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </FormField>
          )}
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#4D4663' }}>
          <input
            type="checkbox"
            checked={autoExtendOnPause}
            onChange={(e) => setAutoExtendOnPause(e.target.checked)}
            disabled={submitting}
          />
          <span>Shift calendar deadline forward when paused (active day target never changes)</span>
        </label>

        {!editingJourney && (
          <div
            style={{
              background: '#F7F7F8',
              borderRadius: 14,
              padding: 12,
              border: '1px solid rgba(114, 96, 152, 0.14)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 750, color: '#141416' }}>
              Initial Daily Commitments (Optional — add more anytime)
            </div>
            <div
              className="jrn-tpl-inline-grid"
              style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr 1fr', gap: 8 }}
            >
              <input
                className="jrn-inline-input"
                placeholder="Commitment title (e.g. DSA Practice)"
                value={tplTitle}
                onChange={(e) => setTplTitle(e.target.value)}
              />
              <select
                className="jrn-inline-input"
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                className="jrn-inline-input"
                value={tplMetric}
                onChange={(e) => setTplMetric(e.target.value as MetricType)}
              >
                <option value="binary">Binary</option>
                <option value="numeric">Numeric</option>
                <option value="duration">Duration</option>
              </select>
            </div>
            <div
              className="jrn-tpl-inline-grid"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: 8 }}
            >
              <input
                type="number"
                min="0"
                step="any"
                className="jrn-inline-input"
                placeholder={tplMetric === 'binary' ? 'Binary (no target)' : 'Target value'}
                disabled={tplMetric === 'binary'}
                value={tplTarget}
                onChange={(e) => setTplTarget(e.target.value)}
              />
              <input
                className="jrn-inline-input"
                placeholder="Unit (e.g. pages)"
                disabled={tplMetric === 'binary'}
                value={tplUnit}
                onChange={(e) => setTplUnit(e.target.value)}
              />
              <input
                type="number"
                min="1"
                className="jrn-inline-input"
                placeholder="Planned mins"
                value={tplDuration}
                onChange={(e) => setTplDuration(e.target.value)}
              />
              <button
                type="button"
                className="jrn-btn-secondary"
                onClick={handleAddInitialTemplate}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>

            {templates.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {templates.map((t, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#FFFFFF',
                      padding: '6px 10px',
                      borderRadius: 9,
                      fontSize: 12.5,
                    }}
                  >
                    <span>
                      <strong>{t.title}</strong> · {t.category}
                      {t.target_value ? ` · ${t.target_value} ${t.unit || ''}` : ''}
                      {t.planned_duration_minutes ? ` · ${t.planned_duration_minutes}m` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTemplates((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${t.title}`}
                    >
                      <Trash2 size={14} color="#DC2626" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <FormFooter
          onCancel={onClose}
          primaryLabel={editingJourney ? 'Save Journey Changes' : 'Create Journey'}
          submitting={submitting}
        />
      </form>
    </LifeOSFormModal>
  );
};

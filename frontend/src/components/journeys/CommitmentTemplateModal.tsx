import React, { useEffect, useState } from 'react';
import { Edit3, ListChecks, Plus, Trash2 } from 'lucide-react';
import type {
  JourneyTemplate,
  JourneyTemplateCreatePayload,
  JourneyTemplateUpdatePayload,
  MetricType,
  PlannedTimeBlock,
} from '../../types/journey';
import { getCategoryTone } from '../../utils/journeyHelpers';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface CommitmentTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  journeyTitle: string;
  templates: JourneyTemplate[];
  onCreateTemplate: (payload: JourneyTemplateCreatePayload) => Promise<void>;
  onUpdateTemplate: (templateId: number, payload: JourneyTemplateUpdatePayload) => Promise<void>;
  onRetireTemplate: (templateId: number) => Promise<void>;
}

const CATEGORIES = ['Learning', 'Projects', 'Health', 'Personal Growth', 'General'];
const WEEKDAYS = [
  { id: '1', label: 'M' },
  { id: '2', label: 'T' },
  { id: '3', label: 'W' },
  { id: '4', label: 'T' },
  { id: '5', label: 'F' },
  { id: '6', label: 'S' },
  { id: '7', label: 'S' },
];

export const CommitmentTemplateModal: React.FC<CommitmentTemplateModalProps> = ({
  isOpen,
  onClose,
  journeyTitle,
  templates,
  onCreateTemplate,
  onUpdateTemplate,
  onRetireTemplate,
}) => {
  const [editingTpl, setEditingTpl] = useState<JourneyTemplate | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Learning');
  const [metricType, setMetricType] = useState<MetricType>('binary');
  const [targetValue, setTargetValue] = useState('');
  const [unit, setUnit] = useState('');
  const [plannedDuration, setPlannedDuration] = useState('');
  const [timeBlock, setTimeBlock] = useState<PlannedTimeBlock | ''>('');
  const [selectedDays, setSelectedDays] = useState<string[]>(['1', '2', '3', '4', '5', '6', '7']);
  const [applyToToday, setApplyToToday] = useState(true);
  const [showRetired, setShowRetired] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const resetForm = (tpl: JourneyTemplate | null = null) => {
    setEditingTpl(tpl);
    if (tpl) {
      setTitle(tpl.title);
      setCategory(tpl.category);
      setMetricType(tpl.metric_type);
      setTargetValue(tpl.target_value !== null ? String(tpl.target_value) : '');
      setUnit(tpl.unit || '');
      setPlannedDuration(
        tpl.planned_duration_minutes !== null ? String(tpl.planned_duration_minutes) : '',
      );
      setTimeBlock(tpl.planned_time_block || '');
      setSelectedDays(tpl.recurrence_days.split(',').filter(Boolean));
      setApplyToToday(false);
    } else {
      setTitle('');
      setCategory('Learning');
      setMetricType('binary');
      setTargetValue('');
      setUnit('');
      setPlannedDuration('');
      setTimeBlock('');
      setSelectedDays(['1', '2', '3', '4', '5', '6', '7']);
      setApplyToToday(true);
    }
    setError(null);
  };

  useEffect(() => {
    if (isOpen) {
      resetForm(null);
    }
  }, [isOpen]);

  const toggleWeekday = (dayId: string) => {
    setSelectedDays((prev) =>
      prev.includes(dayId)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayId)
          : prev
        : [...prev, dayId].sort(),
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Commitment title is required.');
      return;
    }
    if (metricType !== 'binary' && (!targetValue || Number(targetValue) <= 0)) {
      setError('Target value must be greater than 0 for measurable commitments.');
      return;
    }
    if (plannedDuration && Number(plannedDuration) <= 0) {
      setError('Planned duration must be greater than 0 minutes.');
      return;
    }

    const recurrenceCsv = selectedDays.sort().join(',');
    setError(null);
    setSubmitting(true);
    try {
      if (editingTpl) {
        await onUpdateTemplate(editingTpl.id, {
          title: title.trim(),
          category,
          metric_type: metricType,
          target_value: metricType === 'binary' ? null : Number(targetValue),
          unit: metricType === 'binary' ? null : unit.trim() || null,
          planned_duration_minutes: plannedDuration ? Number(plannedDuration) : null,
          clear_planned_duration: !plannedDuration && editingTpl.planned_duration_minutes !== null,
          planned_time_block: timeBlock || null,
          clear_planned_time_block: !timeBlock && editingTpl.planned_time_block !== null,
          recurrence_days: recurrenceCsv,
          apply_to_today: applyToToday,
        });
      } else {
        await onCreateTemplate({
          title: title.trim(),
          category,
          metric_type: metricType,
          target_value: metricType === 'binary' ? null : Number(targetValue),
          unit: metricType === 'binary' ? null : unit.trim() || null,
          planned_duration_minutes: plannedDuration ? Number(plannedDuration) : null,
          planned_time_block: timeBlock || null,
          recurrence_days: recurrenceCsv,
          apply_to_today: applyToToday,
        });
      }
      resetForm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save commitment template.');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleTemplates = templates.filter((t) => (showRetired ? true : t.active));

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="task"
      surfaceVariant="notebook"
      badgeIcon={<ListChecks size={17} />}
      badgeTone="lavender"
      sideTone="lavender"
      size="wide"
      title={`Manage Commitments — ${journeyTitle}`}
      subtitle="Template edits apply to future days only; historical snapshots remain immutable"
      disabled={submitting}
    >
      <div className="lfm-form">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 4,
          }}
        >
          <span style={{ fontSize: 12.5, fontWeight: 700, color: '#4D4663' }}>
            Templates ({templates.filter((t) => t.active).length} active)
          </span>
          <button
            type="button"
            className="jrn-mini-btn"
            onClick={() => setShowRetired((v) => !v)}
          >
            {showRetired ? 'Hide Retired' : 'Show Retired'}
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            maxHeight: 175,
            overflowY: 'auto',
            paddingRight: 2,
          }}
        >
          {visibleTemplates.length === 0 ? (
            <div style={{ fontSize: 12.5, color: '#6E6780', padding: '8px 0' }}>
              No commitment templates yet. Add your first one below.
            </div>
          ) : (
            visibleTemplates.map((tpl) => (
              <div
                key={tpl.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '8px 11px',
                  borderRadius: 11,
                  background: tpl.active ? '#F7F7F8' : '#F3F4F6',
                  border:
                    editingTpl?.id === tpl.id
                      ? '1.5px solid #EA580C'
                      : '1px solid rgba(114,96,152,0.14)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 13 }}>{tpl.title}</strong>
                    <span className={`jrn-cat-pill ${getCategoryTone(tpl.category)}`}>
                      {tpl.category}
                    </span>
                    {!tpl.active && <span className="jrn-cat-pill cat-general">Retired</span>}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#5C5570', marginTop: 2 }}>
                    {tpl.metric_type === 'binary'
                      ? 'Binary'
                      : `${tpl.target_value} ${tpl.unit || tpl.metric_type}`}
                    {tpl.planned_duration_minutes ? ` · ${tpl.planned_duration_minutes}m` : ''}
                    {tpl.planned_time_block ? ` · ${tpl.planned_time_block}` : ''}
                  </div>
                </div>

                {tpl.active && (
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="jrn-mini-btn"
                      onClick={() => resetForm(tpl)}
                    >
                      <Edit3 size={12} aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      className="jrn-mini-btn is-danger"
                      disabled={submitting}
                      onClick={async () => {
                        setSubmitting(true);
                        try {
                          await onRetireTemplate(tpl.id);
                          if (editingTpl?.id === tpl.id) resetForm(null);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Failed to retire template.');
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                      <span>Retire</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            borderTop: '1px solid rgba(114, 96, 152, 0.14)',
            paddingTop: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <FormErrorBanner message={error} />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 13.5 }}>
              {editingTpl ? `Editing: ${editingTpl.title}` : 'Add New Commitment Template'}
            </strong>
            {editingTpl && (
              <button type="button" className="jrn-mini-btn" onClick={() => resetForm(null)}>
                <Plus size={12} />
                <span>Switch to Add New</span>
              </button>
            )}
          </div>

          <div className="lfm-row">
            <FormField label="Commitment Title" htmlFor="tpl-title" required>
              <input
                id="tpl-title"
                className="lfm-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Solve DSA questions"
                disabled={submitting}
              />
            </FormField>

            <FormField label="Life Category" htmlFor="tpl-cat" required>
              <select
                id="tpl-cat"
                className="lfm-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={submitting}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="lfm-row">
            <FormField label="Measurement" htmlFor="tpl-metric">
              <select
                id="tpl-metric"
                className="lfm-select"
                value={metricType}
                onChange={(e) => setMetricType(e.target.value as MetricType)}
                disabled={submitting}
              >
                <option value="binary">Binary (Done / Not Done)</option>
                <option value="numeric">Numeric (e.g. pages, questions, km)</option>
                <option value="duration">Duration Target (minutes)</option>
              </select>
            </FormField>

            <FormField label="Planned Duration (mins)" htmlFor="tpl-dur" optional>
              <input
                id="tpl-dur"
                type="number"
                min="1"
                className="lfm-input"
                value={plannedDuration}
                onChange={(e) => setPlannedDuration(e.target.value)}
                placeholder="e.g. 45"
                disabled={submitting}
              />
            </FormField>
          </div>

          {metricType !== 'binary' && (
            <div className="lfm-row">
              <FormField label="Target Value" htmlFor="tpl-target" required>
                <input
                  id="tpl-target"
                  type="number"
                  min="0"
                  step="any"
                  className="lfm-input"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="e.g. 20"
                  disabled={submitting}
                />
              </FormField>

              <FormField label="Unit" htmlFor="tpl-unit" optional>
                <input
                  id="tpl-unit"
                  className="lfm-input"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g. pages, questions, km"
                  disabled={submitting}
                />
              </FormField>
            </div>
          )}

          <div className="lfm-row">
            <FormField label="Time Block" htmlFor="tpl-block" optional>
              <select
                id="tpl-block"
                className="lfm-select"
                value={timeBlock}
                onChange={(e) => setTimeBlock(e.target.value as PlannedTimeBlock | '')}
                disabled={submitting}
              >
                <option value="">None specified</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="evening">Evening</option>
                <option value="anytime">Anytime</option>
              </select>
            </FormField>

            <FormField label="Scheduled Days">
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', paddingTop: 4 }}>
                {WEEKDAYS.map((wd) => (
                  <button
                    key={wd.id}
                    type="button"
                    className={`jrn-chip-btn ${selectedDays.includes(wd.id) ? 'is-active' : ''}`}
                    onClick={() => toggleWeekday(wd.id)}
                  >
                    {wd.label}
                  </button>
                ))}
              </div>
            </FormField>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#4D4663' }}>
            <input
              type="checkbox"
              checked={applyToToday}
              onChange={(e) => setApplyToToday(e.target.checked)}
              disabled={submitting}
            />
            <span>
              {editingTpl
                ? 'Also update today’s open snapshot (only if still unlogged; past days stay immutable)'
                : 'Also add to today’s open plan if already materialized'}
            </span>
          </label>

          <FormFooter
            onCancel={onClose}
            cancelLabel="Close"
            primaryLabel={editingTpl ? 'Save Template Update' : 'Add Commitment Template'}
            submitting={submitting}
          />
        </form>
      </div>
    </LifeOSFormModal>
  );
};

import React, { useEffect, useState } from 'react';
import { CalendarClock } from 'lucide-react';
import type { DailyCommitmentItem, RescheduleCommitmentPayload } from '../../types/journey';
import { addIsoDays, computeMinRescheduleDate } from '../../utils/journeyHelpers';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface RescheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  commitment: DailyCommitmentItem | null;
  authoritativeToday: string;
  onSubmit: (commitmentId: number, payload: RescheduleCommitmentPayload) => Promise<void>;
}

export const RescheduleModal: React.FC<RescheduleModalProps> = ({
  isOpen,
  onClose,
  commitment,
  authoritativeToday,
  onSubmit,
}) => {
  const [targetDate, setTargetDate] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const minDate = commitment
    ? computeMinRescheduleDate(commitment.plan_date, authoritativeToday)
    : addIsoDays(authoritativeToday, 1);

  useEffect(() => {
    if (!isOpen || !commitment) return;
    setTargetDate(computeMinRescheduleDate(commitment.plan_date, authoritativeToday));
    setReason('');
    setError(null);
  }, [isOpen, commitment, authoritativeToday]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitment) return;
    if (!targetDate || targetDate < minDate) {
      setError(`Choose a date on or after ${minDate}.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(commitment.id, {
        target_date: targetDate,
        reason: reason.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reschedule commitment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="event"
      badgeIcon={<CalendarClock size={17} />}
      badgeTone="lavender"
      sideTone="warm"
      size="compact"
      title="Reschedule Commitment"
      subtitle="Excluded from today's missed count and moved forward cleanly"
      disabled={submitting}
    >
      <form className="lfm-form" onSubmit={handleSubmit}>
        <FormErrorBanner message={error} />
        {commitment && (
          <div
            style={{
              background: '#F7F7F8',
              borderRadius: 12,
              padding: '10px 12px',
              fontSize: 13,
              fontWeight: 650,
            }}
          >
            {commitment.title}
          </div>
        )}

        <FormField label="Move To Date" htmlFor="resch-date" required>
          <input
            id="resch-date"
            type="date"
            min={minDate}
            className="lfm-input"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            disabled={submitting}
          />
          <div className="jrn-preset-chips" style={{ marginTop: 6 }}>
            <button
              type="button"
              className="jrn-chip-btn"
              onClick={() => setTargetDate(minDate)}
            >
              Next Eligible ({minDate})
            </button>
            <button
              type="button"
              className="jrn-chip-btn"
              onClick={() => setTargetDate(addIsoDays(minDate, 1))}
            >
              +1 Day More
            </button>
          </div>
        </FormField>

        <FormField label="Reason" htmlFor="resch-reason" optional>
          <input
            id="resch-reason"
            className="lfm-input"
            maxLength={160}
            placeholder="e.g. Shifted due to heavy release work"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={submitting}
          />
        </FormField>

        <FormFooter
          onCancel={onClose}
          primaryLabel="Reschedule Forward"
          submitting={submitting}
        />
      </form>
    </LifeOSFormModal>
  );
};

import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { DayPlanNoteUpdatePayload } from '../../types/journey';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface DayNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetDate: string;
  initialBiggestWin: string | null;
  initialQuickNote: string | null;
  onSave: (targetDate: string, payload: DayPlanNoteUpdatePayload) => Promise<void>;
}

export const DayNoteModal: React.FC<DayNoteModalProps> = ({
  isOpen,
  onClose,
  targetDate,
  initialBiggestWin,
  initialQuickNote,
  onSave,
}) => {
  const [biggestWin, setBiggestWin] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setBiggestWin(initialBiggestWin || '');
    setQuickNote(initialQuickNote || '');
    setError(null);
  }, [isOpen, initialBiggestWin, initialQuickNote]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onSave(targetDate, {
        biggest_win: biggestWin.trim() || null,
        quick_note: quickNote.trim() || null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update day note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="note"
      surfaceVariant="notebook"
      badgeIcon={<Sparkles size={17} />}
      badgeTone="amber"
      sideTone="warm"
      size="compact"
      title={`Day Note — ${targetDate}`}
      subtitle="Optional reflection summary (never mandatory)"
      disabled={submitting}
    >
      <form className="lfm-form" onSubmit={handleSubmit}>
        <FormErrorBanner message={error} />

        <FormField label="Biggest Win" htmlFor="dn-win" optional>
          <input
            id="dn-win"
            className="lfm-input"
            maxLength={240}
            value={biggestWin}
            onChange={(e) => setBiggestWin(e.target.value)}
            placeholder="e.g. Completed both DSA questions independently"
            disabled={submitting}
          />
        </FormField>

        <FormField label="Reality Note" htmlFor="dn-note" optional>
          <textarea
            id="dn-note"
            className="lfm-textarea"
            rows={3}
            value={quickNote}
            onChange={(e) => setQuickNote(e.target.value)}
            placeholder="What helped or got in the way today?"
            disabled={submitting}
          />
        </FormField>

        <FormFooter onCancel={onClose} primaryLabel="Save Day Note" submitting={submitting} />
      </form>
    </LifeOSFormModal>
  );
};

import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { JourneyOverviewItem } from '../../types/journey';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface PermanentDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  journey: JourneyOverviewItem | null;
  onConfirmDelete: (journeyId: number, confirmTitle: string) => Promise<void>;
}

export const PermanentDeleteModal: React.FC<PermanentDeleteModalProps> = ({
  isOpen,
  onClose,
  journey,
  onConfirmDelete,
}) => {
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmText('');
    setError(null);
  }, [isOpen, journey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!journey) return;
    if (confirmText !== journey.title) {
      setError(`Type "${journey.title}" exactly to confirm permanent deletion.`);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onConfirmDelete(journey.id, confirmText);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to permanently delete journey.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="edit-task"
      badgeIcon={<Trash2 size={17} />}
      badgeTone="rose"
      sideTone="blush"
      size="compact"
      title="Permanently Delete Journey"
      subtitle="This irreversibly deletes the journey and all historical daily plans"
      disabled={submitting}
    >
      <form className="lfm-form" onSubmit={handleSubmit}>
        <FormErrorBanner message={error} />

        {journey && (
          <p style={{ margin: 0, fontSize: 13, color: '#7F1D1D', lineHeight: 1.45 }}>
            Type <strong>{journey.title}</strong> below to permanently delete this archived journey
            and all of its recorded history.
          </p>
        )}

        <FormField label="Confirm Journey Title" htmlFor="perm-del-title" required>
          <input
            id="perm-del-title"
            className="lfm-input"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={journey?.title || ''}
            disabled={submitting}
          />
        </FormField>

        <FormFooter
          onCancel={onClose}
          primaryLabel="Delete Permanently"
          primaryVariant="danger"
          submitting={submitting}
          disabled={!journey || confirmText !== journey.title}
        />
      </form>
    </LifeOSFormModal>
  );
};

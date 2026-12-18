import React, { useState, useEffect } from 'react';
import type { DailyReview, DailyReviewSummary } from '../../types/review';
import { fetchReviewsHistory, submitDailyReview } from '../../api/reviews';
import { formatReadableDate, formatShortDate } from '../../utils/date';
import { BookOpen, CalendarClock, Star } from 'lucide-react';
import { FormErrorBanner, FormField, FormFooter, LifeOSFormModal } from '../forms';

interface DailyReviewModalProps {
  isOpen: boolean;
  reviewDate: string;
  reviewSummary: DailyReviewSummary | null;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
  onOpenRecovery?: () => void;
  showToast: (text: string, type?: 'success' | 'info') => void;
}

export const DailyReviewModal: React.FC<DailyReviewModalProps> = ({
  isOpen,
  reviewDate,
  reviewSummary,
  onClose,
  onSubmitted,
  onOpenRecovery,
  showToast,
}) => {
  const [rating, setRating] = useState<number>(4);
  const [wentWell, setWentWell] = useState<string>('');
  const [didNotGoAsPlanned, setDidNotGoAsPlanned] = useState<string>('');
  const [improveTomorrow, setImproveTomorrow] = useState<string>('');
  const [history, setHistory] = useState<DailyReview[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const existing = reviewSummary?.existing_review;
    setRating(existing?.productivity_rating ?? 4);
    setWentWell(existing?.what_went_well ?? existing?.notes ?? '');
    setDidNotGoAsPlanned(existing?.what_did_not_go_as_planned ?? '');
    setImproveTomorrow(existing?.what_to_improve_tomorrow ?? '');
    setError(null);

    fetchReviewsHistory(5)
      .then((rows) => setHistory(rows))
      .catch(() => setHistory([]));
  }, [isOpen, reviewSummary]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const combinedNotes = [wentWell.trim(), didNotGoAsPlanned.trim(), improveTomorrow.trim()]
        .filter(Boolean)
        .join(' | ');

      await submitDailyReview({
        review_date: reviewDate,
        productivity_rating: rating,
        notes: combinedNotes || null,
        what_went_well: wentWell.trim() || null,
        what_did_not_go_as_planned: didNotGoAsPlanned.trim() || null,
        what_to_improve_tomorrow: improveTomorrow.trim() || null,
      });
      await onSubmitted();
      showToast('Daily review saved');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save daily review');
    } finally {
      setSubmitting(false);
    }
  };

  const incompleteCount = reviewSummary?.actual_incomplete_tasks_count ?? 0;

  return (
    <LifeOSFormModal
      isOpen={isOpen}
      onClose={onClose}
      variant="tracker"
      surfaceVariant="notebook"
      badgeIcon={<BookOpen size={16} />}
      size="wide"
      title="Planning & Daily Review"
      subtitle={formatReadableDate(reviewDate)}
      disabled={submitting}
      labelledBy="daily-review-title"
    >
      {/* 6 Real Persisted Review Metrics */}
      <div className="lfm-meta-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Planned</span>
          <span className="lfm-meta-value">{reviewSummary?.actual_planned_tasks_count ?? 0}</span>
        </div>
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Completed</span>
          <span className="lfm-meta-value">{reviewSummary?.actual_completed_tasks_count ?? 0}</span>
        </div>
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Incomplete</span>
          <span className="lfm-meta-value">{incompleteCount}</span>
        </div>
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Rescheduled</span>
          <span className="lfm-meta-value">{reviewSummary?.actual_rescheduled_tasks_count ?? 0}</span>
        </div>
        <div className="lfm-meta-card">
          <span className="lfm-meta-label">Skipped</span>
          <span className="lfm-meta-value">{reviewSummary?.actual_skipped_tasks_count ?? 0}</span>
        </div>
        <div className="lfm-meta-card" style={{ background: '#EFE6FC' }}>
          <span className="lfm-meta-label" style={{ color: '#EA580C' }}>Completion</span>
          <span className="lfm-meta-value" style={{ color: '#5B21B6' }}>
            {Math.round(reviewSummary?.completion_percentage ?? 0)}%
          </span>
        </div>
      </div>

      {incompleteCount > 0 && onOpenRecovery && (
        <div
          className="lfm-item-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, color: '#463D5B' }}>
            <CalendarClock size={14} /> {incompleteCount} incomplete{' '}
            {incompleteCount === 1 ? 'task' : 'tasks'} remaining today
          </span>
          <button
            type="button"
            className="lfm-pill-choice active"
            onClick={() => {
              onClose();
              onOpenRecovery();
            }}
          >
            Recover tasks
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="lfm-form">
        <FormErrorBanner message={error} />

        <FormField label="How did today feel?">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[1, 2, 3, 4, 5].map((val) => (
              <button
                key={val}
                type="button"
                className={`lfm-pill-choice ${rating === val ? 'active' : ''}`}
                onClick={() => setRating(val)}
              >
                <Star size={12} fill={rating === val ? '#FFFFFF' : 'none'} /> {val}
              </button>
            ))}
          </div>
        </FormField>

        <FormField label="What went well?" htmlFor="review-went-well">
          <textarea
            id="review-went-well"
            className="lfm-textarea"
            rows={2}
            placeholder="Wins, completed blocks, or good momentum..."
            value={wentWell}
            onChange={(e) => setWentWell(e.target.value)}
            disabled={submitting}
          />
        </FormField>

        <div className="lfm-row-2">
          <FormField label="What didn't go as planned?" htmlFor="review-not-planned">
            <textarea
              id="review-not-planned"
              className="lfm-textarea"
              rows={2}
              placeholder="Blockers or interruptions..."
              value={didNotGoAsPlanned}
              onChange={(e) => setDidNotGoAsPlanned(e.target.value)}
              disabled={submitting}
            />
          </FormField>

          <FormField label="Improve tomorrow?" htmlFor="review-improve">
            <textarea
              id="review-improve"
              className="lfm-textarea"
              rows={2}
              placeholder="One adjustment for tomorrow..."
              value={improveTomorrow}
              onChange={(e) => setImproveTomorrow(e.target.value)}
              disabled={submitting}
            />
          </FormField>
        </div>

        <FormFooter
          onCancel={onClose}
          primaryLabel={submitting ? 'Saving...' : 'Save Daily Review'}
          submitting={submitting}
        />
      </form>

      {history.length > 0 && (
        <div className="lfm-field" style={{ marginTop: 4 }}>
          <span className="lfm-label">Recent Reviews</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {history.slice(0, 2).map((item) => (
              <div key={item.id} className="lfm-item-card" style={{ padding: '8px 11px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: '#2B243B' }}>
                  <span>{formatShortDate(item.review_date)}</span>
                  <span style={{ color: '#EA580C' }}>
                    {item.productivity_rating ? `${item.productivity_rating}/5` : '–'} ·{' '}
                    {item.completed_tasks_count}/{item.planned_tasks_count || item.completed_tasks_count} done
                  </span>
                </div>
                {(item.what_went_well || item.notes) && (
                  <p style={{ margin: '3px 0 0', fontSize: 12, color: '#6E667E' }}>
                    {item.what_went_well || item.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </LifeOSFormModal>
  );
};

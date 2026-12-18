import './auth';
import { apiRequest } from './client';
import type { DailyReview, DailyReviewCreatePayload, DailyReviewSummary } from '../types/review';

export const fetchDailyReviewSummary = async (
  targetDate?: string,
  signal?: AbortSignal,
): Promise<DailyReviewSummary> => {
  const params = new URLSearchParams();
  if (targetDate) params.append('target_date', targetDate);
  const query = params.toString() ? `?${params.toString()}` : '';

  return apiRequest<DailyReviewSummary>(`/api/v1/reviews/summary${query}`, {
    signal,
    errorPrefix: 'Failed to fetch daily review summary',
  });
};

export const submitDailyReview = async (
  payload: DailyReviewCreatePayload,
): Promise<DailyReview> =>
  apiRequest<DailyReview>('/api/v1/reviews/', {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to save daily review',
  });

export const fetchReviewsHistory = async (
  limit: number = 14,
  signal?: AbortSignal,
): Promise<DailyReview[]> =>
  apiRequest<DailyReview[]>(`/api/v1/reviews/?limit=${limit}`, {
    signal,
    errorPrefix: 'Failed to fetch reviews history',
  });

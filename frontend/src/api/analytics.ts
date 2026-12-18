import './auth';
import { apiRequest } from './client';
import type { AnalyticsSummary } from '../types/analytics';

export const fetchAnalyticsSummary = async (
  referenceDate?: string,
  signal?: AbortSignal,
): Promise<AnalyticsSummary> => {
  const params = new URLSearchParams();
  if (referenceDate) params.append('reference_date', referenceDate);
  const query = params.toString() ? `?${params.toString()}` : '';

  return apiRequest<AnalyticsSummary>(`/api/v1/analytics/summary${query}`, {
    signal,
    errorPrefix: 'Failed to fetch analytics summary',
  });
};

import './auth';
import { apiRequest } from './client';
import type { ReplanSuggestion, ApplyPlanRequest, ApplyPlanResponse } from '../types/planning';

export const fetchPlanningSuggestion = async (
  targetEndTime?: string,
  currentTime?: string,
  currentDate?: string,
  signal?: AbortSignal,
): Promise<ReplanSuggestion> => {
  const params = new URLSearchParams();
  if (targetEndTime) params.append('target_end_time', targetEndTime);
  if (currentTime) params.append('current_time', currentTime);
  if (currentDate) params.append('current_date', currentDate);
  const query = params.toString() ? `?${params.toString()}` : '';

  return apiRequest<ReplanSuggestion>(`/api/v1/planning/suggest${query}`, {
    signal,
    errorPrefix: 'Failed to fetch planning suggestion',
  });
};

export const applyPlanningPlan = async (
  payload: ApplyPlanRequest,
): Promise<ApplyPlanResponse> =>
  apiRequest<ApplyPlanResponse>('/api/v1/planning/apply', {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to apply replan recommendation',
  });

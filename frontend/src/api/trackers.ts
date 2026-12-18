import './auth';
import { apiRequest } from './client';
import type {
  Tracker,
  TrackerActivityResponse,
  TrackerCreatePayload,
  TrackerLog,
  TrackerLogCreatePayload,
  TrackerUpdatePayload,
} from '../types/tracker';

export const fetchTrackers = async (
  includeArchived: boolean = false,
  referenceDate?: string,
  signal?: AbortSignal,
): Promise<Tracker[]> => {
  const params = new URLSearchParams({ include_archived: String(includeArchived) });
  if (referenceDate) params.set('reference_date', referenceDate);
  return apiRequest<Tracker[]>(`/api/v1/trackers/?${params.toString()}`, {
    signal,
    errorPrefix: 'Failed to load trackers',
  });
};

export const createTracker = async (payload: TrackerCreatePayload): Promise<Tracker> =>
  apiRequest<Tracker>('/api/v1/trackers/', {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to create tracker',
  });

export const updateTracker = async (
  trackerId: number,
  payload: TrackerUpdatePayload,
): Promise<Tracker> =>
  apiRequest<Tracker>(`/api/v1/trackers/${trackerId}`, {
    method: 'PATCH',
    body: payload,
    errorPrefix: 'Failed to update tracker',
  });

export const deleteTracker = async (trackerId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/trackers/${trackerId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete tracker',
  });

export const logTrackerEntry = async (
  trackerId: number,
  payload: TrackerLogCreatePayload,
): Promise<TrackerLog> =>
  apiRequest<TrackerLog>(`/api/v1/trackers/${trackerId}/log`, {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to log tracker value',
  });

export const deleteTrackerEntry = async (logId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/trackers/logs/${logId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete tracker entry',
  });

export const fetchTrackerActivity = async (
  trackerId: number,
  days: number = 180,
  referenceDate?: string,
  signal?: AbortSignal,
): Promise<TrackerActivityResponse> => {
  const params = new URLSearchParams({ days: String(days) });
  if (referenceDate) params.set('reference_date', referenceDate);
  return apiRequest<TrackerActivityResponse>(
    `/api/v1/trackers/${trackerId}/activity?${params.toString()}`,
    {
      signal,
      errorPrefix: 'Failed to load tracker activity',
    },
  );
};

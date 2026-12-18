import './auth';
import { apiRequest } from './client';
import type {
  Habit,
  HabitDetail,
  HabitCreatePayload,
  HabitUpdatePayload,
  HabitLog,
} from '../types/habit';

export const fetchHabits = async (
  includeArchived: boolean = false,
  signal?: AbortSignal,
): Promise<Habit[]> =>
  apiRequest<Habit[]>(`/api/v1/habits/?include_archived=${includeArchived}`, {
    signal,
    errorPrefix: 'Failed to load habits',
  });

export const fetchHabitDetail = async (
  habitId: number,
  signal?: AbortSignal,
): Promise<HabitDetail> =>
  apiRequest<HabitDetail>(`/api/v1/habits/${habitId}`, {
    signal,
    errorPrefix: 'Failed to load habit details',
  });

export const createHabit = async (payload: HabitCreatePayload): Promise<Habit> =>
  apiRequest<Habit>('/api/v1/habits/', {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to create habit',
  });

export const updateHabit = async (
  habitId: number,
  payload: HabitUpdatePayload,
): Promise<Habit> =>
  apiRequest<Habit>(`/api/v1/habits/${habitId}`, {
    method: 'PATCH',
    body: payload,
    errorPrefix: 'Failed to update habit',
  });

export const deleteHabit = async (habitId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/habits/${habitId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete habit',
  });

export const logHabitCompletion = async (
  habitId: number,
  completedDate: string,
): Promise<HabitLog> =>
  apiRequest<HabitLog>(`/api/v1/habits/${habitId}/log`, {
    method: 'POST',
    body: { completed_date: completedDate },
    errorPrefix: 'Failed to log habit completion',
  });

export const unlogHabitCompletion = async (
  habitId: number,
  completedDate: string,
): Promise<void> => {
  const params = new URLSearchParams({ completed_date: completedDate });
  return apiRequest<void>(`/api/v1/habits/${habitId}/log?${params.toString()}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to undo habit completion',
  });
};

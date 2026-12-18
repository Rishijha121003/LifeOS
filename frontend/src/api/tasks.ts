import './auth';
import { apiRequest } from './client';
import type { Task, TaskCreatePayload, TaskUpdatePayload, TaskReorderItem } from '../types/task';

export const fetchTasks = async (
  view?: string,
  priority?: string,
  signal?: AbortSignal,
): Promise<Task[]> => {
  const params = new URLSearchParams();
  if (view) params.append('view', view);
  if (priority) params.append('priority', priority);
  const query = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<Task[]>(`/api/v1/tasks/${query}`, {
    signal,
    errorPrefix: 'Failed to load tasks',
  });
};

export const createTask = async (payload: TaskCreatePayload): Promise<Task> =>
  apiRequest<Task>('/api/v1/tasks/', {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to create task',
  });

export const updateTask = async (taskId: number, payload: TaskUpdatePayload): Promise<Task> =>
  apiRequest<Task>(`/api/v1/tasks/${taskId}`, {
    method: 'PATCH',
    body: payload,
    errorPrefix: 'Failed to update task',
  });

export const completeTask = async (taskId: number): Promise<Task> =>
  apiRequest<Task>(`/api/v1/tasks/${taskId}/complete`, {
    method: 'PATCH',
    errorPrefix: 'Failed to complete task',
  });

export const reopenTask = async (taskId: number): Promise<Task> =>
  apiRequest<Task>(`/api/v1/tasks/${taskId}/reopen`, {
    method: 'PATCH',
    errorPrefix: 'Failed to reopen task',
  });

export const deleteTask = async (taskId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/tasks/${taskId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete task',
  });

export const skipTask = async (taskId: number): Promise<Task> =>
  apiRequest<Task>(`/api/v1/tasks/${taskId}/skip`, {
    method: 'PATCH',
    errorPrefix: 'Failed to skip task',
  });

export const reorderTasks = async (items: TaskReorderItem[]): Promise<Task[]> =>
  apiRequest<Task[]>('/api/v1/tasks/reorder', {
    method: 'PATCH',
    body: { items },
    errorPrefix: 'Failed to reorder tasks',
  });

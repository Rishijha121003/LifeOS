import './auth';
import { apiRequest } from './client';
import type {
  Goal,
  GoalDetail,
  GoalCreatePayload,
  GoalUpdatePayload,
  GoalMilestone,
  GoalMilestoneCreatePayload,
  GoalMilestoneUpdatePayload,
} from '../types/goal';
import type { Task } from '../types/task';

export const fetchGoals = async (
  category?: string,
  statusFilter?: string,
  signal?: AbortSignal,
): Promise<Goal[]> => {
  const params = new URLSearchParams();
  if (category && category !== 'all') params.append('category', category);
  if (statusFilter && statusFilter !== 'all') params.append('status', statusFilter);
  const query = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<Goal[]>(`/api/v1/goals/${query}`, {
    signal,
    errorPrefix: 'Failed to load goals',
  });
};

export const fetchGoalDetail = async (
  goalId: number,
  signal?: AbortSignal,
): Promise<GoalDetail> =>
  apiRequest<GoalDetail>(`/api/v1/goals/${goalId}`, {
    signal,
    errorPrefix: 'Failed to load goal details',
  });

export const createGoal = async (payload: GoalCreatePayload): Promise<Goal> =>
  apiRequest<Goal>('/api/v1/goals/', {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to create goal',
  });

export const updateGoal = async (
  goalId: number,
  payload: GoalUpdatePayload,
): Promise<Goal> =>
  apiRequest<Goal>(`/api/v1/goals/${goalId}`, {
    method: 'PATCH',
    body: payload,
    errorPrefix: 'Failed to update goal',
  });

export const deleteGoal = async (goalId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/goals/${goalId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete goal',
  });

export const createMilestone = async (
  goalId: number,
  payload: GoalMilestoneCreatePayload,
): Promise<GoalMilestone> =>
  apiRequest<GoalMilestone>(`/api/v1/goals/${goalId}/milestones`, {
    method: 'POST',
    body: payload,
    errorPrefix: 'Failed to add milestone',
  });

export const updateMilestone = async (
  milestoneId: number,
  payload: GoalMilestoneUpdatePayload,
): Promise<GoalMilestone> =>
  apiRequest<GoalMilestone>(`/api/v1/goals/milestones/${milestoneId}`, {
    method: 'PATCH',
    body: payload,
    errorPrefix: 'Failed to update milestone',
  });

export const deleteMilestone = async (milestoneId: number): Promise<void> =>
  apiRequest<void>(`/api/v1/goals/milestones/${milestoneId}`, {
    method: 'DELETE',
    errorPrefix: 'Failed to delete milestone',
  });

export const linkTaskToGoal = async (goalId: number, taskId: number): Promise<Task> =>
  apiRequest<Task>(`/api/v1/goals/${goalId}/tasks/${taskId}/link`, {
    method: 'POST',
    errorPrefix: 'Failed to link task',
  });

export const unlinkTaskFromGoal = async (taskId: number): Promise<Task> =>
  apiRequest<Task>(`/api/v1/goals/tasks/${taskId}/unlink`, {
    method: 'POST',
    errorPrefix: 'Failed to unlink task',
  });

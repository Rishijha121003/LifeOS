import { apiRequest } from './client';

export interface FocusSession {
  id: number;
  task_id: number | null;
  title: string;
  duration_minutes: number;
  elapsed_seconds: number;
  status: 'running' | 'paused' | 'completed' | 'cancelled';
  started_at: string;
  ended_at: string | null;
}

export interface ReminderItem {
  id: number;
  linked_task_id: number | null;
  title: string;
  notes: string | null;
  remind_at: string;
  status: 'pending' | 'snoozed' | 'completed' | 'dismissed';
  snoozed_until: string | null;
  completed_at: string | null;
}

export interface HealthRoutine {
  id: number;
  title: string;
  routine_type: 'morning' | 'evening' | 'custom';
  items: string[];
  archived: boolean;
  today_completed_items: string[];
  today_completed: boolean;
}

export interface WorkoutExercise {
  name: string;
  sets?: number | null;
  reps?: string | null;
  notes?: string | null;
}

export interface WorkoutLogItem {
  id: number;
  workout_date: string;
  title: string;
  workout_type: string;
  duration_minutes: number;
  intensity: 'low' | 'medium' | 'high';
  exercises: WorkoutExercise[];
  notes: string | null;
}

export interface HealthCheckin {
  id: number;
  checkin_date: string;
  energy_level: number;
  mood: 'great' | 'good' | 'okay' | 'low' | 'stressed';
  sleep_hours: number | null;
  water_liters: number | null;
  notes: string | null;
}

export interface MoneyAccount {
  id: number;
  name: string;
  account_type: 'cash' | 'bank' | 'upi';
  balance: number;
  currency: string;
}

export interface MoneyTransaction {
  id: number;
  account_id: number;
  tx_type: 'expense' | 'income';
  amount: number;
  category: string;
  description: string | null;
  tx_date: string;
}

export interface MoneyBudget {
  id: number;
  category: string;
  month_key: string;
  limit_amount: number;
  spent_amount: number;
  remaining_amount: number;
}

export interface SavingsGoal {
  id: number;
  title: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  status: string;
}

export interface MealPlanItem {
  id: number;
  meal_date: string;
  meal_slot: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  title: string;
  ingredients: string[];
  notes: string | null;
}

export interface GroceryItem {
  id: number;
  name: string;
  category: string;
  quantity: string | null;
  checked: boolean;
  source_meal_id: number | null;
}

export interface NotebookEntry {
  id: number;
  title: string;
  content: string;
  entry_type: 'note' | 'idea' | 'journal';
  folder: string;
  tags: string[];
  pinned: boolean;
  updated_at: string;
}

export interface VisionBoardItem {
  id: number;
  title: string;
  caption: string | null;
  category: string;
  image_url: string | null;
  accent_color: string;
  target_date: string | null;
}

export interface CaptureDraft {
  kind: 'task' | 'note' | 'habit' | 'expense' | 'event' | 'idea';
  confidence: number;
  summary: string;
  payload: Record<string, unknown>;
}

// Day APIs
export const fetchFocusSessions = () =>
  apiRequest<FocusSession[]>('/api/v1/day/focus-sessions', { requiresAuth: true });
export const startFocusSession = (body: { title: string; task_id?: number | null; duration_minutes: number }) =>
  apiRequest<FocusSession>('/api/v1/day/focus-sessions', { method: 'POST', body, requiresAuth: true });
export const updateFocusSession = (id: number, body: { status?: string; elapsed_seconds?: number }) =>
  apiRequest<FocusSession>(`/api/v1/day/focus-sessions/${id}`, { method: 'PATCH', body, requiresAuth: true });

export const fetchReminders = () =>
  apiRequest<ReminderItem[]>('/api/v1/day/reminders', { requiresAuth: true });
export const createReminder = (body: { title: string; notes?: string; remind_at: string; linked_task_id?: number | null }) =>
  apiRequest<ReminderItem>('/api/v1/day/reminders', { method: 'POST', body, requiresAuth: true });
export const updateReminder = (id: number, body: { status?: string; snoozed_until?: string }) =>
  apiRequest<ReminderItem>(`/api/v1/day/reminders/${id}`, { method: 'PATCH', body, requiresAuth: true });
export const deleteReminder = (id: number) =>
  apiRequest<void>(`/api/v1/day/reminders/${id}`, { method: 'DELETE', requiresAuth: true });

// Health APIs
export const fetchHealthRoutines = () =>
  apiRequest<HealthRoutine[]>('/api/v1/health/routines', { requiresAuth: true });
export const createHealthRoutine = (body: { title: string; routine_type: string; items: string[] }) =>
  apiRequest<HealthRoutine>('/api/v1/health/routines', { method: 'POST', body, requiresAuth: true });
export const logHealthRoutine = (id: number, body: { log_date: string; completed_items: string[]; completed: boolean }) =>
  apiRequest<HealthRoutine>(`/api/v1/health/routines/${id}/log`, { method: 'POST', body, requiresAuth: true });
export const deleteHealthRoutine = (id: number) =>
  apiRequest<void>(`/api/v1/health/routines/${id}`, { method: 'DELETE', requiresAuth: true });

export const fetchWorkouts = () =>
  apiRequest<WorkoutLogItem[]>('/api/v1/health/workouts', { requiresAuth: true });
export const createWorkout = (body: {
  workout_date: string;
  title: string;
  workout_type: string;
  duration_minutes: number;
  intensity: string;
  exercises?: WorkoutExercise[];
  notes?: string;
}) => apiRequest<WorkoutLogItem>('/api/v1/health/workouts', { method: 'POST', body, requiresAuth: true });
export const deleteWorkout = (id: number) =>
  apiRequest<void>(`/api/v1/health/workouts/${id}`, { method: 'DELETE', requiresAuth: true });

export const fetchHealthCheckins = () =>
  apiRequest<HealthCheckin[]>('/api/v1/health/checkins', { requiresAuth: true });
export const upsertHealthCheckin = (body: {
  checkin_date: string;
  energy_level: number;
  mood: string;
  sleep_hours?: number | null;
  water_liters?: number | null;
  notes?: string;
}) => apiRequest<HealthCheckin>('/api/v1/health/checkins', { method: 'PUT', body, requiresAuth: true });

// Home & Money APIs
export const fetchMoneyAccounts = () =>
  apiRequest<MoneyAccount[]>('/api/v1/money/accounts', { requiresAuth: true });
export const createMoneyAccount = (body: { name: string; account_type: string; balance: number; currency?: string }) =>
  apiRequest<MoneyAccount>('/api/v1/money/accounts', { method: 'POST', body, requiresAuth: true });
export const fetchMoneyTransactions = (monthKey?: string) =>
  apiRequest<MoneyTransaction[]>(
    monthKey ? `/api/v1/money/transactions?month_key=${encodeURIComponent(monthKey)}` : '/api/v1/money/transactions',
    { requiresAuth: true },
  );
export const createMoneyTransaction = (body: {
  account_id: number;
  tx_type: 'expense' | 'income';
  amount: number;
  category: string;
  description?: string;
  tx_date: string;
}) => apiRequest<MoneyTransaction>('/api/v1/money/transactions', { method: 'POST', body, requiresAuth: true });
export const deleteMoneyTransaction = (id: number) =>
  apiRequest<void>(`/api/v1/money/transactions/${id}`, { method: 'DELETE', requiresAuth: true });

export const fetchMoneyBudgets = (monthKey?: string) =>
  apiRequest<MoneyBudget[]>(
    monthKey ? `/api/v1/money/budgets?month_key=${encodeURIComponent(monthKey)}` : '/api/v1/money/budgets',
    { requiresAuth: true },
  );
export const upsertMoneyBudget = (body: { category: string; month_key: string; limit_amount: number }) =>
  apiRequest<MoneyBudget>('/api/v1/money/budgets', { method: 'PUT', body, requiresAuth: true });

export const fetchSavingsGoals = () =>
  apiRequest<SavingsGoal[]>('/api/v1/money/savings-goals', { requiresAuth: true });
export const createSavingsGoal = (body: { title: string; target_amount: number; current_amount?: number; target_date?: string | null }) =>
  apiRequest<SavingsGoal>('/api/v1/money/savings-goals', { method: 'POST', body, requiresAuth: true });
export const updateSavingsGoal = (id: number, body: { current_amount?: number; status?: string }) =>
  apiRequest<SavingsGoal>(`/api/v1/money/savings-goals/${id}`, { method: 'PATCH', body, requiresAuth: true });

export const fetchMeals = () => apiRequest<MealPlanItem[]>('/api/v1/money/meals', { requiresAuth: true });
export const createMeal = (body: { meal_date: string; meal_slot: string; title: string; ingredients: string[]; notes?: string }) =>
  apiRequest<MealPlanItem>('/api/v1/money/meals', { method: 'POST', body, requiresAuth: true });
export const compileMealGroceries = (mealId: number) =>
  apiRequest<GroceryItem[]>(`/api/v1/money/meals/${mealId}/compile-groceries`, { method: 'POST', requiresAuth: true });
export const deleteMeal = (id: number) =>
  apiRequest<void>(`/api/v1/money/meals/${id}`, { method: 'DELETE', requiresAuth: true });

export const fetchGroceries = () => apiRequest<GroceryItem[]>('/api/v1/money/groceries', { requiresAuth: true });
export const createGrocery = (body: { name: string; category?: string; quantity?: string }) =>
  apiRequest<GroceryItem>('/api/v1/money/groceries', { method: 'POST', body, requiresAuth: true });
export const updateGrocery = (id: number, body: { checked?: boolean }) =>
  apiRequest<GroceryItem>(`/api/v1/money/groceries/${id}`, { method: 'PATCH', body, requiresAuth: true });
export const deleteGrocery = (id: number) =>
  apiRequest<void>(`/api/v1/money/groceries/${id}`, { method: 'DELETE', requiresAuth: true });

// Notebook & Vision Board APIs
export const fetchNotebookEntries = (params?: { entry_type?: string; search?: string }) => {
  const sp = new URLSearchParams();
  if (params?.entry_type) sp.set('entry_type', params.entry_type);
  if (params?.search) sp.set('search', params.search);
  const qs = sp.toString();
  return apiRequest<NotebookEntry[]>(qs ? `/api/v1/notebook/entries?${qs}` : '/api/v1/notebook/entries', {
    requiresAuth: true,
  });
};
export const createNotebookEntry = (body: { title: string; content: string; entry_type: string; folder?: string; pinned?: boolean }) =>
  apiRequest<NotebookEntry>('/api/v1/notebook/entries', { method: 'POST', body, requiresAuth: true });
export const updateNotebookEntry = (id: number, body: { title?: string; content?: string; pinned?: boolean }) =>
  apiRequest<NotebookEntry>(`/api/v1/notebook/entries/${id}`, { method: 'PATCH', body, requiresAuth: true });
export const deleteNotebookEntry = (id: number) =>
  apiRequest<void>(`/api/v1/notebook/entries/${id}`, { method: 'DELETE', requiresAuth: true });

export const fetchVisionBoard = () =>
  apiRequest<VisionBoardItem[]>('/api/v1/notebook/vision-board', { requiresAuth: true });
export const createVisionItem = (body: { title: string; caption?: string; category?: string; accent_color?: string; target_date?: string | null }) =>
  apiRequest<VisionBoardItem>('/api/v1/notebook/vision-board', { method: 'POST', body, requiresAuth: true });
export const deleteVisionItem = (id: number) =>
  apiRequest<void>(`/api/v1/notebook/vision-board/${id}`, { method: 'DELETE', requiresAuth: true });

// Capture Assistant APIs
export const parseCaptureInput = (text: string) =>
  apiRequest<CaptureDraft>('/api/v1/capture/parse', { method: 'POST', body: { text }, requiresAuth: true });
export const confirmCaptureDraft = (kind: string, payload: Record<string, unknown>) =>
  apiRequest<{ kind: string; created_id: number; message: string }>('/api/v1/capture/confirm', {
    method: 'POST',
    body: { kind, payload },
    requiresAuth: true,
  });

import type { Task } from '../types/task';

export const MAX_TOP_PRIORITIES = 3;
export const TOP_PRIORITIES_STORAGE_KEY = 'lifeos_top_priority_ids_v1';

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function getSafeStorage(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function sanitizeTopPriorityIds(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const clean: number[] = [];
  for (const item of raw) {
    const id = typeof item === 'number' ? item : Number(item);
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      clean.push(id);
      if (clean.length >= MAX_TOP_PRIORITIES) break;
    }
  }
  return clean;
}

export function loadTopPriorityIds(storage?: StorageLike | null): number[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(TOP_PRIORITIES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeTopPriorityIds(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveTopPriorityIds(ids: number[], storage?: StorageLike | null): number[] {
  const clean = sanitizeTopPriorityIds(ids);
  const store = getSafeStorage(storage);
  if (store) {
    try {
      store.setItem(TOP_PRIORITIES_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }
  return clean;
}

export function addTopPriorityId(ids: number[], taskId: number): number[] {
  if (!Number.isInteger(taskId) || taskId <= 0) return ids;
  if (ids.includes(taskId) || ids.length >= MAX_TOP_PRIORITIES) return ids;
  return [...ids, taskId];
}

export function replaceTopPriorityId(ids: number[], slotIndex: number, newTaskId: number): number[] {
  if (!Number.isInteger(newTaskId) || newTaskId <= 0) return ids;
  if (slotIndex < 0 || slotIndex >= MAX_TOP_PRIORITIES) return ids;
  const filtered = ids.filter((id, idx) => idx === slotIndex || id !== newTaskId);
  const next = [...filtered];
  if (slotIndex < next.length) {
    next[slotIndex] = newTaskId;
  } else if (next.length < MAX_TOP_PRIORITIES) {
    next.push(newTaskId);
  }
  return sanitizeTopPriorityIds(next);
}

export function removeTopPriorityId(ids: number[], taskId: number): number[] {
  return ids.filter((id) => id !== taskId);
}

export function reconcileTopPriorityIds(ids: number[], tasks: Task[]): number[] {
  const activeById = new Set(tasks.filter((t) => !t.skipped).map((t) => t.id));
  return sanitizeTopPriorityIds(ids).filter((id) => activeById.has(id));
}

export function resolveTopPrioritySlots(ids: number[], tasks: Task[]): (Task | null)[] {
  const byId = new Map<number, Task>();
  for (const t of tasks) {
    if (!t.skipped) byId.set(t.id, t);
  }
  const resolved: (Task | null)[] = [];
  for (const id of sanitizeTopPriorityIds(ids)) {
    const found = byId.get(id);
    if (found) resolved.push(found);
    if (resolved.length >= MAX_TOP_PRIORITIES) break;
  }
  while (resolved.length < MAX_TOP_PRIORITIES) {
    resolved.push(null);
  }
  return resolved;
}

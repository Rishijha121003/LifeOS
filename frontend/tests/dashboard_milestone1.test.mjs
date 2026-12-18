import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

import {
  addTopPriorityId,
  loadTopPriorityIds,
  reconcileTopPriorityIds,
  removeTopPriorityId,
  replaceTopPriorityId,
  resolveTopPrioritySlots,
  saveTopPriorityIds,
} from '../src/utils/topPriorities.ts';
import { getTodayLocalDate } from '../src/utils/date.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');

function makeTask(overrides = {}) {
  return {
    id: 1,
    title: 'Sample Task',
    description: null,
    due_date: getTodayLocalDate(),
    due_time: null,
    priority: 'medium',
    completed: false,
    skipped: false,
    estimated_duration_minutes: 30,
    rescheduled_from_date: null,
    rescheduled_count: 0,
    original_due_date: null,
    goal_id: null,
    time_block: 'morning',
    plan_order: 0,
    created_at: '2026-12-18T00:00:00Z',
    updated_at: '2026-12-18T00:00:00Z',
    ...overrides,
  };
}

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
  };
}

async function withViteSsrModules(fn) {
  const server = await createServer({
    root: FRONTEND_ROOT,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  });
  try {
    return await fn(server);
  } finally {
    await server.close();
  }
}

describe('Top 3 Priorities Storage & Resolution', () => {
  it('never auto-selects tasks and enforces max 3 unique IDs', () => {
    const storage = createMemoryStorage();
    assert.deepEqual(loadTopPriorityIds(storage), []);

    let ids = [];
    ids = addTopPriorityId(ids, 10);
    ids = addTopPriorityId(ids, 20);
    ids = addTopPriorityId(ids, 20); // duplicate ignored
    ids = addTopPriorityId(ids, 30);
    ids = addTopPriorityId(ids, 40); // 4th ignored
    assert.deepEqual(ids, [10, 20, 30]);

    saveTopPriorityIds(ids, storage);
    assert.deepEqual(loadTopPriorityIds(storage), [10, 20, 30]);
  });

  it('supports replacing, removing, and reconciling deleted/skipped tasks', () => {
    let ids = [1, 2, 3];
    ids = replaceTopPriorityId(ids, 1, 99);
    assert.deepEqual(ids, [1, 99, 3]);

    ids = removeTopPriorityId(ids, 99);
    assert.deepEqual(ids, [1, 3]);

    const tasks = [
      makeTask({ id: 1, title: 'Keep me', completed: true }),
      makeTask({ id: 3, title: 'Skipped me', skipped: true }),
    ];
    assert.deepEqual(reconcileTopPriorityIds(ids, tasks), [1]);

    const slots = resolveTopPrioritySlots([1], tasks);
    assert.equal(slots.length, 3);
    assert.equal(slots[0]?.id, 1);
    assert.equal(slots[1], null);
    assert.equal(slots[2], null);
  });
});

describe('Main Dashboard Milestone 1 View', () => {
  it('renders compact header, overdue section, Top 3 Priorities without Money or legacy widgets', async () => {
    await withViteSsrModules(async (server) => {
      const { DashboardView } = await server.ssrLoadModule('/src/pages/DashboardView.tsx');
      const today = getTodayLocalDate();
      const tasks = [
        makeTask({ id: 101, title: 'Overdue Tax Filing', due_date: '2026-12-01', priority: 'high' }),
        makeTask({ id: 102, title: 'Ship Milestone 1', due_date: today, priority: 'high' }),
      ];

      const html = renderToStaticMarkup(
        React.createElement(DashboardView, {
          userName: 'Rishi',
          tasks,
          loading: false,
          loadError: null,
          topPriorityIds: [102],
          onUpdateTopPriorityIds: () => {},
          onToggleComplete: () => {},
          onSelectTask: () => {},
          onOpenAddTask: () => {},
          onOpenRecovery: () => {},
          onRescheduleTask: async () => {},
          onSkipTask: async () => {},
          onOpenPlanner: () => {},
          onOpenFocusTimer: () => {},
        }),
      );

      assert.match(html, /Rishi/);
      assert.match(html, /Plan My Day/);
      assert.match(html, /1 overdue/);
      assert.match(html, /Carryovers from earlier/);
      assert.match(html, /Overdue Tax Filing/);
      assert.match(html, /Smart Recovery/);
      assert.match(html, /Schedule today/);
      assert.match(html, /Today&#x27;s Focus/);
      assert.match(html, /Ship Milestone 1/);
      assert.match(html, /Priority slot 2 — available/);
      assert.match(html, /Priority slot 3 — available/);
      assert.match(html, /Pomodoro/);
      assert.match(html, /This Week/);
      assert.match(html, /CONTINUE LEARNING/);
      assert.match(html, /Recent Wins/);

      // Removed legacy charts and Money must not appear
      assert.doesNotMatch(html, /Study Rhythm/);
      assert.doesNotMatch(html, /Focus Map/);
      assert.doesNotMatch(html, /Home &amp; Money|Grocery|Budget|Expense/i);
    });
  });

  it('renders positive overdue empty state when no overdue tasks exist', async () => {
    await withViteSsrModules(async (server) => {
      const { DashboardView } = await server.ssrLoadModule('/src/pages/DashboardView.tsx');
      const html = renderToStaticMarkup(
        React.createElement(DashboardView, {
          userName: 'Rishi',
          tasks: [],
          loading: false,
          loadError: null,
          topPriorityIds: [],
          onUpdateTopPriorityIds: () => {},
          onToggleComplete: () => {},
          onSelectTask: () => {},
          onOpenAddTask: () => {},
          onOpenRecovery: () => {},
          onRescheduleTask: async () => {},
          onSkipTask: async () => {},
          onOpenPlanner: () => {},
          onOpenFocusTimer: () => {},
        }),
      );

      assert.match(html, /All caught up — no overdue tasks\./);
      assert.match(html, /Priority slot 1 — available/);
    });
  });
});

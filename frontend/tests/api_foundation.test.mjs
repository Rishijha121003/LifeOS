import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

import {
  buildUrlForTab,
  parseRouteFromSearch,
  syncTabToBrowserUrl,
} from '../src/utils/urlRoute.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_ROOT = path.resolve(__dirname, '..');

function createStorageMock() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

describe('API Foundation — Centralized apiClient & Auth Headers', () => {
  const originalLocalStorage = globalThis.localStorage;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.localStorage = createStorageMock();
  });

  afterEach(() => {
    globalThis.localStorage = originalLocalStorage;
    globalThis.fetch = originalFetch;
  });

  it('attaches Bearer token across refactored API modules and parses 204/errors cleanly', async () => {
    const server = await createServer({
      root: FRONTEND_ROOT,
      logLevel: 'silent',
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });

    try {
      const clientMod = await server.ssrLoadModule('/src/api/client.ts');
      const tasksMod = await server.ssrLoadModule('/src/api/tasks.ts');
      const habitsMod = await server.ssrLoadModule('/src/api/habits.ts');
      const notesMod = await server.ssrLoadModule('/src/api/notes.ts');
      const trackersMod = await server.ssrLoadModule('/src/api/trackers.ts');

      clientMod.setStoredAuthToken('los_test_token_123');
      const seenCalls = [];

      clientMod.configureApiClientForTests({
        originOverride: 'https://api.lifeos.test',
        fetchImpl: async (url, init) => {
          seenCalls.push({ url, headers: init?.headers || {}, method: init?.method || 'GET' });
          if (String(url).includes('/tasks/99')) {
            return new Response(null, { status: 204 });
          }
          if (String(url).includes('/notes/')) {
            return new Response(
              JSON.stringify({ detail: [{ msg: 'Title is required' }] }),
              { status: 422, headers: { 'Content-Type': 'application/json' } },
            );
          }
          return new Response(JSON.stringify([]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        },
      });

      await tasksMod.fetchTasks();
      await habitsMod.fetchHabits();
      await trackersMod.fetchTrackers();
      await tasksMod.deleteTask(99);

      assert.equal(seenCalls.length, 4);
      for (const call of seenCalls) {
        assert.ok(call.url.startsWith('https://api.lifeos.test/api/v1/'));
        assert.equal(call.headers.Authorization, 'Bearer los_test_token_123');
      }

      await assert.rejects(() => notesMod.fetchNotes(), /Title is required/);
      clientMod.configureApiClientForTests(null);
    } finally {
      await server.close();
    }
  });

  it('retries 401 at most once and never enters an infinite retry loop', async () => {
    const server = await createServer({
      root: FRONTEND_ROOT,
      logLevel: 'silent',
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });

    try {
      const clientMod = await server.ssrLoadModule('/src/api/client.ts');
      const authMod = await server.ssrLoadModule('/src/api/auth.ts');
      const tasksMod = await server.ssrLoadModule('/src/api/tasks.ts');

      authMod.resetAuthClientStateForTests();
      clientMod.setStoredAuthToken('los_expired_token');

      let apiCalls = 0;
      let bootstrapCalls = 0;

      globalThis.fetch = async (url) => {
        if (String(url).endsWith('/api/v1/auth/local-session')) {
          bootstrapCalls += 1;
          return new Response(
            JSON.stringify({
              token: 'los_refreshed_token',
              token_id: 2,
              expires_at: null,
              user: {
                id: 1,
                username: 'dev',
                display_name: 'Dev',
                timezone: 'UTC',
                authoritative_today: '2026-12-15',
                is_active: true,
                created_at: '2026-12-15T00:00:00Z',
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ detail: 'Unauthorized' }), { status: 401 });
      };

      clientMod.configureApiClientForTests({
        originOverride: 'http://localhost:8000',
        fetchImpl: async () => {
          apiCalls += 1;
          return new Response(JSON.stringify({ detail: 'Still unauthorized' }), { status: 401 });
        },
      });

      await assert.rejects(() => tasksMod.fetchTasks(), /Still unauthorized/);
      assert.equal(apiCalls, 2, 'Expected initial attempt + exactly one 401 retry');
      assert.equal(bootstrapCalls, 1, 'Expected exactly one bootstrap refresh');
      clientMod.configureApiClientForTests(null);
    } finally {
      await server.close();
    }
  });

  it('shares one bootstrap across concurrent 401 requests and both retry successfully', async () => {
    const server = await createServer({
      root: FRONTEND_ROOT,
      logLevel: 'silent',
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });

    try {
      const clientMod = await server.ssrLoadModule('/src/api/client.ts');
      const authMod = await server.ssrLoadModule('/src/api/auth.ts');
      const tasksMod = await server.ssrLoadModule('/src/api/tasks.ts');
      const habitsMod = await server.ssrLoadModule('/src/api/habits.ts');

      authMod.resetAuthClientStateForTests();
      clientMod.setStoredAuthToken('los_old_concurrent');

      let bootstrapCalls = 0;
      globalThis.fetch = async (url) => {
        if (String(url).endsWith('/api/v1/auth/local-session')) {
          bootstrapCalls += 1;
          await new Promise((r) => setTimeout(r, 15));
          return new Response(
            JSON.stringify({
              token: 'los_new_concurrent',
              token_id: 3,
              expires_at: null,
              user: {
                id: 1,
                username: 'dev',
                display_name: 'Dev',
                timezone: 'UTC',
                authoritative_today: '2026-12-15',
                is_active: true,
                created_at: '2026-12-15T00:00:00Z',
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(null, { status: 404 });
      };

      clientMod.configureApiClientForTests({
        originOverride: 'http://localhost:8000',
        fetchImpl: async (_url, init) => {
          const auth = init?.headers?.Authorization;
          if (auth === 'Bearer los_new_concurrent') {
            return new Response(JSON.stringify([{ ok: true }]), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          return new Response(JSON.stringify({ detail: 'Expired' }), { status: 401 });
        },
      });

      const [tasksRes, habitsRes] = await Promise.all([
        tasksMod.fetchTasks(),
        habitsMod.fetchHabits(),
      ]);

      assert.equal(bootstrapCalls, 1, 'Concurrent 401s must share one bootstrap call');
      assert.equal(tasksRes.length, 1);
      assert.equal(habitsRes.length, 1);
      assert.equal(clientMod.getStoredAuthToken(), 'los_new_concurrent');
      clientMod.configureApiClientForTests(null);
    } finally {
      await server.close();
    }
  });

  it('preserves a newer stored token on delayed 401 without triggering a second bootstrap', async () => {
    const server = await createServer({
      root: FRONTEND_ROOT,
      logLevel: 'silent',
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });

    try {
      const clientMod = await server.ssrLoadModule('/src/api/client.ts');
      const authMod = await server.ssrLoadModule('/src/api/auth.ts');
      const tasksMod = await server.ssrLoadModule('/src/api/tasks.ts');
      const habitsMod = await server.ssrLoadModule('/src/api/habits.ts');

      authMod.resetAuthClientStateForTests();
      clientMod.setStoredAuthToken('los_old_delayed');

      let bootstrapCalls = 0;
      globalThis.fetch = async (url) => {
        if (String(url).endsWith('/api/v1/auth/local-session')) {
          bootstrapCalls += 1;
          return new Response(
            JSON.stringify({
              token: 'los_new_delayed',
              token_id: 4,
              expires_at: null,
              user: {
                id: 1,
                username: 'dev',
                display_name: 'Dev',
                timezone: 'UTC',
                authoritative_today: '2026-12-15',
                is_active: true,
                created_at: '2026-12-15T00:00:00Z',
              },
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        return new Response(null, { status: 404 });
      };

      clientMod.configureApiClientForTests({
        originOverride: 'http://localhost:8000',
        fetchImpl: async (url, init) => {
          const auth = init?.headers?.Authorization;
          if (auth === 'Bearer los_new_delayed') {
            return new Response(JSON.stringify([{ ok: true }]), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            });
          }
          // Simulate habits request returning 401 AFTER tasks already finished refreshing
          if (String(url).includes('/habits/')) {
            await new Promise((r) => setTimeout(r, 35));
          }
          return new Response(JSON.stringify({ detail: 'Expired' }), { status: 401 });
        },
      });

      const [tasksRes, habitsRes] = await Promise.all([
        tasksMod.fetchTasks(),
        habitsMod.fetchHabits(),
      ]);

      assert.equal(bootstrapCalls, 1, 'Delayed 401 must reuse newer stored token without second bootstrap');
      assert.equal(tasksRes.length, 1);
      assert.equal(habitsRes.length, 1);
      assert.equal(clientMod.getStoredAuthToken(), 'los_new_delayed');
      clientMod.configureApiClientForTests(null);
    } finally {
      await server.close();
    }
  });

  it('has no hardcoded localhost:8000 URLs outside client.ts dev fallback', () => {
    const apiDir = path.resolve(FRONTEND_ROOT, 'src/api');
    const files = fs.readdirSync(apiDir).filter((f) => f.endsWith('.ts'));
    for (const file of files) {
      if (file === 'client.ts') continue;
      const content = fs.readFileSync(path.join(apiDir, file), 'utf8');
      assert.ok(
        !content.includes('localhost:8000'),
        `${file} must not hardcode localhost:8000`,
      );
    }
  });
});

describe('URL ?tab= Synchronization (Isolated from API Client)', () => {
  const originalWindow = globalThis.window;

  afterEach(() => {
    globalThis.window = originalWindow;
  });

  it('parses valid and invalid ?tab= query parameters cleanly', () => {
    assert.deepEqual(parseRouteFromSearch(''), {
      screen: 'landing',
      tab: 'dashboard',
      isDesignPreview: false,
    });
    assert.deepEqual(parseRouteFromSearch('?tab=planner'), {
      screen: 'app',
      tab: 'planner',
      isDesignPreview: false,
    });
    assert.deepEqual(parseRouteFromSearch('?tab=nonexistent'), {
      screen: 'landing',
      tab: 'dashboard',
      isDesignPreview: false,
    });
    assert.deepEqual(parseRouteFromSearch('?preview=design'), {
      screen: 'landing',
      tab: 'dashboard',
      isDesignPreview: true,
    });
  });

  it('builds and syncs ?tab= URLs via history.pushState / replaceState', () => {
    assert.equal(
      buildUrlForTab('http://localhost:3000/?foo=1#top', 'habits'),
      '/?foo=1&tab=habits#top',
    );
    assert.equal(
      buildUrlForTab('http://localhost:3000/?foo=1&tab=habits', null),
      '/?foo=1',
    );

    const historyCalls = [];
    globalThis.window = {
      location: {
        href: 'http://localhost:3000/',
        pathname: '/',
        search: '',
        hash: '',
      },
      history: {
        pushState: (state, _title, url) => {
          historyCalls.push({ op: 'push', state, url });
          const parsed = new URL(url, 'http://localhost:3000');
          globalThis.window.location.href = parsed.href;
          globalThis.window.location.search = parsed.search;
        },
        replaceState: (state, _title, url) => {
          historyCalls.push({ op: 'replace', state, url });
          const parsed = new URL(url, 'http://localhost:3000');
          globalThis.window.location.href = parsed.href;
          globalThis.window.location.search = parsed.search;
        },
      },
    };

    syncTabToBrowserUrl('journeys', 'push');
    syncTabToBrowserUrl('journeys', 'push'); // duplicate no-op
    syncTabToBrowserUrl(null, 'replace');

    assert.deepEqual(historyCalls, [
      { op: 'push', state: { tab: 'journeys' }, url: '/?tab=journeys' },
      { op: 'replace', state: { tab: null }, url: '/' },
    ]);
  });
});

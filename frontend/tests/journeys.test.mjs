import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  addIsoDays,
  computeMinRescheduleDate,
  formatJourneyProgressSummary,
  formatMinutesCompact,
  formatTimeRealizationLabel,
  getCategoryTone,
  getDayStateBadge,
  getOutcomeMeta,
  isFreshResponse,
} from '../src/utils/journeyHelpers.ts';
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  resetAuthClientStateForTests,
  resolveWorkspaceSession,
  setStoredAuthToken,
} from '../src/api/auth.ts';

function withMockBrowserEnv(fn) {
  const store = new Map();
  const prevStorage = globalThis.localStorage;
  const prevFetch = globalThis.fetch;

  globalThis.localStorage = {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };

  resetAuthClientStateForTests();
  return Promise.resolve()
    .then(() => fn({ store }))
    .finally(() => {
      resetAuthClientStateForTests();
      globalThis.localStorage = prevStorage;
      globalThis.fetch = prevFetch;
    });
}

describe('Journey UI & Scoring Formatting Helpers', () => {
  it('formats Time Realization cleanly for NULL, 0m, and logged durations without Time Efficiency', () => {
    assert.equal(formatMinutesCompact(null), 'Time not logged');
    assert.equal(formatMinutesCompact(0), '0m');
    assert.equal(formatMinutesCompact(285), '4h 45m');

    assert.equal(
      formatTimeRealizationLabel(null, null, 0, 0, 4),
      'Time not logged',
    );
    assert.equal(
      formatTimeRealizationLabel(0, 0, 60, 1, 3),
      '0% Time Realization (0m / 1h 00m · 1 of 3 timed)',
    );
    assert.equal(
      formatTimeRealizationLabel(79.2, 285, 360, 4, 4),
      '79.2% Time Realization (4h 45m / 6h 00m · 4 of 4 timed)',
    );
  });

  it('formats Journey Progress separately for bounded vs open-ended journeys', () => {
    const bounded = formatJourneyProgressSummary({
      target_active_days: 90,
      active_day_number: 18,
      active_days_logged: 12,
      journey_progress_pct: 42,
    });
    assert.equal(bounded.dayCounter, 'Day 18 of 90');
    assert.equal(bounded.progressLabel, '42%');
    assert.equal(bounded.progressPct, 42);

    const openEnded = formatJourneyProgressSummary({
      target_active_days: null,
      active_day_number: 7,
      active_days_logged: 5,
      journey_progress_pct: null,
    });
    assert.equal(openEnded.dayCounter, 'Day 07 · Ongoing');
    assert.equal(openEnded.progressLabel, 'Ongoing · 5 active days logged');
    assert.equal(openEnded.progressPct, null);
    assert.ok(!openEnded.progressLabel.includes('%'));
  });

  it('preserves honest day-state and commitment outcome badges', () => {
    assert.deepEqual(getDayStateBadge('no_record'), { label: 'No Record', tone: 'no-record' });
    assert.deepEqual(getDayStateBadge('paused'), { label: 'Paused', tone: 'paused' });
    assert.deepEqual(getDayStateBadge('all_rescheduled'), { label: 'All Rescheduled', tone: 'rescheduled' });
    assert.deepEqual(getDayStateBadge('empty_plan'), { label: 'No Commitments', tone: 'neutral' });

    assert.deepEqual(getOutcomeMeta('skipped'), { label: 'Skipped', tone: 'skipped' });
    assert.deepEqual(getOutcomeMeta('missed'), { label: 'Missed', tone: 'missed' });
    assert.deepEqual(getOutcomeMeta('rescheduled'), { label: 'Rescheduled', tone: 'rescheduled' });
  });

  it('computes reschedule min dates and category tones accurately', () => {
    assert.equal(addIsoDays('2026-12-08', 1), '2026-12-09');
    assert.equal(computeMinRescheduleDate('2026-12-08', '2026-12-08'), '2026-12-09');
    assert.equal(computeMinRescheduleDate('2026-12-05', '2026-12-08'), '2026-12-08');

    assert.equal(getCategoryTone('Learning'), 'cat-learning');
    assert.equal(getCategoryTone('Projects'), 'cat-projects');
    assert.equal(getCategoryTone('Health'), 'cat-health');
    assert.equal(getCategoryTone('Personal Growth'), 'cat-growth');
  });

  it('prevents stale async responses from overwriting newer journey or date selections', () => {
    // Same sequence, journey, date -> fresh
    assert.equal(isFreshResponse(3, 3, 10, 10, '2026-12-08', '2026-12-08'), true);
    // Older sequence -> stale
    assert.equal(isFreshResponse(2, 3, 10, 10, '2026-12-08', '2026-12-08'), false);
    // User switched journey -> stale
    assert.equal(isFreshResponse(3, 3, 10, 11, '2026-12-08', '2026-12-08'), false);
    // User clicked another date -> stale
    assert.equal(isFreshResponse(3, 3, 10, 10, '2026-12-07', '2026-12-08'), false);
  });
});

describe('Auth Bootstrap & Session Resolution', () => {
  const sampleProfile = {
    id: 1,
    username: 'local_owner',
    display_name: 'Local User',
    timezone: 'UTC',
    authoritative_today: '2026-12-08',
    is_active: true,
    created_at: '2026-12-08T00:00:00Z',
  };

  it('deduplicates concurrent dev bootstrap calls under StrictMode on fresh browser', async () => {
    await withMockBrowserEnv(async () => {
      let localSessionCalls = 0;
      globalThis.fetch = async (url, init) => {
        assert.match(String(url), /\/api\/v1\/auth\/local-session$/);
        assert.equal(init?.method, 'POST');
        localSessionCalls += 1;
        await new Promise((r) => setTimeout(r, 10));
        return new Response(
          JSON.stringify({
            token: 'los_dev_bootstrapped_123',
            token_id: 7,
            expires_at: null,
            user: sampleProfile,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      };

      const [r1, r2] = await Promise.all([
        resolveWorkspaceSession(),
        resolveWorkspaceSession(),
      ]);

      assert.equal(localSessionCalls, 1);
      assert.equal(r1.status, 'authenticated');
      assert.equal(r2.status, 'authenticated');
      assert.equal(getStoredAuthToken(), 'los_dev_bootstrapped_123');
    });
  });

  it('reuses valid stored session without calling /local-session', async () => {
    await withMockBrowserEnv(async () => {
      setStoredAuthToken('los_existing_valid');
      let meCalls = 0;
      let bootCalls = 0;
      globalThis.fetch = async (url, init) => {
        if (String(url).endsWith('/api/v1/auth/me')) {
          meCalls += 1;
          assert.equal(init?.headers?.Authorization, 'Bearer los_existing_valid');
          return new Response(JSON.stringify(sampleProfile), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        bootCalls += 1;
        return new Response('{}', { status: 500 });
      };

      const res = await resolveWorkspaceSession();
      assert.equal(meCalls, 1);
      assert.equal(bootCalls, 0);
      assert.equal(res.status, 'authenticated');
      if (res.status === 'authenticated') {
        assert.equal(res.token, 'los_existing_valid');
        assert.equal(res.bootstrapped, false);
      }
    });
  });

  it('clears expired/revoked token and re-bootstraps cleanly in development', async () => {
    await withMockBrowserEnv(async () => {
      setStoredAuthToken('los_revoked_old');
      globalThis.fetch = async (url) => {
        if (String(url).endsWith('/api/v1/auth/me')) {
          return new Response(JSON.stringify({ detail: 'Invalid token' }), { status: 401 });
        }
        if (String(url).endsWith('/api/v1/auth/local-session')) {
          return new Response(
            JSON.stringify({
              token: 'los_fresh_dev_token',
              token_id: 9,
              expires_at: null,
              user: sampleProfile,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          );
        }
        throw new Error(`Unexpected URL: ${url}`);
      };

      const res = await resolveWorkspaceSession();
      assert.equal(res.status, 'authenticated');
      assert.equal(getStoredAuthToken(), 'los_fresh_dev_token');
    });
  });

  it('clears expired token and prompts for manual token when local-session is unavailable (production)', async () => {
    await withMockBrowserEnv(async () => {
      setStoredAuthToken('los_prod_expired');
      globalThis.fetch = async (url) => {
        if (String(url).endsWith('/api/v1/auth/me')) {
          return new Response(JSON.stringify({ detail: 'Expired' }), { status: 401 });
        }
        if (String(url).endsWith('/api/v1/auth/local-session')) {
          return new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 });
        }
        throw new Error(`Unexpected URL: ${url}`);
      };

      const res = await resolveWorkspaceSession();
      assert.deepEqual(res, { status: 'auth_required', reason: 'expired' });
      assert.equal(getStoredAuthToken(), null);

      clearStoredAuthToken();
      const missingRes = await resolveWorkspaceSession();
      assert.deepEqual(missingRes, { status: 'auth_required', reason: 'missing' });
    });
  });

  it('surfaces backend/network errors instead of falling back to manual CLI token screen', async () => {
    await withMockBrowserEnv(async () => {
      globalThis.fetch = async () => {
        throw new TypeError('Failed to fetch');
      };
      const res = await resolveWorkspaceSession();
      assert.equal(res.status, 'error');
    });
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getWeekDates, getWeekStartMonday } from '../src/utils/date.ts';

describe('Date Utilities — Monday-Sunday Week Alignment', () => {
  it('aligns mid-week and Sunday dates to Monday–Sunday in getWeekDates', () => {
    // 2026-12-17 is Thursday
    assert.equal(getWeekStartMonday('2026-12-17'), '2026-12-14');
    assert.deepEqual(getWeekDates('2026-12-17'), [
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);

    // 2026-12-20 is Sunday -> same Monday–Sunday week
    assert.deepEqual(getWeekDates('2026-12-20'), [
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
  });
});

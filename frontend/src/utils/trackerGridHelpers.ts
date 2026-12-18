import type { TrackerActivityDay } from '../types/tracker';

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export interface TrackerGridWeekColumn {
  weekStartIso: string;
  monthLabel: string | null;
  days: (TrackerActivityDay | null)[]; // Always 7 rows: Mon (0) .. Sun (6)
}

function parseIsoUtc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function toIsoUtc(dt: Date): string {
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTrackerAmount(total: number, unit: string): string {
  const rounded = Number.isInteger(total) ? String(total) : String(Number(total.toFixed(2)));
  return unit ? `${rounded} ${unit}` : rounded;
}

/**
 * Align flat daily tracker points into Monday–Sunday week columns for the contribution grid.
 */
export function buildTrackerGridColumns(days: TrackerActivityDay[]): TrackerGridWeekColumn[] {
  if (days.length === 0) return [];

  const firstDt = parseIsoUtc(days[0].date);
  const lastDt = parseIsoUtc(days[days.length - 1].date);

  const firstIsoIdx = (firstDt.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  const startMonday = new Date(firstDt.getTime());
  startMonday.setUTCDate(startMonday.getUTCDate() - firstIsoIdx);

  const byDate = new Map<string, TrackerActivityDay>();
  for (const day of days) {
    byDate.set(day.date, day);
  }

  const columns: TrackerGridWeekColumn[] = [];
  let cursor = new Date(startMonday.getTime());
  let prevMonthKey = '';

  while (cursor.getTime() <= lastDt.getTime()) {
    const weekStartIso = toIsoUtc(cursor);
    const colDays: (TrackerActivityDay | null)[] = [];
    let monthLabel: string | null = null;

    for (let row = 0; row < 7; row++) {
      const cellDt = new Date(cursor.getTime());
      cellDt.setUTCDate(cellDt.getUTCDate() + row);
      const iso = toIsoUtc(cellDt);
      const point = byDate.get(iso) ?? null;
      colDays.push(point);

      if (point && monthLabel === null) {
        const mKey = `${cellDt.getUTCFullYear()}-${cellDt.getUTCMonth()}`;
        if (mKey !== prevMonthKey && (cellDt.getUTCDate() <= 7 || columns.length === 0)) {
          monthLabel = SHORT_MONTHS[cellDt.getUTCMonth()];
          prevMonthKey = mKey;
        }
      }
    }

    columns.push({ weekStartIso, monthLabel, days: colDays });
    cursor = new Date(cursor.getTime());
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }

  return columns;
}

const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/;

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const m = HEX_COLOR_RE.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/**
 * Calm Creative Canvas intensity fill styles (level 0..4) tinted to the tracker's color.
 */
export function getTrackerCellStyle(
  level: number,
  color: string,
): { backgroundColor: string; border: string } {
  if (level <= 0) {
    return {
      backgroundColor: '#EAE4F0',
      border: '1px solid rgba(114, 96, 152, 0.12)',
    };
  }

  const rgb = hexToRgb(color) ?? { r: 124, g: 58, b: 237 };
  const alphaMap: Record<number, number> = {
    1: 0.24,
    2: 0.45,
    3: 0.68,
    4: 0.94,
  };
  const alpha = alphaMap[Math.min(4, Math.max(1, level))];
  return {
    backgroundColor: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`,
    border: `1px solid rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.min(1, alpha + 0.12)})`,
  };
}

const GRID_PREF_PREFIX = 'lifeos_tracker_grid_visible_';

export function readTrackerGridVisible(trackerId: number): boolean {
  try {
    const raw = globalThis.localStorage?.getItem(`${GRID_PREF_PREFIX}${trackerId}`);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function writeTrackerGridVisible(trackerId: number, visible: boolean): void {
  try {
    globalThis.localStorage?.setItem(`${GRID_PREF_PREFIX}${trackerId}`, String(visible));
  } catch {
    // Ignore storage unavailable in SSR or restricted environments
  }
}

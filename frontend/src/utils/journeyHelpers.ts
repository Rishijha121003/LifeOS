import type {
  AllOutcome,
  DayState,
  JourneyOverviewItem,
} from '../types/journey';

export function formatMinutesCompact(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return 'Time not logged';
  if (minutes === 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h 00m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function formatTimeRealizationLabel(
  pct: number | null | undefined,
  actualMinutes: number | null | undefined,
  plannedForLogged: number,
  timedLogged: number,
  timedPlanned: number,
): string {
  if (pct === null || pct === undefined || actualMinutes === null || actualMinutes === undefined || timedLogged === 0) {
    return 'Time not logged';
  }
  const actualStr = formatMinutesCompact(actualMinutes);
  const plannedStr = formatMinutesCompact(plannedForLogged);
  return `${pct}% Time Realization (${actualStr} / ${plannedStr} · ${timedLogged} of ${timedPlanned} timed)`;
}

export function formatJourneyProgressSummary(journey: Pick<
  JourneyOverviewItem,
  'target_active_days' | 'active_day_number' | 'active_days_logged' | 'journey_progress_pct'
>): { dayCounter: string; progressLabel: string; progressPct: number | null } {
  if (journey.target_active_days !== null && journey.target_active_days !== undefined) {
    const pct = journey.journey_progress_pct ?? 0;
    return {
      dayCounter: `Day ${String(journey.active_day_number).padStart(2, '0')} of ${journey.target_active_days}`,
      progressLabel: `${pct}%`,
      progressPct: pct,
    };
  }
  return {
    dayCounter: `Day ${String(journey.active_day_number).padStart(2, '0')} · Ongoing`,
    progressLabel: `Ongoing · ${journey.active_days_logged} active day${journey.active_days_logged === 1 ? '' : 's'} logged`,
    progressPct: null,
  };
}

export function getDayStateBadge(dayState: DayState): { label: string; tone: string } {
  switch (dayState) {
    case 'scored':
      return { label: 'Scored', tone: 'scored' };
    case 'all_rescheduled':
      return { label: 'All Rescheduled', tone: 'rescheduled' };
    case 'empty_plan':
      return { label: 'No Commitments', tone: 'neutral' };
    case 'paused':
      return { label: 'Paused', tone: 'paused' };
    case 'no_record':
      return { label: 'No Record', tone: 'no-record' };
    case 'unmaterialized_today':
      return { label: 'Not Started Yet', tone: 'today-open' };
    case 'upcoming':
      return { label: 'Upcoming', tone: 'upcoming' };
  }
}

export function getOutcomeMeta(outcome: AllOutcome): { label: string; tone: string } {
  switch (outcome) {
    case 'completed':
      return { label: 'Completed', tone: 'completed' };
    case 'partial':
      return { label: 'Partial', tone: 'partial' };
    case 'missed':
      return { label: 'Missed', tone: 'missed' };
    case 'skipped':
      return { label: 'Skipped', tone: 'skipped' };
    case 'rescheduled':
      return { label: 'Rescheduled', tone: 'rescheduled' };
    case 'pending':
    default:
      return { label: 'Pending', tone: 'pending' };
  }
}

export function getCategoryTone(category: string): string {
  const normalized = category.trim().toLowerCase();
  if (normalized.includes('learn') || normalized.includes('study') || normalized.includes('dsa')) {
    return 'cat-learning';
  }
  if (normalized.includes('project') || normalized.includes('work') || normalized.includes('build')) {
    return 'cat-projects';
  }
  if (normalized.includes('health') || normalized.includes('fit')) {
    return 'cat-health';
  }
  if (normalized.includes('growth') || normalized.includes('personal') || normalized.includes('read')) {
    return 'cat-growth';
  }
  return 'cat-general';
}

export function formatLongDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortDateRange(startIso: string, endIso: string): string {
  const parse = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const s = parse(startIso);
  const e = parse(endIso);
  const fmt = (dt: Date) =>
    dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return `${fmt(s)} – ${fmt(e)}`;
}

export function addIsoDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function computeMinRescheduleDate(
  sourcePlanDate: string,
  authoritativeToday: string,
): string {
  const dayAfterSource = addIsoDays(sourcePlanDate, 1);
  return dayAfterSource > authoritativeToday ? dayAfterSource : authoritativeToday;
}

export function isFreshResponse(
  capturedSeq: number,
  currentSeq: number,
  capturedJourneyId: number,
  activeJourneyId: number | null,
  capturedDate?: string,
  activeDate?: string | null,
): boolean {
  if (capturedSeq !== currentSeq) return false;
  if (capturedJourneyId !== activeJourneyId) return false;
  if (capturedDate !== undefined && capturedDate !== activeDate) return false;
  return true;
}

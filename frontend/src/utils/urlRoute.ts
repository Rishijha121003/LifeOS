import type { ActiveTab } from '../types/task';

export const VALID_TABS: readonly ActiveTab[] = [
  'today',
  'day',
  'health',
  'money',
  'ai',
  'notes',
  'reports',
  'growth',
  'settings',
  'dashboard',
  'planner',
  'journeys',
  'upcoming',
  'completed',
  'habits',
  'trackers',
  'goals',
  'progress',
];

export function isValidTab(value: string | null | undefined): value is ActiveTab {
  return Boolean(value && (VALID_TABS as readonly string[]).includes(value));
}

export function parseRouteFromSearch(search: string): {
  screen: 'landing' | 'app';
  tab: ActiveTab;
  isDesignPreview: boolean;
} {
  const params = new URLSearchParams(search);
  const isDesignPreview = params.get('preview') === 'design';
  const tabParam = params.get('tab');
  if (isValidTab(tabParam)) {
    return { screen: 'app', tab: tabParam, isDesignPreview };
  }
  return { screen: 'landing', tab: 'dashboard', isDesignPreview };
}

export function buildUrlForTab(currentHref: string, tab: ActiveTab | null): string {
  const url = new URL(currentHref);
  if (tab) {
    url.searchParams.set('tab', tab);
  } else {
    url.searchParams.delete('tab');
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export function syncTabToBrowserUrl(
  tab: ActiveTab | null,
  mode: 'push' | 'replace' = 'push',
): void {
  if (typeof window === 'undefined') return;
  const nextUrl = buildUrlForTab(window.location.href, tab);
  const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl === currentRelative) return;
  if (mode === 'replace') {
    window.history.replaceState({ tab }, '', nextUrl);
  } else {
    window.history.pushState({ tab }, '', nextUrl);
  }
}

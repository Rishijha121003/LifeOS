import React, { useEffect, useState } from 'react';
import {
  deactivateAccount,
  exportAccountData,
  fetchAuthMe,
  updateUserTimezone,
  type AuthUserProfile,
} from '../api/auth';
import { clearStoredAuthToken } from '../api/client';
import type { ActiveTab } from '../types/task';

type SettingsSectionId =
  | 'profile'
  | 'appearance'
  | 'preferences'
  | 'notifications'
  | 'privacy'
  | 'connected'
  | 'about';

interface SettingsViewProps {
  userName: string;
  onSaveUserName: (cleanedName: string) => void;
  workspaceCounts: { tasks: number; notes: number; habits: number; goals: number };
  onExportWorkspace: () => void;
  onBackToLanding: () => void;
  showToast: (text: string, type?: 'success' | 'info') => void;
}

const CATEGORIES: { id: SettingsSectionId; label: string; subtitle: string; icon: string }[] = [
  { id: 'profile', label: 'Profile & Account', subtitle: 'Name, account & security', icon: 'person' },
  { id: 'appearance', label: 'Appearance', subtitle: 'Theme & accent color', icon: 'palette' },
  { id: 'preferences', label: 'Preferences', subtitle: 'Landing view, date & time', icon: 'tune' },
  { id: 'notifications', label: 'Notifications & Reminders', subtitle: 'Tasks, events & habits', icon: 'notifications' },
  { id: 'privacy', label: 'Privacy & Data', subtitle: 'Export & account deletion', icon: 'shield' },
  { id: 'connected', label: 'Connected Apps', subtitle: 'Integrations & permissions', icon: 'link' },
  { id: 'about', label: 'About LifeOS', subtitle: 'Version, legal & credits', icon: 'info' },
];

const ACCENT_SWATCHES = [
  { label: 'Burnt Orange', value: '#F25C2A' },
  { label: 'Deep Terracotta', value: '#B83B12' },
  { label: 'Warm Amber', value: '#D97706' },
  { label: 'Sage Forest', value: '#1E4D2B' },
  { label: 'Ocean Slate', value: '#004C6A' },
  { label: 'Charcoal Ink', value: '#141416' },
];

const TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function safeGetStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function applyThemeToDocument(pref: 'light' | 'dark' | 'system') {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldBeDark = pref === 'dark' || (pref === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', shouldBeDark);
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  userName,
  onSaveUserName,
  workspaceCounts,
  onExportWorkspace,
  onBackToLanding,
  showToast,
}) => {
  const [activeSection, setActiveSection] = useState<SettingsSectionId>('profile');
  const [mobileShowDetail, setMobileShowDetail] = useState<boolean>(false);

  // Profile & Backend Auth State
  const [authProfile, setAuthProfile] = useState<AuthUserProfile | null>(null);
  const [nameInput, setNameInput] = useState(userName);
  const [timezone, setTimezone] = useState('UTC');
  const [savingProfile, setSavingProfile] = useState(false);

  // Appearance
  const [themePref, setThemePref] = useState<'light' | 'dark' | 'system'>(() => {
    const stored = safeGetStorage('lifeos_theme_pref');
    if (stored === 'dark' || stored === 'system' || stored === 'light') return stored;
    return 'light';
  });
  const [accentPref, setAccentPref] = useState<string>(
    () => safeGetStorage('lifeos_accent_pref') || '#F25C2A',
  );
  const [compactDensity, setCompactDensity] = useState<boolean>(
    () => safeGetStorage('lifeos_compact_density') === 'true',
  );

  // Preferences
  const [defaultTab, setDefaultTab] = useState<ActiveTab>(
    () => (safeGetStorage('lifeos_default_tab') as ActiveTab) || 'today',
  );
  const [dateFormat, setDateFormat] = useState<string>(
    () => safeGetStorage('lifeos_date_format') || 'MMM D, YYYY',
  );
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>(
    () => (safeGetStorage('lifeos_time_format') as '12h' | '24h') || '12h',
  );
  const [weekStart, setWeekStart] = useState<string>(
    () => safeGetStorage('lifeos_week_start') || 'Monday',
  );

  // Notifications
  const [taskReminders, setTaskReminders] = useState<boolean>(
    () => safeGetStorage('lifeos_notif_tasks') !== 'false',
  );
  const [eventReminders, setEventReminders] = useState<boolean>(
    () => safeGetStorage('lifeos_notif_events') !== 'false',
  );
  const [habitReminders, setHabitReminders] = useState<boolean>(
    () => safeGetStorage('lifeos_notif_habits') !== 'false',
  );
  const [dailyPlanReminder, setDailyPlanReminder] = useState<boolean>(
    () => safeGetStorage('lifeos_notif_review') !== 'false',
  );
  const [browserNotifPerm, setBrowserNotifPerm] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  // Privacy & Account Deactivation
  const [exporting, setExporting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmInput, setDeleteConfirmInput] = useState('');
  const [deactivating, setDeactivating] = useState(false);

  useEffect(() => {
    setNameInput(userName);
  }, [userName]);

  useEffect(() => {
    applyThemeToDocument(themePref);
  }, [themePref]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.setProperty('--color-accent', accentPref);
    }
  }, [accentPref]);

  useEffect(() => {
    let active = true;
    fetchAuthMe()
      .then((profile) => {
        if (!active) return;
        setAuthProfile(profile);
        setTimezone(profile.timezone || 'UTC');
      })
      .catch(() => {
        // Keep fallback when not authenticated
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectSection = (id: SettingsSectionId) => {
    setActiveSection(id);
    setMobileShowDetail(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim() || 'Rishi';
    setSavingProfile(true);
    try {
      onSaveUserName(cleaned);
      if (authProfile && timezone !== authProfile.timezone) {
        const updated = await updateUserTimezone(timezone);
        setAuthProfile(updated);
      }
      showToast('Profile & account settings saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update timezone', 'info');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleThemeChange = (next: 'light' | 'dark' | 'system') => {
    setThemePref(next);
    localStorage.setItem('lifeos_theme_pref', next);
    applyThemeToDocument(next);
    showToast(`Theme updated to ${next}.`);
  };

  const handleAccentChange = (hex: string) => {
    setAccentPref(hex);
    localStorage.setItem('lifeos_accent_pref', hex);
    showToast('Accent color updated.');
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('lifeos_default_tab', defaultTab);
    localStorage.setItem('lifeos_date_format', dateFormat);
    localStorage.setItem('lifeos_time_format', timeFormat);
    localStorage.setItem('lifeos_week_start', weekStart);
    if (authProfile && timezone !== authProfile.timezone) {
      try {
        const updated = await updateUserTimezone(timezone);
        setAuthProfile(updated);
      } catch {
        showToast('Preferences saved locally; timezone update failed.', 'info');
        return;
      }
    }
    showToast('Preferences saved.');
  };

  const handleToggleNotification = (key: string, value: boolean, setter: (v: boolean) => void) => {
    setter(value);
    localStorage.setItem(key, String(value));
    showToast('Notification preference updated.');
  };

  const handleRequestBrowserPermission = async () => {
    if (typeof Notification === 'undefined') {
      showToast('Browser notifications are not supported in this environment.', 'info');
      return;
    }
    const result = await Notification.requestPermission();
    setBrowserNotifPerm(result);
    showToast(`Browser notifications: ${result}`);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const payload = await exportAccountData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `lifeos-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Exported complete LifeOS account data.');
    } catch {
      onExportWorkspace();
    } finally {
      setExporting(false);
    }
  };

  const handleDeactivateAccount = async () => {
    if (deleteConfirmInput.trim().toUpperCase() !== 'DELETE') return;
    setDeactivating(true);
    try {
      await deactivateAccount();
      clearStoredAuthToken();
      setIsDeleteModalOpen(false);
      showToast('Account deactivated and all API tokens revoked.', 'info');
      onBackToLanding();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Account deactivation failed', 'info');
    } finally {
      setDeactivating(false);
    }
  };

  const initials = (nameInput || userName || 'R')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const activeCategoryMeta = CATEGORIES.find((c) => c.id === activeSection) ?? CATEGORIES[0];

  const renderSectionContent = () => {
    switch (activeSection) {
      case 'profile':
        return (
          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-xl font-medium text-on-surface">Profile & Account</h2>
              <p className="text-xs text-on-surface-muted mt-1">
                Manage your personal identity and server-authoritative timezone.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 pb-5 border-b border-outline">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-14 h-14 rounded-full bg-sidebar text-on-sidebar flex items-center justify-center font-headline text-lg font-semibold shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-on-surface truncate">{nameInput || userName}</p>
                  <p className="font-mono text-xs text-on-surface-muted truncate">
                    {authProfile
                      ? `Member since ${new Date(authProfile.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
                      : 'Local workspace profile'}
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-surface-subtle border border-outline text-xs font-medium text-on-surface-muted shrink-0">
                @{authProfile?.username || 'local-dev'}
              </span>
            </div>

            <form onSubmit={handleSaveProfile} className="flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-on-surface">
                  <span>Full Name</span>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="rounded-full border border-outline bg-surface-subtle px-4 py-2.5 text-sm text-on-surface focus:outline-none focus:border-accent"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-medium text-on-surface">
                  <span>Account Username</span>
                  <input
                    type="text"
                    disabled
                    value={authProfile?.username || 'local-dev'}
                    className="rounded-full border border-outline bg-surface-subtle px-4 py-2.5 text-sm text-on-surface-muted cursor-not-allowed"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-on-surface max-w-sm">
                <span>Authoritative Timezone</span>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="rounded-full border border-outline bg-surface-subtle px-4 py-2.5 text-sm text-on-surface focus:outline-none focus:border-accent"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </label>

              <div className="pt-2 border-t border-outline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-on-surface">Password & Security</h3>
                  <p className="text-xs text-on-surface-muted">
                    LifeOS uses Bearer token authentication. Password login is not enabled on this backend.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-5 py-2 rounded-full bg-sidebar text-on-sidebar text-xs font-medium hover:bg-sidebar-surface disabled:opacity-50 self-start sm:self-auto"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </section>
        );

      case 'appearance':
        return (
          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-xl font-medium text-on-surface">Appearance</h2>
              <p className="text-xs text-on-surface-muted mt-1">
                Switch between Warm Alabaster Light, Deep Charcoal Dark, or System OS theme.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  { id: 'light', label: 'Light', desc: 'Warm alabaster', previewBg: 'bg-[#F7F7F8]' },
                  { id: 'dark', label: 'Dark', desc: 'Deep charcoal', previewBg: 'bg-[#141416]' },
                  { id: 'system', label: 'System', desc: 'Match OS', previewBg: 'bg-gradient-to-r from-[#F7F7F8] to-[#141416]' },
                ] as const
              ).map((opt) => {
                const selected = themePref === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleThemeChange(opt.id)}
                    className={`p-3.5 rounded-xl border text-left flex flex-col gap-2.5 transition-colors ${
                      selected ? 'border-accent bg-accent-soft/35' : 'border-outline bg-surface hover:bg-surface-subtle'
                    }`}
                  >
                    <div className={`w-full h-12 rounded-lg border border-outline ${opt.previewBg}`} />
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-on-surface">{opt.label}</p>
                        <p className="text-[11px] text-on-surface-muted">{opt.desc}</p>
                      </div>
                      {selected && (
                        <span className="material-symbols-outlined text-[18px] text-accent-text">check_circle</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-2.5 pt-2 border-t border-outline">
              <span className="text-xs font-medium text-on-surface">Accent Color</span>
              <div className="flex flex-wrap gap-2.5">
                {ACCENT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => handleAccentChange(swatch.value)}
                    aria-label={swatch.label}
                    title={swatch.label}
                    className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${
                      accentPref === swatch.value ? 'border-on-surface scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: swatch.value }}
                  >
                    {accentPref === swatch.value && (
                      <span className="material-symbols-outlined text-[15px] text-white">check</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-4 pt-2 border-t border-outline cursor-pointer">
              <div>
                <p className="text-sm font-medium text-on-surface">Compact Spacing</p>
                <p className="text-xs text-on-surface-muted">Tighter card padding for dense daily reviews</p>
              </div>
              <input
                type="checkbox"
                checked={compactDensity}
                onChange={(e) => {
                  setCompactDensity(e.target.checked);
                  localStorage.setItem('lifeos_compact_density', String(e.target.checked));
                  showToast('Layout density preference saved.');
                }}
                className="w-4 h-4 accent-accent"
              />
            </label>
          </section>
        );

      case 'preferences':
        return (
          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-xl font-medium text-on-surface">Preferences</h2>
              <p className="text-xs text-on-surface-muted mt-1">
                Configure your default landing view, date/time formatting, and week boundaries.
              </p>
            </div>

            <form onSubmit={handleSavePreferences} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-on-surface">
                <span>Default Landing Page</span>
                <select
                  value={defaultTab}
                  onChange={(e) => setDefaultTab(e.target.value as ActiveTab)}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 text-sm text-on-surface"
                >
                  <option value="today">Today — Main Dashboard</option>
                  <option value="day">Day — Daily Planner</option>
                  <option value="health">Health</option>
                  <option value="notes">Notes</option>
                  <option value="reports">Reports</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-on-surface">
                <span>Date Format</span>
                <select
                  value={dateFormat}
                  onChange={(e) => setDateFormat(e.target.value)}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 text-sm text-on-surface"
                >
                  <option value="MMM D, YYYY">MMM D, YYYY (Dec 18, 2026)</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY (18/12/2026)</option>
                  <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-18)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-on-surface">
                <span>Time Format</span>
                <select
                  value={timeFormat}
                  onChange={(e) => setTimeFormat(e.target.value as '12h' | '24h')}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 text-sm text-on-surface"
                >
                  <option value="12h">12-hour (2:30 PM)</option>
                  <option value="24h">24-hour (14:30)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-on-surface">
                <span>First Day of the Week</span>
                <select
                  value={weekStart}
                  onChange={(e) => setWeekStart(e.target.value)}
                  className="rounded-lg border border-outline bg-surface px-3 py-2 text-sm text-on-surface"
                >
                  <option value="Monday">Monday</option>
                  <option value="Sunday">Sunday</option>
                  <option value="Saturday">Saturday</option>
                </select>
              </label>

              <div className="sm:col-span-2 flex justify-end pt-2 border-t border-outline">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-sidebar text-on-sidebar text-xs font-medium hover:bg-sidebar-surface"
                >
                  Save Preferences
                </button>
              </div>
            </form>
          </section>
        );

      case 'notifications':
        return (
          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-xl font-medium text-on-surface">Notifications & Reminders</h2>
                <p className="text-xs text-on-surface-muted mt-1">
                  Control reminder categories and browser notification permission.
                </p>
              </div>
              <button
                type="button"
                onClick={handleRequestBrowserPermission}
                className="px-3.5 py-1.5 rounded-full border border-outline bg-surface-subtle text-xs font-medium text-on-surface hover:border-accent"
              >
                Browser Permission: {browserNotifPerm}
              </button>
            </div>

            <div className="divide-y divide-outline">
              {[
                {
                  key: 'lifeos_notif_tasks',
                  label: 'Task Reminders',
                  desc: 'Notify before scheduled task due times',
                  checked: taskReminders,
                  setter: setTaskReminders,
                },
                {
                  key: 'lifeos_notif_events',
                  label: 'Event Reminders',
                  desc: '15 minutes before time-blocked events',
                  checked: eventReminders,
                  setter: setEventReminders,
                },
                {
                  key: 'lifeos_notif_habits',
                  label: 'Habit Reminders',
                  desc: 'Gentle nudges for scheduled daily habits',
                  checked: habitReminders,
                  setter: setHabitReminders,
                },
                {
                  key: 'lifeos_notif_review',
                  label: 'Daily Planning Reminder',
                  desc: 'Morning prompt to set Top 3 priorities',
                  checked: dailyPlanReminder,
                  setter: setDailyPlanReminder,
                },
              ].map((item) => (
                <label key={item.key} className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-on-surface">{item.label}</p>
                    <p className="text-xs text-on-surface-muted">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => handleToggleNotification(item.key, e.target.checked, item.setter)}
                    className="w-4 h-4 accent-accent shrink-0"
                  />
                </label>
              ))}
            </div>
          </section>
        );

      case 'privacy':
        return (
          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-6">
            <div>
              <h2 className="font-headline text-xl font-medium text-on-surface">Privacy & Data</h2>
              <p className="text-xs text-on-surface-muted mt-1">
                Export your complete LifeOS database records or deactivate your account.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-outline bg-surface-subtle flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-on-surface">Export Personal Data</h3>
                <p className="text-xs text-on-surface-muted">
                  Download all tasks, notes, habits, goals, and journeys as a JSON archive.
                </p>
              </div>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExport}
                className="px-4 py-2 rounded-full bg-sidebar text-on-sidebar text-xs font-medium hover:bg-sidebar-surface disabled:opacity-50"
              >
                {exporting ? 'Exporting...' : 'Export Data'}
              </button>
            </div>

            <div className="p-4 rounded-xl border border-status-overdue-text/30 bg-status-overdue-bg flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-status-overdue-text">Delete / Deactivate Account</h3>
                <p className="text-xs text-status-overdue-text/85">
                  Deactivates your account and immediately revokes all active API tokens.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteConfirmInput('');
                  setIsDeleteModalOpen(true);
                }}
                className="px-4 py-2 rounded-full bg-status-overdue-text text-white text-xs font-medium hover:opacity-90"
              >
                Delete Account
              </button>
            </div>
          </section>
        );

      case 'connected':
        return (
          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-xl font-medium text-on-surface">Connected Apps</h2>
                <p className="text-xs text-on-surface-muted mt-1">
                  External OAuth integrations are not configured in this local-first build.
                </p>
              </div>
              <span className="font-mono text-xs px-3 py-1 rounded-full bg-surface-subtle text-on-surface-muted">
                0 apps connected
              </span>
            </div>

            <div className="divide-y divide-outline">
              {[
                { name: 'Google Calendar', desc: 'Two-way time-block sync (backend OAuth unavailable)' },
                { name: 'Notion', desc: 'Import notes & docs (backend OAuth unavailable)' },
              ].map((app) => (
                <div key={app.name} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-on-surface">{app.name}</p>
                    <p className="text-xs text-on-surface-muted">{app.desc}</p>
                  </div>
                  <button
                    type="button"
                    disabled
                    className="px-3.5 py-1.5 rounded-full border border-outline bg-surface-subtle text-xs text-on-surface-muted cursor-not-allowed"
                  >
                    Unavailable
                  </button>
                </div>
              ))}
            </div>
          </section>
        );

      case 'about':
        return (
          <section className="bg-surface border border-outline rounded-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-xl font-medium text-on-surface">About LifeOS</h2>
                <p className="text-xs text-on-surface-muted mt-1">
                  Version 2.4.0 · Personal Operating System (2026)
                </p>
              </div>
              <button
                type="button"
                onClick={onBackToLanding}
                className="px-4 py-2 rounded-full border border-outline text-xs font-medium text-on-surface hover:bg-surface-subtle"
              >
                Back to Landing
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-outline">
              {[
                { label: 'Tasks', value: workspaceCounts.tasks },
                { label: 'Notes', value: workspaceCounts.notes },
                { label: 'Habits', value: workspaceCounts.habits },
                { label: 'Goals', value: workspaceCounts.goals },
              ].map((stat) => (
                <div key={stat.label} className="p-3 rounded-xl bg-surface-subtle border border-outline">
                  <span className="font-mono text-[11px] text-on-surface-muted uppercase">{stat.label}</span>
                  <p className="font-headline text-xl font-semibold text-on-surface mt-0.5 tabular-nums">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        );
    }
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-4">
        <div>
          <span className="font-mono text-[11px] text-accent-text uppercase tracking-wider">
            Workspace &amp; Account
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-normal text-on-surface mt-0.5">Settings</h1>
          <p className="text-xs sm:text-sm text-on-surface-muted mt-1">
            Manage your profile, appearance, planner defaults, reminders, and data.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-xs text-status-calm-text bg-status-calm-bg px-3.5 py-1.5 rounded-full">
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            check_circle
          </span>
          <span>All changes saved</span>
        </span>
      </header>

      {/* Desktop 2-Column Layout matching Stitch Settings */}
      <div className="hidden lg:flex items-start gap-8">
        <nav aria-label="Settings categories" className="w-64 shrink-0 flex flex-col gap-1 sticky top-6">
          {CATEGORIES.map((cat) => {
            const active = activeSection === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveSection(cat.id)}
                className={`w-full flex items-start gap-3 p-3 rounded-xl text-left transition-colors ${
                  active
                    ? 'bg-surface border border-outline shadow-xs'
                    : 'border border-transparent hover:bg-surface'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[19px] mt-0.5 shrink-0 ${
                    active ? 'text-accent-text' : 'text-on-surface-muted'
                  }`}
                >
                  {cat.icon}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-on-surface truncate">{cat.label}</p>
                  <p className="text-xs text-on-surface-muted truncate">{cat.subtitle}</p>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="flex-1 min-w-0">{renderSectionContent()}</div>
      </div>

      {/* Mobile Two-Step Navigation (Categories List <-> Section Detail) */}
      <div className="lg:hidden flex flex-col gap-4">
        {!mobileShowDetail ? (
          <div className="flex flex-col gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectSection(cat.id)}
                className="bg-surface border border-outline rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-surface-subtle text-on-surface flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[18px]">{cat.icon}</span>
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-on-surface truncate">{cat.label}</p>
                    <p className="text-xs text-on-surface-muted truncate">{cat.subtitle}</p>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[18px] text-on-surface-muted shrink-0">
                  chevron_right
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => setMobileShowDetail(false)}
              className="self-start inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-muted hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_back</span>
              <span>Settings · {activeCategoryMeta.label}</span>
            </button>
            {renderSectionContent()}
          </div>
        )}
      </div>

      {/* Explicit Account Deletion / Deactivation Confirmation Dialog */}
      {isDeleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-sidebar/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
        >
          <div className="w-full max-w-md bg-surface border border-outline rounded-xl p-6 shadow-2xl flex flex-col gap-4">
            <h2 id="delete-account-title" className="font-headline text-xl font-medium text-status-overdue-text">
              Deactivate Account?
            </h2>
            <p className="text-xs text-on-surface-muted leading-relaxed">
              This will deactivate your account and immediately revoke all active Bearer tokens. Type{' '}
              <strong className="font-mono text-on-surface">DELETE</strong> to confirm.
            </p>
            <input
              type="text"
              autoFocus
              value={deleteConfirmInput}
              onChange={(e) => setDeleteConfirmInput(e.target.value)}
              placeholder="Type DELETE"
              className="rounded-lg border border-outline bg-surface-subtle px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-status-overdue-text"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(false)}
                className="px-4 py-2 rounded-full border border-outline text-xs font-medium text-on-surface-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deactivating || deleteConfirmInput.trim().toUpperCase() !== 'DELETE'}
                onClick={handleDeactivateAccount}
                className="px-4 py-2 rounded-full bg-status-overdue-text text-white text-xs font-medium disabled:opacity-40"
              >
                {deactivating ? 'Deactivating...' : 'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

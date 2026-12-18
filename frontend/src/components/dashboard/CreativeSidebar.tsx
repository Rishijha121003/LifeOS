import React from 'react';
import type { ActiveTab } from '../../types/task';

interface CreativeSidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  notesCount?: number;
  todayCount?: number;
  incompleteCount?: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenDailyReview: () => void;
  onOpenRecovery?: () => void;
  onOpenCapture?: () => void;
  onOpenCommandCenter?: () => void;
}

export const CreativeSidebar: React.FC<CreativeSidebarProps> = ({
  activeTab,
  onSelectTab,
  incompleteCount = 0,
  onCloseMobile,
  onOpenDailyReview,
  onOpenRecovery,
  onOpenCapture,
}) => {
  const isTodayActive = activeTab === 'today' || activeTab === 'dashboard';
  const isDayActive = activeTab === 'day' || activeTab === 'planner';
  const isHealthActive = activeTab === 'health' || activeTab === 'habits';
  const isReportsActive =
    activeTab === 'reports' ||
    activeTab === 'growth' ||
    activeTab === 'goals' ||
    activeTab === 'trackers' ||
    activeTab === 'progress' ||
    activeTab === 'journeys';

  const navItems: { id: ActiveTab; label: string; isActive: boolean; icon: string; badge?: string }[] = [
    { id: 'today', label: 'Today', isActive: isTodayActive, icon: 'today' },
    { id: 'day', label: 'Day', isActive: isDayActive, icon: 'calendar_view_day' },
    { id: 'health', label: 'Health', isActive: isHealthActive, icon: 'favorite' },
    { id: 'ai', label: 'LifeOS AI', isActive: activeTab === 'ai', icon: 'auto_awesome', badge: 'Beta' },
    { id: 'notes', label: 'Notes', isActive: activeTab === 'notes', icon: 'edit_note' },
    { id: 'reports', label: 'Reports', isActive: isReportsActive, icon: 'bar_chart' },
  ];

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    onCloseMobile();
  };

  return (
    <aside
      aria-label="LifeOS Sidebar"
      className="hidden lg:flex w-60 shrink-0 bg-sidebar text-on-sidebar border-r border-sidebar-border h-screen flex-col justify-between p-gutter-lg sticky top-0 self-start z-40"
    >
      <div className="flex flex-col gap-gutter-xl">
        {/* Brand Mark */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleNavClick('today')}
            className="flex items-center gap-gutter-sm px-gutter-xs py-gutter-xs rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-sidebar"
          >
            <span className="w-7 h-7 rounded-sm bg-accent text-on-accent-deep flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">wb_twilight</span>
            </span>
            <span className="font-headline text-[22px] font-medium leading-7 tracking-tight text-on-sidebar">
              LifeOS
            </span>
          </button>
          <span className="font-mono text-xs text-on-sidebar-muted">2026</span>
        </div>

        {/* Quick Actions */}
        {onOpenCapture && (
          <button
            type="button"
            onClick={onOpenCapture}
            className="w-full inline-flex items-center justify-between gap-gutter-sm bg-sidebar-surface text-on-sidebar border border-sidebar-border text-xs font-medium px-gutter-md py-2.5 rounded-full transition-colors duration-150 hover:bg-sidebar-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-sidebar"
          >
            <span className="inline-flex items-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-[18px] text-accent"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                bolt
              </span>
              <span>Quick Actions</span>
            </span>
            <span className="font-mono text-xs text-on-sidebar-muted">K</span>
          </button>
        )}

        {/* Primary Navigation */}
        <nav aria-label="Primary workspaces" className="flex flex-col gap-gutter-xs">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={item.isActive ? 'page' : undefined}
              onClick={() => handleNavClick(item.id)}
              className={
                item.isActive
                  ? 'flex items-center gap-gutter-md bg-sidebar-surface text-on-sidebar text-sm font-medium px-gutter-md py-2.5 rounded-md border border-sidebar-border transition-colors duration-150'
                  : 'flex items-center gap-gutter-md text-on-sidebar-muted hover:text-on-sidebar hover:bg-sidebar-surface text-sm font-medium px-gutter-md py-2.5 rounded-md transition-colors duration-150'
              }
            >
              {item.isActive && <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden="true" />}
              <span
                className={`material-symbols-outlined text-[18px] ${item.isActive ? 'text-accent' : ''}`}
                style={item.isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span className="flex-1 text-left">{item.label}</span>
              {item.badge && (
                <span className="font-mono text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-sidebar-border text-on-sidebar-muted">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Bottom Settings & Daily Review / Recovery */}
      <div className="flex flex-col gap-gutter-md pt-gutter-lg border-t border-sidebar-border">
        <button
          type="button"
          onClick={() => handleNavClick('settings')}
          aria-current={activeTab === 'settings' ? 'page' : undefined}
          className={
            activeTab === 'settings'
              ? 'flex items-center gap-gutter-md bg-sidebar-surface text-on-sidebar text-sm font-medium px-gutter-md py-2 rounded-md border border-sidebar-border'
              : 'flex items-center gap-gutter-md text-on-sidebar-muted hover:text-on-sidebar text-sm font-medium px-gutter-md py-2 rounded-md transition-colors duration-150'
          }
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">settings</span>
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (incompleteCount > 0 && onOpenRecovery) {
              onOpenRecovery();
            } else {
              onOpenDailyReview();
            }
          }}
          className="flex flex-col gap-1 text-left px-3 py-2.5 rounded-lg bg-sidebar-surface border border-sidebar-border hover:bg-sidebar-border transition-colors duration-150"
        >
          <div className="flex items-center justify-between w-full">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-on-sidebar">
              <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
              {incompleteCount > 0 ? `${incompleteCount} overdue` : 'Daily Review'}
            </span>
            <span className="material-symbols-outlined text-[15px] text-on-sidebar-muted" aria-hidden="true">
              arrow_forward
            </span>
          </div>
          <span className="text-[11px] text-on-sidebar-muted leading-tight">
            {incompleteCount > 0 ? 'Review & reschedule calmly' : 'Wrap up today & log wins'}
          </span>
        </button>
      </div>
    </aside>
  );
};

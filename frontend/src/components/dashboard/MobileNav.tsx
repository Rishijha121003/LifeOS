import React from 'react';
import type { ActiveTab } from '../../types/task';

interface MobileNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenCapture?: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCapture,
}) => {
  const isToday = activeTab === 'today' || activeTab === 'dashboard';
  const isDay = activeTab === 'day' || activeTab === 'planner';
  const isHealth = activeTab === 'health' || activeTab === 'habits';
  const isAI = activeTab === 'ai';
  const isNotes = activeTab === 'notes';
  const isReports =
    activeTab === 'reports' ||
    activeTab === 'growth' ||
    activeTab === 'goals' ||
    activeTab === 'trackers' ||
    activeTab === 'progress' ||
    activeTab === 'journeys';

  const items: { id: ActiveTab; label: string; active: boolean; icon: string }[] = [
    { id: 'today', label: 'Today', active: isToday, icon: 'today' },
    { id: 'day', label: 'Day', active: isDay, icon: 'calendar_view_day' },
    { id: 'health', label: 'Health', active: isHealth, icon: 'favorite' },
    { id: 'ai', label: 'LifeOS AI', active: isAI, icon: 'auto_awesome' },
    { id: 'notes', label: 'Notes', active: isNotes, icon: 'edit_note' },
    { id: 'reports', label: 'Reports', active: isReports, icon: 'bar_chart' },
  ];

  return (
    <>
      {onOpenCapture && (
        <button
          type="button"
          aria-label="Quick Actions"
          onClick={onOpenCapture}
          className="lg:hidden fixed bottom-20 right-4 z-40 inline-flex items-center gap-1.5 bg-sidebar text-on-sidebar border border-accent font-medium text-xs px-4 py-2.5 rounded-full shadow-lg"
        >
          <span
            className="material-symbols-outlined text-[16px] text-accent"
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            bolt
          </span>
          <span>Quick Actions</span>
        </button>
      )}

      <nav
        aria-label="Workspace navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-6 items-center text-center">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={item.active ? 'page' : undefined}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center gap-0.5 py-1 ${
                item.active ? 'text-accent-text font-semibold' : 'text-on-surface-muted'
              }`}
            >
              <span
                className="material-symbols-outlined text-[20px]"
                style={item.active ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span className="text-[11px] leading-4">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
};

import React from 'react';
import type { ActiveTab } from '../../types/task';
import { BookOpen, CalendarClock, Plus, Settings } from 'lucide-react';

interface TopNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  todayCount?: number;
  notesCount?: number;
  upcomingCount?: number;
  incompleteCount?: number;
  userName?: string;
  hasLoggedReview?: boolean;
  onOpenDailyReview: () => void;
  onOpenRecovery: () => void;
  onOpenAddTask: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  todayCount = 0,
  notesCount = 0,
  upcomingCount = 0,
  incompleteCount = 0,
  userName = 'Rishi',
  hasLoggedReview = false,
  onOpenDailyReview,
  onOpenRecovery,
  onOpenAddTask,
}) => {
  const navItems: { id: ActiveTab; label: string; count?: number }[] = [
    { id: 'dashboard', label: 'Today', count: todayCount > 0 ? todayCount : undefined },
    { id: 'notes', label: 'Notes', count: notesCount > 0 ? notesCount : undefined },
    { id: 'planner', label: 'Planner' },
    { id: 'upcoming', label: 'Upcoming', count: upcomingCount > 0 ? upcomingCount : undefined },
    { id: 'habits', label: 'Habits' },
    { id: 'goals', label: 'Trackers' },
    { id: 'completed', label: 'Completed' },
  ];

  const initial = (userName || 'R').trim().charAt(0).toUpperCase();

  return (
    <header className="planner-topnav">
      <div className="planner-topnav-inner">
        <div className="planner-topnav-left">
          <button
            type="button"
            className="planner-brand-emblem"
            onClick={() => onSelectTab('dashboard')}
            title="LifeOS"
            aria-label="LifeOS Home"
          />

          <nav className="planner-nav-pills" aria-label="Main Navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`planner-nav-pill ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span className="planner-nav-count">{item.count}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="planner-topnav-right">
          <button
            type="button"
            className="topnav-icon-btn"
            onClick={onOpenAddTask}
            title="Quick create task"
            aria-label="Create new task"
          >
            <Plus size={16} />
          </button>

          {incompleteCount > 0 && (
            <button
              type="button"
              className="topnav-icon-btn"
              onClick={onOpenRecovery}
              title={`Recover ${incompleteCount} incomplete task(s)`}
              aria-label="End-of-day task recovery"
            >
              <CalendarClock size={15} />
            </button>
          )}

          <button
            type="button"
            className="topnav-icon-btn"
            onClick={onOpenDailyReview}
            title={hasLoggedReview ? 'Daily reflection logged' : 'Log daily reflection'}
            aria-label="Daily reflection"
          >
            <BookOpen size={15} />
            {hasLoggedReview && <span className="topnav-review-dot" aria-hidden="true" />}
          </button>

          <button
            type="button"
            className={`topnav-icon-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => onSelectTab('settings')}
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={15} />
          </button>

          <button
            type="button"
            className="topnav-avatar"
            onClick={() => onSelectTab('settings')}
            title={`${userName} — Settings`}
            aria-label="Profile settings"
          >
            {initial}
          </button>
        </div>
      </div>
    </header>
  );
};

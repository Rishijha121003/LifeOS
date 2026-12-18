import React from 'react';
import type { ActiveTab } from '../../types/task';
import { LayoutDashboard, CalendarCheck, CalendarDays, CheckCircle, Flame, Target, Settings } from 'lucide-react';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  todayCount?: number;
  upcomingCount?: number;
  userName?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  todayCount = 0,
  upcomingCount = 0,
  userName = 'Rishi',
}) => {
  const mainNavItems = [
    {
      id: 'dashboard' as ActiveTab,
      label: 'Dashboard',
      icon: <LayoutDashboard size={17} />,
    },
    {
      id: 'today' as ActiveTab,
      label: 'Today',
      icon: <CalendarCheck size={17} />,
      badge: todayCount > 0 ? todayCount : undefined,
    },
    {
      id: 'upcoming' as ActiveTab,
      label: 'Upcoming',
      icon: <CalendarDays size={17} />,
      badge: upcomingCount > 0 ? upcomingCount : undefined,
    },
    {
      id: 'habits' as ActiveTab,
      label: 'Habits',
      icon: <Flame size={17} />,
    },
    {
      id: 'goals' as ActiveTab,
      label: 'Goals & Trackers',
      icon: <Target size={17} />,
    },
    {
      id: 'completed' as ActiveTab,
      label: 'Completed',
      icon: <CheckCircle size={17} />,
    },
  ];

  const initial = (userName || 'R').trim().charAt(0).toUpperCase();

  return (
    <aside className="app-sidebar" aria-label="Main Navigation">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">L</div>
        <span className="sidebar-brand-title">LifeOS</span>
      </div>

      <nav className="sidebar-nav">
        <div className="sidebar-section-title">Workspace</div>
        {mainNavItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`sidebar-nav-item ${activeTab === item.id ? 'active' : ''}`}
            onClick={() => onSelectTab(item.id)}
          >
            <span className="sidebar-nav-icon">{item.icon}</span>
            <span className="sidebar-nav-label">{item.label}</span>
            {item.badge !== undefined && (
              <span className="sidebar-nav-badge">{item.badge}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button
          type="button"
          className={`sidebar-nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => onSelectTab('settings')}
        >
          <span className="sidebar-nav-icon"><Settings size={17} /></span>
          <span className="sidebar-nav-label">Settings</span>
        </button>

        <div className="sidebar-user-profile">
          <div className="sidebar-avatar">{initial}</div>
          <div className="sidebar-user-info">
            <span className="sidebar-user-name">{userName}</span>
            <span className="sidebar-user-role">Personal Workspace</span>
          </div>
        </div>
      </div>
    </aside>
  );
};

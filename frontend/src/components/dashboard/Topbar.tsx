import React from 'react';
import { Plus, Calendar, Menu } from 'lucide-react';

interface TopbarProps {
  title: string;
  onOpenAddTask: () => void;
  onToggleMobileNav?: () => void;
  userName?: string;
}

export const Topbar: React.FC<TopbarProps> = ({
  title,
  onOpenAddTask,
  onToggleMobileNav,
  userName = 'Rishi',
}) => {
  const currentDateFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const initial = (userName || 'R').trim().charAt(0).toUpperCase();

  return (
    <header className="app-topbar">
      <div className="topbar-left">
        {onToggleMobileNav && (
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={onToggleMobileNav}
            aria-label="Open mobile navigation menu"
          >
            <Menu size={20} />
          </button>
        )}
        <h1 className="topbar-title">{title}</h1>
      </div>

      <div className="topbar-right">
        <div className="topbar-date">
          <Calendar size={14} />
          <span>{currentDateFormatted}</span>
        </div>

        <button type="button" className="btn btn-primary btn-sm topbar-add-btn" onClick={onOpenAddTask}>
          <Plus size={15} /> <span>Add task</span>
        </button>

        <div className="topbar-avatar" title={userName}>
          {initial}
        </div>
      </div>
    </header>
  );
};

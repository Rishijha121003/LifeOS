import React, { useState } from 'react';
import {
  BarChart2,
  Bell,
  BookOpen,
  CalendarDays,
  Flame,
  Home,
  Palette,
  Plus,
  Search,
  Settings,
  Sparkles,
  StickyNote,
  Target,
  TrendingUp,
} from 'lucide-react';
import { AddTaskModal } from '../components/dashboard/AddTaskModal';
import { AddHabitModal } from '../components/dashboard/AddHabitModal';
import { AddGoalModal } from '../components/dashboard/AddGoalModal';
import { AddNoteModal } from '../components/forms';
import { PREVIEW_SCREENS, type PreviewScreenId } from './previewData';

export type PreviewModalTrigger =
  | null
  | { type: 'task' }
  | { type: 'event' }
  | { type: 'habit' }
  | { type: 'goal' }
  | { type: 'tracker' }
  | { type: 'note' };

interface PreviewShellProps {
  activeScreen: PreviewScreenId;
  onSelectScreen: (id: PreviewScreenId) => void;
  hidePreviewBar?: boolean;
  onOpenFormModal: (modal: PreviewModalTrigger) => void;
  activeFormModal: PreviewModalTrigger;
  onCloseFormModal: () => void;
  children: React.ReactNode;
}

export const PreviewShell: React.FC<PreviewShellProps> = ({
  activeScreen,
  onSelectScreen,
  hidePreviewBar = false,
  onOpenFormModal,
  activeFormModal,
  onCloseFormModal,
  children,
}) => {
  const [demoNotice, setDemoNotice] = useState<string | null>(null);

  const sidebarScreen: PreviewScreenId = activeScreen === 'mobile' ? 'home' : activeScreen;

  const navItems: { id: PreviewScreenId; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home size={18} /> },
    { id: 'planner', label: 'Planner', icon: <CalendarDays size={18} /> },
    { id: 'notes', label: 'Notes', icon: <StickyNote size={18} /> },
    { id: 'habits', label: 'Habits', icon: <Flame size={18} /> },
    { id: 'trackers', label: 'Trackers', icon: <BarChart2 size={18} /> },
    { id: 'goals', label: 'Goals', icon: <Target size={18} /> },
    { id: 'progress', label: 'Progress', icon: <TrendingUp size={18} /> },
    { id: 'settings', label: 'Settings', icon: <Settings size={18} /> },
  ];

  const notifyPreviewAction = (msg: string) => {
    setDemoNotice(msg);
    setTimeout(() => setDemoNotice(null), 2600);
  };

  return (
    <div className="dp-root">
      {/* Temporary Preview Navigation Bar (hidden on &chrome=clean captures) */}
      {!hidePreviewBar && (
        <div className="dp-showcase-bar" role="region" aria-label="Design preview navigation">
          <div className="dp-showcase-title">
            <Palette size={15} />
            <span>LifeOS Complete UI Design Preview</span>
            <span className="dp-showcase-badge">DESIGN PREVIEW · SAMPLE DATA</span>
          </div>

          <div className="dp-showcase-tabs">
            {PREVIEW_SCREENS.map((scr) => (
              <button
                key={scr.id}
                type="button"
                className={`dp-showcase-tab ${activeScreen === scr.id ? 'active' : ''}`}
                onClick={() => onSelectScreen(scr.id)}
              >
                {scr.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="cc-app-shell">
        {/* Shared Soft Lavender Creative Canvas Sidebar */}
        <aside className="cc-sidebar" aria-label="Primary navigation">
          <div className="cc-sidebar-brand-row">
            <button
              type="button"
              className="cc-sidebar-brand"
              onClick={() => onSelectScreen('home')}
            >
              <span className="cc-brand-sprout" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
                  <path
                    d="M15.8 25C15.8 18 11.8 11.4 4.5 9.6C4.2 17.5 8.8 24 15.8 25Z"
                    fill="url(#dp-leaf-warm)"
                  />
                  <path
                    d="M16.2 25C16.2 17.2 20.6 9.8 27.8 7.8C28.2 16.5 23.4 23.8 16.2 25Z"
                    fill="url(#dp-leaf-emerald)"
                  />
                  <path d="M16 25.5V16.5" stroke="#3E8E41" strokeWidth="1.6" strokeLinecap="round" />
                  <defs>
                    <linearGradient id="dp-leaf-warm" x1="4.5" y1="9.6" x2="15.8" y2="25" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#A3E635" />
                      <stop offset="1" stopColor="#4CAF50" />
                    </linearGradient>
                    <linearGradient id="dp-leaf-emerald" x1="27.8" y1="7.8" x2="16.2" y2="25" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#4ADE80" />
                      <stop offset="1" stopColor="#2E7D32" />
                    </linearGradient>
                  </defs>
                </svg>
              </span>
              <span className="cc-brand-name">LifeOS</span>
            </button>
          </div>

          <nav className="cc-sidebar-nav" aria-label="Workspace sections">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`cc-nav-item ${sidebarScreen === item.id ? 'active' : ''}`}
                onClick={() => onSelectScreen(item.id)}
              >
                <span className="cc-nav-icon">{item.icon}</span>
                <span className="cc-nav-label">{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="cc-sidebar-footer">
            <div className="cc-motivation-wrap">
              <div className="cc-motivation-card">
                <div className="cc-motivation-illus" aria-hidden="true">
                  <svg width="46" height="44" viewBox="0 0 46 44" fill="none">
                    <ellipse cx="23" cy="37" rx="13" ry="4.5" fill="#7C5134" />
                    <ellipse cx="23" cy="36" rx="10.5" ry="3" fill="#9A6845" />
                    <path d="M23 35C23 26.5 23 21.5 23 17.5" stroke="#539A3D" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M23 21.5C23 14.5 16.5 10.5 10.5 12C11.2 18.2 16.8 22 23 21.5Z" fill="#74C455" />
                    <path d="M23 19C23 12 29.5 8 35.5 9.5C34.8 15.8 29.2 19.6 23 19Z" fill="#5AA841" />
                  </svg>
                </div>
                <p className="cc-motivation-title">Small steps.</p>
                <p className="cc-motivation-sub">Big changes.</p>
                <div className="cc-motivation-dash" />
              </div>
              <button
                type="button"
                className="cc-motivation-btn"
                onClick={() => onSelectScreen('progress')}
                aria-label="Open progress reflection"
              >
                →
              </button>
            </div>

            <button
              type="button"
              className="cc-sidebar-pill-cta"
              onClick={() => onSelectScreen('progress')}
            >
              <Sparkles size={14} className="cc-sidebar-pill-icon" />
              <span>Daily Review</span>
            </button>
          </div>
        </aside>

        {/* Shared Topbar & Main Creative Canvas */}
        <div className={`cc-main-column ${activeScreen === 'home' ? 'is-dashboard' : ''}`}>
          <header className="cc-topbar">
            <div className="cc-topbar-left">
              <div className="cc-search-wrap">
                <div className="cc-search-box">
                  <Search size={15} className="cc-search-icon" />
                  <input
                    type="text"
                    className="cc-search-input"
                    placeholder="Search anything..."
                    readOnly
                    aria-label="Search preview"
                  />
                  <kbd className="cc-search-kbd">⌘K</kbd>
                </div>
              </div>
            </div>

            <div className="cc-topbar-right">
              <button
                type="button"
                className="cc-icon-btn"
                onClick={() => onOpenFormModal({ type: 'task' })}
                title="Preview Create Task Form"
                aria-label="Preview create task form"
              >
                <Plus size={17} />
              </button>
              <button
                type="button"
                className="cc-icon-btn"
                onClick={() => notifyPreviewAction('Illustrative preview — no live notifications')}
                aria-label="Notifications"
              >
                <Bell size={16} />
                <span className="cc-notif-dot" />
              </button>
              <button
                type="button"
                className="cc-icon-btn"
                onClick={() => onSelectScreen('progress')}
                aria-label="Daily reflection"
              >
                <BookOpen size={16} />
              </button>
              <button
                type="button"
                className="cc-avatar-btn"
                onClick={() => onSelectScreen('settings')}
                aria-label="Settings profile"
              >
                R
              </button>
            </div>
          </header>

          <main className="cc-main-content">{children}</main>
        </div>
      </div>

      {/* Reference 2 Global Forms Live Demo Modals (Sample Preview Only) */}
      <AddTaskModal
        isOpen={activeFormModal?.type === 'task' || activeFormModal?.type === 'event'}
        onClose={onCloseFormModal}
        mode={activeFormModal?.type === 'event' ? 'event' : 'task'}
        goals={[]}
        onSubmit={() => {
          notifyPreviewAction('Preview form submitted (illustrative mode)');
        }}
      />

      <AddHabitModal
        isOpen={activeFormModal?.type === 'habit'}
        onClose={onCloseFormModal}
        onSubmit={async () => {
          notifyPreviewAction('Preview Habit form submitted (illustrative mode)');
        }}
      />

      <AddGoalModal
        isOpen={activeFormModal?.type === 'goal' || activeFormModal?.type === 'tracker'}
        onClose={onCloseFormModal}
        mode={activeFormModal?.type === 'tracker' ? 'tracker' : 'goal'}
        onSubmit={async () => {
          notifyPreviewAction('Preview Goal/Tracker form submitted (illustrative mode)');
        }}
      />

      <AddNoteModal
        isOpen={activeFormModal?.type === 'note'}
        onClose={onCloseFormModal}
        onCreateNote={async () => {
          notifyPreviewAction('Preview Note form submitted (illustrative mode)');
        }}
        onUpdateNote={async () => {}}
      />

      {demoNotice && (
        <div className="toast-notification toast-info" role="status">
          <span>{demoNotice}</span>
        </div>
      )}
    </div>
  );
};

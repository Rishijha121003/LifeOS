import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ActiveTab, Task } from '../../types/task';
import type { StickyNote } from '../../types/note';
import type { Habit } from '../../types/habit';
import type { GoalDetail } from '../../types/goal';
import type { AnalyticsSummary } from '../../types/analytics';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Flame,
  Menu,
  Plus,
  Search,
  StickyNote as StickyNoteIcon,
  Target,
  X,
} from 'lucide-react';

interface CreativeTopbarProps {
  userName: string;
  tasks: Task[];
  notes: StickyNote[];
  habits: Habit[];
  goals: GoalDetail[];
  analytics: AnalyticsSummary | null;
  incompleteCount: number;
  hasLoggedReview: boolean;
  onOpenMobileMenu: () => void;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectTask: (task: Task) => void;
  onOpenAddTask: () => void;
  onOpenDailyReview: () => void;
  onOpenRecovery: () => void;
}

export const CreativeTopbar: React.FC<CreativeTopbarProps> = ({
  userName,
  tasks,
  notes,
  habits,
  goals,
  analytics,
  incompleteCount,
  hasLoggedReview,
  onOpenMobileMenu,
  onSelectTab,
  onSelectTask,
  onOpenAddTask,
  onOpenDailyReview,
  onOpenRecovery,
}) => {
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const notifWrapRef = useRef<HTMLDivElement | null>(null);

  // Cmd+K / Ctrl+K shortcut to focus global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Outside click closes dropdowns
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { tasks: [] as Task[], notes: [] as StickyNote[], habits: [] as Habit[], goals: [] as GoalDetail[] };

    return {
      tasks: tasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            (t.description || '').toLowerCase().includes(q)
        )
        .slice(0, 4),
      notes: notes
        .filter(
          (n) =>
            !n.archived &&
            ((n.title || '').toLowerCase().includes(q) ||
              (n.content || '').toLowerCase().includes(q) ||
              n.checklist_items.some((i) => i.text.toLowerCase().includes(q)))
        )
        .slice(0, 3),
      habits: habits
        .filter((h) => !h.archived && h.title.toLowerCase().includes(q))
        .slice(0, 3),
      goals: goals
        .filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            (g.category || '').toLowerCase().includes(q)
        )
        .slice(0, 3),
    };
  }, [query, tasks, notes, habits, goals]);

  const totalMatches =
    searchResults.tasks.length +
    searchResults.notes.length +
    searchResults.habits.length +
    searchResults.goals.length;

  const insights = analytics?.insights || [];
  const notifCount = (incompleteCount > 0 ? 1 : 0) + insights.length;
  const initial = (userName || 'R').trim().charAt(0).toUpperCase();

  return (
    <header className="cc-topbar">
      <div className="cc-topbar-left">
        <button
          type="button"
          className="cc-mobile-menu-btn"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} aria-hidden="true" />
        </button>

        {/* Global Search Bar (⌘K) */}
        <div className="cc-search-wrap" ref={searchWrapRef}>
          <div className="cc-search-box">
            <Search size={15} className="cc-search-icon" aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="text"
              className="cc-search-input"
              placeholder="Search anything..."
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              aria-label="Search tasks, notes, habits, and goals"
            />
            {query ? (
              <button
                type="button"
                className="cc-search-clear"
                onClick={() => {
                  setQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <X size={13} aria-hidden="true" />
              </button>
            ) : (
              <kbd className="cc-search-kbd" aria-hidden="true">⌘K</kbd>
            )}
          </div>

          {searchOpen && query.trim().length > 0 && (
            <div className="cc-dropdown-panel cc-search-dropdown" role="region" aria-label="Search results">
              {totalMatches === 0 ? (
                <div className="cc-dropdown-empty">No matches for “{query}”</div>
              ) : (
                <>
                  {searchResults.tasks.length > 0 && (
                    <div className="cc-search-group">
                      <div className="cc-search-group-label">Tasks</div>
                      {searchResults.tasks.map((t) => (
                        <button
                          key={`task-${t.id}`}
                          type="button"
                          className="cc-search-row"
                          onClick={() => {
                            setSearchOpen(false);
                            onSelectTask(t);
                          }}
                        >
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <span className="cc-search-row-text">{t.title}</span>
                          {t.due_date && <span className="cc-search-meta">{t.due_date}</span>}
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.notes.length > 0 && (
                    <div className="cc-search-group">
                      <div className="cc-search-group-label">Notes</div>
                      {searchResults.notes.map((n) => (
                        <button
                          key={`note-${n.id}`}
                          type="button"
                          className="cc-search-row"
                          onClick={() => {
                            setSearchOpen(false);
                            onSelectTab('notes');
                          }}
                        >
                          <StickyNoteIcon size={14} aria-hidden="true" />
                          <span className="cc-search-row-text">{n.title || n.content || 'Untitled note'}</span>
                          <span className="cc-search-meta">Notes</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.habits.length > 0 && (
                    <div className="cc-search-group">
                      <div className="cc-search-group-label">Habits</div>
                      {searchResults.habits.map((h) => (
                        <button
                          key={`habit-${h.id}`}
                          type="button"
                          className="cc-search-row"
                          onClick={() => {
                            setSearchOpen(false);
                            onSelectTab('habits');
                          }}
                        >
                          <Flame size={14} aria-hidden="true" />
                          <span className="cc-search-row-text">{h.title}</span>
                          <span className="cc-search-meta">{h.current_streak}d streak</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.goals.length > 0 && (
                    <div className="cc-search-group">
                      <div className="cc-search-group-label">Goals</div>
                      {searchResults.goals.map((g) => (
                        <button
                          key={`goal-${g.id}`}
                          type="button"
                          className="cc-search-row"
                          onClick={() => {
                            setSearchOpen(false);
                            onSelectTab('goals');
                          }}
                        >
                          <Target size={14} aria-hidden="true" />
                          <span className="cc-search-row-text">{g.title}</span>
                          <span className="cc-search-meta">{Math.round(g.progress_percentage)}%</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Action Controls */}
      <div className="cc-topbar-right">
        <button
          type="button"
          className="cc-icon-btn"
          onClick={onOpenAddTask}
          title="Quick add task"
          aria-label="Quick add task"
        >
          <Plus size={17} aria-hidden="true" />
        </button>

        {/* Notifications / Insights Popover */}
        <div className="cc-notif-wrap" ref={notifWrapRef}>
          <button
            type="button"
            className={`cc-icon-btn ${notifOpen ? 'active' : ''}`}
            onClick={() => setNotifOpen((prev) => !prev)}
            title="Notifications & insights"
            aria-label={`Notifications (${notifCount})`}
            aria-expanded={notifOpen}
          >
            <Bell size={16} aria-hidden="true" />
            {notifCount > 0 && <span className="cc-notif-dot" aria-hidden="true" />}
          </button>

          {notifOpen && (
            <div className="cc-dropdown-panel cc-notif-dropdown" role="region" aria-label="Notifications">
              <div className="cc-notif-header">Workspace Updates</div>

              {incompleteCount > 0 && (
                <button
                  type="button"
                  className="cc-notif-item"
                  onClick={() => {
                    setNotifOpen(false);
                    onOpenRecovery();
                  }}
                >
                  <CalendarClock size={15} className="cc-notif-icon-warn" aria-hidden="true" />
                  <div>
                    <div className="cc-notif-title">
                      {incompleteCount} incomplete {incompleteCount === 1 ? 'task' : 'tasks'} ready to recover
                    </div>
                    <div className="cc-notif-sub">Move smoothly to tomorrow or review</div>
                  </div>
                </button>
              )}

              {insights.map((ins) => (
                <div key={ins.id} className="cc-notif-item is-static">
                  <AlertTriangle size={15} className="cc-notif-icon-info" aria-hidden="true" />
                  <div>
                    <div className="cc-notif-title">{ins.title}</div>
                    <div className="cc-notif-sub">{ins.explanation}</div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                className="cc-notif-item"
                onClick={() => {
                  setNotifOpen(false);
                  onOpenDailyReview();
                }}
              >
                <BookOpen size={15} className="cc-notif-icon-sage" aria-hidden="true" />
                <div>
                  <div className="cc-notif-title">
                    {hasLoggedReview ? 'Daily reflection logged' : 'Log today’s reflection'}
                  </div>
                  <div className="cc-notif-sub">Compare planned vs. actual execution</div>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="cc-icon-btn"
          onClick={onOpenDailyReview}
          title={hasLoggedReview ? 'Daily reflection logged' : 'Daily reflection'}
          aria-label="Open daily reflection"
        >
          <BookOpen size={16} aria-hidden="true" />
          {hasLoggedReview && <span className="cc-review-dot" aria-hidden="true" />}
        </button>

        <button
          type="button"
          className="cc-avatar-btn"
          onClick={() => onSelectTab('settings')}
          title={`${userName} — Settings`}
          aria-label={`Profile settings for ${userName}`}
        >
          {initial}
        </button>
      </div>
    </header>
  );
};

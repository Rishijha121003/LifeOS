import React, { useEffect, useState } from 'react';
import { createTask } from '../api/tasks';
import type { Goal } from '../types/goal';
import type { Habit } from '../types/habit';
import type { StickyNote } from '../types/note';
import type { ActiveTab, Task } from '../types/task';
import { getTodayLocalDate } from '../utils/date';

type AIModuleKey = 'day' | 'health' | 'growth' | 'notes';
type AIPermissionLevel = 'off' | 'read' | 'propose';
type AISubView = 'landing' | 'conversation' | 'history' | 'permissions';

interface ProposedAction {
  id: string;
  label: string;
  kind: 'create_task' | 'navigate';
  payload: { title?: string; tab?: ActiveTab };
  status: 'pending' | 'approved' | 'dismissed';
}

interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  proposedAction?: ProposedAction;
}

interface AIConversation {
  id: string;
  title: string;
  moduleTag: 'Day' | 'Health' | 'Growth' | 'Notes' | 'General';
  updatedAt: string;
  messages: AIMessage[];
}

interface LifeOSAIViewProps {
  initialPrompt?: string | null;
  onConsumeInitialPrompt?: () => void;
  tasks: Task[];
  habits: Habit[];
  goals: Goal[];
  notes: StickyNote[];
  onNavigateTab: (tab: ActiveTab) => void;
  onWorkspaceMutated: () => Promise<void>;
  showToast: (msg: string) => void;
}

const PERMISSIONS_STORAGE_KEY = 'lifeos.ai.permissions.v1';
const CONVERSATIONS_STORAGE_KEY = 'lifeos.ai.conversations.v1';

const DEFAULT_PERMISSIONS: Record<AIModuleKey, AIPermissionLevel> = {
  day: 'propose',
  health: 'read',
  growth: 'read',
  notes: 'read',
};

const STARTER_PROMPTS: { label: string; moduleTag: AIConversation['moduleTag']; prompt: string }[] = [
  { label: 'Plan my day', moduleTag: 'Day', prompt: 'Plan my day based on my open and overdue tasks.' },
  { label: 'Analyze my progress', moduleTag: 'Growth', prompt: 'Analyze my recent task and goal progress.' },
  { label: 'Review my goals', moduleTag: 'Growth', prompt: 'Review my active goals and what needs attention.' },
  { label: 'Understand my habits', moduleTag: 'Health', prompt: 'Understand my habit streaks and today check-ins.' },
  { label: 'Summarize my recent notes', moduleTag: 'Notes', prompt: 'Summarize my recent sticky notes.' },
  { label: 'Help me prioritize', moduleTag: 'Day', prompt: 'Help me pick my top 3 priorities for today.' },
];

export const LifeOSAIView: React.FC<LifeOSAIViewProps> = ({
  initialPrompt = null,
  onConsumeInitialPrompt,
  tasks,
  habits,
  goals,
  notes,
  onNavigateTab,
  onWorkspaceMutated,
  showToast,
}) => {
  const [subView, setSubView] = useState<AISubView>('landing');
  const [permissions, setPermissions] = useState<Record<AIModuleKey, AIPermissionLevel>>(() => {
    try {
      const raw = localStorage.getItem(PERMISSIONS_STORAGE_KEY);
      return raw ? { ...DEFAULT_PERMISSIONS, ...JSON.parse(raw) } : DEFAULT_PERMISSIONS;
    } catch {
      return DEFAULT_PERMISSIONS;
    }
  });
  const [conversations, setConversations] = useState<AIConversation[]>(() => {
    try {
      const raw = localStorage.getItem(CONVERSATIONS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [promptInput, setPromptInput] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'All' | 'Day' | 'Health' | 'Growth' | 'Notes'>('All');

  useEffect(() => {
    try {
      localStorage.setItem(PERMISSIONS_STORAGE_KEY, JSON.stringify(permissions));
    } catch {
      // ignore storage quota
    }
  }, [permissions]);

  useEffect(() => {
    try {
      localStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // ignore storage quota
    }
  }, [conversations]);

  const buildGroundedReply = (
    prompt: string,
  ): { text: string; moduleTag: AIConversation['moduleTag']; proposedAction?: ProposedAction } => {
    const q = prompt.toLowerCase();
    const today = getTodayLocalDate();
    const openToday = tasks.filter((t) => !t.completed && !t.skipped && t.due_date === today);
    const overdue = tasks.filter((t) => !t.completed && !t.skipped && t.due_date && t.due_date < today);
    const completedToday = tasks.filter((t) => t.completed && (t.updated_at || '').slice(0, 10) === today);

    if (q.includes('habit') || q.includes('health') || q.includes('streak')) {
      if (permissions.health === 'off') {
        return {
          moduleTag: 'Health',
          text: 'Health context is currently turned Off in Context & Permissions. Enable Read Only or Propose for Health to inspect your habits.',
        };
      }
      const checkedToday = habits.filter((h) => h.completed_dates?.includes(today));
      const pending = habits.filter((h) => !h.archived && !h.completed_dates?.includes(today));
      const topStreak = habits.reduce((max, h) => (h.current_streak > max ? h.current_streak : max), 0);
      return {
        moduleTag: 'Health',
        text: `You have ${habits.filter((h) => !h.archived).length} active habits: ${checkedToday.length} completed today and ${pending.length} remaining. Highest current streak is ${topStreak} days.${
          pending.length > 0 ? ` Next up: ${pending.slice(0, 3).map((h) => h.title).join(', ')}.` : ' All habits are checked off today!'
        }`,
        proposedAction:
          permissions.health === 'propose'
            ? {
                id: `act-${Date.now()}`,
                label: 'Open Health Check-ins',
                kind: 'navigate',
                payload: { tab: 'health' },
                status: 'pending',
              }
            : undefined,
      };
    }

    if (q.includes('goal') || q.includes('progress')) {
      if (permissions.growth === 'off') {
        return {
          moduleTag: 'Growth',
          text: 'Growth context is currently turned Off in Context & Permissions. Enable Read Only or Propose for Growth to review goals.',
        };
      }
      if (goals.length === 0) {
        return {
          moduleTag: 'Growth',
          text: 'You have no active goals recorded yet. You can add one from Reports → Goals & Journeys.',
        };
      }
      const summary = goals
        .slice(0, 4)
        .map((g) => `• ${g.title}: ${Math.round(g.progress_percentage ?? 0)}%`)
        .join('\n');
      return {
        moduleTag: 'Growth',
        text: `Here is your live goal snapshot across ${goals.length} goals:\n${summary}`,
        proposedAction:
          permissions.growth === 'propose'
            ? {
                id: `act-${Date.now()}`,
                label: 'Open Reports & Goals',
                kind: 'navigate',
                payload: { tab: 'reports' },
                status: 'pending',
              }
            : undefined,
      };
    }

    if (q.includes('note') || q.includes('summarize')) {
      if (permissions.notes === 'off') {
        return {
          moduleTag: 'Notes',
          text: 'Notes context is turned Off in Context & Permissions. Enable Read Only or Propose for Notes to summarize them.',
        };
      }
      if (notes.length === 0) {
        return {
          moduleTag: 'Notes',
          text: 'Your Sticky Pinboard is currently empty. Use Quick Capture (2) to jot down a note.',
        };
      }
      const lines = notes
        .slice(0, 4)
        .map((n) => `• ${n.title || 'Untitled'}: ${(n.content ?? '').slice(0, 70)}`)
        .join('\n');
      return {
        moduleTag: 'Notes',
        text: `You have ${notes.length} pinned notes. Most recent:\n${lines}`,
      };
    }

    // Default: Day planning / prioritization
    if (permissions.day === 'off') {
      return {
        moduleTag: 'Day',
        text: 'Day context is turned Off in Context & Permissions. Enable Read Only or Propose for Day so I can plan around your tasks.',
      };
    }
    const topItems = [...openToday]
      .sort((a, b) => (a.priority === 'high' ? -1 : b.priority === 'high' ? 1 : 0))
      .slice(0, 3);

    return {
      moduleTag: 'Day',
      text: `For Today (${today}): ${completedToday.length} completed, ${openToday.length} open${
        overdue.length > 0 ? `, and ${overdue.length} overdue tasks needing review` : ''
      }.${
        topItems.length > 0
          ? `\n\nSuggested focus order:\n${topItems.map((t, i) => `${i + 1}. ${t.title} (${t.priority})`).join('\n')}`
          : '\n\nYour today queue is clear. Want to schedule a deep-focus block?'
      }`,
      proposedAction:
        permissions.day === 'propose'
          ? {
              id: `act-${Date.now()}`,
              label: topItems.length === 0 ? 'Add 45m Deep Focus Task' : 'Open Day Planner',
              kind: topItems.length === 0 ? 'create_task' : 'navigate',
              payload:
                topItems.length === 0
                  ? { title: '45m Deep Focus Session' }
                  : { tab: 'day' },
              status: 'pending',
            }
          : undefined,
    };
  };

  const sendPrompt = (text: string, forcedTag?: AIConversation['moduleTag']) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = buildGroundedReply(trimmed);
    const nowLabel = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const userMsg: AIMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: nowLabel,
    };
    const aiMsg: AIMessage = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant',
      content: reply.text,
      createdAt: nowLabel,
      proposedAction: reply.proposedAction,
    };

    if (activeConversationId && subView === 'conversation') {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === activeConversationId
            ? { ...c, updatedAt: 'Just now', messages: [...c.messages, userMsg, aiMsg] }
            : c,
        ),
      );
    } else {
      const newId = `conv-${Date.now()}`;
      const newConv: AIConversation = {
        id: newId,
        title: trimmed.length > 48 ? `${trimmed.slice(0, 48)}...` : trimmed,
        moduleTag: forcedTag ?? reply.moduleTag,
        updatedAt: 'Just now',
        messages: [userMsg, aiMsg],
      };
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newId);
      setSubView('conversation');
    }
    setPromptInput('');
  };

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      sendPrompt(initialPrompt);
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt]);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? conversations[0] ?? null;

  const handleActionDecision = async (convId: string, msgId: string, decision: 'approved' | 'dismissed') => {
    const conv = conversations.find((c) => c.id === convId);
    const msg = conv?.messages.find((m) => m.id === msgId);
    const action = msg?.proposedAction;
    if (!action) return;

    if (decision === 'approved') {
      if (action.kind === 'create_task' && action.payload.title) {
        await createTask({ title: action.payload.title, due_date: getTodayLocalDate(), priority: 'high' });
        await onWorkspaceMutated();
        showToast(`Created task "${action.payload.title}"`);
      } else if (action.kind === 'navigate' && action.payload.tab) {
        onNavigateTab(action.payload.tab);
      }
    }

    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === msgId && m.proposedAction
                  ? { ...m, proposedAction: { ...m.proposedAction, status: decision } }
                  : m,
              ),
            }
          : c,
      ),
    );
  };

  const filteredHistory = conversations.filter((c) =>
    historyFilter === 'All' ? true : c.moduleTag === historyFilter,
  );

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-outline">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-xl bg-accent-soft text-accent-text flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
          </span>
          <div>
            <h1 className="font-headline text-2xl font-medium text-on-surface">LifeOS AI</h1>
            <p className="font-mono text-[11px] text-on-surface-muted">
              Grounded workspace assistant · Local & permission-scoped
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'landing', label: 'New Chat', icon: 'add' },
            { id: 'history', label: `History (${conversations.length})`, icon: 'history' },
            { id: 'permissions', label: 'Context & Permissions', icon: 'tune' },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => {
                if (btn.id === 'landing') setActiveConversationId(null);
                setSubView(btn.id as AISubView);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border transition-colors ${
                subView === btn.id
                  ? 'bg-sidebar text-on-sidebar border-sidebar'
                  : 'bg-surface text-on-surface-muted border-outline hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">{btn.icon}</span>
              <span>{btn.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* LANDING */}
      {subView === 'landing' && (
        <div className="flex flex-col gap-6">
          <section className="bg-surface border border-outline rounded-2xl p-6 sm:p-8 flex flex-col gap-6">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="font-mono text-[11px] uppercase tracking-wider text-accent-text">
                Permission-Aware Workspace Assistant
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-normal text-on-surface">
                Think beyond tasks.
              </h2>
              <p className="text-sm text-on-surface-muted">
                Ask about your tasks, habits, goals, or notes. Responses use only the live modules you allow below.
              </p>
            </div>

            {/* Active Context Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'day', label: 'Day', icon: 'calendar_view_day' },
                  { id: 'health', label: 'Health', icon: 'favorite' },
                  { id: 'growth', label: 'Growth', icon: 'trending_up' },
                  { id: 'notes', label: 'Notes', icon: 'edit_note' },
                ] as const
              ).map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setSubView('permissions')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-outline bg-surface-subtle text-xs text-on-surface hover:border-accent"
                >
                  <span className="material-symbols-outlined text-[15px] text-accent-text">{mod.icon}</span>
                  <span>{mod.label}:</span>
                  <span className="font-mono text-[11px] uppercase text-on-surface-muted">{permissions[mod.id]}</span>
                </button>
              ))}
            </div>

            {/* Prompt Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendPrompt(promptInput);
              }}
              className="flex flex-col gap-3 bg-surface-subtle border border-outline rounded-xl p-4"
            >
              <label htmlFor="ai-landing-input" className="sr-only">
                Ask LifeOS AI
              </label>
              <textarea
                id="ai-landing-input"
                rows={2}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Ask LifeOS AI to plan your day, review habits, or summarize notes..."
                className="w-full bg-transparent border-0 p-0 text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none resize-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-on-surface-muted">
                  Reads live LifeOS data · Zero fabricated numbers
                </span>
                <button
                  type="submit"
                  disabled={!promptInput.trim()}
                  className="inline-flex items-center gap-1.5 bg-sidebar text-on-sidebar px-4 py-2 rounded-full text-xs font-medium hover:bg-sidebar-surface disabled:opacity-50"
                >
                  <span>Ask LifeOS AI</span>
                  <span className="material-symbols-outlined text-[15px]">arrow_upward</span>
                </button>
              </div>
            </form>
          </section>

          {/* 6 Starter Prompts */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {STARTER_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => sendPrompt(item.prompt, item.moduleTag)}
                className="bg-surface border border-outline rounded-xl p-4 text-left hover:border-accent hover:bg-accent-soft/20 transition-colors flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-accent-text">
                    {item.moduleTag}
                  </span>
                  <p className="text-sm font-medium text-on-surface mt-0.5">{item.label}</p>
                </div>
                <span className="material-symbols-outlined text-[18px] text-on-surface-muted">north_east</span>
              </button>
            ))}
          </section>
        </div>
      )}

      {/* ACTIVE CONVERSATION */}
      {subView === 'conversation' && activeConversation && (
        <div className="bg-surface border border-outline rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-accent-text">
                {activeConversation.moduleTag}
              </span>
              <h2 className="font-headline text-lg font-medium text-on-surface">{activeConversation.title}</h2>
            </div>
            <span className="font-mono text-xs text-on-surface-muted">{activeConversation.updatedAt}</span>
          </div>

          <div className="flex flex-col gap-4 max-h-[55vh] overflow-y-auto pr-1">
            {activeConversation.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 max-w-2xl ${
                  msg.role === 'user' ? 'self-end items-end' : 'self-start items-start'
                }`}
              >
                <div
                  className={`rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-sidebar text-on-sidebar'
                      : 'bg-surface-subtle text-on-surface border border-outline'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.proposedAction && (
                  <div className="bg-accent-soft/45 border border-accent/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 w-full">
                    <div>
                      <span className="font-mono text-[10px] uppercase text-accent-text">Proposed Action</span>
                      <p className="text-xs font-semibold text-on-surface">{msg.proposedAction.label}</p>
                    </div>
                    {msg.proposedAction.status === 'pending' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleActionDecision(activeConversation.id, msg.id, 'dismissed')}
                          className="px-3 py-1.5 rounded-full border border-outline bg-surface text-xs text-on-surface-muted"
                        >
                          Dismiss
                        </button>
                        <button
                          type="button"
                          onClick={() => handleActionDecision(activeConversation.id, msg.id, 'approved')}
                          className="px-3.5 py-1.5 rounded-full bg-sidebar text-on-sidebar text-xs font-medium"
                        >
                          Approve Action
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono text-[11px] uppercase text-on-surface-muted">
                        {msg.proposedAction.status}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(promptInput);
            }}
            className="flex items-center gap-2 bg-surface-subtle border border-outline rounded-full px-4 py-2"
          >
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Ask a follow-up question..."
              className="flex-1 bg-transparent border-0 text-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none"
            />
            <button
              type="submit"
              disabled={!promptInput.trim()}
              className="w-8 h-8 rounded-full bg-sidebar text-on-sidebar flex items-center justify-center disabled:opacity-50"
              aria-label="Send message"
            >
              <span className="material-symbols-outlined text-[16px]">arrow_upward</span>
            </button>
          </form>
        </div>
      )}

      {/* HISTORY */}
      {subView === 'history' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', 'Day', 'Health', 'Growth', 'Notes'] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setHistoryFilter(tag)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border ${
                  historyFilter === tag
                    ? 'bg-sidebar text-on-sidebar border-sidebar'
                    : 'bg-surface text-on-surface-muted border-outline'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {filteredHistory.length === 0 ? (
            <div className="bg-surface border border-outline rounded-xl p-8 text-center text-sm text-on-surface-muted">
              No saved conversations yet. Start a prompt from New Chat!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredHistory.map((conv) => (
                <article
                  key={conv.id}
                  className="bg-surface border border-outline rounded-xl p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-accent-text">
                        {conv.moduleTag}
                      </span>
                      <span className="font-mono text-[11px] text-on-surface-muted">{conv.updatedAt}</span>
                    </div>
                    <h3 className="font-title text-base font-medium text-on-surface mt-1">{conv.title}</h3>
                    <p className="text-xs text-on-surface-muted mt-1 line-clamp-2">
                      {conv.messages[conv.messages.length - 1]?.content}
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline">
                    <button
                      type="button"
                      onClick={() =>
                        setConversations((prev) => prev.filter((item) => item.id !== conv.id))
                      }
                      className="text-xs text-on-surface-muted hover:text-status-overdue-text px-2 py-1"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveConversationId(conv.id);
                        setSubView('conversation');
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-sidebar text-on-sidebar text-xs font-medium"
                    >
                      Open
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CONTEXT & PERMISSIONS */}
      {subView === 'permissions' && (
        <section className="bg-surface border border-outline rounded-2xl p-6 flex flex-col gap-5">
          <div>
            <h2 className="font-headline text-xl font-medium text-on-surface">Context & Permissions</h2>
            <p className="text-xs text-on-surface-muted mt-1">
              Control which LifeOS modules LifeOS AI can read or propose actions for.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                { id: 'day', title: 'Day', desc: 'Tasks, overdue items, and daily priorities' },
                { id: 'health', title: 'Health', desc: 'Habit streaks and today check-ins' },
                { id: 'growth', title: 'Growth', desc: 'Active goals and progress metrics' },
                { id: 'notes', title: 'Notes', desc: 'Sticky Pinboard notes and summaries' },
              ] as const
            ).map((mod) => (
              <div key={mod.id} className="border border-outline rounded-xl p-4 flex flex-col gap-3">
                <div>
                  <h3 className="font-title text-base font-medium text-on-surface">{mod.title}</h3>
                  <p className="text-xs text-on-surface-muted">{mod.desc}</p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { level: 'off', label: 'Off' },
                      { level: 'read', label: 'Read Only' },
                      { level: 'propose', label: 'Propose' },
                    ] as const
                  ).map((opt) => {
                    const active = permissions[mod.id] === opt.level;
                    return (
                      <button
                        key={opt.level}
                        type="button"
                        onClick={() => setPermissions((prev) => ({ ...prev, [mod.id]: opt.level }))}
                        className={`py-2 rounded-lg border text-xs font-medium transition-colors ${
                          active
                            ? 'bg-sidebar text-on-sidebar border-sidebar'
                            : 'bg-surface-subtle text-on-surface-muted border-outline hover:text-on-surface'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

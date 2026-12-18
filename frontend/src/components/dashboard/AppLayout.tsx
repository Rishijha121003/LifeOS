import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { ActiveTab, Task, TaskCreatePayload, TaskReorderItem, TimeBlock } from '../../types/task';
import type { Habit, HabitCreatePayload } from '../../types/habit';
import type { GoalCreatePayload, GoalDetail } from '../../types/goal';
import type {
  StickyNote,
  StickyNoteCreatePayload,
  StickyNoteUpdatePayload,
  NoteColor,
  NoteChecklistItem,
  ConvertChecklistToTaskPayload,
} from '../../types/note';
import type { AnalyticsSummary } from '../../types/analytics';
import type { DailyReviewSummary } from '../../types/review';
import {
  fetchTasks,
  createTask,
  updateTask,
  completeTask,
  reopenTask,
  skipTask,
  reorderTasks,
  deleteTask,
} from '../../api/tasks';
import {
  fetchHabits,
  createHabit,
  logHabitCompletion,
  unlogHabitCompletion,
} from '../../api/habits';
import {
  fetchGoals,
  fetchGoalDetail,
  createGoal,
} from '../../api/goals';
import {
  fetchNotes,
  createNote,
  updateNote,
  deleteNote,
  duplicateNote,
  addChecklistItem,
  updateChecklistItem,
  deleteChecklistItem,
  convertChecklistItemToTask,
} from '../../api/notes';
import { fetchAnalyticsSummary } from '../../api/analytics';
import { fetchDailyReviewSummary } from '../../api/reviews';
import { resolveWorkspaceSession } from '../../api/auth';
import { syncTabToBrowserUrl } from '../../utils/urlRoute';
import { addDays, getTodayLocalDate } from '../../utils/date';
import {
  loadTopPriorityIds,
  reconcileTopPriorityIds,
  saveTopPriorityIds,
} from '../../utils/topPriorities';
import { CreativeSidebar } from './CreativeSidebar';
import { MobileNav } from './MobileNav';
import { AddTaskModal } from './AddTaskModal';
import { AddHabitModal } from './AddHabitModal';
import { AddGoalModal } from './AddGoalModal';
import { TaskDetailModal } from './TaskDetailModal';
import { DailyReviewModal } from './DailyReviewModal';
import { SmartRecoveryModal, type RecoveryChoice } from './SmartRecoveryModal';
import { CaptureAssistantModal, type QuickActionType } from './CaptureAssistantModal';
import { DashboardView } from '../../pages/DashboardView';
import { DayView } from '../../pages/DayView';
import { HealthView } from '../../pages/HealthView';
import { HomeMoneyView } from '../../pages/HomeMoneyView';
import { LifeOSAIView } from '../../pages/LifeOSAIView';
import { ReportsView } from '../../pages/ReportsView';
import { NotesView } from '../../pages/NotesView';
import { UpcomingView } from '../../pages/UpcomingView';
import { CompletedView } from '../../pages/CompletedView';
import { SettingsView } from '../../pages/SettingsView';
import { CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import '../../styles/creative_dashboard.css';

interface AppLayoutProps {
  initialTab?: ActiveTab;
  onTabChange?: (tab: ActiveTab) => void;
  onBackToLanding: () => void;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  initialTab = 'dashboard',
  onTabChange,
  onBackToLanding,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [isCaptureOpen, setIsCaptureOpen] = useState(false);
  const [captureInitialType, setCaptureInitialType] = useState<QuickActionType | null>(null);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCaptureInitialType(null);
        setIsCaptureOpen((prev) => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (!isTyping && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCaptureInitialType(null);
        setIsCaptureOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [daySubTab, setDaySubTab] = useState<'planner' | 'focus' | 'reminders'>('planner');
  const [topPriorityIds, setTopPriorityIds] = useState<number[]>(() => loadTopPriorityIds());

  const handleUpdateTopPriorityIds = useCallback((nextIds: number[]) => {
    const saved = saveTopPriorityIds(nextIds);
    setTopPriorityIds(saved);
  }, []);

  const handleSelectTab = useCallback(
    (nextTab: ActiveTab) => {
      syncTabToBrowserUrl(nextTab, 'push');
      setActiveTab(nextTab);
      onTabChange?.(nextTab);
    },
    [onTabChange],
  );
  const [userName, setUserName] = useState<string>(
    () => localStorage.getItem('lifeos_user_name') || 'Rishi'
  );

  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [goals, setGoals] = useState<GoalDetail[]>([]);
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [archivedNotes, setArchivedNotes] = useState<StickyNote[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [reviewSummary, setReviewSummary] = useState<DailyReviewSummary | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  useEffect(() => {
    if (loading) return;
    setTopPriorityIds((prev) => {
      const reconciled = reconcileTopPriorityIds(prev, tasks);
      if (
        reconciled.length === prev.length &&
        reconciled.every((id, idx) => id === prev[idx])
      ) {
        return prev;
      }
      return saveTopPriorityIds(reconciled);
    });
  }, [loading, tasks]);

  // Modals
  const [isTaskModalOpen, setIsTaskModalOpen] = useState<boolean>(false);
  const [taskModalMode, setTaskModalMode] = useState<'task' | 'event'>('task');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultTaskDate, setDefaultTaskDate] = useState<string | undefined>(undefined);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const [isHabitModalOpen, setIsHabitModalOpen] = useState<boolean>(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState<boolean>(false);
  const [goalModalMode, setGoalModalMode] = useState<'goal' | 'tracker'>('goal');
  const [isReviewModalOpen, setIsReviewModalOpen] = useState<boolean>(false);
  const [isRecoveryModalOpen, setIsRecoveryModalOpen] = useState<boolean>(false);

  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'info';
  } | null>(null);

  const todayStr = getTodayLocalDate();

  const showToast = useCallback((text: string, type: 'success' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3000);
  }, []);

  const refreshGoals = useCallback(async () => {
    const goalList = await fetchGoals();
    const details = await Promise.all(
      goalList.map(async (g) => {
        try {
          return await fetchGoalDetail(g.id);
        } catch {
          return { ...g, milestones: [], tasks: [] } as GoalDetail;
        }
      })
    );
    setGoals(details);
  }, []);

  const refreshNotes = useCallback(async () => {
    const [activeRes, archivedRes] = await Promise.all([
      fetchNotes(false),
      fetchNotes(true),
    ]);
    setNotes(activeRes);
    setArchivedNotes(archivedRes);
  }, []);

  const refreshInsightsAndReview = useCallback(async () => {
    try {
      const [analyticsRes, reviewRes] = await Promise.all([
        fetchAnalyticsSummary(todayStr),
        fetchDailyReviewSummary(todayStr),
      ]);
      setAnalytics(analyticsRes);
      setReviewSummary(reviewRes);
    } catch {
      // Non-critical secondary panels fail gracefully
    }
  }, [todayStr]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      await resolveWorkspaceSession().catch(() => null);
      const [tasksRes, habitsRes] = await Promise.all([
        fetchTasks(),
        fetchHabits(false),
      ]);
      setTasks(tasksRes);
      setHabits(habitsRes);
      await Promise.all([refreshGoals(), refreshNotes()]);
      await refreshInsightsAndReview();
    } catch (err) {
      console.error('Failed loading workspace data:', err);
      setLoadError(
        err instanceof Error ? err.message : 'Unable to reach LifeOS backend API.'
      );
    } finally {
      setLoading(false);
    }
  }, [refreshGoals, refreshNotes, refreshInsightsAndReview]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const goalsById = useMemo(() => {
    const map: Record<number, GoalDetail> = {};
    for (const g of goals) map[g.id] = g;
    return map;
  }, [goals]);

  const handleCreateOrUpdateTask = async (
    payload: TaskCreatePayload,
    editingTaskId?: number
  ) => {
    if (editingTaskId) {
      const updated = await updateTask(editingTaskId, payload);
      setTasks((prev) => prev.map((t) => (t.id === editingTaskId ? updated : t)));
      showToast('Task updated');
    } else {
      const created = await createTask(payload);
      setTasks((prev) => [created, ...prev]);
      showToast('Task added');
    }
    setEditingTask(null);
    setDefaultTaskDate(undefined);
    await Promise.all([refreshGoals(), refreshInsightsAndReview()]);
  };

  const handleQuickCreateTask = async (payload: TaskCreatePayload) => {
    try {
      const created = await createTask(payload);
      setTasks((prev) => [created, ...prev]);
      showToast('Added to plan');
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create task', 'info');
    }
  };

  const handleQuickCreateReminder = async (title: string) => {
    try {
      const created = await createTask({
        title,
        priority: 'medium',
        due_date: null,
        due_time: null,
        estimated_duration_minutes: 30,
      });
      setTasks((prev) => [created, ...prev]);
      showToast('Reminder added');
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add reminder', 'info');
    }
  };

  const handleToggleComplete = async (task: Task) => {
    try {
      if (task.completed || task.skipped) {
        const reopened = await reopenTask(task.id);
        setTasks((prev) => prev.map((t) => (t.id === task.id ? reopened : t)));
        showToast(task.skipped ? 'Task restored' : 'Task reopened', 'info');
      } else {
        const completed = await completeTask(task.id);
        setTasks((prev) => prev.map((t) => (t.id === task.id ? completed : t)));
        showToast('Task completed');
      }
      await Promise.all([refreshGoals(), refreshInsightsAndReview()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'info');
    }
  };

  const handleSkipTask = async (task: Task) => {
    try {
      const skipped = await skipTask(task.id);
      setTasks((prev) => prev.map((t) => (t.id === task.id ? skipped : t)));
      showToast('Task marked as skipped', 'info');
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to skip task', 'info');
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    try {
      await deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      showToast('Task deleted', 'info');
      await Promise.all([refreshGoals(), refreshInsightsAndReview()]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete task', 'info');
    }
  };

  const handleRescheduleTask = async (task: Task, targetDate: string | null) => {
    try {
      const isMovingDate = targetDate !== null && targetDate !== task.due_date;
      const updated = await updateTask(task.id, {
        due_date: targetDate,
        rescheduled_from_date: isMovingDate ? task.due_date || null : task.rescheduled_from_date,
        rescheduled_count: isMovingDate
          ? (task.rescheduled_count || 0) + 1
          : task.rescheduled_count,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      showToast(targetDate ? `Moved to ${targetDate}` : 'Moved to Reminders', 'info');
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reschedule task', 'info');
    }
  };

  const handleAssignTaskToPlan = async (task: Task, dueDate: string, timeBlock: TimeBlock) => {
    try {
      const isMovingDate = task.due_date !== null && task.due_date !== dueDate;
      const updated = await updateTask(task.id, {
        due_date: dueDate,
        time_block: timeBlock,
        rescheduled_from_date: isMovingDate ? task.due_date || null : task.rescheduled_from_date,
        rescheduled_count: isMovingDate
          ? (task.rescheduled_count || 0) + 1
          : task.rescheduled_count,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      showToast(`Added to ${timeBlock} plan`);
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to plan task', 'info');
    }
  };

  const handleUnscheduleFromPlan = async (task: Task) => {
    try {
      const updated = await updateTask(task.id, {
        due_date: null,
        time_block: null,
      });
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      showToast('Moved back to Reminders', 'info');
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'info');
    }
  };

  const handleReorderTasks = async (items: TaskReorderItem[]) => {
    try {
      const updatedList = await reorderTasks(items);
      const updatedMap = new Map(updatedList.map((t) => [t.id, t]));
      setTasks((prev) => prev.map((t) => updatedMap.get(t.id) || t));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reorder tasks', 'info');
    }
  };

  const handleApplyRecovery = async (choices: Record<number, RecoveryChoice>) => {
    const tomorrowStr = addDays(todayStr, 1);
    let updatedCount = 0;

    for (const [idStr, choice] of Object.entries(choices)) {
      const taskId = parseInt(idStr, 10);
      const task = tasks.find((t) => t.id === taskId);
      if (!task || choice.action === 'keep') continue;

      if (choice.action === 'skip') {
        const res = await skipTask(task.id);
        setTasks((prev) => prev.map((t) => (t.id === task.id ? res : t)));
        updatedCount++;
      } else {
        const targetDate = choice.action === 'tomorrow' ? tomorrowStr : choice.targetDate;
        if (targetDate && targetDate !== task.due_date) {
          const res = await updateTask(task.id, {
            due_date: targetDate,
            rescheduled_from_date: task.due_date || null,
            rescheduled_count: (task.rescheduled_count || 0) + 1,
          });
          setTasks((prev) => prev.map((t) => (t.id === task.id ? res : t)));
          updatedCount++;
        }
      }
    }

    if (updatedCount > 0) {
      showToast(`Recovered ${updatedCount} ${updatedCount === 1 ? 'task' : 'tasks'}`);
      await refreshInsightsAndReview();
    }
  };

  // Sticky Notes Handlers
  const handleCreateNote = async (input: NoteColor | StickyNoteCreatePayload = 'yellow') => {
    try {
      const payload: StickyNoteCreatePayload =
        typeof input === 'string'
          ? { title: '', content: '', color: input, pinned: false }
          : { title: '', content: '', color: 'yellow', pinned: false, ...input };
      const created = await createNote(payload);
      setNotes((prev) => [created, ...prev]);
      showToast('Sticky note created');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create note', 'info');
    }
  };

  const handleUpdateNote = async (noteId: number, payload: StickyNoteUpdatePayload) => {
    const updated = await updateNote(noteId, payload);
    if (payload.archived !== undefined) {
      await refreshNotes();
      showToast(payload.archived ? 'Note archived' : 'Note restored', 'info');
    } else {
      setNotes((prev) =>
        prev
          .map((n) => (n.id === noteId ? updated : n))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      );
      setArchivedNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      await deleteNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setArchivedNotes((prev) => prev.filter((n) => n.id !== noteId));
      showToast('Note deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete note', 'info');
    }
  };

  const handleDuplicateNote = async (noteId: number) => {
    try {
      const duplicated = await duplicateNote(noteId);
      setNotes((prev) => [duplicated, ...prev]);
      showToast('Note duplicated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to duplicate note', 'info');
    }
  };

  const handleAddChecklistItem = async (noteId: number, text: string) => {
    const item = await addChecklistItem(noteId, text);
    const updater = (list: StickyNote[]) =>
      list.map((n) =>
        n.id === noteId ? { ...n, checklist_items: [...n.checklist_items, item] } : n
      );
    setNotes(updater);
    setArchivedNotes(updater);
  };

  const handleToggleChecklistItem = async (item: NoteChecklistItem) => {
    const updated = await updateChecklistItem(item.id, { checked: !item.checked });
    const updater = (list: StickyNote[]) =>
      list.map((n) =>
        n.id === item.note_id
          ? { ...n, checklist_items: n.checklist_items.map((i) => (i.id === item.id ? updated : i)) }
          : n
      );
    setNotes(updater);
    setArchivedNotes(updater);
  };

  const handleDeleteChecklistItem = async (itemId: number) => {
    await deleteChecklistItem(itemId);
    const updater = (list: StickyNote[]) =>
      list.map((n) => ({
        ...n,
        checklist_items: n.checklist_items.filter((i) => i.id !== itemId),
      }));
    setNotes(updater);
    setArchivedNotes(updater);
  };

  const handleConvertChecklistToTask = async (
    itemId: number,
    payload: ConvertChecklistToTaskPayload
  ) => {
    try {
      const res = await convertChecklistItemToTask(itemId, payload);
      setTasks((prev) =>
        prev.some((t) => t.id === res.task.id)
          ? prev.map((t) => (t.id === res.task.id ? res.task : t))
          : [res.task, ...prev]
      );
      const updater = (list: StickyNote[]) =>
        list.map((n) =>
          n.id === res.item.note_id
            ? { ...n, checklist_items: n.checklist_items.map((i) => (i.id === itemId ? res.item : i)) }
            : n
        );
      setNotes(updater);
      setArchivedNotes(updater);
      showToast('Planned as task');
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to convert item to task', 'info');
    }
  };

  const handleToggleHabitForDate = async (habit: Habit, dateStr: string) => {
    const isCompleted = (habit.completed_dates || []).includes(dateStr);
    try {
      if (isCompleted) {
        await unlogHabitCompletion(habit.id, dateStr);
        showToast('Habit check removed', 'info');
      } else {
        await logHabitCompletion(habit.id, dateStr);
        showToast('Habit logged');
      }
      const updatedHabits = await fetchHabits(false);
      setHabits(updatedHabits);
      await refreshInsightsAndReview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update habit', 'info');
    }
  };

  const handleCreateHabit = async (payload: HabitCreatePayload) => {
    await createHabit(payload);
    const updatedHabits = await fetchHabits(false);
    setHabits(updatedHabits);
    showToast('New habit created');
    await refreshInsightsAndReview();
  };

  const handleCreateGoal = async (payload: GoalCreatePayload) => {
    await createGoal(payload);
    await Promise.all([refreshGoals(), refreshInsightsAndReview()]);
    showToast('New personal tracker created');
  };

  const handleOpenEditModal = (task: Task) => {
    setEditingTask(task);
    setTaskModalMode('task');
    setDefaultTaskDate(undefined);
    setIsTaskModalOpen(true);
  };

  const handleOpenAddModal = (defaultDate?: string, modalMode: 'task' | 'event' = 'task') => {
    setEditingTask(null);
    setTaskModalMode(modalMode);
    setDefaultTaskDate(defaultDate);
    setIsTaskModalOpen(true);
  };

  const handleSaveUserName = (cleaned: string) => {
    setUserName(cleaned);
    localStorage.setItem('lifeos_user_name', cleaned);
  };

  const handleExportWorkspace = () => {
    const payload = {
      exported_at: new Date().toISOString(),
      user: userName,
      tasks,
      notes,
      habits,
      goals,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeos-export-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Workspace JSON exported');
  };

  const todayTasksCount = tasks.filter(
    (t) => !t.completed && !t.skipped && t.due_date === todayStr
  ).length;
  const incompleteRecoverableCount = tasks.filter(
    (t) => !t.completed && !t.skipped && t.due_date && t.due_date <= todayStr
  ).length;

  const renderActiveView = () => {
    if (loading) {
      return (
        <div className="view-container">
          <div className="view-loading-state">
            <div className="loading-spinner" />
            <span>Syncing with LifeOS workspace...</span>
          </div>
        </div>
      );
    }

    if (loadError) {
      return (
        <div className="view-container">
          <div className="view-error-state">
            <AlertCircle size={28} className="text-danger" />
            <h3>Could not connect to LifeOS backend</h3>
            <p>{loadError}</p>
            <button type="button" className="btn btn-primary" onClick={loadAllData}>
              <RefreshCw size={15} /> Retry connection
            </button>
          </div>
        </div>
      );
    }

    switch (activeTab) {
      case 'today':
      case 'dashboard':
        return (
          <DashboardView
            userName={userName}
            tasks={tasks}
            habits={habits}
            goals={goals}
            loading={loading}
            loadError={loadError}
            topPriorityIds={topPriorityIds}
            onUpdateTopPriorityIds={handleUpdateTopPriorityIds}
            onToggleComplete={handleToggleComplete}
            onToggleHabitForDate={handleToggleHabitForDate}
            onSelectTask={setSelectedTask}
            onOpenAddTask={() => handleOpenAddModal(undefined, 'task')}
            onOpenRecovery={() => setIsRecoveryModalOpen(true)}
            onRescheduleTask={handleRescheduleTask}
            onSkipTask={handleSkipTask}
            onOpenPlanner={() => {
              setDaySubTab('planner');
              handleSelectTab('day');
            }}
            onOpenFocusTimer={() => {
              setDaySubTab('focus');
              handleSelectTab('day');
            }}
            onNavigateTab={handleSelectTab}
          />
        );
      case 'day':
      case 'planner':
        return (
          <DayView
            todayStr={todayStr}
            tasks={tasks}
            showToast={showToast}
            initialSubTab={daySubTab}
            plannerProps={{
              userName,
              habits,
              tasks,
              topPriorityIds,
              notes,
              archivedNotes,
              goalsById,
              onCreateTask: handleQuickCreateTask,
              onToggleComplete: handleToggleComplete,
              onEditTask: handleOpenEditModal,
              onOpenAddTask: (date) => handleOpenAddModal(date, 'task'),
              onOpenScheduleEvent: (date) => handleOpenAddModal(date, 'event'),
              onAssignTaskToPlan: handleAssignTaskToPlan,
              onUnscheduleTask: handleUnscheduleFromPlan,
              onReorderTasks: handleReorderTasks,
              onOpenRecovery: () => setIsRecoveryModalOpen(true),
              onRescheduleTask: handleRescheduleTask,
              onSkipTask: handleSkipTask,
              onJumpToBoard: () => handleSelectTab('notes'),
              onPlanApplied: loadAllData,
              showToast,
              onCreateNote: handleCreateNote,
              onUpdateNote: handleUpdateNote,
              onDeleteNote: handleDeleteNote,
              onDuplicateNote: handleDuplicateNote,
              onAddChecklistItem: handleAddChecklistItem,
              onToggleChecklistItem: handleToggleChecklistItem,
              onDeleteChecklistItem: handleDeleteChecklistItem,
              onConvertChecklistToTask: handleConvertChecklistToTask,
            }}
          />
        );
      case 'health':
      case 'habits':
        return (
          <HealthView
            showToast={showToast}
            onHabitsChanged={async () => {
              const updated = await fetchHabits(false);
              setHabits(updated);
              await refreshInsightsAndReview();
            }}
          />
        );
      case 'money':
        return <HomeMoneyView showToast={showToast} />;
      case 'notes':
        return (
          <NotesView
            notes={notes}
            archivedNotes={archivedNotes}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onDuplicateNote={handleDuplicateNote}
            onAddChecklistItem={handleAddChecklistItem}
            onToggleChecklistItem={handleToggleChecklistItem}
            onDeleteChecklistItem={handleDeleteChecklistItem}
            onConvertToTask={handleConvertChecklistToTask}
            onGoToPlanner={() => handleSelectTab('day')}
          />
        );
      case 'ai':
        return (
          <LifeOSAIView
            initialPrompt={aiInitialPrompt}
            onConsumeInitialPrompt={() => setAiInitialPrompt(null)}
            tasks={tasks}
            habits={habits}
            goals={goals}
            notes={notes}
            onNavigateTab={handleSelectTab}
            onWorkspaceMutated={loadAllData}
            showToast={showToast}
          />
        );
      case 'reports':
      case 'growth':
      case 'trackers':
      case 'goals':
      case 'progress':
      case 'journeys':
        return (
          <ReportsView
            key={activeTab}
            initialSubView={activeTab === 'reports' ? 'overview' : 'goals_journeys'}
            initialGoalsSection={
              activeTab === 'goals'
                ? 'goals'
                : activeTab === 'progress'
                  ? 'progress'
                  : activeTab === 'journeys'
                    ? 'journeys'
                    : 'learning'
            }
            tasks={tasks}
            habits={habits}
            goals={goals}
            notes={notes}
            analytics={analytics}
            reviewSummary={reviewSummary}
            showToast={showToast}
            goalsProps={{
              showToast,
              onGoalsChanged: async () => {
                await refreshGoals();
                await refreshInsightsAndReview();
              },
            }}
            trackersProps={{
              tasks,
              goals,
              analytics,
              onPlanApplied: loadAllData,
              onToggleComplete: handleToggleComplete,
              onRescheduleToToday: (task) => handleRescheduleTask(task, todayStr),
              onQuickCreateReminder: handleQuickCreateReminder,
              onSelectTask: setSelectedTask,
              onViewUpcoming: () => handleSelectTab('upcoming'),
              showToast,
            }}
            progressProps={{
              tasks,
              habits,
              goals,
              analytics,
              reviewSummary,
              onOpenDailyReview: () => setIsReviewModalOpen(true),
              onOpenRecovery: () => setIsRecoveryModalOpen(true),
            }}
          />
        );
      case 'upcoming':
        return (
          <UpcomingView
            tasks={tasks}
            goalsById={goalsById}
            onToggleComplete={handleToggleComplete}
            onEdit={handleOpenEditModal}
            onDelete={handleDeleteTask}
            onOpenAddTask={() => handleOpenAddModal()}
          />
        );
      case 'completed':
        return (
          <CompletedView
            tasks={tasks}
            goalsById={goalsById}
            onToggleComplete={handleToggleComplete}
            onDelete={handleDeleteTask}
          />
        );
      case 'settings':
        return (
          <SettingsView
            userName={userName}
            onSaveUserName={handleSaveUserName}
            workspaceCounts={{
              tasks: tasks.length,
              notes: notes.length,
              habits: habits.length,
              goals: goals.length,
            }}
            onExportWorkspace={handleExportWorkspace}
            onBackToLanding={onBackToLanding}
            showToast={showToast}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen flex bg-background text-on-surface overflow-x-clip">
      <CreativeSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        notesCount={notes.length}
        todayCount={todayTasksCount}
        incompleteCount={incompleteRecoverableCount}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onOpenDailyReview={() => setIsReviewModalOpen(true)}
        onOpenRecovery={() => setIsRecoveryModalOpen(true)}
        onOpenCapture={() => setIsCaptureOpen(true)}
      />

      <div className="flex-1 min-w-0 flex flex-col bg-background">
        {/* Stitch Compact Mobile Top Bar (Desktop uses Sidebar directly, no topbar) */}
        <header className="lg:hidden sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-outline px-4 py-3 flex items-center justify-between">
          <button
            type="button"
            className="flex items-center gap-2"
            onClick={() => handleSelectTab('today')}
          >
            <span className="w-7 h-7 rounded-sm bg-accent text-on-accent-deep flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">wb_twilight</span>
            </span>
            <span className="font-headline text-[20px] font-medium text-on-surface tracking-tight">LifeOS</span>
          </button>

          <div className="flex items-center gap-2">
            {incompleteRecoverableCount > 0 && (
              <button
                type="button"
                onClick={() => setIsRecoveryModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-status-overdue-bg text-status-overdue-text text-xs font-medium"
              >
                <span>{incompleteRecoverableCount} overdue</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSelectTab('ai')}
              aria-label="LifeOS AI"
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                activeTab === 'ai'
                  ? 'bg-sidebar text-accent'
                  : 'bg-surface-subtle text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">auto_awesome</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('settings')}
              aria-label="Settings"
              className="w-9 h-9 rounded-full bg-surface-subtle text-on-surface flex items-center justify-center"
            >
              <span className="material-symbols-outlined text-[19px]" aria-hidden="true">settings</span>
            </button>
          </div>
        </header>

        <main className="flex-1 min-w-0 px-4 py-5 pb-28 lg:px-8 lg:py-8 lg:pb-12">
          {renderActiveView()}
        </main>
      </div>

      <MobileNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenCapture={() => {
          setCaptureInitialType(null);
          setIsCaptureOpen(true);
        }}
      />

      <CaptureAssistantModal
        isOpen={isCaptureOpen}
        initialType={captureInitialType}
        onClose={() => {
          setIsCaptureOpen(false);
          setCaptureInitialType(null);
        }}
        onCaptured={async (msg) => {
          await loadAllData();
          showToast(msg);
        }}
      />

      <AddTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
          setDefaultTaskDate(undefined);
          setTaskModalMode('task');
        }}
        onSubmit={handleCreateOrUpdateTask}
        taskToEdit={editingTask}
        defaultDueDate={defaultTaskDate}
        goals={goals}
        mode={taskModalMode}
      />

      <AddHabitModal
        isOpen={isHabitModalOpen}
        onClose={() => setIsHabitModalOpen(false)}
        onSubmit={handleCreateHabit}
      />

      <AddGoalModal
        isOpen={isGoalModalOpen}
        onClose={() => {
          setIsGoalModalOpen(false);
          setGoalModalMode('goal');
        }}
        onSubmit={handleCreateGoal}
        mode={goalModalMode}
      />

      <TaskDetailModal
        task={selectedTask}
        goal={selectedTask?.goal_id ? goalsById[selectedTask.goal_id] : undefined}
        onClose={() => setSelectedTask(null)}
        onToggleComplete={handleToggleComplete}
        onSkipTask={handleSkipTask}
        onEdit={handleOpenEditModal}
        onDelete={handleDeleteTask}
        onReschedule={handleRescheduleTask}
      />

      <SmartRecoveryModal
        isOpen={isRecoveryModalOpen}
        tasks={tasks}
        onClose={() => setIsRecoveryModalOpen(false)}
        onApplyRecovery={handleApplyRecovery}
        onOpenDailyReview={() => setIsReviewModalOpen(true)}
      />

      <DailyReviewModal
        isOpen={isReviewModalOpen}
        reviewDate={todayStr}
        reviewSummary={reviewSummary}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmitted={refreshInsightsAndReview}
        onOpenRecovery={() => setIsRecoveryModalOpen(true)}
        showToast={showToast}
      />

      {toastMessage && (
        <div className={`toast-notification toast-${toastMessage.type}`} role="status">
          {toastMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toastMessage.text}</span>
        </div>
      )}
    </div>
  );
};

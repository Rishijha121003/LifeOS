import React, { useState, useMemo } from 'react';
import type { Task, TaskCreatePayload, PriorityLevel } from '../../types/task';
import type { GoalDetail } from '../../types/goal';
import {
  addDays,
  formatShortDate,
  formatTimeLower12h,
  getTodayLocalDate,
  parseLocalDate,
} from '../../utils/date';
import {
  Check,
  Clock,
  MoreHorizontal,
  Plus,
} from 'lucide-react';

interface DailyScheduleCardProps {
  selectedDate: string;
  tasks: Task[];
  goalsById: Record<number, GoalDetail>;
  onToggleComplete: (task: Task) => Promise<void>;
  onSkipTask: (task: Task) => Promise<void>;
  onEdit: (task: Task) => void;
  onDelete: (taskId: number) => Promise<void>;
  onReschedule: (task: Task, targetDate: string | null) => Promise<void>;
  onSelectTask: (task: Task) => void;
  onQuickCreate: (payload: TaskCreatePayload) => Promise<void>;
  onOpenFullAddTask: (defaultDate: string) => void;
}

const PRIORITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };
const BLOCK_RANK: Record<string, number> = { morning: 0, afternoon: 1, evening: 2 };

function sortScheduleTasks(items: Task[]): Task[] {
  return [...items].sort((a, b) => {
    const aDoneOrSkip = a.completed || a.skipped ? 1 : 0;
    const bDoneOrSkip = b.completed || b.skipped ? 1 : 0;
    if (aDoneOrSkip !== bDoneOrSkip) return aDoneOrSkip - bDoneOrSkip;

    if (a.due_time && b.due_time) {
      const cmp = a.due_time.localeCompare(b.due_time);
      if (cmp !== 0) return cmp;
    } else if (a.due_time && !b.due_time) {
      return -1;
    } else if (!a.due_time && b.due_time) {
      return 1;
    }

    const bDiff =
      (a.time_block ? BLOCK_RANK[a.time_block] ?? 3 : 3) -
      (b.time_block ? BLOCK_RANK[b.time_block] ?? 3 : 3);
    if (bDiff !== 0) return bDiff;

    const orderDiff = (a.plan_order ?? 0) - (b.plan_order ?? 0);
    if (orderDiff !== 0) return orderDiff;

    const pDiff = (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1);
    if (pDiff !== 0) return pDiff;
    return a.id - b.id;
  });
}

export const DailyScheduleCard: React.FC<DailyScheduleCardProps> = ({
  selectedDate,
  tasks,
  goalsById,
  onToggleComplete,
  onSkipTask,
  onEdit,
  onDelete,
  onReschedule,
  onSelectTask,
  onQuickCreate,
  onOpenFullAddTask,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'open' | 'done'>('all');
  const [menuOpenId, setMenuOpenId] = useState<number | null>(null);
  const [customDate, setCustomDate] = useState<string>(addDays(selectedDate, 1));

  const [quickTitle, setQuickTitle] = useState('');
  const [quickTime, setQuickTime] = useState('');
  const [quickPriority, setQuickPriority] = useState<PriorityLevel>('medium');
  const [showQuickExtras, setShowQuickExtras] = useState(false);
  const [isAdding, setIsAdding] = useState(false);

  const todayStr = getTodayLocalDate();
  const weekdayName = parseLocalDate(selectedDate).toLocaleDateString('en-US', {
    weekday: 'long',
  });

  const sortedTasks = useMemo(() => sortScheduleTasks(tasks), [tasks]);
  const completedCount = useMemo(
    () => tasks.filter((t) => t.completed).length,
    [tasks]
  );

  const visibleTasks = useMemo(() => {
    if (filterMode === 'open') return sortedTasks.filter((t) => !t.completed && !t.skipped);
    if (filterMode === 'done') return sortedTasks.filter((t) => t.completed || t.skipped);
    return sortedTasks;
  }, [sortedTasks, filterMode]);

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || isAdding) return;
    setIsAdding(true);
    try {
      await onQuickCreate({
        title: quickTitle.trim(),
        due_date: selectedDate,
        due_time: quickTime || null,
        priority: quickPriority,
        estimated_duration_minutes: 30,
      });
      setQuickTitle('');
      setQuickTime('');
      setQuickPriority('medium');
      setShowQuickExtras(false);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRescheduleChoice = async (task: Task, targetDate: string | null) => {
    setMenuOpenId(null);
    await onReschedule(task, targetDate);
  };

  return (
    <section className="planner-card planner-card-stretch" aria-label="Daily schedule">
      <div className="planner-card-header">
        <h2 className="planner-card-title">{weekdayName} schedule</h2>
        <div className="planner-card-header-right">
          <span className="planner-ratio-label">
            {completedCount}/{tasks.length}
          </span>
          <button
            type="button"
            className="circle-add-btn"
            onClick={() => onOpenFullAddTask(selectedDate)}
            title="Add scheduled task"
            aria-label="Add task to schedule"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {tasks.length > 0 && (
        <div className="schedule-filter-pills" role="tablist" aria-label="Filter schedule">
          {(['all', 'open', 'done'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="tab"
              aria-selected={filterMode === mode}
              className={`schedule-filter-chip ${filterMode === mode ? 'active' : ''}`}
              onClick={() => setFilterMode(mode)}
            >
              {mode === 'all' ? 'All' : mode === 'open' ? 'Open' : 'Done'}
            </button>
          ))}
        </div>
      )}

      {visibleTasks.length === 0 ? (
        <div className="card-empty-centered">
          <p className="quiet-empty-note">
            {filterMode === 'done'
              ? 'No completed items yet for this day.'
              : `Nothing scheduled for ${weekdayName} yet. Add an entry below or plan from Sticky Notes.`}
          </p>
        </div>
      ) : (
        <div className="timeline-list">
          {visibleTasks.map((task) => {
            const linkedGoal = task.goal_id ? goalsById[task.goal_id] : undefined;
            const isMenuOpen = menuOpenId === task.id;
            const timeLabel = task.due_time
              ? formatTimeLower12h(task.due_time)
              : task.time_block
              ? task.time_block.charAt(0).toUpperCase() + task.time_block.slice(1)
              : 'Anytime';

            return (
              <div
                key={task.id}
                className={`timeline-row ${task.completed ? 'is-completed' : ''} ${
                  task.skipped ? 'is-skipped' : ''
                }`}
              >
                <button
                  type="button"
                  className={`soft-check-btn ${task.completed ? 'checked' : ''} ${
                    task.skipped ? 'skipped' : ''
                  }`}
                  onClick={() => onToggleComplete(task)}
                  aria-label={
                    task.completed || task.skipped
                      ? `Reopen ${task.title}`
                      : `Complete ${task.title}`
                  }
                >
                  <Check size={11} strokeWidth={2.5} />
                </button>

                <span className="timeline-time-col">{timeLabel}</span>

                <div className="timeline-content-col">
                  <button
                    type="button"
                    className="timeline-title-btn"
                    onClick={() => onSelectTask(task)}
                  >
                    {task.title}
                  </button>

                  {task.description && (
                    <p className="timeline-subtext">{task.description}</p>
                  )}

                  {(task.skipped ||
                    task.priority === 'high' ||
                    (task.due_time && task.time_block) ||
                    linkedGoal ||
                    Boolean(task.rescheduled_count && task.rescheduled_count > 0)) && (
                    <div className="timeline-inline-meta">
                      {task.skipped && <span className="mini-pill mini-pill-skipped">Skipped</span>}
                      {task.priority === 'high' && !task.skipped && (
                        <span className="mini-pill mini-pill-high">High</span>
                      )}
                      {task.due_time && task.time_block && (
                        <span className="mini-pill mini-pill-block">{task.time_block}</span>
                      )}
                      {linkedGoal && (
                        <span className="mini-pill mini-pill-goal">{linkedGoal.title}</span>
                      )}
                      {Boolean(task.rescheduled_count && task.rescheduled_count > 0) && (
                        <span className="mini-pill mini-pill-moved">
                          Moved {task.rescheduled_count}x
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="row-menu-anchor">
                  <button
                    type="button"
                    className="row-dots-btn"
                    title="Task actions"
                    aria-label={`Actions for ${task.title}`}
                    aria-expanded={isMenuOpen}
                    onClick={() => {
                      setCustomDate(addDays(selectedDate, 1));
                      setMenuOpenId(isMenuOpen ? null : task.id);
                    }}
                  >
                    <MoreHorizontal size={15} />
                  </button>

                  {isMenuOpen && (
                    <div className="row-menu-popover" role="menu" aria-label="Task actions">
                      <button
                        type="button"
                        className="row-menu-item"
                        onClick={() => {
                          setMenuOpenId(null);
                          onSelectTask(task);
                        }}
                      >
                        <span>View details</span>
                      </button>

                      {!task.completed && !task.skipped && (
                        <button
                          type="button"
                          className="row-menu-item"
                          onClick={() => {
                            setMenuOpenId(null);
                            onEdit(task);
                          }}
                        >
                          <span>Edit task</span>
                        </button>
                      )}

                      {task.skipped ? (
                        <button
                          type="button"
                          className="row-menu-item"
                          onClick={() => {
                            setMenuOpenId(null);
                            onToggleComplete(task);
                          }}
                        >
                          <span>Restore task</span>
                        </button>
                      ) : (
                        !task.completed && (
                          <>
                            <div className="row-menu-divider" />
                            <div className="row-menu-section-label">Reschedule / recover</div>
                            <button
                              type="button"
                              className="row-menu-item"
                              onClick={() => handleRescheduleChoice(task, addDays(todayStr, 1))}
                            >
                              <span>Tomorrow</span>
                              <span className="text-muted">{formatShortDate(addDays(todayStr, 1))}</span>
                            </button>
                            <button
                              type="button"
                              className="row-menu-item"
                              onClick={() => handleRescheduleChoice(task, addDays(todayStr, 7))}
                            >
                              <span>Next week</span>
                              <span className="text-muted">{formatShortDate(addDays(todayStr, 7))}</span>
                            </button>
                            <button
                              type="button"
                              className="row-menu-item"
                              onClick={() => handleRescheduleChoice(task, null)}
                            >
                              <span>Move to Reminders</span>
                            </button>
                            <button
                              type="button"
                              className="row-menu-item"
                              onClick={() => {
                                setMenuOpenId(null);
                                onSkipTask(task);
                              }}
                            >
                              <span>Skip for today</span>
                            </button>
                            <div className="reschedule-date-row">
                              <input
                                type="date"
                                className="reschedule-date-input"
                                value={customDate}
                                onChange={(e) => setCustomDate(e.target.value)}
                                aria-label="Pick custom reschedule date"
                              />
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => customDate && handleRescheduleChoice(task, customDate)}
                              >
                                Move
                              </button>
                            </div>
                          </>
                        )
                      )}

                      <div className="row-menu-divider" />
                      <button
                        type="button"
                        className="row-menu-item danger"
                        onClick={() => {
                          setMenuOpenId(null);
                          onDelete(task.id);
                        }}
                      >
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sleek Bottom Quick Add */}
      <form className="sleek-quick-add-wrap" onSubmit={handleQuickAddSubmit}>
        <div className="sleek-quick-add-row">
          <input
            type="text"
            className="sleek-quick-input"
            placeholder={`Add to ${weekdayName.toLowerCase()} schedule...`}
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            disabled={isAdding}
            aria-label="Quick add task title"
          />
          <button
            type="button"
            className={`sleek-quick-icon-btn ${showQuickExtras || quickTime ? 'active' : ''}`}
            onClick={() => setShowQuickExtras((prev) => !prev)}
            title="Set time & priority"
            aria-label="Toggle time and priority options"
          >
            <Clock size={14} />
          </button>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!quickTitle.trim() || isAdding}
          >
            {isAdding ? '...' : 'Add'}
          </button>
        </div>

        {showQuickExtras && (
          <div className="sleek-quick-extras">
            <input
              type="time"
              className="sleek-quick-time"
              value={quickTime}
              onChange={(e) => setQuickTime(e.target.value)}
              disabled={isAdding}
              aria-label="Optional scheduled time"
            />
            <select
              className="sleek-quick-priority"
              value={quickPriority}
              onChange={(e) => setQuickPriority(e.target.value as PriorityLevel)}
              disabled={isAdding}
              aria-label="Task priority"
            >
              <option value="low">Low priority</option>
              <option value="medium">Medium priority</option>
              <option value="high">High priority</option>
            </select>
          </div>
        )}
      </form>
    </section>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import type { ReplanSuggestion, TaskRecommendation } from '../../types/planning';
import type { Task } from '../../types/task';
import { fetchPlanningSuggestion, applyPlanningPlan } from '../../api/planning';
import { ApplyPlanModal } from './ApplyPlanModal';
import { addDays, getTodayLocalDate } from '../../utils/date';
import {
  Zap,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  Clock,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  EyeOff,
} from 'lucide-react';

interface SmartPlanWidgetProps {
  tasks: Task[];
  onPlanApplied: () => Promise<void>;
  showToast: (text: string, type?: 'success' | 'info') => void;
  defaultExpanded?: boolean;
}

export const SmartPlanWidget: React.FC<SmartPlanWidgetProps> = ({
  tasks,
  onPlanApplied,
  showToast,
  defaultExpanded = false,
}) => {
  const [suggestion, setSuggestion] = useState<ReplanSuggestion | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(defaultExpanded);
  const [isApplyModalOpen, setIsApplyModalOpen] = useState<boolean>(false);
  const [isApplying, setIsApplying] = useState<boolean>(false);

  const todayStr = getTodayLocalDate();
  const tomorrowStr = addDays(todayStr, 1);

  const todayTasks = tasks.filter((t) => t.due_date === todayStr || !t.due_date);
  const pendingTodayTasks = todayTasks.filter((t) => !t.completed);
  const completedTodayTasks = todayTasks.filter((t) => t.completed);

  const loadSuggestion = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const now = new Date();
      const localTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const data = await fetchPlanningSuggestion(undefined, localTime, todayStr);
      setSuggestion(data);
    } catch (err: unknown) {
      console.warn('Backend planning API unreachable, computing local estimate:', err);
      const now = new Date();
      const currentHours = now.getHours();
      const currentMins = now.getMinutes();
      const formattedCurrentTime = `${String(currentHours).padStart(2, '0')}:${String(currentMins).padStart(2, '0')}`;
      const dayEndTime = '23:00';
      const availableMins = Math.max(0, (23 - currentHours) * 60 - currentMins);

      let totalAllocated = 0;
      const doNow: TaskRecommendation[] = [];
      const moveToTomorrow: TaskRecommendation[] = [];

      for (const task of pendingTodayTasks) {
        const duration = task.estimated_duration_minutes || 30;
        if (totalAllocated + duration <= availableMins) {
          totalAllocated += duration;
          doNow.push({
            id: task.id,
            title: task.title,
            priority: task.priority,
            estimated_duration_minutes: duration,
            due_time: task.due_time,
            reason: `${duration} min task fits within remaining ${availableMins} min window tonight.`,
            score: task.priority === 'high' ? 300 : task.priority === 'medium' ? 200 : 100,
          });
        } else {
          moveToTomorrow.push({
            id: task.id,
            title: task.title,
            priority: task.priority,
            estimated_duration_minutes: duration,
            due_time: task.due_time,
            reason: `Exceeds remaining available capacity (${availableMins - totalAllocated} min left).`,
            score: task.priority === 'high' ? 300 : task.priority === 'medium' ? 200 : 100,
          });
        }
      }

      setSuggestion({
        current_time: formattedCurrentTime,
        day_end_time: dayEndTime,
        available_minutes: availableMins,
        summary: `You have ${availableMins} minutes available tonight. ${doNow.length} task(s) fit into your schedule; ${moveToTomorrow.length} recommended for tomorrow.`,
        do_now: doNow,
        move_to_tomorrow: moveToTomorrow,
      });
    } finally {
      setLoading(false);
    }
  }, [pendingTodayTasks, todayStr]);

  useEffect(() => {
    loadSuggestion();
  }, [tasks]);

  const handleApplyConfirm = async () => {
    if (!suggestion || suggestion.move_to_tomorrow.length === 0) return;
    setIsApplying(true);
    try {
      const taskIds = suggestion.move_to_tomorrow.map((t) => t.id);
      await applyPlanningPlan({
        reschedule_task_ids: taskIds,
        target_date: tomorrowStr,
      });
      showToast(`Rescheduled ${taskIds.length} task(s) to tomorrow`, 'success');
      setIsApplyModalOpen(false);
      await onPlanApplied();
    } catch (err: unknown) {
      console.error('Failed to apply plan:', err);
      showToast(err instanceof Error ? err.message : 'Failed to apply recommendation', 'info');
    } finally {
      setIsApplying(false);
    }
  };

  if (isDismissed || todayTasks.length === 0) return null;

  if (loading && !suggestion) {
    return (
      <div className="smart-plan-widget smart-plan-loading">
        <div className="smart-plan-header">
          <div className="skeleton-title" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="smart-plan-widget smart-plan-error">
        <div className="smart-plan-status-content">
          <AlertCircle size={18} className="status-icon icon-error" />
          <div>
            <h3 className="status-title">Couldn't generate capacity plan</h3>
            <p className="status-text">{error}</p>
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={loadSuggestion}>
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  if (pendingTodayTasks.length === 0 && completedTodayTasks.length > 0) {
    return null;
  }

  const doNowList = suggestion?.do_now || [];
  const moveToTomorrowList = suggestion?.move_to_tomorrow || [];
  const noRescheduleNeeded = moveToTomorrowList.length === 0;

  return (
    <>
      <div className="smart-plan-widget">
        <div className="smart-plan-header">
          <div className="smart-plan-title-block">
            <div className="smart-plan-badge">
              <Zap size={14} /> Smart capacity plan
            </div>
            <span className="smart-plan-time-meta">
              <strong>{suggestion?.available_minutes ?? 0} min</strong> left until{' '}
              <strong>{suggestion?.day_end_time || '23:00'}</strong>
              {noRescheduleNeeded
                ? ` · all ${doNowList.length} fit`
                : ` · ${doNowList.length} fit, ${moveToTomorrowList.length} overflow`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {!noRescheduleNeeded && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setIsApplyModalOpen(true)}
              >
                <Sparkles size={13} /> Balance day
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
            >
              {isExpanded ? (
                <>
                  Hide <ChevronUp size={14} />
                </>
              ) : (
                <>
                  Details <ChevronDown size={14} />
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-dismiss-icon"
              onClick={() => setIsDismissed(true)}
              title="Dismiss capacity plan for this session"
              aria-label="Dismiss Smart Plan widget"
            >
              <EyeOff size={15} />
            </button>
          </div>
        </div>

        {isExpanded && (
          <div style={{ marginTop: 12 }}>
            <p className="smart-plan-summary">{suggestion?.summary}</p>

            {noRescheduleNeeded ? (
              <div className="smart-plan-no-reschedule-banner">
                <CheckCircle2 size={16} className="icon-success" />
                <span>
                  All {doNowList.length} remaining task(s) fit comfortably before {suggestion?.day_end_time || '23:00'}.
                </span>
              </div>
            ) : (
              <div className="smart-plan-sections-grid">
                <div className="smart-plan-column">
                  <div className="column-label label-do-now">
                    <span>Do today</span>
                    <span className="column-count">{doNowList.length}</span>
                  </div>
                  <div className="recommendation-cards-list">
                    {doNowList.map((task) => (
                      <div key={task.id} className="recommendation-card card-do-now">
                        <div className="card-top-row">
                          <span className="task-name">{task.title}</span>
                          <span className={`priority-badge priority-${task.priority}`}>
                            {task.priority}
                          </span>
                        </div>
                        <div className="card-meta-row">
                          <span><Clock size={12} /> {task.estimated_duration_minutes}m</span>
                          {task.due_time && <span>Due {task.due_time}</span>}
                        </div>
                        <p className="card-reason">{task.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="smart-plan-column">
                  <div className="column-label label-tomorrow">
                    <span>Move to tomorrow</span>
                    <span className="column-count">{moveToTomorrowList.length}</span>
                  </div>
                  <div className="recommendation-cards-list">
                    {moveToTomorrowList.map((task) => (
                      <div key={task.id} className="recommendation-card card-tomorrow">
                        <div className="card-top-row">
                          <span className="task-name">{task.title}</span>
                          <span className={`priority-badge priority-${task.priority}`}>
                            {task.priority}
                          </span>
                        </div>
                        <div className="card-meta-row">
                          <span><Clock size={12} /> {task.estimated_duration_minutes}m</span>
                          <span><ArrowRight size={12} /> Tomorrow</span>
                        </div>
                        <p className="card-reason">{task.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {!noRescheduleNeeded && (
              <div className="smart-plan-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setIsApplyModalOpen(true)}
                >
                  <Sparkles size={14} /> Apply recommended plan
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <ApplyPlanModal
        isOpen={isApplyModalOpen}
        onClose={() => setIsApplyModalOpen(false)}
        onConfirm={handleApplyConfirm}
        tasksToMove={moveToTomorrowList}
        targetDate={tomorrowStr}
        isApplying={isApplying}
      />
    </>
  );
};

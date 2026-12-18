import React from 'react';
import type { Task } from '../types/task';
import type { GoalDetail } from '../types/goal';
import { TaskList } from '../components/dashboard/TaskList';
import { formatReadableDate, getTodayLocalDate } from '../utils/date';
import { Calendar, Plus } from 'lucide-react';

interface TodayViewProps {
  tasks: Task[];
  goalsById?: Record<number, GoalDetail>;
  onToggleComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (taskId: number) => void;
  onOpenAddTask: () => void;
}

export const TodayView: React.FC<TodayViewProps> = ({
  tasks,
  goalsById,
  onToggleComplete,
  onEdit,
  onDelete,
  onOpenAddTask,
}) => {
  const todayStr = getTodayLocalDate();
  const todayTasks = tasks.filter((t) => t.due_date === todayStr || !t.due_date);
  const completedCount = todayTasks.filter((t) => t.completed).length;
  const totalCount = todayTasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="view-container">
      <div className="view-header-card">
        <div className="view-header-main">
          <div>
            <div className="view-date-chip">
              <Calendar size={14} /> {formatReadableDate(todayStr)}
            </div>
            <h2 className="view-page-title">Today's Focus</h2>
          </div>
          <button type="button" className="btn btn-primary" onClick={onOpenAddTask}>
            <Plus size={16} /> Add task
          </button>
        </div>

        <div className="today-progress-card">
          <div className="today-progress-info">
            <span className="today-progress-label">Execution progress</span>
            <span className="today-progress-count">
              {completedCount} / {totalCount} completed ({progressPercent}%)
            </span>
          </div>
          <div className="progress-bar-bg">
            <div
              className="progress-bar-fill"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="view-content-section">
        <TaskList
          tasks={todayTasks}
          goalsById={goalsById}
          onToggleComplete={onToggleComplete}
          onEdit={onEdit}
          onDelete={onDelete}
          emptyMessage="You have no tasks set for today. Add one to get started."
        />
      </div>
    </div>
  );
};

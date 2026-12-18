import React from 'react';
import type { Task } from '../../types/task';
import type { GoalDetail } from '../../types/goal';
import { formatDuration, formatTime12h } from '../../utils/date';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  Repeat,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react';

interface TaskCardProps {
  task: Task;
  goalsById?: Record<number, GoalDetail>;
  onToggleComplete: (task: Task) => void;
  onEdit?: (task: Task) => void;
  onDelete: (taskId: number) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  goalsById,
  onToggleComplete,
  onEdit,
  onDelete,
}) => {
  const getPriorityBadgeClass = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'priority-badge priority-high';
      case 'medium':
        return 'priority-badge priority-medium';
      default:
        return 'priority-badge priority-low';
    }
  };

  const priorityLabel =
    task.priority === 'high' ? 'High' : task.priority === 'medium' ? 'Medium' : 'Low';
  const linkedGoal = task.goal_id && goalsById ? goalsById[task.goal_id] : undefined;

  return (
    <div className={`task-card ${task.completed ? 'task-completed' : ''}`}>
      <button
        type="button"
        className="task-checkbox-btn"
        onClick={() => onToggleComplete(task)}
        aria-label={task.completed ? 'Mark task as incomplete' : 'Mark task as completed'}
      >
        {task.completed ? (
          <CheckCircle2 className="task-checkbox-icon icon-completed" size={20} />
        ) : (
          <Circle className="task-checkbox-icon icon-pending" size={20} />
        )}
      </button>

      <div className="task-details">
        <div className="task-title-row">
          <span className="task-title">{task.title}</span>
          <span className={getPriorityBadgeClass(task.priority)}>
            {priorityLabel}
          </span>
        </div>

        {task.description && <p className="task-description">{task.description}</p>}

        <div className="task-meta-row">
          <span className="task-meta-item">
            <Clock size={12} /> {formatDuration(task.estimated_duration_minutes)}
          </span>
          {task.due_time && (
            <span className="task-meta-item">
              {formatTime12h(task.due_time)}
            </span>
          )}
          {task.due_date && (
            <span className="task-meta-item">
              <Calendar size={12} /> {task.due_date}
            </span>
          )}
          {Boolean(task.rescheduled_count && task.rescheduled_count > 0) && (
            <span className="task-meta-item task-rescheduled-badge">
              <Repeat size={12} /> Moved {task.rescheduled_count}x
            </span>
          )}
          {Boolean(task.goal_id) && (
            <span className="task-meta-item task-goal-badge">
              <Target size={12} /> {linkedGoal ? linkedGoal.title : 'Linked goal'}
            </span>
          )}
        </div>
      </div>

      <div className="task-actions">
        {task.completed ? (
          <button
            type="button"
            className="task-action-btn"
            title="Reopen task"
            onClick={() => onToggleComplete(task)}
          >
            <RotateCcw size={15} />
          </button>
        ) : (
          onEdit && (
            <button
              type="button"
              className="task-action-btn"
              title="Edit task"
              onClick={() => onEdit(task)}
            >
              <Edit3 size={15} />
            </button>
          )
        )}
        <button
          type="button"
          className="task-action-btn task-action-delete"
          title="Delete task"
          onClick={() => onDelete(task.id)}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
};

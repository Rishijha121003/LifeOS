import React, { useState } from 'react';
import type { GoalDetail, GoalMilestone } from '../../types/goal';
import { formatShortDate } from '../../utils/date';
import { Check, MoreHorizontal, Plus, Square } from 'lucide-react';

interface PersonalTrackersCardProps {
  goals: GoalDetail[];
  onToggleMilestone: (milestone: GoalMilestone) => Promise<void>;
  onOpenAddGoal: () => void;
  onViewAllGoals: () => void;
}

export const PersonalTrackersCard: React.FC<PersonalTrackersCardProps> = ({
  goals,
  onToggleMilestone,
  onOpenAddGoal,
  onViewAllGoals,
}) => {
  const [expandedGoalId, setExpandedGoalId] = useState<number | null>(null);

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedCount = goals.filter((g) => g.status === 'completed').length;

  return (
    <section className="planner-card planner-card-stretch" aria-label="Personal trackers">
      <div className="planner-card-header">
        <h2 className="planner-card-title">Trackers</h2>
        <div className="planner-card-header-right">
          <span className="planner-ratio-label">
            {completedCount}/{activeGoals.length + completedCount}
          </span>
          <button
            type="button"
            className="circle-add-btn"
            onClick={onOpenAddGoal}
            title="New personal tracker"
            aria-label="Add personal tracker"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {activeGoals.length === 0 ? (
        <div className="card-empty-centered">
          <p className="quiet-empty-note">
            No personal trackers yet. Create trackers for Study / DSA, Coding, Projects, or Reading to follow milestones and linked tasks.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenAddGoal}
          >
            <Plus size={13} /> Add tracker
          </button>
        </div>
      ) : (
        <div className="tracker-rows-list">
          {activeGoals.map((goal) => {
            const pct = Math.round(goal.progress_percentage || 0);
            const sortedMilestones = (goal.milestones || [])
              .slice()
              .sort((a, b) => a.order_index - b.order_index || a.id - b.id);
            const nextMilestone = sortedMilestones.find((m) => !m.completed);
            const totalMs = sortedMilestones.length;
            const doneMs = sortedMilestones.filter((m) => m.completed).length;
            const totalTasks = goal.tasks?.length || 0;
            const doneTasks = (goal.tasks || []).filter((t) => t.completed).length;
            const isExpanded = expandedGoalId === goal.id;
            const isFullyDone = pct === 100 && (totalMs > 0 || totalTasks > 0);

            return (
              <div key={goal.id} className="tracker-row-block">
                <div className="tracker-row-main">
                  <button
                    type="button"
                    className={`soft-check-btn ${isFullyDone ? 'checked' : ''}`}
                    onClick={() => {
                      if (nextMilestone) {
                        onToggleMilestone(nextMilestone);
                      } else {
                        setExpandedGoalId(isExpanded ? null : goal.id);
                      }
                    }}
                    title={
                      nextMilestone
                        ? `Complete next step: ${nextMilestone.title}`
                        : 'Inspect tracker'
                    }
                    aria-label={
                      nextMilestone
                        ? `Complete ${nextMilestone.title}`
                        : `Inspect ${goal.title}`
                    }
                  >
                    <Check size={11} strokeWidth={2.5} />
                  </button>

                  <div className="tracker-row-body">
                    <div className="tracker-row-title">{goal.title}</div>
                    <div className="tracker-row-sub">
                      <span>{goal.category || 'General'}</span>
                      <span>·</span>
                      <span>
                        {totalMs > 0
                          ? `${doneMs}/${totalMs} steps (${pct}%)`
                          : `${pct}%`}
                      </span>
                      {totalTasks > 0 && (
                        <>
                          <span>·</span>
                          <span>{doneTasks}/{totalTasks} tasks</span>
                        </>
                      )}
                      {goal.target_date && (
                        <>
                          <span>·</span>
                          <span>Due {formatShortDate(goal.target_date)}</span>
                        </>
                      )}
                    </div>

                    <div className="tracker-thin-track">
                      <div className="tracker-thin-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <button
                    type="button"
                    className="row-dots-btn"
                    onClick={() => setExpandedGoalId(isExpanded ? null : goal.id)}
                    title={sortedMilestones.length > 0 ? 'Show milestones' : 'Manage trackers'}
                    aria-label={`Details for ${goal.title}`}
                    aria-expanded={isExpanded}
                  >
                    <MoreHorizontal size={15} />
                  </button>
                </div>

                {isExpanded && (
                  <div className="tracker-inline-milestones">
                    {sortedMilestones.length === 0 ? (
                      <span className="quiet-empty-note">No milestones added yet.</span>
                    ) : (
                      sortedMilestones.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          className={`tracker-ms-btn ${m.completed ? 'done' : ''}`}
                          onClick={() => onToggleMilestone(m)}
                        >
                          {m.completed ? (
                            <Check size={12} className="text-success" />
                          ) : (
                            <Square size={12} className="text-muted" />
                          )}
                          <span>{m.title}</span>
                        </button>
                      ))
                    )}
                    <button
                      type="button"
                      className="card-footer-link"
                      style={{ marginTop: 2 }}
                      onClick={onViewAllGoals}
                    >
                      Manage in Trackers
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {activeGoals.length > 0 && (
        <div style={{ marginTop: 'auto', paddingTop: 10 }}>
          <button type="button" className="card-footer-link" style={{ marginTop: 0 }} onClick={onViewAllGoals}>
            Manage all trackers
          </button>
        </div>
      )}
    </section>
  );
};

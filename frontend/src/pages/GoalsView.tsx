import React, { useEffect, useMemo, useState } from 'react';
import type { Goal, GoalCreatePayload, GoalDetail, GoalMilestone, GoalStatus } from '../types/goal';
import {
  createGoal,
  createMilestone,
  deleteGoal,
  deleteMilestone,
  fetchGoalDetail,
  fetchGoals,
  updateGoal,
  updateMilestone,
} from '../api/goals';
import { AddGoalModal } from '../components/dashboard/AddGoalModal';
import { MilestoneList } from '../components/dashboard/MilestoneList';
import { formatShortDate } from '../utils/date';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Code2,
  Edit3,
  Plus,
  RefreshCw,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';

interface GoalsViewProps {
  showToast: (text: string, type?: 'success' | 'info') => void;
  onGoalsChanged?: () => Promise<void>;
}

export const GoalsView: React.FC<GoalsViewProps> = ({ showToast, onGoalsChanged }) => {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalDetails, setGoalDetails] = useState<Record<number, GoalDetail>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedGoalId, setSelectedGoalId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingGoal, setEditingGoal] = useState<GoalDetail | null>(null);

  const loadGoals = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGoals();
      setGoals(data);

      const detailPairs = await Promise.all(
        data.map(async (g) => {
          try {
            const detail = await fetchGoalDetail(g.id);
            return [g.id, detail] as const;
          } catch {
            return null;
          }
        }),
      );
      const detailsMap: Record<number, GoalDetail> = {};
      for (const pair of detailPairs) {
        if (pair) detailsMap[pair[0]] = pair[1];
      }
      setGoalDetails(detailsMap);
      setSelectedGoalId((prev) =>
        prev && data.some((g) => g.id === prev) ? prev : data[0]?.id ?? null,
      );
    } catch (err) {
      console.error('Error fetching goals:', err);
      setError('Unable to load goals from backend engine.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGoals();
  }, []);

  const syncAfterChange = async () => {
    await loadGoals();
    if (onGoalsChanged) await onGoalsChanged();
  };

  const handleCreateOrUpdateGoal = async (payload: GoalCreatePayload, editingId?: number) => {
    if (editingId) {
      await updateGoal(editingId, payload);
      showToast('Goal updated successfully');
    } else {
      const created = await createGoal(payload);
      setSelectedGoalId(created.id);
      showToast('New goal created');
    }
    await syncAfterChange();
  };

  const handleUpdateStatus = async (goalId: number, status: GoalStatus) => {
    try {
      await updateGoal(goalId, { status });
      showToast(`Goal status changed to ${status}`);
      await syncAfterChange();
    } catch {
      showToast('Failed to update goal status', 'info');
    }
  };

  const handleDeleteGoal = async (goalId: number) => {
    try {
      await deleteGoal(goalId);
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      showToast('Goal deleted', 'info');
      await syncAfterChange();
    } catch {
      showToast('Failed to delete goal', 'info');
    }
  };

  const handleToggleMilestone = async (milestone: GoalMilestone) => {
    try {
      await updateMilestone(milestone.id, { completed: !milestone.completed });
      showToast(milestone.completed ? 'Milestone reopened' : 'Milestone completed');
      await syncAfterChange();
    } catch {
      showToast('Failed to update milestone', 'info');
    }
  };

  const handleAddMilestone = async (goalId: number, title: string) => {
    try {
      await createMilestone(goalId, { title });
      showToast('New milestone added');
      await syncAfterChange();
    } catch {
      showToast('Failed to add milestone', 'info');
    }
  };

  const handleDeleteMilestone = async (milestoneId: number) => {
    try {
      await deleteMilestone(milestoneId);
      showToast('Milestone removed', 'info');
      await syncAfterChange();
    } catch {
      showToast('Failed to delete milestone', 'info');
    }
  };

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(goals.map((g) => g.category).filter(Boolean)))],
    [goals],
  );

  const filteredGoals = useMemo(
    () =>
      goals.filter((g) => {
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        if (categoryFilter !== 'All' && g.category !== categoryFilter) return false;
        return true;
      }),
    [goals, statusFilter, categoryFilter],
  );

  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');
  const avgProgress =
    goals.length > 0
      ? Math.round(goals.reduce((s, g) => s + (g.progress_percentage || 0), 0) / goals.length)
      : 0;
  const nextTarget = activeGoals
    .filter((g) => g.target_date)
    .sort((a, b) => (a.target_date || '').localeCompare(b.target_date || ''))[0];

  const selectedGoal =
    filteredGoals.find((g) => g.id === selectedGoalId) || filteredGoals[0] || null;
  const selectedDetail = selectedGoal
    ? goalDetails[selectedGoal.id] || { ...selectedGoal, milestones: [], tasks: [] }
    : null;

  return (
    <div className="cc-page">
      <div className="cc-page-header">
        <div className="cc-page-title-block">
          <h1 className="cc-page-title">Goals &amp; Milestones</h1>
          <p className="cc-page-subtitle">
            Connect long-term ambitions to actionable milestones and linked planner tasks.
          </p>
        </div>

        <button
          type="button"
          className="cc-btn-primary"
          onClick={() => {
            setEditingGoal(null);
            setIsModalOpen(true);
          }}
        >
          <Plus size={15} /> <span>Create Goal</span> <ArrowRight size={14} />
        </button>
      </div>

      {/* 4 Real Pastel KPI Cards */}
      <div className="cc-kpi-row">
        <div className="cc-kpi-card is-lavender">
          <div className="cc-kpi-icon is-lavender"><Target size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{activeGoals.length}</div>
            <div className="cc-kpi-label">Active Goals</div>
            <div className="cc-kpi-delta is-purple">{goals.length} total created</div>
          </div>
        </div>

        <div className="cc-kpi-card is-green">
          <div className="cc-kpi-icon is-green"><Trophy size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{completedGoals.length}</div>
            <div className="cc-kpi-label">Completed</div>
            <div className="cc-kpi-delta is-positive">Achieved goals</div>
          </div>
        </div>

        <div className="cc-kpi-card is-pink">
          <div className="cc-kpi-icon is-pink"><CheckCircle2 size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{avgProgress}%</div>
            <div className="cc-kpi-label">Avg Progress</div>
            <div className="cc-kpi-delta">Across all goals</div>
          </div>
        </div>

        <div className="cc-kpi-card is-peach">
          <div className="cc-kpi-icon is-peach"><Calendar size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">
              {nextTarget?.target_date ? formatShortDate(nextTarget.target_date) : '—'}
            </div>
            <div className="cc-kpi-label">Next Target Date</div>
            <div className="cc-kpi-delta is-positive">
              {nextTarget ? nextTarget.title : 'Set a target date'}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="cc-toolbar-card">
        <div className="cc-chip-row">
          {[
            { id: 'all', label: `All (${goals.length})` },
            { id: 'active', label: `Active (${activeGoals.length})` },
            { id: 'completed', label: `Completed (${completedGoals.length})` },
            { id: 'archived', label: `Archived (${goals.filter((g) => g.status === 'archived').length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`cc-chip ${statusFilter === tab.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {categories.length > 1 && (
          <div className="cc-chip-row">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                className={`cc-chip ${categoryFilter === c ? 'active' : ''}`}
                onClick={() => setCategoryFilter(c)}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && (
        <div className="view-loading-state">
          <div className="loading-spinner" />
          <span>Loading goals &amp; milestones...</span>
        </div>
      )}

      {!loading && error && (
        <div className="view-error-state">
          <p>{error}</p>
          <button type="button" className="cc-btn-secondary" onClick={loadGoals}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {!loading && !error && filteredGoals.length === 0 && (
        <div className="cc-habit-empty-card" style={{ padding: '40px 24px' }}>
          <span
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: '#EFE7FE',
              color: '#F25C2A',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Target size={24} />
          </span>
          <h3 style={{ margin: 0, fontSize: 17, color: '#141416' }}>No goals found</h3>
          <p style={{ margin: 0, fontSize: 13.5, maxWidth: 420 }}>
            Define key ambitions (like completing DSA, shipping a project, or building fitness) and break them into milestones.
          </p>
          <button
            type="button"
            className="cc-btn-primary"
            onClick={() => {
              setEditingGoal(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={15} /> Create First Goal <ArrowRight size={14} />
          </button>
        </div>
      )}

      {!loading && !error && filteredGoals.length > 0 && selectedDetail && (
        <div className="cc-split-2col">
          {/* Left Goal Cards */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filteredGoals.map((goal, idx) => {
              const detail = goalDetails[goal.id] || { ...goal, milestones: [], tasks: [] };
              const pct = Math.round(detail.progress_percentage || 0);
              const nextMilestone = detail.milestones.find((m) => !m.completed);
              const isSelected = selectedDetail.id === goal.id;

              return (
                <article
                  key={goal.id}
                  className="cc-card"
                  style={{
                    padding: '15px 18px',
                    cursor: 'pointer',
                    border: isSelected ? '1.5px solid #9C80F7' : undefined,
                    boxShadow: isSelected ? '0 8px 24px rgba(140, 107, 244, 0.16)' : undefined,
                  }}
                  onClick={() => setSelectedGoalId(goal.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                      <span className={`cc-goal-thumb ${idx % 2 === 0 ? 'is-code' : 'is-fit'}`}>
                        <Code2 size={16} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 15, fontWeight: 750, color: '#141416' }}>{goal.title}</div>
                        <div style={{ fontSize: 12, color: '#71717A' }}>
                          {goal.target_date ? `Target: ${formatShortDate(goal.target_date)}` : 'No target date'}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className="cc-pill is-study">{goal.category}</span>
                      {goal.status === 'completed' && <span className="cc-pill is-projects">Done ✓</span>}
                      <button
                        type="button"
                        className="task-action-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingGoal(detail);
                          setIsModalOpen(true);
                        }}
                        aria-label={`Edit ${goal.title}`}
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        className="task-action-btn task-action-delete"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteGoal(goal.id);
                        }}
                        aria-label={`Delete ${goal.title}`}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="cc-goal-bar-wrap" style={{ marginTop: 12 }}>
                    <div className="cc-goal-bar-track" style={{ height: 8 }}>
                      <div
                        className={`cc-goal-bar-fill ${pct >= 70 ? 'is-green' : 'is-purple'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="cc-goal-pct">{pct}%</span>
                  </div>

                  {(nextMilestone || goal.description) && (
                    <div style={{ marginTop: 9, fontSize: 12, color: '#5D5472' }}>
                      <strong style={{ color: '#EA580C' }}>
                        {nextMilestone ? 'Next Milestone:' : 'Focus:'}
                      </strong>{' '}
                      {nextMilestone ? nextMilestone.title : goal.description}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {/* Right Selected Goal Detail + Real Interactive MilestoneList */}
          <article className="cc-card" style={{ gap: 14 }}>
            <div className="cc-card-head" style={{ marginBottom: 0 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <span className="cc-pill is-study">{selectedDetail.category}</span>
                  <select
                    className="cc-range-select"
                    value={selectedDetail.status}
                    onChange={(e) => handleUpdateStatus(selectedDetail.id, e.target.value as GoalStatus)}
                    aria-label="Goal status"
                  >
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
                <h2 className="cc-card-title" style={{ fontSize: 18 }}>{selectedDetail.title}</h2>
                <div style={{ fontSize: 12, color: '#71717A', marginTop: 2 }}>
                  {selectedDetail.target_date
                    ? `Target Date: ${formatShortDate(selectedDetail.target_date)}`
                    : 'Ongoing goal'}
                </div>
              </div>
              <span style={{ fontSize: 22, fontWeight: 800, color: '#EA580C' }}>
                {Math.round(selectedDetail.progress_percentage || 0)}%
              </span>
            </div>

            {selectedDetail.description && (
              <p style={{ margin: 0, fontSize: 13, color: '#5D5472', lineHeight: 1.45 }}>
                {selectedDetail.description}
              </p>
            )}

            <div className="cc-goal-bar-track" style={{ height: 9 }}>
              <div
                className="cc-goal-bar-fill is-purple"
                style={{ width: `${Math.round(selectedDetail.progress_percentage || 0)}%` }}
              />
            </div>

            <MilestoneList
              goalId={selectedDetail.id}
              milestones={selectedDetail.milestones}
              onToggleMilestone={handleToggleMilestone}
              onAddMilestone={handleAddMilestone}
              onDeleteMilestone={handleDeleteMilestone}
            />

            {selectedDetail.tasks.length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 750, color: '#2B243B', marginBottom: 6 }}>
                  Linked Planner Tasks ({selectedDetail.tasks.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {selectedDetail.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="lfm-meta-card"
                      style={{
                        fontSize: 12.5,
                        fontWeight: 650,
                        color: t.completed ? '#8B8498' : '#3E3552',
                        textDecoration: t.completed ? 'line-through' : 'none',
                      }}
                    >
                      • {t.title}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        </div>
      )}

      <AddGoalModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingGoal(null);
        }}
        onSubmit={handleCreateOrUpdateGoal}
        goalToEdit={editingGoal}
        mode="goal"
      />
    </div>
  );
};

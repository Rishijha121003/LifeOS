import React, { useEffect, useMemo, useState } from 'react';
import type { Habit, HabitCreatePayload } from '../types/habit';
import {
  createHabit,
  deleteHabit,
  fetchHabits,
  logHabitCompletion,
  unlogHabitCompletion,
  updateHabit,
} from '../api/habits';
import { AddHabitModal } from '../components/dashboard/AddHabitModal';
import { HabitMicroStrip } from '../components/habits/HabitMicroStrip';
import { addDays, getTodayLocalDate } from '../utils/date';
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Sprout,
  Trash2,
} from 'lucide-react';

interface HabitsViewProps {
  showToast: (text: string, type?: 'success' | 'info') => void;
  onHabitsChanged?: () => Promise<void>;
}

export const HabitsView: React.FC<HabitsViewProps> = ({ showToast, onHabitsChanged }) => {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState<boolean>(false);
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  const todayStr = getTodayLocalDate();
  const last7Dates = useMemo(
    () => Array.from({ length: 7 }, (_, idx) => addDays(todayStr, idx - 6)),
    [todayStr],
  );

  const loadHabits = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHabits(true);
      setHabits(data);
    } catch (err) {
      console.error('Error fetching habits:', err);
      setError('Unable to load habits from backend engine.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHabits();
  }, []);

  const syncAfterChange = async () => {
    await loadHabits();
    if (onHabitsChanged) await onHabitsChanged();
  };

  const handleCreateOrUpdateHabit = async (payload: HabitCreatePayload, editingId?: number) => {
    if (editingId) {
      await updateHabit(editingId, payload);
      showToast('Habit updated successfully');
    } else {
      await createHabit(payload);
      showToast('New habit routine created');
    }
    await syncAfterChange();
  };

  const handleToggleDate = async (habit: Habit, dateStr: string) => {
    const isCompleted = (habit.completed_dates || []).includes(dateStr);
    try {
      if (isCompleted) {
        await unlogHabitCompletion(habit.id, dateStr);
        showToast('Habit log removed', 'info');
      } else {
        await logHabitCompletion(habit.id, dateStr);
        showToast('Habit logged');
      }
      await syncAfterChange();
    } catch {
      showToast('Failed to update habit log', 'info');
    }
  };

  const handleToggleArchive = async (habit: Habit) => {
    try {
      await updateHabit(habit.id, { archived: !habit.archived });
      showToast(habit.archived ? 'Habit restored to active list' : 'Habit archived');
      await syncAfterChange();
    } catch {
      showToast('Failed to change archive status', 'info');
    }
  };

  const handleDeleteHabit = async (habitId: number) => {
    try {
      await deleteHabit(habitId);
      setHabits((prev) => prev.filter((h) => h.id !== habitId));
      showToast('Habit deleted', 'info');
      if (onHabitsChanged) await onHabitsChanged();
    } catch {
      showToast('Failed to delete habit', 'info');
    }
  };

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const archivedHabits = useMemo(() => habits.filter((h) => h.archived), [habits]);

  const displayedHabits = useMemo(() => {
    const base = showArchived ? archivedHabits : activeHabits;
    if (priorityFilter === 'all') return base;
    return base.filter((h) => h.priority === priorityFilter);
  }, [showArchived, archivedHabits, activeHabits, priorityFilter]);

  return (
    <div className="cc-page">
      <div className="cc-page-header">
        <div className="cc-page-title-block">
          <h1 className="cc-page-title">Habits &amp; Routines</h1>
          <p className="cc-page-subtitle">
            Keep up with your daily routines and view the last 7 days at a glance.
          </p>
        </div>

        <div className="cc-header-actions">
          <button
            type="button"
            className="cc-btn-primary"
            onClick={() => {
              setEditingHabit(null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={15} /> <span>Create Habit</span> <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="cc-toolbar-card">
        <div className="cc-chip-row">
          <button
            type="button"
            className={`cc-chip ${!showArchived ? 'active' : ''}`}
            onClick={() => setShowArchived(false)}
          >
            Active ({activeHabits.length})
          </button>
          <button
            type="button"
            className={`cc-chip ${showArchived ? 'active' : ''}`}
            onClick={() => setShowArchived(true)}
          >
            <Archive size={13} /> Archived ({archivedHabits.length})
          </button>
        </div>

        <div className="cc-chip-row">
          {['all', 'high', 'medium', 'low'].map((p) => (
            <button
              key={p}
              type="button"
              className={`cc-chip ${priorityFilter === p ? 'active' : ''}`}
              onClick={() => setPriorityFilter(p)}
              style={{ textTransform: 'capitalize' }}
            >
              {p === 'all' ? 'All priorities' : `${p} priority`}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="view-loading-state">
          <div className="loading-spinner" />
          <span>Loading habits &amp; streaks...</span>
        </div>
      )}

      {!loading && error && (
        <div className="view-error-state">
          <p>{error}</p>
          <button type="button" className="cc-btn-secondary" onClick={loadHabits}>
            <RefreshCw size={14} /> Retry
          </button>
        </div>
      )}

      {!loading && !error && displayedHabits.length === 0 && (
        <div className="cc-habit-empty-card" style={{ padding: '40px 24px' }}>
          <span
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: '#EAF7EC',
              color: '#2E8B57',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Sprout size={24} />
          </span>
          <h3 style={{ margin: 0, fontSize: 17, color: '#141416' }}>
            {showArchived ? 'No archived habits' : 'Ready to start a daily ritual?'}
          </h3>
          <p style={{ margin: 0, fontSize: 13.5, maxWidth: 420 }}>
            {showArchived
              ? 'Archived habits appear here when paused.'
              : 'Create habits like DSA Practice, Reading, Workout, or Meditation to track real streaks every day.'}
          </p>
          {!showArchived && (
            <button
              type="button"
              className="cc-btn-primary"
              onClick={() => {
                setEditingHabit(null);
                setIsModalOpen(true);
              }}
            >
              <Plus size={15} /> Create First Habit <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}

      {!loading && !error && displayedHabits.length > 0 && (
        <div className="cc-habit-cards-grid">
            {displayedHabits.map((habit) => {
              const completedSet = new Set(habit.completed_dates || []);
              const loggedToday = completedSet.has(todayStr);

              return (
                <article key={habit.id} className="cc-habit-detail-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 15.5, fontWeight: 800, color: '#141416' }}>{habit.title}</div>
                      {habit.description && (
                        <div style={{ fontSize: 12.5, color: '#6E667E', marginTop: 2 }}>{habit.description}</div>
                      )}
                    </div>
                    <span className={`cc-pill ${habit.priority === 'high' ? 'is-work' : 'is-study'}`}>
                      {habit.frequency_type === 'daily' ? 'Daily' : `${habit.target_days_per_week}x/wk`}
                    </span>
                  </div>

                  <HabitMicroStrip
                    dates={last7Dates}
                    completedDates={habit.completed_dates || []}
                    todayStr={todayStr}
                    habitTitle={habit.title}
                    onToggleDate={(d) => handleToggleDate(habit, d)}
                  />

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 4 }}>
                    <button
                      type="button"
                      className={loggedToday ? 'cc-btn-secondary' : 'cc-btn-primary'}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => handleToggleDate(habit, todayStr)}
                    >
                      <Check size={13} /> {loggedToday ? 'Done Today' : 'Log Today'}
                    </button>

                    <div style={{ display: 'inline-flex', gap: 4 }}>
                      <button
                        type="button"
                        className="task-action-btn"
                        onClick={() => {
                          setEditingHabit(habit);
                          setIsModalOpen(true);
                        }}
                        aria-label={`Edit ${habit.title}`}
                      >
                        <Edit3 size={14} />
                      </button>
                      <button
                        type="button"
                        className="task-action-btn"
                        onClick={() => handleToggleArchive(habit)}
                        aria-label={habit.archived ? 'Restore habit' : 'Archive habit'}
                      >
                        {habit.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                      </button>
                      <button
                        type="button"
                        className="task-action-btn task-action-delete"
                        onClick={() => handleDeleteHabit(habit.id)}
                        aria-label={`Delete ${habit.title}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}

            {!showArchived && (
              <article className="cc-habit-empty-card">
                <span
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    background: '#EAF7EC',
                    color: '#2E8B57',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Sprout size={20} />
                </span>
                <div style={{ fontSize: 14, fontWeight: 750, color: '#2B243B' }}>
                  Ready for another ritual?
                </div>
                <div style={{ fontSize: 12, color: '#71717A' }}>
                  Small daily habits compound into lasting momentum.
                </div>
                <button
                  type="button"
                  className="cc-btn-secondary"
                  onClick={() => {
                    setEditingHabit(null);
                    setIsModalOpen(true);
                  }}
                >
                  <Plus size={14} /> Add New Habit
                </button>
              </article>
            )}
          </div>
      )}

      <AddHabitModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingHabit(null);
        }}
        onSubmit={handleCreateOrUpdateHabit}
        habitToEdit={editingHabit}
      />
    </div>
  );
};

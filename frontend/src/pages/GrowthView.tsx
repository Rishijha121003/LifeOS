import React, { useState } from 'react';
import type { GoalDetail } from '../types/goal';
import { GoalsView } from './GoalsView';
import { TrackersView } from './TrackersView';
import { ProgressView } from './ProgressView';
import { JourneysView } from './JourneysView';

type GoalsProps = React.ComponentProps<typeof GoalsView>;
type TrackersProps = React.ComponentProps<typeof TrackersView>;
type ProgressProps = React.ComponentProps<typeof ProgressView>;

interface GrowthViewProps {
  initialSection?: 'learning' | 'goals' | 'progress' | 'journeys';
  goals: GoalDetail[];
  goalsProps: GoalsProps;
  trackersProps: TrackersProps;
  progressProps: ProgressProps;
  showToast: (text: string, type?: 'success' | 'info') => void;
}

export const GrowthView: React.FC<GrowthViewProps> = ({
  initialSection = 'progress',
  goals,
  goalsProps,
  trackersProps,
  progressProps,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<'learning' | 'goals' | 'progress' | 'journeys'>(initialSection);
  const activeGoals = goals.filter((g) => g.status === 'active');
  const completedGoals = goals.filter((g) => g.status === 'completed');

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-gutter-lg">
      {/* Burnt-Orange Gradient Header */}
      <header
        aria-label="Growth and progress header"
        className="bg-gradient-to-r from-accent-deep via-accent-deep to-sidebar text-on-accent-deep rounded-xl px-gutter-lg py-gutter-lg lg:px-gutter-xl flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-xs max-w-xl">
          <span className="font-mono text-mono-sm text-on-accent-deep uppercase tracking-wider tabular-nums">
            Growth &amp; Learning · {activeGoals.length} Active Goals
          </span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-accent-deep text-balance">
            Effort Adding Up
          </h1>
          <p className="font-body text-body-md text-on-accent-deep text-pretty">
            Follow learning trackers, milestones, monthly consistency, and structured journeys in one calm place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('journeys')}
            className="inline-flex items-center gap-gutter-xs bg-sidebar-surface text-on-sidebar border border-sidebar-border font-label text-label-sm px-gutter-md py-2.5 rounded-full hover:bg-sidebar transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">explore</span>
            <span>Journeys</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('goals')}
            className="inline-flex items-center justify-center gap-gutter-sm bg-surface text-on-surface font-label text-label-lg px-gutter-lg py-2.5 rounded-full hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px] text-accent-text" aria-hidden="true">flag</span>
            <span>New Goal</span>
          </button>
        </div>
      </header>

      {/* Growth Sub-Navigation Tabs */}
      <nav aria-label="Growth sub-views" className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-outline pb-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist">
          {(
            [
              { id: 'progress', label: 'Progress', icon: 'insights' },
              { id: 'goals', label: 'Goals', icon: 'flag' },
              { id: 'journeys', label: 'Journeys', icon: 'explore' },
              { id: 'learning', label: 'Trackers', icon: 'bar_chart' },
            ] as const
          ).map((t) => {
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.id)}
                className={
                  active
                    ? 'inline-flex items-center gap-gutter-xs bg-sidebar text-on-sidebar font-label text-label-sm px-gutter-md py-2 rounded-full'
                    : 'inline-flex items-center gap-gutter-xs text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle font-label text-label-sm px-gutter-md py-2 rounded-full'
                }
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">{t.icon}</span>
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <span className="font-mono text-mono-sm text-on-surface-muted tabular-nums">
          {activeGoals.length} active · {completedGoals.length} completed
        </span>
      </nav>

      {subTab === 'learning' && <TrackersView {...trackersProps} />}
      {subTab === 'goals' && <GoalsView {...goalsProps} />}
      {subTab === 'progress' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
            <ProgressView {...progressProps} />

            <section className="bg-surface border border-outline rounded-xl p-gutter-xl flex flex-col gap-gutter-lg">
              <header className="flex items-center justify-between">
                <h2 className="font-headline text-headline-lg text-on-surface">Active Goals</h2>
                <button
                  type="button"
                  onClick={() => setSubTab('goals')}
                  className="font-label text-label-sm text-accent-text hover:underline"
                >
                  Manage Goals
                </button>
              </header>
              {activeGoals.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  No active goals yet. Click &ldquo;New Goal&rdquo; to set a milestone-based goal.
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-md">
                  {activeGoals.map((goal) => {
                    const pct = Math.min(100, Math.max(0, Math.round(goal.progress_percentage ?? 0)));
                    return (
                      <div key={goal.id} className="border border-outline rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
                        <div className="flex items-baseline justify-between gap-gutter-sm">
                          <h3 className="font-title text-title-lg text-on-surface">{goal.title}</h3>
                          <span className="font-mono text-mono-sm text-accent-text tabular-nums">{pct}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-surface-subtle overflow-hidden">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <aside aria-label="Learning journeys and wins" className="lg:col-span-4 flex flex-col gap-gutter-lg">
            <section className="bg-sidebar text-on-sidebar border border-sidebar-border rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-on-sidebar">Learning Journeys</h2>
                <span className="w-2 h-2 rounded-full bg-accent inline-block" aria-hidden="true" />
              </div>
              <p className="font-body text-body-md text-on-sidebar-muted">
                Multi-week structured sprints with daily commitment tracking and honest execution reality.
              </p>
              <button
                type="button"
                onClick={() => setSubTab('journeys')}
                className="w-full inline-flex items-center justify-center gap-gutter-xs bg-accent text-on-accent font-label text-label-sm px-gutter-md py-2.5 rounded-full"
              >
                <span>Open Journeys</span>
              </button>
            </section>

            <section className="bg-surface border border-outline rounded-xl p-gutter-lg flex flex-col gap-gutter-md">
              <header className="flex items-center justify-between">
                <h2 className="font-headline text-headline-md text-on-surface">Recent Wins</h2>
                <span className="font-mono text-mono-sm text-on-surface-muted">LOG</span>
              </header>
              {completedGoals.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-muted">
                  {activeGoals.length} active goal(s) in progress — keep building momentum.
                </p>
              ) : (
                <ol className="flex flex-col gap-gutter-sm border-l border-outline pl-gutter-md ml-gutter-xs">
                  {completedGoals.slice(0, 4).map((g) => (
                    <li key={g.id} className="flex flex-col">
                      <span className="font-mono text-mono-sm text-accent-text">GOAL</span>
                      <span className="font-body text-body-md text-on-surface">{g.title}</span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </aside>
        </div>
      )}
      {subTab === 'journeys' && <JourneysView showToast={showToast} goals={goals} />}
    </div>
  );
};

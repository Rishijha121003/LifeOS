import React, { useEffect, useMemo, useState } from 'react';
import type { Task } from '../types/task';
import type { Habit } from '../types/habit';
import type { GoalDetail } from '../types/goal';
import type { AnalyticsSummary } from '../types/analytics';
import type { DailyReview, DailyReviewSummary } from '../types/review';
import { fetchReviewsHistory } from '../api/reviews';
import {
  addDays,
  formatDuration,
  formatShortDate,
  getTodayLocalDate,
  getWeekDates,
} from '../utils/date';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  TrendingUp,
} from 'lucide-react';

interface ProgressViewProps {
  tasks: Task[];
  habits: Habit[];
  goals: GoalDetail[];
  analytics: AnalyticsSummary | null;
  reviewSummary: DailyReviewSummary | null;
  onOpenDailyReview: () => void;
  onOpenRecovery: () => void;
}

function buildSplinePath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? i : i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  tasks,
  habits,
  goals,
  analytics,
  reviewSummary,
  onOpenDailyReview,
  onOpenRecovery,
}) => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [reviewHistory, setReviewHistory] = useState<DailyReview[]>([]);

  const todayStr = getTodayLocalDate();
  const weekDates = useMemo(() => getWeekDates(todayStr), [todayStr]);

  useEffect(() => {
    fetchReviewsHistory(5)
      .then((rows) => setReviewHistory(rows))
      .catch(() => setReviewHistory([]));
  }, [reviewSummary]);

  const rate7 = Math.round(analytics?.completion_rates.rate_7_days || 0);
  const rate30 = Math.round(analytics?.completion_rates.rate_30_days || 0);
  const avgGoalProgress = Math.round(analytics?.goal_progress.average_goal_progress_percentage || 0);
  const avgStreak = analytics?.habit_consistency.average_current_streak || 0;
  const workloadMins = analytics?.workload_vs_capacity.estimated_workload_minutes_today || 0;
  const availMins = analytics?.workload_vs_capacity.available_capacity_minutes_today || 0;

  const totalCompleted = tasks.filter((t) => t.completed).length;
  const totalSkipped = tasks.filter((t) => t.skipped).length;
  const totalPending = tasks.filter((t) => !t.completed && !t.skipped).length;
  const activeHabits = habits.filter((h) => !h.archived);
  const activeGoals = goals.filter((g) => g.status === 'active');

  const pDist = analytics?.priority_distribution;

  // Real spline trend points computed strictly from persisted tasks & habit completions
  const trendData = useMemo(() => {
    if (period === 'week') {
      const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const values = weekDates.map((d) => {
        const dTasks = tasks.filter((t) => t.due_date === d);
        const total = dTasks.length + activeHabits.length;
        if (total === 0) return 0;
        const done =
          dTasks.filter((t) => t.completed).length +
          activeHabits.filter((h) => (h.completed_dates || []).includes(d)).length;
        return Math.round((done / total) * 100);
      });
      return { labels, values };
    }

    // 4-week real buckets ending today
    const labels = ['3w ago', '2w ago', 'Last wk', 'This wk'];
    const values = labels.map((_, bIdx) => {
      const startOffset = -((3 - bIdx) * 7 + 6);
      let total = 0;
      let done = 0;
      for (let i = 0; i < 7; i++) {
        const d = addDays(todayStr, startOffset + i);
        const dTasks = tasks.filter((t) => t.due_date === d);
        total += dTasks.length + activeHabits.length;
        done +=
          dTasks.filter((t) => t.completed).length +
          activeHabits.filter((h) => (h.completed_dates || []).includes(d)).length;
      }
      return total > 0 ? Math.round((done / total) * 100) : 0;
    });
    return { labels, values };
  }, [period, weekDates, todayStr, tasks, activeHabits]);

  const splineGeom = useMemo(() => {
    const w = 340;
    const h = 122;
    const padX = 18;
    const padTop = 26;
    const padBottom = 12;
    const usableH = h - padTop - padBottom;
    const stepX = (w - padX * 2) / Math.max(1, trendData.values.length - 1);

    const pts = trendData.values.map((val, idx) => ({
      x: padX + idx * stepX,
      y: padTop + usableH * (1 - Math.max(0, Math.min(100, val)) / 100),
      val,
    }));
    const linePath = buildSplinePath(pts);
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${h} L ${pts[0].x.toFixed(1)} ${h} Z`
        : '';

    let peakIdx = 0;
    pts.forEach((p, idx) => {
      if (p.val >= pts[peakIdx].val) peakIdx = idx;
    });
    return { pts, linePath, areaPath, peak: pts[peakIdx], w, h };
  }, [trendData]);

  const displayRate = period === 'week' ? rate7 : rate30;
  const donutCirc = 2 * Math.PI * 36;
  const donutOffset = donutCirc * (1 - Math.max(0, Math.min(100, displayRate)) / 100);

  const latestReflection = reviewSummary?.existing_review || reviewHistory[0] || null;

  return (
    <div className="cc-page">
      <div className="cc-page-header">
        <div className="cc-page-title-block">
          <h1 className="cc-page-title">Progress &amp; Reflection</h1>
          <p className="cc-page-subtitle">
            Measure real execution across tasks, habits, goals, workload capacity, and evening reviews.
          </p>
        </div>

        <div className="cc-header-actions">
          <div className="cc-segment-group" role="tablist" aria-label="Progress timeframe">
            <button
              type="button"
              className={`cc-segment-btn ${period === 'week' ? 'active' : ''}`}
              onClick={() => setPeriod('week')}
            >
              This Week
            </button>
            <button
              type="button"
              className={`cc-segment-btn ${period === 'month' ? 'active' : ''}`}
              onClick={() => setPeriod('month')}
            >
              This Month
            </button>
          </div>

          <button type="button" className="cc-btn-secondary" onClick={onOpenRecovery}>
            <CalendarClock size={14} /> Smart Recovery
          </button>

          <button type="button" className="cc-btn-primary" onClick={onOpenDailyReview}>
            <BookOpen size={14} /> <span>Log Reflection</span> <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* 4 Real Pastel KPI Cards */}
      <div className="cc-kpi-row">
        <div className="cc-kpi-card is-pink">
          <div className="cc-kpi-icon is-pink"><CheckCircle2 size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{rate7}%</div>
            <div className="cc-kpi-label">7-Day Completion</div>
            <div className="cc-kpi-delta">
              {analytics?.completion_rates.total_completed_7_days || 0} of{' '}
              {analytics?.completion_rates.total_scheduled_7_days || 0} tasks
            </div>
          </div>
        </div>

        <div className="cc-kpi-card is-green">
          <div className="cc-kpi-icon is-green"><Flame size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{avgStreak}d</div>
            <div className="cc-kpi-label">Avg Habit Streak</div>
            <div className="cc-kpi-delta is-positive">{activeHabits.length} active habits</div>
          </div>
        </div>

        <div className="cc-kpi-card is-lavender">
          <div className="cc-kpi-icon is-lavender"><Award size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{avgGoalProgress}%</div>
            <div className="cc-kpi-label">Goals Progress</div>
            <div className="cc-kpi-delta is-purple">{activeGoals.length} active goals</div>
          </div>
        </div>

        <div className="cc-kpi-card is-peach">
          <div className="cc-kpi-icon is-peach"><TrendingUp size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">{rate30}%</div>
            <div className="cc-kpi-label">30-Day Rate</div>
            <div className="cc-kpi-delta is-positive">
              {analytics?.completion_rates.total_completed_30_days || 0} completed
            </div>
          </div>
        </div>
      </div>

      {/* Top Row: Completion Trend Spline + Task & Capacity Summary */}
      <div className="cc-progress-grid-top">
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-purple"><TrendingUp size={16} /></span>
              <h2 className="cc-card-title">
                Task &amp; Habit Completion Trend ({period === 'week' ? '7 Days' : '4 Weeks'})
              </h2>
            </div>
            <span className="cc-pill is-study">Real Data</span>
          </div>

          <div className="cc-progress-split">
            <div className="cc-spline-box">
              <svg
                className="cc-spline-svg"
                style={{ height: 132 }}
                viewBox={`0 0 ${splineGeom.w} ${splineGeom.h}`}
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="ccProdProgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F25C2A" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#F25C2A" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                {splineGeom.areaPath && <path d={splineGeom.areaPath} fill="url(#ccProdProgGrad)" />}
                {splineGeom.linePath && (
                  <path
                    d={splineGeom.linePath}
                    fill="none"
                    stroke="#F25C2A"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                )}
                {splineGeom.pts.map((p, idx) => (
                  <circle
                    key={idx}
                    cx={p.x}
                    cy={p.y}
                    r={splineGeom.peak && p.x === splineGeom.peak.x ? 4.4 : 2.8}
                    fill="#FFFFFF"
                    stroke="#F25C2A"
                    strokeWidth="2"
                  />
                ))}
              </svg>

              {splineGeom.peak && (
                <div
                  className="cc-spline-peak-pill"
                  style={{
                    left: `${Math.min(82, Math.max(16, (splineGeom.peak.x / splineGeom.w) * 100))}%`,
                    top: `${Math.max(4, (splineGeom.peak.y / splineGeom.h) * 100 - 15)}%`,
                  }}
                >
                  {splineGeom.peak.val}% Peak
                </div>
              )}

              <div className="cc-spline-xlabels">
                {trendData.labels.map((lbl) => (
                  <span key={lbl}>{lbl}</span>
                ))}
              </div>
            </div>

            <div className="cc-donut-box">
              <div className="cc-donut-ring" style={{ width: 92, height: 92 }}>
                <svg width="92" height="92" viewBox="0 0 92 92">
                  <circle cx="46" cy="46" r="36" fill="none" stroke="#E2E8F0" strokeWidth="9" />
                  <circle
                    cx="46"
                    cy="46"
                    r="36"
                    fill="none"
                    stroke="#2E8B57"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={donutCirc}
                    strokeDashoffset={donutOffset}
                    transform="rotate(-90 46 46)"
                  />
                </svg>
                <span className="cc-donut-val">{displayRate}%</span>
              </div>
              <span className="cc-donut-caption">
                {period === 'week' ? 'Weekly Rate' : '30-Day Rate'}
              </span>
            </div>
          </div>
        </article>

        <article className="cc-card" style={{ gap: 12 }}>
          <div className="cc-card-head" style={{ marginBottom: 0 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-gold"><Award size={16} /></span>
              <h2 className="cc-card-title">Workload &amp; Insights</h2>
            </div>
          </div>

          <div className="lfm-meta-grid">
            <div className="lfm-meta-card" style={{ background: '#EAF7EC' }}>
              <span className="lfm-meta-label">Completed</span>
              <span className="lfm-meta-value" style={{ color: '#1F8A4C' }}>{totalCompleted} tasks</span>
            </div>
            <div className="lfm-meta-card" style={{ background: '#EFE7FE' }}>
              <span className="lfm-meta-label">Pending / Skipped</span>
              <span className="lfm-meta-value" style={{ color: '#EA580C' }}>
                {totalPending} open · {totalSkipped} skip
              </span>
            </div>
            <div className="lfm-meta-card" style={{ background: '#FFF1EB' }}>
              <span className="lfm-meta-label">Remaining / Cap</span>
              <span className="lfm-meta-value" style={{ color: '#B45309' }}>
                {formatDuration(workloadMins)} / {formatDuration(availMins)}
              </span>
            </div>
          </div>

          {!analytics || analytics.insights.length === 0 ? (
            <div className="lfm-item-card" style={{ fontSize: 13, color: '#6E667E' }}>
              No bottlenecks detected today. Stay steady with your planned blocks!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {analytics.insights.slice(0, 2).map((ins) => (
                <div key={ins.id} className={`cc-insight-item type-${ins.type}`} style={{ padding: '9px 12px' }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 12.5 }}>{ins.title}</div>
                    <div style={{ fontSize: 12, opacity: 0.9 }}>{ins.explanation}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </div>

      {/* Mid 3-Col Row: Habit Consistency | Priority Execution | Goal Velocity */}
      <div className="cc-progress-grid-mid">
        <article className="cc-card" style={{ gap: 10 }}>
          <div className="cc-card-head" style={{ marginBottom: 2 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-purple"><Flame size={15} /></span>
              <h2 className="cc-card-title">Habit Consistency</h2>
            </div>
          </div>
          {activeHabits.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: '#71717A' }}>No active habits tracked yet.</p>
          ) : (
            activeHabits.slice(0, 4).map((h, i) => {
              const targetDays = Math.max(1, h.target_days_per_week || 7);
              const weekDone = weekDates.filter((d) => (h.completed_dates || []).includes(d)).length;
              const pct = Math.min(100, Math.round((weekDone / targetDays) * 100));
              const tones = ['#22C55E', '#F25C2A', '#3B82F6', '#F59E0B'];
              return (
                <div key={h.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 650 }}>
                    <span>{h.title}</span>
                    <span>{pct}% ({h.current_streak}d)</span>
                  </div>
                  <div className="cc-goal-bar-track">
                    <div style={{ width: `${pct}%`, height: '100%', background: tones[i % tones.length], borderRadius: 999 }} />
                  </div>
                </div>
              );
            })
          )}
        </article>

        <article className="cc-card" style={{ gap: 10 }}>
          <div className="cc-card-head" style={{ marginBottom: 2 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-lavender"><Clock size={15} /></span>
              <h2 className="cc-card-title">Priority Execution</h2>
            </div>
          </div>
          {pDist ? (
            [
              { label: 'High Priority', done: pDist.high_completed, pending: pDist.high_pending, color: '#FB7185' },
              { label: 'Medium Priority', done: pDist.medium_completed, pending: pDist.medium_pending, color: '#F25C2A' },
              { label: 'Low Priority', done: pDist.low_completed, pending: pDist.low_pending, color: '#22C55E' },
            ].map((row) => {
              const tot = row.done + row.pending;
              const pct = tot > 0 ? Math.round((row.done / tot) * 100) : 0;
              return (
                <div key={row.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 650 }}>
                    <span>{row.label}</span>
                    <span style={{ color: '#6E667E' }}>{row.done} / {tot} done</span>
                  </div>
                  <div className="cc-goal-bar-track">
                    <div style={{ width: `${pct}%`, height: '100%', background: row.color, borderRadius: 999 }} />
                  </div>
                </div>
              );
            })
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: '#71717A' }}>Loading priority execution...</p>
          )}
        </article>

        <article className="cc-card" style={{ gap: 10 }}>
          <div className="cc-card-head" style={{ marginBottom: 2 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-gold"><TrendingUp size={15} /></span>
              <h2 className="cc-card-title">Goal Velocity</h2>
            </div>
          </div>
          {activeGoals.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13, color: '#71717A' }}>No active goals yet.</p>
          ) : (
            activeGoals.slice(0, 4).map((g, i) => {
              const pct = Math.round(g.progress_percentage || 0);
              const tones = ['#22C55E', '#F25C2A', '#F59E0B', '#3B82F6'];
              return (
                <div key={g.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 650 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '78%' }}>
                      {g.title}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="cc-goal-bar-track">
                    <div style={{ width: `${pct}%`, height: '100%', background: tones[i % tones.length], borderRadius: 999 }} />
                  </div>
                </div>
              );
            })
          )}
        </article>
      </div>

      {/* Bottom Reflection Prompts Card (Real Logged Reflection Data) */}
      <section className="cc-reflection-card" aria-label="Evening and weekly reflection">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 className="cc-card-title" style={{ fontSize: 17 }}>
              Reflection &amp; Learning
              {latestReflection ? ` · ${formatShortDate(latestReflection.review_date)}` : ''}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#6E667E' }}>
              Review what worked, what slowed you down, and one focus adjustment for tomorrow.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {latestReflection?.productivity_rating && (
              <span className="cc-pill is-study">
                Rating: {latestReflection.productivity_rating} / 5 ★
              </span>
            )}
            <button type="button" className="cc-btn-primary" style={{ padding: '7px 14px', fontSize: 12.5 }} onClick={onOpenDailyReview}>
              {reviewSummary?.existing_review ? 'Edit Today Review' : 'Log Review'} <ArrowRight size={13} />
            </button>
          </div>
        </div>

        <div className="cc-reflection-cols">
          <div className="cc-reflection-box">
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#1F8A4C', marginBottom: 5 }}>
              What went well?
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#3E3552', lineHeight: 1.45 }}>
              {latestReflection?.what_went_well ||
                latestReflection?.notes ||
                'No wins logged yet. Capture completed blocks or steady momentum after wrapping today.'}
            </p>
          </div>

          <div className="cc-reflection-box">
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#D97706', marginBottom: 5 }}>
              What needs improvement?
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#3E3552', lineHeight: 1.45 }}>
              {latestReflection?.what_did_not_go_as_planned ||
                'No blockers logged yet. Note any delays, distractions, or overloaded time blocks.'}
            </p>
          </div>

          <div className="cc-reflection-box">
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#EA580C', marginBottom: 5 }}>
              Next day&apos;s focus
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#3E3552', lineHeight: 1.45 }}>
              {latestReflection?.what_to_improve_tomorrow ||
                'No adjustment set yet. Pick one small habit or planning shift for tomorrow.'}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

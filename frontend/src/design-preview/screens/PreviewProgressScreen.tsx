import React, { useState } from 'react';
import { ArrowRight, Award, BookOpen, CheckCircle2, Clock, Flame, TrendingUp } from 'lucide-react';
import type { PreviewModalTrigger } from '../PreviewShell';

export const PreviewProgressScreen: React.FC<{ onOpenModal?: (m: PreviewModalTrigger) => void }> = () => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const donutCirc = 2 * Math.PI * 36;

  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Progress &amp; Reflection <span className="dp-demo-pill">Illustrative Preview</span>
          </h1>
          <p className="dp-page-subtitle">Measure task execution, habit consistency, focus trends, and weekly learnings.</p>
        </div>

        <div className="dp-header-actions">
          <div className="dp-segment-group">
            <button
              type="button"
              className={`dp-segment-btn ${period === 'week' ? 'active' : ''}`}
              onClick={() => setPeriod('week')}
            >
              This Week
            </button>
            <button
              type="button"
              className={`dp-segment-btn ${period === 'month' ? 'active' : ''}`}
              onClick={() => setPeriod('month')}
            >
              This Month
            </button>
          </div>
          <button type="button" className="dp-btn-primary">
            <BookOpen size={14} /> <span>Log Reflection</span> <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Top Row: Completion Trend Spline + Focus & Milestones */}
      <div className="dp-progress-grid-top">
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-purple"><TrendingUp size={16} /></span>
              <h2 className="cc-card-title">Task Completion Trend ({period === 'week' ? '7 Days' : '30 Days'})</h2>
            </div>
            <span className="dp-pill is-projects">Avg 78%</span>
          </div>

          <div className="cc-progress-split" style={{ paddingTop: 4 }}>
            <div className="cc-spline-box">
              <svg className="cc-spline-svg" style={{ height: 138 }} viewBox="0 0 360 120" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="dpProgSpline" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.26" />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d="M18 92 C60 86 90 62 128 60 C168 58 190 74 224 54 C260 32 282 26 306 38 C326 48 342 46 342 46 L342 120 L18 120 Z" fill="url(#dpProgSpline)" />
                <path d="M18 92 C60 86 90 62 128 60 C168 58 190 74 224 54 C260 32 282 26 306 38 C326 48 342 46 342 46" fill="none" stroke="#8B5CF6" strokeWidth="2.8" strokeLinecap="round" />
                {[
                  [18, 92],
                  [72, 74],
                  [126, 60],
                  [180, 68],
                  [234, 49],
                  [288, 30],
                  [342, 46],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r={idx === 5 ? 4.8 : 3} fill="#FFFFFF" stroke="#7C3AED" strokeWidth="2.2" />
                ))}
              </svg>
              <div className="cc-spline-peak-pill" style={{ left: '80%', top: '12%' }}>85% Peak</div>
              <div className="cc-spline-xlabels">
                {(period === 'week' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['W1', 'W2', 'W3', 'W4']).map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
            </div>

            <div className="cc-donut-box">
              <div className="cc-donut-ring" style={{ width: 92, height: 92 }}>
                <svg width="92" height="92" viewBox="0 0 92 92">
                  <circle cx="46" cy="46" r="36" fill="none" stroke="#E2E8F0" strokeWidth="9" />
                  <circle cx="46" cy="46" r="36" fill="none" stroke="#2E8B57" strokeWidth="9" strokeLinecap="round" strokeDasharray={donutCirc} strokeDashoffset={donutCirc * 0.15} transform="rotate(-90 46 46)" />
                </svg>
                <span className="cc-donut-val">85%</span>
              </div>
              <span className="cc-donut-caption">Weekly Score</span>
            </div>
          </div>
        </article>

        <article className="cc-card" style={{ gap: 14 }}>
          <div className="cc-card-head" style={{ marginBottom: 0 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-gold"><Award size={16} /></span>
              <h2 className="cc-card-title">Personal Milestones &amp; Focus</h2>
            </div>
          </div>
          <div className="lfm-meta-grid">
            <div className="lfm-meta-card" style={{ background: '#EAF7EC' }}>
              <span className="lfm-meta-label">Tasks Done</span>
              <span className="lfm-meta-value" style={{ fontSize: 18, color: '#1F8A4C' }}>29 / 34</span>
            </div>
            <div className="lfm-meta-card" style={{ background: '#EFE7FE' }}>
              <span className="lfm-meta-label">Focus Hours</span>
              <span className="lfm-meta-value" style={{ fontSize: 18, color: '#6D28D9' }}>24.5 hrs</span>
            </div>
            <div className="lfm-meta-card" style={{ background: '#FCECD4' }}>
              <span className="lfm-meta-label">Habit Consistency</span>
              <span className="lfm-meta-value" style={{ fontSize: 18, color: '#B45309' }}>84%</span>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div className="lfm-item-card" style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13 }}>
              <CheckCircle2 size={15} style={{ color: '#2E8B57' }} /> <strong>14-Day Workout Streak</strong> unlocked on Sunday
            </div>
            <div className="lfm-item-card" style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13 }}>
              <Clock size={15} style={{ color: '#7C3AED' }} /> Peak deep-work focus window: <strong>8:00 AM – 11:30 AM</strong>
            </div>
          </div>
        </article>
      </div>

      {/* Mid Row: Habit Consistency + Focus Breakdown + Goal Progress */}
      <div className="dp-progress-grid-mid">
        <article className="cc-card" style={{ gap: 10 }}>
          <div className="cc-card-head" style={{ marginBottom: 2 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-purple"><Flame size={15} /></span>
              <h2 className="cc-card-title">Habit Consistency</h2>
            </div>
          </div>
          {[
            { name: 'Workout', pct: 95, color: '#22C55E' },
            { name: 'DSA Practice', pct: 90, color: '#8B5CF6' },
            { name: 'Drink Water', pct: 88, color: '#3B82F6' },
            { name: 'Reading', pct: 82, color: '#F59E0B' },
          ].map((h) => (
            <div key={h.name} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 650 }}>
                <span>{h.name}</span><span>{h.pct}%</span>
              </div>
              <div className="cc-goal-bar-track"><div style={{ width: `${h.pct}%`, height: '100%', background: h.color, borderRadius: 999 }} /></div>
            </div>
          ))}
        </article>

        <article className="cc-card" style={{ gap: 10 }}>
          <div className="cc-card-head" style={{ marginBottom: 2 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-lavender"><Clock size={15} /></span>
              <h2 className="cc-card-title">Focus Distribution</h2>
            </div>
          </div>
          {[
            { area: 'DSA & Algorithms', hrs: '9.5h', pct: 76, tone: '#7C3AED' },
            { area: 'LifeOS Product Build', hrs: '8.0h', pct: 64, tone: '#2E9B5F' },
            { area: 'System Design', hrs: '4.5h', pct: 40, tone: '#EC4899' },
            { area: 'Reading & Review', hrs: '2.5h', pct: 25, tone: '#F59E0B' },
          ].map((f) => (
            <div key={f.area} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 650 }}>
                <span>{f.area}</span><span style={{ color: '#6E667E' }}>{f.hrs}</span>
              </div>
              <div className="cc-goal-bar-track"><div style={{ width: `${f.pct}%`, height: '100%', background: f.tone, borderRadius: 999 }} /></div>
            </div>
          ))}
        </article>

        <article className="cc-card" style={{ gap: 10 }}>
          <div className="cc-card-head" style={{ marginBottom: 2 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-gold"><TrendingUp size={15} /></span>
              <h2 className="cc-card-title">Goal Velocity</h2>
            </div>
          </div>
          {[
            { name: 'Build LifeOS', pct: 84, color: '#22C55E' },
            { name: 'Complete DSA Course', pct: 72, color: '#8B5CF6' },
            { name: 'Full-Stack Developer', pct: 58, color: '#F59E0B' },
            { name: 'Physical Fitness', pct: 45, color: '#3B82F6' },
          ].map((g) => (
            <div key={g.name} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 650 }}>
                <span>{g.name}</span><span>{g.pct}%</span>
              </div>
              <div className="cc-goal-bar-track"><div style={{ width: `${g.pct}%`, height: '100%', background: g.color, borderRadius: 999 }} /></div>
            </div>
          ))}
        </article>
      </div>

      {/* Bottom Reflection Prompts Card */}
      <section className="dp-reflection-card" aria-label="Weekly reflection">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 className="cc-card-title" style={{ fontSize: 17 }}>Weekly Reflection</h2>
            <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#6E667E' }}>Review wins, bottlenecks, and adjust focus for next week.</p>
          </div>
          <span className="dp-pill is-study">Rating: 4.5 / 5 ★</span>
        </div>

        <div className="dp-reflection-cols">
          <div className="dp-reflection-box">
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#1F8A4C', marginBottom: 5 }}>What went well?</div>
            <p style={{ margin: 0, fontSize: 13, color: '#3E3552', lineHeight: 1.45 }}>
              Morning deep-work blocks protected 9.5 hours of uninterrupted DSA &amp; system design study with zero missed workouts.
            </p>
          </div>
          <div className="dp-reflection-box">
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#D97706', marginBottom: 5 }}>What needs improvement?</div>
            <p style={{ margin: 0, fontSize: 13, color: '#3E3552', lineHeight: 1.45 }}>
              Afternoon context switching slowed UI tasks after 3 PM. Keep unscheduled chores grouped into one evening slot.
            </p>
          </div>
          <div className="dp-reflection-box">
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#6D28D9', marginBottom: 5 }}>Next week&apos;s focus</div>
            <p style={{ margin: 0, fontSize: 13, color: '#3E3552', lineHeight: 1.45 }}>
              Finish Tree DP pattern set, ship LifeOS global design system, and maintain 3L hydration consistency.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

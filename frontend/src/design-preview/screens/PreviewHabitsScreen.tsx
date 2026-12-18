import React, { useState } from 'react';
import { ArrowRight, BookOpen, CalendarCheck2, Check, Flame, Plus, Sprout, Target } from 'lucide-react';
import { SAMPLE_HABITS } from '../previewData';
import type { PreviewModalTrigger } from '../PreviewShell';

export const PreviewHabitsScreen: React.FC<{ onOpenModal: (m: PreviewModalTrigger) => void }> = ({
  onOpenModal,
}) => {
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');
  const [cat, setCat] = useState<string>('All');

  const filtered = cat === 'All' ? SAMPLE_HABITS : SAMPLE_HABITS.filter((h) => h.category === cat);

  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Habits &amp; Routines <span className="dp-demo-pill">Illustrative Preview</span>
          </h1>
          <p className="dp-page-subtitle">Build daily consistency, track active streaks, and review weekly check-ins.</p>
        </div>

        <div className="dp-header-actions">
          <div className="dp-segment-group">
            <button
              type="button"
              className={`dp-segment-btn ${range === 'weekly' ? 'active' : ''}`}
              onClick={() => setRange('weekly')}
            >
              Weekly
            </button>
            <button
              type="button"
              className={`dp-segment-btn ${range === 'monthly' ? 'active' : ''}`}
              onClick={() => setRange('monthly')}
            >
              Monthly
            </button>
          </div>

          <button type="button" className="dp-btn-primary" onClick={() => onOpenModal({ type: 'habit' })}>
            <Plus size={15} /> <span>Create Habit</span> <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* 4 Pastel Overview KPI Cards matching Reference 1 */}
      <div className="cc-kpi-row">
        <div className="cc-kpi-card is-pink">
          <div className="cc-kpi-icon is-pink"><CalendarCheck2 size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">5</div>
            <div className="cc-kpi-label">Active Habits</div>
            <div className="cc-kpi-delta">Daily routines</div>
          </div>
        </div>
        <div className="cc-kpi-card is-green">
          <div className="cc-kpi-icon is-green"><Check size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">4 / 5</div>
            <div className="cc-kpi-label">Completed Today</div>
            <div className="cc-kpi-delta is-positive">80% checked off</div>
          </div>
        </div>
        <div className="cc-kpi-card is-lavender">
          <div className="cc-kpi-icon is-lavender"><Flame size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">14 Days</div>
            <div className="cc-kpi-label">Best Streak</div>
            <div className="cc-kpi-delta is-purple">Workout ritual</div>
          </div>
        </div>
        <div className="cc-kpi-card is-peach">
          <div className="cc-kpi-icon is-peach"><Target size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">84%</div>
            <div className="cc-kpi-label">30-Day Consistency</div>
            <div className="cc-kpi-delta is-positive">↑ +6% vs last month</div>
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="dp-chip-row">
        {['All', 'Study', 'Health', 'Growth', 'Mind'].map((c) => (
          <button key={c} type="button" className={`dp-chip ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>

      {/* Wide Weekly Completion Grid & Today's Checklist */}
      <article className="cc-card">
        <div className="cc-card-head">
          <div className="cc-card-title-group">
            <span className="cc-card-head-icon is-purple"><BookOpen size={16} /></span>
            <h2 className="cc-card-title">
              {range === 'weekly' ? 'This Week’s Completion Matrix' : 'Monthly Consistency Snapshot'}
            </h2>
          </div>
          <span style={{ fontSize: 12.5, color: '#6E667E', fontWeight: 600 }}>Dec 7 – Dec 13, 2026</span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(180px, 1.6fr) repeat(7, 36px) 84px 80px', gap: 10, alignItems: 'center', paddingBottom: 8 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#7D748E' }}>HABIT</span>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, i) => (
            <span key={i} className="cc-habit-day-label" style={{ fontSize: 12 }}>{l}</span>
          ))}
          <span style={{ fontSize: 12, fontWeight: 700, color: '#7D748E', textAlign: 'right' }}>STREAK</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#7D748E', textAlign: 'right' }}>RATE</span>
        </div>

        {filtered.map((h) => (
          <div
            key={h.id}
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(180px, 1.6fr) repeat(7, 36px) 84px 80px',
              gap: 10,
              alignItems: 'center',
              padding: '10px 0',
              borderTop: '1px solid rgba(31,27,46,0.06)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className={`cc-habit-badge ${h.badgeTone}`}><Flame size={13} /></span>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#1F192E' }}>{h.title}</span>
              <span className="dp-pill is-study">{h.category}</span>
            </div>
            {h.days.map((on, idx) => (
              <span key={idx} className={`cc-habit-dot ${on ? 'done' : ''}`} style={{ width: 22, height: 22 }}>
                {on ? <Check size={12} strokeWidth={3} /> : null}
              </span>
            ))}
            <span style={{ textAlign: 'right', fontSize: 13, fontWeight: 750, color: '#D97706' }}>{h.streak}d 🔥</span>
            <span style={{ textAlign: 'right', fontSize: 13, fontWeight: 750, color: '#1F8A4C' }}>{h.rate}%</span>
          </div>
        ))}
      </article>

      {/* Individual Habit Detail Cards + Meaningful Empty-State Slot */}
      <div className="dp-habit-cards-grid">
        {filtered.slice(0, 2).map((h) => (
          <article key={h.id} className="dp-habit-detail-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 15, fontWeight: 800, color: '#1F192E' }}>{h.title}</span>
              <span className="dp-pill is-projects">{h.rate}% 30d</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#6E667E' }}>
              Last 14 days activity · Current streak: <strong>{h.streak} days</strong>
            </div>
            <div className="dp-mini-14-dots">
              {h.history.map((on, i) => (
                <span key={i} className={`dp-mini-14-dot ${on ? 'on' : ''}`} />
              ))}
            </div>
          </article>
        ))}

        {/* Graceful Empty-State Pattern Card */}
        <article className="dp-habit-empty-card">
          <span
            style={{
              width: 38,
              height: 38,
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
          <div style={{ fontSize: 14, fontWeight: 750, color: '#2B243B' }}>Ready for another ritual?</div>
          <div style={{ fontSize: 12, color: '#7D748E' }}>Small daily habits compound into big milestones.</div>
          <button type="button" className="dp-btn-secondary" onClick={() => onOpenModal({ type: 'habit' })}>
            <Plus size={14} /> Add New Habit
          </button>
        </article>
      </div>
    </div>
  );
};

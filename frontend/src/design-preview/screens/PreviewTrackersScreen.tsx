import React, { useState } from 'react';
import { ArrowRight, BarChart2, Clock, Droplets, Dumbbell, BookOpen, Smartphone, Plus, TrendingUp } from 'lucide-react';
import { SAMPLE_TRACKERS } from '../previewData';
import type { PreviewModalTrigger } from '../PreviewShell';

export const PreviewTrackersScreen: React.FC<{ onOpenModal: (m: PreviewModalTrigger) => void }> = ({
  onOpenModal,
}) => {
  const [selectedId, setSelectedId] = useState<number>(1);
  const selected = SAMPLE_TRACKERS.find((t) => t.id === selectedId) || SAMPLE_TRACKERS[0];

  const iconMap: Record<number, React.ReactNode> = {
    1: <Droplets size={17} />,
    2: <Clock size={17} />,
    3: <Dumbbell size={17} />,
    4: <BookOpen size={17} />,
    5: <Smartphone size={17} />,
  };

  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Personal Trackers <span className="dp-demo-pill">Illustrative Preview</span>
          </h1>
          <p className="dp-page-subtitle">Log daily quantities across health, focus, and study metrics in seconds.</p>
        </div>

        <button type="button" className="dp-btn-primary" onClick={() => onOpenModal({ type: 'tracker' })}>
          <Plus size={15} /> <span>Add Tracker</span> <ArrowRight size={14} />
        </button>
      </div>

      {/* 4 Overview Strip Cards */}
      <div className="cc-kpi-row">
        <div className="cc-kpi-card is-pink">
          <div className="cc-kpi-icon is-pink"><BarChart2 size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">5</div>
            <div className="cc-kpi-label">Active Trackers</div>
            <div className="cc-kpi-delta">All logged today</div>
          </div>
        </div>
        <div className="cc-kpi-card is-green">
          <div className="cc-kpi-icon is-green"><Droplets size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">2.4 L</div>
            <div className="cc-kpi-label">Water Today</div>
            <div className="cc-kpi-delta is-positive">80% of 3.0 L goal</div>
          </div>
        </div>
        <div className="cc-kpi-card is-lavender">
          <div className="cc-kpi-icon is-lavender"><Clock size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">4.5 hrs</div>
            <div className="cc-kpi-label">Focus Hours</div>
            <div className="cc-kpi-delta is-purple">75% of daily target</div>
          </div>
        </div>
        <div className="cc-kpi-card is-peach">
          <div className="cc-kpi-icon is-peach"><TrendingUp size={18} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">83%</div>
            <div className="cc-kpi-label">Avg Target Hit</div>
            <div className="cc-kpi-delta is-positive">Last 7 days</div>
          </div>
        </div>
      </div>

      <div className="dp-split-2col">
        {/* Active Trackers Grid with Daily Steppers */}
        <div className="dp-trackers-cards">
          {SAMPLE_TRACKERS.map((tr) => (
            <article
              key={tr.id}
              className={`dp-tracker-card ${selected.id === tr.id ? 'active' : ''}`}
              onClick={() => setSelectedId(tr.id)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 11,
                    background: tr.bg,
                    color: tr.color,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {iconMap[tr.id]}
                </span>
                <span className="dp-pill is-study">{tr.category}</span>
              </div>

              <div>
                <div style={{ fontSize: 14.5, fontWeight: 750, color: '#1F192E' }}>{tr.name}</div>
                <div style={{ fontSize: 12, color: '#7D748E', marginTop: 2 }}>
                  <strong style={{ color: '#1F192E', fontSize: 15 }}>{tr.current}</strong> / {tr.target} {tr.unit}
                </div>
              </div>

              <div className="cc-goal-bar-track">
                <div style={{ width: `${tr.pct}%`, height: '100%', borderRadius: 999, background: tr.color }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: tr.color }}>{tr.pct}% target</span>
                <div className="dp-stepper">
                  <button type="button" className="dp-step-btn" aria-label={`Decrease ${tr.name}`}>−</button>
                  <button type="button" className="dp-step-btn" aria-label={`Increase ${tr.name}`}>+</button>
                </div>
              </div>
            </article>
          ))}
        </div>

        {/* Selected Tracker Detail & Weekly Chart */}
        <article className="cc-card" style={{ gap: 14 }}>
          <div className="cc-card-head" style={{ marginBottom: 4 }}>
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-purple">{iconMap[selected.id]}</span>
              <div>
                <h2 className="cc-card-title">{selected.name} — Weekly Trend</h2>
                <div style={{ fontSize: 12, color: '#7D748E' }}>{selected.category} · Unit: {selected.unit}</div>
              </div>
            </div>
            <span className="cc-range-select">This Week ▾</span>
          </div>

          {/* Weekly Bar Chart */}
          <div style={{ background: '#FAF6F2', borderRadius: 16, padding: '16px 14px 10px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10, height: 126, alignItems: 'end' }}>
              {selected.weekly.map((val, idx) => {
                const maxVal = Math.max(...selected.weekly, selected.target);
                const hPct = Math.max(12, Math.round((val / maxVal) * 100));
                return (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, height: '100%', justifyContent: 'flex-end' }}>
                    <span style={{ fontSize: 10.5, fontWeight: 700, color: '#5D5472' }}>{val}</span>
                    <div
                      style={{
                        width: '70%',
                        height: `${hPct}%`,
                        borderRadius: '8px 8px 4px 4px',
                        background: idx === 6 ? selected.color : '#D8CCF9',
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10, textAlign: 'center', fontSize: 11, color: '#7D748E', marginTop: 6 }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 13, fontWeight: 750, color: '#2B243B', marginBottom: 8 }}>Recent Historical Entries</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {selected.logs.map((l, idx) => (
                <div key={idx} className="lfm-item-card" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                  <span style={{ color: '#6E667E' }}>{l.date}</span>
                  <strong style={{ color: '#1F192E' }}>{l.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};

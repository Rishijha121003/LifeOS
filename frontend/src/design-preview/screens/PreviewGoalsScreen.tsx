import React, { useState } from 'react';
import { ArrowRight, Calendar, Check, CheckCircle2, Code2, Plus, Target, Trophy } from 'lucide-react';
import { SAMPLE_GOALS } from '../previewData';
import type { PreviewModalTrigger } from '../PreviewShell';

export const PreviewGoalsScreen: React.FC<{ onOpenModal: (m: PreviewModalTrigger) => void }> = ({
  onOpenModal,
}) => {
  const [selectedId, setSelectedId] = useState<number>(1);
  const [cat, setCat] = useState<string>('All');

  const filtered = cat === 'All' ? SAMPLE_GOALS : SAMPLE_GOALS.filter((g) => g.category === cat);
  const selected = SAMPLE_GOALS.find((g) => g.id === selectedId) || SAMPLE_GOALS[0];

  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Goals &amp; Milestones <span className="dp-demo-pill">Illustrative Preview</span>
          </h1>
          <p className="dp-page-subtitle">Connect long-term ambitions to measurable milestones and next actions.</p>
        </div>

        <button type="button" className="dp-btn-primary" onClick={() => onOpenModal({ type: 'goal' })}>
          <Plus size={15} /> <span>Create Goal</span> <ArrowRight size={14} />
        </button>
      </div>

      {/* Overview Pills */}
      <div className="cc-kpi-row">
        <div className="cc-kpi-card is-lavender">
          <div className="cc-kpi-icon is-lavender"><Target size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">4</div>
            <div className="cc-kpi-label">Active Goals</div>
            <div className="cc-kpi-delta is-purple">Study, Career, Projects, Health</div>
          </div>
        </div>
        <div className="cc-kpi-card is-green">
          <div className="cc-kpi-icon is-green"><Trophy size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">1</div>
            <div className="cc-kpi-label">Completed</div>
            <div className="cc-kpi-delta is-positive">Portfolio v2 shipped</div>
          </div>
        </div>
        <div className="cc-kpi-card is-pink">
          <div className="cc-kpi-icon is-pink"><CheckCircle2 size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">65%</div>
            <div className="cc-kpi-label">Avg Progress</div>
            <div className="cc-kpi-delta">8 / 12 milestones done</div>
          </div>
        </div>
        <div className="cc-kpi-card is-peach">
          <div className="cc-kpi-icon is-peach"><Calendar size={19} /></div>
          <div className="cc-kpi-text">
            <div className="cc-kpi-value">Dec 22</div>
            <div className="cc-kpi-label">Next Target Date</div>
            <div className="cc-kpi-delta is-positive">Deploy LifeOS v1</div>
          </div>
        </div>
      </div>

      <div className="dp-chip-row">
        {['All', 'Study', 'Career', 'Projects', 'Health'].map((c) => (
          <button key={c} type="button" className={`dp-chip ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="dp-split-2col">
        {/* Left Goal Cards */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map((goal) => (
            <article
              key={goal.id}
              className="cc-card"
              style={{
                padding: '15px 18px',
                cursor: 'pointer',
                border: selected.id === goal.id ? '1.5px solid #9C80F7' : undefined,
                boxShadow: selected.id === goal.id ? '0 8px 24px rgba(140,107,244,0.16)' : undefined,
              }}
              onClick={() => setSelectedId(goal.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <span className={`cc-goal-thumb ${goal.id % 2 === 1 ? 'is-code' : 'is-fit'}`}>
                    <Code2 size={16} />
                  </span>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 750, color: '#1F192E' }}>{goal.title}</div>
                    <div style={{ fontSize: 12, color: '#7D748E' }}>Target: {goal.targetDate}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span className={`dp-pill ${goal.tone}`}>{goal.category}</span>
                  {goal.status === 'Completed' && <span className="dp-pill is-projects">Completed ✓</span>}
                </div>
              </div>

              <div className="cc-goal-bar-wrap" style={{ marginTop: 12 }}>
                <div className="cc-goal-bar-track" style={{ height: 8 }}>
                  <div
                    className={`cc-goal-bar-fill ${goal.pct >= 70 ? 'is-green' : 'is-purple'}`}
                    style={{ width: `${goal.pct}%` }}
                  />
                </div>
                <span className="cc-goal-pct">{goal.pct}%</span>
              </div>

              <div style={{ marginTop: 10, fontSize: 12, color: '#5D5472', display: 'flex', alignItems: 'center', gap: 6 }}>
                <strong style={{ color: '#6D28D9' }}>Next Action:</strong> {goal.nextAction}
              </div>
            </article>
          ))}
        </div>

        {/* Right Goal Detail Preview Panel */}
        <article className="cc-card" style={{ gap: 14 }}>
          <div className="cc-card-head" style={{ marginBottom: 0 }}>
            <div>
              <span className={`dp-pill ${selected.tone}`} style={{ marginBottom: 6 }}>{selected.category}</span>
              <h2 className="cc-card-title" style={{ fontSize: 18 }}>{selected.title}</h2>
              <div style={{ fontSize: 12, color: '#7D748E', marginTop: 2 }}>Target Date: {selected.targetDate}</div>
            </div>
            <span style={{ fontSize: 22, fontWeight: 800, color: '#6D28D9' }}>{selected.pct}%</span>
          </div>

          <div className="cc-goal-bar-track" style={{ height: 9 }}>
            <div className="cc-goal-bar-fill is-purple" style={{ width: `${selected.pct}%` }} />
          </div>

          <div>
            <div style={{ fontSize: 13, fontWeight: 750, color: '#2B243B', marginBottom: 8 }}>Actionable Milestones</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {selected.milestones.map((m, idx) => (
                <div key={idx} className="lfm-item-card" style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '9px 11px' }}>
                  <span className={`cc-task-check ${m.done ? 'checked' : ''}`}>
                    {m.done && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600, textDecoration: m.done ? 'line-through' : 'none', color: m.done ? '#8B8498' : '#241D32' }}>
                    {m.title}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {selected.linkedTasks.length > 0 && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 750, color: '#2B243B', marginBottom: 6 }}>Linked Planner Tasks</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {selected.linkedTasks.map((t) => (
                  <div key={t} className="lfm-meta-card" style={{ fontSize: 12.5, fontWeight: 650, color: '#3E3552' }}>
                    • {t}
                  </div>
                ))}
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
};

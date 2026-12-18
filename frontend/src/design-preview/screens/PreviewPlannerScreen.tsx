import React, { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Sunset,
} from 'lucide-react';
import { SAMPLE_PLANNER_BLOCKS } from '../previewData';
import type { PreviewModalTrigger } from '../PreviewShell';

export const PreviewPlannerScreen: React.FC<{ onOpenModal: (m: PreviewModalTrigger) => void }> = ({
  onOpenModal,
}) => {
  const [viewMode, setViewMode] = useState<'day' | 'week'>('day');

  const blockIcons: Record<string, React.ReactNode> = {
    morning: <Sun size={16} style={{ color: '#D97706' }} />,
    afternoon: <Sparkles size={16} style={{ color: '#7C3AED' }} />,
    evening: <Sunset size={16} style={{ color: '#E14964' }} />,
  };

  const donutCirc = 2 * Math.PI * 30;

  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Daily &amp; Weekly Planner <span className="dp-demo-pill">Illustrative Preview</span>
          </h1>
          <p className="dp-page-subtitle">Organize tasks and time blocks cleanly across Morning, Afternoon, and Evening.</p>
        </div>

        <div className="dp-header-actions">
          <div className="dp-segment-group">
            <button type="button" className="dp-segment-btn"><ChevronLeft size={14} /></button>
            <span style={{ padding: '0 10px', fontSize: 13, fontWeight: 700, color: '#1F192E' }}>
              Tue, Dec 8, 2026
            </span>
            <button type="button" className="dp-segment-btn"><ChevronRight size={14} /></button>
          </div>

          <div className="dp-segment-group" role="tablist" aria-label="Planner view">
            <button
              type="button"
              className={`dp-segment-btn ${viewMode === 'day' ? 'active' : ''}`}
              onClick={() => setViewMode('day')}
            >
              Day
            </button>
            <button
              type="button"
              className={`dp-segment-btn ${viewMode === 'week' ? 'active' : ''}`}
              onClick={() => setViewMode('week')}
            >
              Week
            </button>
          </div>

          <button type="button" className="dp-btn-secondary" onClick={() => onOpenModal({ type: 'task' })}>
            <Plus size={14} /> Quick Add Task
          </button>

          <button type="button" className="dp-btn-primary" onClick={() => onOpenModal({ type: 'event' })}>
            <span>Add Event</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {viewMode === 'week' ? (
        <div className="cc-card">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 12 }}>
            {['Mon 7', 'Tue 8', 'Wed 9', 'Thu 10', 'Fri 11', 'Sat 12', 'Sun 13'].map((day, idx) => (
              <div
                key={day}
                style={{
                  borderRadius: 16,
                  padding: 12,
                  background: idx === 1 ? '#EFE7FE' : '#FAF6F2',
                  border: idx === 1 ? '1.5px solid #9C80F7' : '1px solid rgba(31,27,46,0.06)',
                  minHeight: 260,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 800, color: '#1F192E' }}>{day}</div>
                <span className="dp-pill is-study" style={{ justifyContent: 'center' }}>8:00 AM DSA</span>
                <span className="dp-pill is-projects" style={{ justifyContent: 'center' }}>2:00 PM Build UI</span>
                {idx === 1 && <span className="dp-pill is-work" style={{ justifyContent: 'center' }}>10:30 Standup</span>}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="dp-planner-grid">
          {/* Left Timeline Blocks */}
          <div className="dp-timeline-stack">
            {SAMPLE_PLANNER_BLOCKS.map((block) => (
              <section key={block.id} className={`dp-block-card ${block.tone}`}>
                <div className="dp-block-head">
                  <span className="dp-block-title">
                    {blockIcons[block.id]} {block.title}
                  </span>
                  <span className="dp-block-time-range">{block.range}</span>
                </div>

                <div className="dp-timeline-items">
                  {block.items.map((item) => (
                    <div
                      key={item.id}
                      className={`dp-schedule-item ${item.done ? 'is-done' : ''} ${item.isEvent ? 'is-event' : ''}`}
                    >
                      <GripVertical size={14} style={{ color: '#B4ACC4' }} />
                      <span className={`cc-task-check ${item.done ? 'checked' : ''}`}>
                        {item.done && <Check size={12} strokeWidth={3} />}
                      </span>
                      <span className="dp-schedule-time">{item.time}</span>
                      <div className="dp-schedule-main">
                        <div className="dp-schedule-title">{item.title}</div>
                        <div className="dp-schedule-sub">
                          {item.isEvent ? 'Scheduled Event · ' : 'Time Block · '}
                          {item.duration}
                        </div>
                      </div>
                      <span className={`dp-pill ${item.tone}`}>{item.category}</span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Right Summary, Drag Tray & Tomorrow Planning */}
          <div className="dp-planner-side">
            <article className="cc-card">
              <div className="cc-card-head">
                <div className="cc-card-title-group">
                  <span className="cc-card-head-icon is-purple"><CalendarDays size={16} /></span>
                  <h2 className="cc-card-title">Daily Completion</h2>
                </div>
                <span className="dp-pill is-projects">On Track</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ position: 'relative', width: 76, height: 76, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="76" height="76" viewBox="0 0 76 76">
                    <circle cx="38" cy="38" r="30" fill="none" stroke="#EAECEF" strokeWidth="8" />
                    <circle
                      cx="38"
                      cy="38"
                      r="30"
                      fill="none"
                      stroke="#2E8B57"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={donutCirc}
                      strokeDashoffset={donutCirc * 0.32}
                      transform="rotate(-90 38 38)"
                    />
                  </svg>
                  <span style={{ position: 'absolute', fontSize: 16, fontWeight: 800, color: '#1F192E' }}>68%</span>
                </div>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 750, color: '#1F192E' }}>5.5 hrs Scheduled</div>
                  <div style={{ fontSize: 12.5, color: '#6E667E', marginTop: 3 }}>2 of 7 blocks completed · 3.5 hrs remaining today</div>
                </div>
              </div>
            </article>

            <article className="cc-card">
              <div className="cc-card-head">
                <h2 className="cc-card-title">Unscheduled Tasks</h2>
                <span style={{ fontSize: 12, color: '#7D748E', fontWeight: 600 }}>Drag onto timeline</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {[
                  { name: 'Email mentor feedback', mins: '15m', pill: 'Work', cls: 'is-work' },
                  { name: 'Read 15 pages', mins: '25m', pill: 'Personal', cls: 'is-personal' },
                  { name: 'Organize study bookmarks', mins: '20m', pill: 'Study', cls: 'is-study' },
                ].map((u) => (
                  <div key={u.name} className="dp-unscheduled-item">
                    <GripVertical size={13} style={{ color: '#9C80F7' }} />
                    <span style={{ flex: 1 }}>{u.name}</span>
                    <span style={{ fontSize: 11.5, color: '#7D748E' }}>{u.mins}</span>
                    <span className={`dp-pill ${u.cls}`}>{u.pill}</span>
                  </div>
                ))}
              </div>
            </article>

            <article className="cc-card" style={{ background: 'linear-gradient(155deg, #FBF8FE 0%, #FFF9F2 100%)' }}>
              <div className="cc-card-head">
                <div className="cc-card-title-group">
                  <span className="cc-card-head-icon is-gold"><Moon size={15} /></span>
                  <h2 className="cc-card-title">Tomorrow Preview (Wed, Dec 9)</h2>
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13, color: '#3E3552' }}>
                <div>• 8:30 AM — Mock System Design Session</div>
                <div>• 11:00 AM — Finalize Trackers Dashboard</div>
                <div>• 6:00 PM — 5K Conditioning Run</div>
              </div>
              <button
                type="button"
                className="dp-btn-secondary"
                style={{ marginTop: 12, justifyContent: 'center' }}
                onClick={() => onOpenModal({ type: 'task' })}
              >
                <Plus size={14} /> Plan Tomorrow
              </button>
            </article>
          </div>
        </div>
      )}
    </div>
  );
};

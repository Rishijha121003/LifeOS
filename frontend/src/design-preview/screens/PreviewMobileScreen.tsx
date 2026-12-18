import React from 'react';
import { Bell, CalendarCheck2, Check, Flame, Menu, Plus, Search, Target } from 'lucide-react';

export const PreviewMobileScreen: React.FC = () => {
  return (
    <div className="dp-page">
      <div className="dp-page-header">
        <div className="dp-page-title-block">
          <h1 className="dp-page-title">
            Mobile Responsive Preview <span className="dp-demo-pill">390 × 844 Adaptation</span>
          </h1>
          <p className="dp-page-subtitle">
            Same Creative Canvas identity adapted cleanly with stacked cards, compact top navigation, touch controls, and bottom tabs.
          </p>
        </div>
      </div>

      <div className="dp-mobile-showcase">
        {/* PHONE 1: HOME DASHBOARD */}
        <div className="dp-phone-wrap">
          <span className="dp-phone-label">Mobile · Home Dashboard</span>
          <div className="dp-phone-frame">
            <div className="dp-phone-notch" />
            <div className="dp-phone-body">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span className="cc-mobile-menu-btn" style={{ display: 'inline-flex', width: 30, height: 30 }}><Menu size={14} /></span>
                <div className="cc-search-box" style={{ flex: 1, padding: '5px 10px' }}>
                  <Search size={12} className="cc-search-icon" />
                  <span style={{ fontSize: 11, color: '#8B8498' }}>Search...</span>
                </div>
                <span className="cc-icon-btn" style={{ width: 28, height: 28 }}><Bell size={13} /></span>
                <span className="cc-avatar-btn" style={{ width: 28, height: 28, fontSize: 11 }}>R</span>
              </div>

              <div>
                <div style={{ fontSize: 18, fontWeight: 800, color: '#191624' }}>Good Morning, Rishi! 👋</div>
                <div style={{ fontSize: 11, color: '#564F68' }}>Let&apos;s make today meaningful.</div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div className="cc-kpi-card is-pink" style={{ padding: 9 }}>
                  <div className="cc-kpi-icon is-pink" style={{ width: 30, height: 30 }}><CalendarCheck2 size={14} /></div>
                  <div><div style={{ fontSize: 15, fontWeight: 800 }}>5</div><div style={{ fontSize: 10.5, color: '#5C5570' }}>Tasks</div></div>
                </div>
                <div className="cc-kpi-card is-green" style={{ padding: 9 }}>
                  <div className="cc-kpi-icon is-green" style={{ width: 30, height: 30 }}><Flame size={14} /></div>
                  <div><div style={{ fontSize: 15, fontWeight: 800 }}>4</div><div style={{ fontSize: 10.5, color: '#5C5570' }}>Habits</div></div>
                </div>
                <div className="cc-kpi-card is-lavender" style={{ padding: 9 }}>
                  <div className="cc-kpi-icon is-lavender" style={{ width: 30, height: 30 }}><Target size={14} /></div>
                  <div><div style={{ fontSize: 15, fontWeight: 800 }}>72%</div><div style={{ fontSize: 10.5, color: '#5C5570' }}>Goals</div></div>
                </div>
                <div className="cc-kpi-card is-peach" style={{ padding: 9 }}>
                  <div className="cc-kpi-icon is-peach" style={{ width: 30, height: 30 }}><Flame size={14} /></div>
                  <div><div style={{ fontSize: 15, fontWeight: 800 }}>25m</div><div style={{ fontSize: 10.5, color: '#5C5570' }}>Focus</div></div>
                </div>
              </div>

              <div className="cc-card" style={{ padding: 12, gap: 6 }}>
                <div style={{ fontSize: 13, fontWeight: 750 }}>Today&apos;s Tasks</div>
                {[
                  { t: 'Solve DSA questions', done: true },
                  { t: 'Finish project setup', done: true },
                  { t: 'Read 10 pages', done: false },
                  { t: 'Evening Workout', done: false },
                ].map((r) => (
                  <div key={r.t} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11.5, padding: '4px 0', borderBottom: '1px solid rgba(31,27,46,0.05)' }}>
                    <span className={`cc-task-check ${r.done ? 'checked' : ''}`} style={{ width: 15, height: 15 }}>
                      {r.done && <Check size={9} strokeWidth={3} />}
                    </span>
                    <span style={{ textDecoration: r.done ? 'line-through' : 'none', color: r.done ? '#9A94AA' : '#1F192E' }}>{r.t}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="dp-phone-tabbar">
              <span className="active">Home</span><span>Planner</span><span>Notes</span><span>Habits</span>
            </div>
          </div>
        </div>

        {/* PHONE 2: PLANNER */}
        <div className="dp-phone-wrap">
          <span className="dp-phone-label">Mobile · Daily Planner</span>
          <div className="dp-phone-frame">
            <div className="dp-phone-notch" />
            <div className="dp-phone-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>Daily Planner</div>
                  <div style={{ fontSize: 11, color: '#6E667E' }}>Tue, Dec 8 · 68% done</div>
                </div>
                <span className="dp-btn-primary" style={{ padding: '5px 10px', fontSize: 11 }}>
                  <Plus size={12} /> Add
                </span>
              </div>

              {/* 7-day strip */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <div
                    key={i}
                    style={{
                      padding: '5px 2px',
                      borderRadius: 9,
                      background: i === 1 ? '#8C6BF4' : '#FFFFFF',
                      color: i === 1 ? '#FFFFFF' : '#3E3552',
                      fontSize: 10.5,
                      fontWeight: 700,
                    }}
                  >
                    <div>{d}</div>
                    <div>{7 + i}</div>
                  </div>
                ))}
              </div>

              <div className="dp-block-card is-morning" style={{ padding: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>☀️ Morning Focus</div>
                <div className="dp-schedule-item" style={{ padding: '7px 9px', marginBottom: 5 }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#6D28D9' }}>8:00 AM</span>
                  <span style={{ fontSize: 11.5, fontWeight: 650, flex: 1 }}>Solve 3 DSA questions</span>
                </div>
                <div className="dp-schedule-item is-event" style={{ padding: '7px 9px' }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#9D3B63' }}>10:30</span>
                  <span style={{ fontSize: 11.5, fontWeight: 650, flex: 1 }}>Team Standup</span>
                </div>
              </div>

              <div className="dp-block-card is-afternoon" style={{ padding: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 6 }}>✨ Afternoon Deep Work</div>
                <div className="dp-schedule-item" style={{ padding: '7px 9px' }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: '#1E7E48' }}>2:00 PM</span>
                  <span style={{ fontSize: 11.5, fontWeight: 650, flex: 1 }}>System Design Study</span>
                </div>
              </div>

              <div className="dp-block-card is-evening" style={{ padding: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 4 }}>🌅 Evening</div>
                <div style={{ fontSize: 11, color: '#6E667E' }}>6:30 PM · Strength Workout</div>
              </div>
            </div>
            <div className="dp-phone-tabbar">
              <span>Home</span><span className="active">Planner</span><span>Notes</span><span>Habits</span>
            </div>
          </div>
        </div>

        {/* PHONE 3: NOTES BOARD */}
        <div className="dp-phone-wrap">
          <span className="dp-phone-label">Mobile · Notes Board</span>
          <div className="dp-phone-frame">
            <div className="dp-phone-notch" />
            <div className="dp-phone-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 16, fontWeight: 800 }}>Notes Board</div>
                <span className="dp-btn-primary" style={{ padding: '5px 10px', fontSize: 11 }}>
                  <Plus size={12} /> Note
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {['#F7DF74', '#F8BDD4', '#D4C1FA', '#B4DAFA', '#BEEBBE'].map((bg, i) => (
                  <span key={i} className="lfm-swatch" style={{ backgroundColor: bg, width: 18, height: 18 }} />
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, paddingTop: 4 }}>
                <div className="dp-sticky-card c-yellow" style={{ padding: 11, transform: 'rotate(-1.5deg)' }}>
                  <div className="dp-sticky-title" style={{ fontSize: 12.5 }}>LifeOS Brand</div>
                  <div className="dp-sticky-text" style={{ fontSize: 10.5 }}>Warm cream &amp; lavender UI</div>
                </div>
                <div className="dp-sticky-card c-pink" style={{ padding: 11, transform: 'rotate(1.4deg)' }}>
                  <div className="dp-sticky-title" style={{ fontSize: 12.5 }}>System Design</div>
                  <div className="dp-sticky-text" style={{ fontSize: 10.5 }}>Caching &amp; queues</div>
                </div>
                <div className="dp-sticky-card c-sage" style={{ padding: 11, transform: 'rotate(1deg)' }}>
                  <div className="dp-sticky-title" style={{ fontSize: 12.5 }}>Weekend Plan</div>
                  <div className="dp-sticky-text" style={{ fontSize: 10.5 }}>Morning trail run</div>
                </div>
                <div className="dp-sticky-card c-lavender" style={{ padding: 11, transform: 'rotate(-1.2deg)' }}>
                  <div className="dp-sticky-title" style={{ fontSize: 12.5 }}>DSA Focus</div>
                  <div className="dp-sticky-text" style={{ fontSize: 10.5 }}>Tree DP patterns</div>
                </div>
              </div>
            </div>
            <div className="dp-phone-tabbar">
              <span>Home</span><span>Planner</span><span className="active">Notes</span><span>Habits</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import NeonBorder from '@/components/originkit/neon-border';
import {
  CalendarDays,
  Check,
  Clock,
  Flame,
  RefreshCw,
  Sparkles,
  StickyNote,
  Target,
} from 'lucide-react';

const GLASS_SHEEN =
  'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(250,244,215,0.88) 100%)';

/**
 * Dark-glass Sticky Pinboard & Time-Block preview styled after Hero-19's frosted cards.
 */
export const CosmicPlannerVisual: React.FC = () => (
  <div className="lp-cosmic-stage" aria-hidden="true">
    <div className="lp-cosmic-orb lp-cosmic-orb-warm" />
    <div className="lp-cosmic-card-shell">
      <NeonBorder
        color="#C89B54"
        rounded={22}
        thickness={2}
        borderSize={40}
        glow={24}
        speed={12}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}
      />
      <div className="lp-cosmic-card" style={{ backgroundImage: GLASS_SHEEN }}>
      <span className="lp-hairline-h" style={{ top: 44, left: 64, right: 0 }} />
      <span className="lp-hairline-v" style={{ top: 0, left: 44, height: 20 }} />

      <div className="lp-cosmic-card-head">
        <span className="lp-cosmic-icon-badge">
          <StickyNote size={16} />
        </span>
        <div>
          <div className="lp-cosmic-card-title">Pinboard → Tomorrow</div>
          <div className="lp-cosmic-card-sub">Drag notes straight into time blocks</div>
        </div>
      </div>

      <div className="lp-cosmic-notes-row">
        <div className="lp-cosmic-note is-amber">
          <span className="lp-cosmic-note-tag">Study</span>
          <p>Revise Graph BFS &amp; Topological Sort</p>
        </div>
        <div className="lp-cosmic-note is-rose">
          <span className="lp-cosmic-note-tag">Deep Work</span>
          <p>Draft API schema &amp; auth tests</p>
        </div>
      </div>

      <div className="lp-cosmic-blocks">
        <div className="lp-cosmic-block-row">
          <span className="lp-cosmic-time">09:00</span>
          <span className="lp-cosmic-block-pill is-active">Morning · Graph BFS</span>
        </div>
        <div className="lp-cosmic-block-row">
          <span className="lp-cosmic-time">14:30</span>
          <span className="lp-cosmic-block-pill">Afternoon · API Auth Tests</span>
        </div>
        <div className="lp-cosmic-block-row">
          <span className="lp-cosmic-time">20:00</span>
          <span className="lp-cosmic-block-pill">Evening · 20m Walk &amp; Review</span>
        </div>
      </div>
      </div>
    </div>
  </div>
);

/**
 * Dark-glass Today Execution, Micro-Strip & Contribution Grid preview.
 */
export const CosmicProgressVisual: React.FC = () => {
  const gridCells = [
    0, 1, 2, 0, 3, 4, 2,
    1, 2, 4, 3, 2, 0, 3,
    2, 4, 4, 2, 1, 3, 4,
    0, 3, 2, 4, 4, 3, 4,
  ];

  return (
    <div className="lp-cosmic-stage" aria-hidden="true">
      <div className="lp-cosmic-orb lp-cosmic-orb-amber" />
      <div className="lp-cosmic-card-shell">
        <NeonBorder
          color="#C89B54"
          rounded={22}
          thickness={2}
          borderSize={42}
          glow={24}
          speed={11}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}
        />
        <div className="lp-cosmic-card" style={{ backgroundImage: GLASS_SHEEN }}>
        <span className="lp-hairline-h" style={{ top: 44, left: 64, right: 0 }} />

        <div className="lp-cosmic-card-head">
          <span className="lp-cosmic-icon-badge">
            <Target size={16} />
          </span>
          <div>
            <div className="lp-cosmic-card-title">Daily Momentum</div>
            <div className="lp-cosmic-card-sub">Habits, trackers &amp; goals in sync</div>
          </div>
          <span className="lp-cosmic-metric-pill">84%</span>
        </div>

        {/* 7-day habit micro-strip */}
        <div className="lp-cosmic-subpanel">
          <div className="lp-cosmic-subpanel-head">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Flame size={13} color="#469D63" /> Morning Routine
            </span>
            <span>6/7 days</span>
          </div>
          <div className="lp-cosmic-micro-row">
            {[true, true, true, false, true, true, true].map((done, i) => (
              <span key={i} className={`lp-cosmic-micro-dot ${done ? 'is-done' : ''}`}>
                {done && <Check size={10} strokeWidth={3} />}
              </span>
            ))}
          </div>
        </div>

        {/* Individual Tracker Contribution Grid */}
        <div className="lp-cosmic-subpanel">
          <div className="lp-cosmic-subpanel-head">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Clock size={13} color="#6340B5" /> Daily DSA Practice
            </span>
            <span>2.5 / 2.0 hrs</span>
          </div>
          <div className="lp-cosmic-heat-grid">
            {gridCells.map((lvl, i) => (
              <span key={i} className={`lp-cosmic-heat-cell lvl-${lvl}`} />
            ))}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Dark-glass Smart Recovery & Evening Reflection preview.
 */
export const CosmicReflectionVisual: React.FC = () => (
  <div className="lp-cosmic-stage" aria-hidden="true">
    <div className="lp-cosmic-orb lp-cosmic-orb-warm" />
    <div className="lp-cosmic-card-shell">
      <NeonBorder
        color="#C89B54"
        rounded={22}
        thickness={2}
        borderSize={38}
        glow={24}
        speed={13}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }}
      />
      <div className="lp-cosmic-card" style={{ backgroundImage: GLASS_SHEEN }}>
      <span className="lp-hairline-h" style={{ top: 44, left: 64, right: 0 }} />
      <span className="lp-hairline-v" style={{ top: 0, left: 44, height: 20 }} />

      <div className="lp-cosmic-card-head">
        <span className="lp-cosmic-icon-badge">
          <RefreshCw size={16} />
        </span>
        <div>
          <div className="lp-cosmic-card-title">Evening Reflection</div>
          <div className="lp-cosmic-card-sub">Smart recovery without guilt</div>
        </div>
      </div>

      <div className="lp-cosmic-stats-3">
        <div className="lp-cosmic-stat-box">
          <span className="lp-cosmic-stat-val">5</span>
          <span className="lp-cosmic-stat-lbl">Completed</span>
        </div>
        <div className="lp-cosmic-stat-box">
          <span className="lp-cosmic-stat-val" style={{ color: '#9E4722' }}>1</span>
          <span className="lp-cosmic-stat-lbl">Moved</span>
        </div>
        <div className="lp-cosmic-stat-box">
          <span className="lp-cosmic-stat-val">0</span>
          <span className="lp-cosmic-stat-lbl">Overdue</span>
        </div>
      </div>

      <div className="lp-cosmic-subpanel">
        <div className="lp-cosmic-subpanel-head">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Sparkles size={13} color="#9E4722" /> Tomorrow&apos;s Focus
          </span>
          <CalendarDays size={13} color="rgba(29,29,29,0.48)" />
        </div>
        <p className="lp-cosmic-quote">
          &ldquo;Finish system design notes in the morning block, keep afternoon light.&rdquo;
        </p>
      </div>
      </div>
    </div>
  </div>
);

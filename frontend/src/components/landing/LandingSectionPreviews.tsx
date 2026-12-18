import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  Flame,
  RefreshCw,
  Trophy,
} from 'lucide-react';

export type RhythmStageId = 'plan' | 'execute' | 'measure' | 'recover' | 'learn';

/**
 * Tilted floating card for Section 1 (The LifeOS Rhythm).
 * Switches smoothly between Plan, Execute, Measure, Recover, and Learn previews
 * while respecting prefers-reduced-motion.
 */
export const RhythmFloatingCard: React.FC<{ stageId: RhythmStageId }> = ({ stageId }) => {
  const reduceMotion = useReducedMotion();

  const renderCardBody = () => {
    if (stageId === 'plan') {
      return (
        <>
          <div className="lp-win-header">
            <div>
              <h4>Daily Planner</h4>
              <span>Mon, Dec 14 · Sticky notes &amp; blocks</span>
            </div>
            <div className="lp-win-chevrons">
              <ChevronLeft size={14} />
              <ChevronRight size={14} />
            </div>
          </div>
          <div className="lp-rhythm-sticky-pair">
            <div className="lp-rhythm-sticky is-yellow">
              <span>Note</span>
              <strong>Revise Graph BFS</strong>
            </div>
            <div className="lp-rhythm-sticky is-pink">
              <span>Idea</span>
              <strong>Keep afternoon light</strong>
            </div>
          </div>
          <div className="lp-planner-rows">
            <div className="lp-planner-row">
              <span className="lp-p-time">9:00</span>
              <div className="lp-p-pill is-lavender">Morning · Study DSA</div>
            </div>
            <div className="lp-planner-row">
              <span className="lp-p-time">11:00</span>
              <div className="lp-p-pill is-peach">Morning · Build LifeOS</div>
            </div>
            <div className="lp-planner-row">
              <span className="lp-p-time">3:00</span>
              <div className="lp-p-pill is-cream">Afternoon · Read Book</div>
            </div>
          </div>
        </>
      );
    }

    if (stageId === 'execute') {
      return (
        <>
          <div className="lp-win-header">
            <div>
              <h4>Today&apos;s Priorities</h4>
              <span>3 of 4 completed</span>
            </div>
            <span className="lp-rhythm-focus-badge">In Focus</span>
          </div>
          <div className="lp-ref-checklist">
            <div className="lp-ref-check-item is-done">
              <span className="lp-ref-box is-checked">
                <Check size={10} strokeWidth={3} />
              </span>
              <span>Finish assignment</span>
            </div>
            <div className="lp-ref-check-item is-done">
              <span className="lp-ref-box is-checked">
                <Check size={10} strokeWidth={3} />
              </span>
              <span>Morning workout</span>
            </div>
            <div className="lp-ref-check-item is-done">
              <span className="lp-ref-box is-checked">
                <Check size={10} strokeWidth={3} />
              </span>
              <span>Ship API validation</span>
            </div>
            <div className="lp-ref-check-item is-active-task">
              <span className="lp-ref-box" />
              <span>Prepare tomorrow&apos;s 3 blocks</span>
            </div>
          </div>
        </>
      );
    }

    if (stageId === 'measure') {
      return (
        <>
          <div className="lp-win-header">
            <div>
              <h4>Habits &amp; Trackers</h4>
              <span>Last 7 days · Real activity</span>
            </div>
          </div>
          <div className="lp-mini-subcard">
            <div className="lp-mini-subcard-row">
              <strong>Morning Stretch</strong>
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
          <div className="lp-mini-subcard" style={{ marginTop: 10 }}>
            <div className="lp-mini-subcard-row">
              <strong>Daily DSA Practice</strong>
              <span>2.5 / 2.0 hrs</span>
            </div>
            <div className="lp-cosmic-heat-grid">
              {[0, 2, 3, 1, 4, 2, 3, 4, 2, 1, 3, 4, 2, 4].map((lvl, i) => (
                <span key={i} className={`lp-cosmic-heat-cell lvl-${lvl}`} />
              ))}
            </div>
          </div>
        </>
      );
    }

    if (stageId === 'recover') {
      return (
        <>
          <div className="lp-win-header">
            <div>
              <h4>Smart Recovery</h4>
              <span>Revisit &amp; adjust unfinished tasks</span>
            </div>
            <RefreshCw size={15} color="#C26B3A" />
          </div>
          <div className="lp-cosmic-stats-3">
            <div className="lp-cosmic-stat-box">
              <span className="lp-cosmic-stat-val">5</span>
              <span className="lp-cosmic-stat-lbl">Completed</span>
            </div>
            <div className="lp-cosmic-stat-box">
              <span className="lp-cosmic-stat-val" style={{ color: '#C26B3A' }}>1</span>
              <span className="lp-cosmic-stat-lbl">Rescheduled</span>
            </div>
            <div className="lp-cosmic-stat-box">
              <span className="lp-cosmic-stat-val">0</span>
              <span className="lp-cosmic-stat-lbl">Left Overdue</span>
            </div>
          </div>
          <div className="lp-rhythm-recover-row">
            <div>
              <strong>Review SQL Joins</strong>
              <span>Unfinished from Today</span>
            </div>
            <span className="lp-rhythm-move-pill">Move to Tomorrow</span>
          </div>
        </>
      );
    }

    return (
      <>
        <div className="lp-win-header">
          <div>
            <h4>Journeys &amp; Reflection</h4>
            <span>Day 24 of 45 · Time Realization: 92%</span>
          </div>
          <Compass size={15} color="#7C52DC" />
        </div>
        <div className="lp-mini-subcard">
          <div className="lp-mini-subcard-row">
            <strong>Build Career Skills</strong>
            <span>64% Journey Progress</span>
          </div>
          <div className="lp-mini-progress-track">
            <div className="lp-mini-progress-fill" style={{ width: '64%' }} />
          </div>
        </div>
        <div className="lp-mini-subcard" style={{ marginTop: 10 }}>
          <div className="lp-mini-subcard-row">
            <strong>Evening Reflection</strong>
            <span>Daily Review</span>
          </div>
          <p className="lp-cosmic-quote">
            &ldquo;Protecting the first 90 minutes kept the entire day calm.&rdquo;
          </p>
        </div>
      </>
    );
  };

  return (
    <div className="lp-ref-float-wrap" aria-hidden="true">
      <svg className="lp-spark-tr" width="26" height="26" viewBox="0 0 26 26" fill="none">
        <path d="M5 12L12 4M13 15L22 12M14 21L21 22" stroke="#D98A4E" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <div className="lp-ref-window lp-tilt-pos">
        <div className="lp-win-dots">
          <span />
          <span />
          <span />
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={stageId}
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: reduceMotion ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {renderCardBody()}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

/**
 * Section 2 Left Visual — Tilted Yellow Sticky Note + Soft Lavender LifeOS Window +
 * Overlapping Tasks, Habits, and Journeys Cards matching the reference screenshot.
 */
export const CohesiveSystemCollage: React.FC = () => (
  <div className="lp-collage-stage" aria-hidden="true">
    {/* Tilted Sticky Note */}
    <div className="lp-collage-sticky">
      <svg className="lp-spark-tl" width="22" height="22" viewBox="0 0 22 22" fill="none">
        <path d="M4 11L9 4M11 13L19 9" stroke="#D98A4E" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <p>
        Focus.
        <br />
        Plan.
        <br />
        Grow.
      </p>
    </div>

    {/* Main Lavender-Cream Workspace Window */}
    <div className="lp-collage-window">
      <div className="lp-collage-topbar">
        <div className="lp-collage-brand">
          <span className="lp-brand-grid-icon">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>LifeOS</span>
        </div>
        <div className="lp-collage-top-actions">
          <ChevronLeft size={13} />
          <ChevronRight size={13} />
        </div>
      </div>

      <div className="lp-collage-hero-banner">
        <div>
          <h4>Good Morning!</h4>
          <p>Let&apos;s make today count.</p>
        </div>
        {/* Minimal Potted Plant SVG */}
        <svg width="64" height="58" viewBox="0 0 64 58" fill="none">
          <rect x="20" y="36" width="24" height="18" rx="4" fill="#E39B76" />
          <path d="M32 36V18" stroke="#4D8B62" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="24" cy="23" rx="7" ry="4" transform="rotate(-24 24 23)" fill="#6EB384" />
          <ellipse cx="40" cy="20" rx="7" ry="4" transform="rotate(24 40 20)" fill="#569B6D" />
          <ellipse cx="32" cy="14" rx="5" ry="7" fill="#7AC291" />
        </svg>
      </div>
    </div>

    {/* Overlapping Bottom 3 Cards: Tasks, Habits, Journeys */}
    <div className="lp-collage-cards-row">
      <div className="lp-collage-mini-card is-tasks">
        <h5>Tasks</h5>
        <div className="lp-ref-check-item is-done">
          <span className="lp-ref-box is-purple">
            <Check size={9} strokeWidth={3} />
          </span>
          <span>Finish assignment</span>
        </div>
        <div className="lp-ref-check-item is-done">
          <span className="lp-ref-box is-purple">
            <Check size={9} strokeWidth={3} />
          </span>
          <span>Workout</span>
        </div>
        <div className="lp-ref-check-item">
          <span className="lp-ref-box" />
          <span>Plan next week</span>
        </div>
      </div>

      <div className="lp-collage-mini-card is-habits">
        <h5>Habits</h5>
        <div className="lp-ref-check-item">
          <span className="lp-ref-circle" />
          <span>Workout</span>
        </div>
        <div className="lp-ref-check-item is-done">
          <span className="lp-ref-circle is-purple">
            <Check size={9} strokeWidth={3} />
          </span>
          <span>Read</span>
        </div>
        <div className="lp-ref-check-item">
          <span className="lp-ref-circle" />
          <span>Meditate</span>
        </div>
      </div>

      <div className="lp-collage-mini-card is-journeys">
        <div className="lp-journey-mini-head">
          <Flag size={13} color="#D49535" fill="#F2BA52" />
          <h5>Journeys</h5>
        </div>
        <p className="lp-journey-mini-sub">Build Career Skills</p>
        <div className="lp-journey-mini-bar-row">
          <div className="lp-mini-progress-track">
            <div className="lp-mini-progress-fill is-purple" style={{ width: '28%' }} />
          </div>
          <span>28%</span>
        </div>
      </div>
    </div>
  </div>
);

/**
 * Section 3 Right Visual — Tilted "Your Journey" Line Chart Card (+28% pill +
 * weekly goal toast) + Tilted "Habit Overview" 78% Ring Card.
 */
export const ProgressCardsShowcase: React.FC = () => (
  <div className="lp-progress-showcase" aria-hidden="true">
    {/* Left Card: Your Journey */}
    <div className="lp-progress-card is-journey">
      <div className="lp-progress-card-top">
        <h4>Your Journey</h4>
        <span className="lp-plus-pill">+28%</span>
      </div>
      <svg className="lp-journey-chart" viewBox="0 0 240 100" fill="none">
        <line x1="8" y1="20" x2="232" y2="20" stroke="#EFE8DA" strokeWidth="1" />
        <line x1="8" y1="45" x2="232" y2="45" stroke="#EFE8DA" strokeWidth="1" />
        <line x1="8" y1="70" x2="232" y2="70" stroke="#EFE8DA" strokeWidth="1" />
        <path
          d="M12 78 L46 66 L78 72 L112 52 L148 56 L184 36 L224 24 L224 88 L12 88 Z"
          fill="url(#journeyFill)"
        />
        <path
          d="M12 78 L46 66 L78 72 L112 52 L148 56 L184 36 L224 24"
          stroke="#9B7BE8"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="78" r="3" fill="#9B7BE8" />
        <circle cx="46" cy="66" r="3" fill="#9B7BE8" />
        <circle cx="78" cy="72" r="3" fill="#9B7BE8" />
        <circle cx="112" cy="52" r="3" fill="#9B7BE8" />
        <circle cx="148" cy="56" r="3" fill="#9B7BE8" />
        <circle cx="184" cy="36" r="3" fill="#9B7BE8" />
        <circle cx="224" cy="24" r="3.5" fill="#7C52DC" />
        <defs>
          <linearGradient id="journeyFill" x1="12" y1="24" x2="12" y2="88" gradientUnits="userSpaceOnUse">
            <stop stopColor="#B8A1F5" stopOpacity="0.28" />
            <stop offset="1" stopColor="#B8A1F5" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>

      <div className="lp-goal-toast">
        <Trophy size={13} color="#C47B2B" />
        <span>You completed your weekly goals!</span>
      </div>
    </div>

    {/* Right Card: Habit Overview Ring */}
    <div className="lp-progress-card is-habit-ring">
      <svg className="lp-spark-tr-sm" width="20" height="20" viewBox="0 0 20 20" fill="none">
        <path d="M4 10L9 3M11 13L18 10" stroke="#D98A4E" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <h4>Habit Overview</h4>
      <div className="lp-ring-wrap">
        <svg viewBox="0 0 110 110" className="lp-ring-svg">
          <circle cx="55" cy="55" r="42" stroke="#EFE8DA" strokeWidth="9" fill="none" />
          <circle
            cx="55"
            cy="55"
            r="42"
            stroke="#59BA89"
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
            strokeDasharray="264"
            strokeDashoffset="58"
            transform="rotate(-90 55 55)"
          />
        </svg>
        <span className="lp-ring-value">78%</span>
      </div>
      <span className="lp-ring-label">This Week</span>
    </div>
  </div>
);

/**
 * Section 4 Left Illustration — Minimal desk with sunlit window, plant, LifeOS laptop & mug.
 */
export const PhilosophyDeskIllustration: React.FC = () => (
  <svg
    className="lp-philosophy-illus"
    viewBox="0 0 240 160"
    fill="none"
    aria-hidden="true"
  >
    {/* Arched Sunlit Window */}
    <path
      d="M84 128V56C84 36.118 100.118 20 120 20C139.882 20 156 36.118 156 56V128H84Z"
      fill="#FFF9E6"
      stroke="#E6DDF5"
      strokeWidth="3"
    />
    <line x1="120" y1="20" x2="120" y2="128" stroke="#E6DDF5" strokeWidth="2.5" />
    <line x1="84" y1="78" x2="156" y2="78" stroke="#E6DDF5" strokeWidth="2.5" />

    {/* Desk Surface */}
    <rect x="8" y="128" width="224" height="32" fill="#FBF5EA" />
    <line x1="8" y1="128" x2="232" y2="128" stroke="#E6DCDA" strokeWidth="2" />

    {/* Potted Plant */}
    <rect x="28" y="102" width="26" height="26" rx="4" fill="#F3E5D8" />
    <path d="M41 102V74" stroke="#538D63" strokeWidth="2.5" strokeLinecap="round" />
    <ellipse cx="30" cy="84" rx="9" ry="5" transform="rotate(-28 30 84)" fill="#6FB383" />
    <ellipse cx="52" cy="81" rx="9" ry="5" transform="rotate(26 52 81)" fill="#589A6C" />
    <ellipse cx="41" cy="69" rx="6" ry="9" fill="#7AC291" />

    {/* Laptop */}
    <rect x="88" y="72" width="66" height="48" rx="6" fill="#FAF7FC" stroke="#B7A8CF" strokeWidth="2" />
    <rect x="112" y="88" width="7" height="7" rx="1.5" fill="#9D85D3" />
    <rect x="122" y="88" width="7" height="7" rx="1.5" fill="#9D85D3" />
    <rect x="112" y="98" width="7" height="7" rx="1.5" fill="#9D85D3" />
    <rect x="122" y="98" width="7" height="7" rx="1.5" fill="#9D85D3" />
    <path d="M78 120H164L168 128H74L78 120Z" fill="#DFD5EE" />

    {/* Coffee Mug */}
    <rect x="180" y="108" width="22" height="20" rx="4" fill="#E39B76" />
    <path d="M202 112H206C208.2 112 210 113.8 210 116V119C210 121.2 208.2 123 206 123H202" stroke="#E39B76" strokeWidth="2.5" />
    <path d="M187 98C187 95 190 94 189 91" stroke="#DFC8BA" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M194 99C194 96 197 95 196 92" stroke="#DFC8BA" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const RHYTHM_ICONS: Record<RhythmStageId, React.ReactNode> = {
  plan: <CalendarDays size={16} />,
  execute: <Check size={16} />,
  measure: <Flame size={16} />,
  recover: <RefreshCw size={16} />,
  learn: <Compass size={16} />,
};

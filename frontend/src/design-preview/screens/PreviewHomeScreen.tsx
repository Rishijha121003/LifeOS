import React from 'react';
import {
  ArrowRight,
  BarChart2,
  BookOpen,
  Calendar,
  CalendarCheck2,
  Check,
  CheckSquare,
  Clock,
  Code2,
  Droplets,
  Dumbbell,
  Flame,
  Pin,
  Plus,
  StickyNote as StickyNoteIcon,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import heroCreativeImg from '../../assets/illustrations/dashboard-hero-creative.jpg';
import type { PreviewModalTrigger } from '../PreviewShell';

interface PreviewHomeScreenProps {
  onOpenModal: (m: PreviewModalTrigger) => void;
  onNavigateScreen: (id: 'planner' | 'notes' | 'habits' | 'goals' | 'progress') => void;
}

export const PreviewHomeScreen: React.FC<PreviewHomeScreenProps> = ({
  onOpenModal,
  onNavigateScreen,
}) => {
  const habitRows = [
    { name: 'Workout', tone: 'green', Icon: Check, dots: [1, 1, 1, 1, 1, 1, 1] },
    { name: 'Reading', tone: 'purple', Icon: BookOpen, dots: [1, 1, 1, 1, 0, 0, 0] },
    { name: 'Meditation', tone: 'amber', Icon: Flame, dots: [1, 1, 1, 0, 0, 0, 0] },
    { name: 'Drink Water', tone: 'sky', Icon: Droplets, dots: [1, 1, 0, 0, 0, 0, 0] },
  ];

  const donutCirc = 2 * Math.PI * 34;

  return (
    <div className="cc-dashboard">
      <section className="cc-hero-stage" aria-label="Home overview">
        <div className="cc-hero-art-layer" aria-hidden="true">
          <div className="cc-hero-quote-wrap">
            <p className="cc-hero-quote">
              Dream big,
              <br />
              Plan well, Achieve more.
            </p>
            <svg className="cc-hero-quote-line" viewBox="0 0 185 16" fill="none">
              <path d="M6 10.5C58 5.2 126 3.5 178 4.8" stroke="#F59E6C" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M42 13.5C86 10.6 128 9.8 156 10.4" stroke="#F7B387" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </div>

          <div className="cc-hero-illus-frame">
            <img src={heroCreativeImg} alt="" className="cc-hero-illus-img" />
          </div>
        </div>

        <div className="cc-hero-main">
          <div className="cc-hero-greeting-row">
            <h1 className="cc-hero-greeting">Good Morning, Rishi!</h1>
            <span className="cc-wave-badge" aria-hidden="true">
              <svg width="32" height="32" viewBox="0 0 36 36" fill="none">
                <path
                  d="M20.2 6.8C20.2 5.6 21.2 4.7 22.3 4.8C23.4 4.9 24.2 5.9 24.1 7L23.3 14.5L26 9.5C26.5 8.5 27.8 8.1 28.7 8.7C29.6 9.2 29.9 10.4 29.4 11.4L25.6 18.6C25.5 22.8 22.2 28.2 17 28.9C11.8 29.6 7.8 25.5 7.4 20.4L6.6 13.2C6.5 12 7.3 11 8.4 10.9C9.5 10.8 10.5 11.6 10.6 12.7L11.4 17.5L11.7 9.1C11.7 7.9 12.6 7 13.8 7C14.9 7 15.8 7.9 15.8 9.1L15.7 15.6L16.5 7.2C16.6 6 17.5 5.2 18.7 5.3C19.6 5.4 20.2 6 20.2 6.8Z"
                  fill="#FBBF24"
                  stroke="#E09412"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>

          <p className="cc-hero-subtitle">Let&apos;s make today productive and meaningful.</p>

          <div className="cc-kpi-row">
            <button type="button" className="cc-kpi-card is-pink" onClick={() => onNavigateScreen('planner')}>
              <div className="cc-kpi-icon is-pink"><CalendarCheck2 size={19} /></div>
              <div className="cc-kpi-text">
                <div className="cc-kpi-value">5</div>
                <div className="cc-kpi-label">Tasks</div>
                <div className="cc-kpi-delta">↑ +1 today</div>
              </div>
            </button>

            <button type="button" className="cc-kpi-card is-green" onClick={() => onNavigateScreen('habits')}>
              <div className="cc-kpi-icon is-green"><Flame size={19} /></div>
              <div className="cc-kpi-text">
                <div className="cc-kpi-value">4</div>
                <div className="cc-kpi-label">Habits</div>
                <div className="cc-kpi-delta is-positive">100% today</div>
              </div>
            </button>

            <button type="button" className="cc-kpi-card is-lavender" onClick={() => onNavigateScreen('goals')}>
              <div className="cc-kpi-icon is-lavender"><Target size={19} /></div>
              <div className="cc-kpi-text">
                <div className="cc-kpi-value">72%</div>
                <div className="cc-kpi-label">Goals</div>
                <div className="cc-kpi-delta is-purple">↑ +2%</div>
              </div>
            </button>

            <button type="button" className="cc-kpi-card is-peach" onClick={() => onNavigateScreen('progress')}>
              <div className="cc-kpi-icon is-peach"><Clock size={19} /></div>
              <div className="cc-kpi-text">
                <div className="cc-kpi-value">25 min</div>
                <div className="cc-kpi-label">Focus Time</div>
                <div className="cc-kpi-delta is-positive">↑ +15%</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      <section className="cc-grid-main">
        {/* Today's Tasks */}
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-dark"><CheckSquare size={17} /></span>
              <h2 className="cc-card-title">Today&apos;s Tasks</h2>
            </div>
            <button type="button" className="cc-view-all-btn" onClick={() => onNavigateScreen('planner')}>
              <span>View all</span> <ArrowRight size={13} />
            </button>
          </div>
          <div className="cc-task-list">
            {[
              { title: 'Solve DSA questions', done: true, pin: true },
              { title: 'Finish project setup', done: true, pin: true },
              { title: 'Read 10 pages', done: false, pin: false },
              { title: 'Workout', done: false, pin: false },
              { title: 'Plan next week', done: false, pin: false },
            ].map((t) => (
              <div key={t.title} className={`cc-task-row ${t.done ? 'is-done' : ''}`}>
                <span className={`cc-task-check ${t.done ? 'checked' : ''}`}>
                  {t.done && <Check size={12} strokeWidth={3} />}
                </span>
                <span className="cc-task-title-btn">{t.title}</span>
                {t.pin && <span className="cc-task-pin"><Pin size={13} /></span>}
              </div>
            ))}
          </div>
          <div className="cc-inline-add-form" onClick={() => onOpenModal({ type: 'task' })} style={{ cursor: 'pointer' }}>
            <Plus size={14} className="cc-inline-add-icon" />
            <span style={{ fontSize: 13, color: '#9A94AA' }}>Add task for today...</span>
          </div>
        </article>

        {/* Notes Board Preview */}
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-note"><StickyNoteIcon size={16} /></span>
              <h2 className="cc-card-title">Notes Board</h2>
            </div>
            <button
              type="button"
              className="cc-plus-circle-btn"
              onClick={() => onOpenModal({ type: 'note' })}
              aria-label="Add note"
            >
              <Plus size={15} />
            </button>
          </div>

          <div className="cc-sticky-wall">
            <div className="cc-sticky-grid">
              <button type="button" className="cc-mini-sticky color-yellow rot-a" onClick={() => onNavigateScreen('notes')}>
                <div className="cc-mini-sticky-title">Build LifeOS brand</div>
                <div className="cc-mini-sticky-body">Pastel &amp; calm focus</div>
              </button>
              <button type="button" className="cc-mini-sticky color-pink rot-b" onClick={() => onNavigateScreen('notes')}>
                <div className="cc-mini-sticky-title">Learn System Design</div>
                <div className="cc-mini-sticky-body">Caching &amp; queues</div>
              </button>
              <button type="button" className="cc-mini-sticky color-sage rot-c" onClick={() => onNavigateScreen('notes')}>
                <div className="cc-mini-sticky-title">Plan Trip</div>
                <div className="cc-mini-sticky-body">Mountain trail</div>
              </button>
              <button type="button" className="cc-mini-sticky color-lavender rot-d" onClick={() => onNavigateScreen('notes')}>
                <div className="cc-mini-sticky-title">Improve Health</div>
                <div className="cc-mini-sticky-body">Sleep before 11 PM</div>
              </button>
            </div>

            <div className="cc-board-doodle">
              <svg width="52" height="32" viewBox="0 0 52 32" fill="none">
                <path d="M46 24C28 28 11 23 8 8" stroke="#374151" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M4 13L8 7.5L13.5 11.5" stroke="#374151" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="cc-doodle-caption">Keep going!</span>
            </div>
          </div>
        </article>

        {/* Weekly Habit Tracker */}
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-purple"><BarChart2 size={16} /></span>
              <h2 className="cc-card-title">Habit Tracker</h2>
            </div>
            <button type="button" className="cc-view-all-btn" onClick={() => onNavigateScreen('habits')}>
              <span>View all</span> <ArrowRight size={13} />
            </button>
          </div>
          <div className="cc-habit-grid">
            <div className="cc-habit-days-header">
              <span />
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, idx) => (
                <span key={idx} className="cc-habit-day-label">{l}</span>
              ))}
            </div>
            {habitRows.map(({ name, tone, Icon, dots }) => (
              <div key={name} className="cc-habit-row">
                <div className="cc-habit-name-cell">
                  <span className={`cc-habit-badge is-${tone}`}><Icon size={13} /></span>
                  <span className="cc-habit-name">{name}</span>
                </div>
                {dots.map((on, i) => (
                  <span key={i} className={`cc-habit-dot ${on ? 'done' : ''}`}>
                    {on ? <Check size={11} strokeWidth={3} /> : null}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="cc-grid-bottom">
        {/* Upcoming Events */}
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-lavender"><Calendar size={16} /></span>
              <h2 className="cc-card-title">Upcoming Events</h2>
            </div>
            <button type="button" className="cc-view-all-btn" onClick={() => onNavigateScreen('planner')}>
              <span>View all</span> <ArrowRight size={13} />
            </button>
          </div>
          <div className="cc-events-list">
            <div className="cc-event-row" onClick={() => onOpenModal({ type: 'event' })} style={{ cursor: 'pointer' }}>
              <div className="cc-event-date-box">
                <span className="cc-event-month">DEC</span>
                <span className="cc-event-day">14</span>
              </div>
              <div className="cc-event-meta">
                <div className="cc-event-title">DSA Contest</div>
                <div className="cc-event-time">7:00 PM – 9:00 PM</div>
              </div>
              <span className="cc-event-tag is-lavender">Study</span>
            </div>
            <div className="cc-event-row" onClick={() => onOpenModal({ type: 'event' })} style={{ cursor: 'pointer' }}>
              <div className="cc-event-date-box">
                <span className="cc-event-month">DEC</span>
                <span className="cc-event-day">16</span>
              </div>
              <div className="cc-event-meta">
                <div className="cc-event-title">Project Deadline</div>
                <div className="cc-event-time">11:59 PM</div>
              </div>
              <span className="cc-event-tag is-pink">Work</span>
            </div>
          </div>
        </article>

        {/* Your Goals */}
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-gold"><Trophy size={16} /></span>
              <h2 className="cc-card-title">Your Goals</h2>
            </div>
            <button type="button" className="cc-view-all-btn" onClick={() => onNavigateScreen('goals')}>
              <span>View all</span> <ArrowRight size={13} />
            </button>
          </div>
          <div className="cc-goals-list">
            <div className="cc-goal-row">
              <span className="cc-goal-thumb is-code"><Code2 size={17} /></span>
              <div className="cc-goal-body">
                <span className="cc-goal-title">Complete DSA Course</span>
                <div className="cc-goal-bar-wrap">
                  <div className="cc-goal-bar-track"><div className="cc-goal-bar-fill is-green" style={{ width: '72%' }} /></div>
                  <span className="cc-goal-pct">72%</span>
                </div>
              </div>
            </div>
            <div className="cc-goal-row">
              <span className="cc-goal-thumb is-fit"><Dumbbell size={17} /></span>
              <div className="cc-goal-body">
                <span className="cc-goal-title">Get Fit &amp; Healthy</span>
                <div className="cc-goal-bar-wrap">
                  <div className="cc-goal-bar-track"><div className="cc-goal-bar-fill is-purple" style={{ width: '45%' }} /></div>
                  <span className="cc-goal-pct">45%</span>
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Progress Overview */}
        <article className="cc-card">
          <div className="cc-card-head">
            <div className="cc-card-title-group">
              <span className="cc-card-head-icon is-purple"><TrendingUp size={16} /></span>
              <h2 className="cc-card-title">Progress Overview</h2>
            </div>
            <span className="cc-range-select">This Week ▾</span>
          </div>

          <div className="cc-progress-split">
            <div className="cc-spline-box">
              <svg className="cc-spline-svg" viewBox="0 0 236 104" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="dpSplineGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path
                  d="M14 78 C38 74 52 54 81 52 C110 50 125 65 148 48 C172 32 184 26 202 36 C214 42 222 44 222 44 L222 104 L14 104 Z"
                  fill="url(#dpSplineGrad)"
                />
                <path
                  d="M14 78 C38 74 52 54 81 52 C110 50 125 65 148 48 C172 32 184 26 202 36 C214 42 222 44 222 44"
                  fill="none"
                  stroke="#8B5CF6"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                {[
                  [14, 78],
                  [49, 64],
                  [83, 52],
                  [118, 60],
                  [152, 46],
                  [187, 30],
                  [222, 44],
                ].map(([cx, cy], idx) => (
                  <circle key={idx} cx={cx} cy={cy} r={idx === 5 ? 4.2 : 2.6} fill="#FFFFFF" stroke="#7C3AED" strokeWidth="2" />
                ))}
              </svg>
              <div className="cc-spline-peak-pill" style={{ left: '79%', top: '14%' }}>85%</div>
              <div className="cc-spline-xlabels">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
              </div>
            </div>

            <div className="cc-donut-box">
              <div className="cc-donut-ring">
                <svg width="88" height="88" viewBox="0 0 88 88">
                  <circle cx="44" cy="44" r="34" fill="none" stroke="#E2E8F0" strokeWidth="8.5" />
                  <circle
                    cx="44"
                    cy="44"
                    r="34"
                    fill="none"
                    stroke="#2E8B57"
                    strokeWidth="8.5"
                    strokeLinecap="round"
                    strokeDasharray={donutCirc}
                    strokeDashoffset={donutCirc * 0.15}
                    transform="rotate(-90 44 44)"
                  />
                </svg>
                <span className="cc-donut-val">85%</span>
              </div>
              <span className="cc-donut-caption">Overall Progress</span>
            </div>
          </div>
        </article>
      </section>
    </div>
  );
};

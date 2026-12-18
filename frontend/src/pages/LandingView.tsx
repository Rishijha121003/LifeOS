import React, { useState } from 'react';
import Hero03 from '@/components/originkit/hero-03';
import type { ActiveTab } from '../types/task';
import '../styles/landing.css';

interface LandingViewProps {
  onEnterApp: (tab?: ActiveTab) => void;
}

type WorkflowStageId = 'plan' | 'execute' | 'capture' | 'reflect' | 'improve';

interface WorkflowStage {
  id: WorkflowStageId;
  num: string;
  label: string;
  summary: string;
  detail: string;
  ctaLabel: string;
  targetTab: ActiveTab;
}

const WORKFLOW_STAGES: WorkflowStage[] = [
  {
    id: 'plan',
    num: 'Stage 01',
    label: 'Plan',
    summary: 'Shape priorities in Today and block focus windows in Day.',
    detail:
      'Pick up to three Top Priorities and arrange Morning, Afternoon, and Evening blocks without overcrowding your calendar.',
    ctaLabel: 'Open Day Planner',
    targetTab: 'day',
  },
  {
    id: 'execute',
    num: 'Stage 02',
    label: 'Execute',
    summary: 'Run calm focus sessions and check off daily habits.',
    detail:
      'Work one focused block at a time with built-in Pomodoro timers and quiet habit check-ins.',
    ctaLabel: 'Open Today',
    targetTab: 'today',
  },
  {
    id: 'capture',
    num: 'Stage 03',
    label: 'Capture',
    summary: 'Press K anywhere to save tasks, events, or notes.',
    detail:
      'Use Quick Actions from any screen to capture a thought, task, or check-in without losing your place.',
    ctaLabel: 'Open Today',
    targetTab: 'today',
  },
  {
    id: 'reflect',
    num: 'Stage 04',
    label: 'Reflect',
    summary: 'Write daily reflections and pin key takeaways in Notes.',
    detail:
      'Wrap up each day with a calm review, sticky pinboard notes, and honest personal check-ins.',
    ctaLabel: 'Open Notes',
    targetTab: 'notes',
  },
  {
    id: 'improve',
    num: 'Stage 05',
    label: 'Improve',
    summary: 'Compare Plan vs Reality in Reports and Journeys.',
    detail:
      'Spot real consistency patterns across weeks and months without fabricated scores or streaks.',
    ctaLabel: 'Open Reports',
    targetTab: 'reports',
  },
];

const CONTRIBUTION_CELLS = [
  1, 2, 0, 3, 2, 1, 0,
  2, 3, 3, 1, 2, 2, 1,
  0, 1, 2, 3, 3, 2, 1,
  2, 2, 1, 2, 3, 3, 2,
];

export const LandingView: React.FC<LandingViewProps> = ({ onEnterApp }) => {
  const [activeStageId, setActiveStageId] = useState<WorkflowStageId>('plan');

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const activeStage = WORKFLOW_STAGES.find((s) => s.id === activeStageId) ?? WORKFLOW_STAGES[0];

  return (
    <div id="top" className="min-h-screen bg-white text-[#141416] overflow-x-clip">
      {/* =====================================================================
          1. HERO SECTION — STRICTLY PRESERVED (DO NOT MODIFY)
          ===================================================================== */}
      <Hero03
        onEnterApp={onEnterApp}
        onScrollToSection={scrollToSection}
      />

      {/* =====================================================================
          2. THE WORKSPACE — PREMIUM LIGHT BENTO GRID
          ===================================================================== */}
      <section id="workspace" className="bg-white text-[#141416] py-16 sm:py-24 border-t border-[#ECEAE4]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col gap-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end">
            <div className="lg:col-span-7 flex flex-col gap-2.5">
              <span className="font-mono text-xs text-[#B83B12] uppercase tracking-wider">The Workspace</span>
              <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#141416] text-balance">
                Six calm spaces, designed as one.
              </h2>
            </div>
            <div className="lg:col-span-5 flex flex-col gap-3 items-start pb-1">
              <p className="text-base sm:text-lg text-[#5A5A62] text-pretty">
                Every module has a clear job—and shares context with the rest of your life.
              </p>
            </div>
          </div>

          <div className="bg-[#FAF9F7] rounded-2xl border border-[#E6E4DF] p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
            {/* Card 1: Today Dashboard */}
            <article
              onClick={() => onEnterApp('today')}
              className="lg:col-span-5 lg:row-span-2 bg-white rounded-xl border border-[#E6E4DF] hover:border-[#F25C2A]/50 shadow-[0_1px_3px_rgba(20,20,22,0.04)] hover:shadow-[0_10px_28px_rgba(20,20,22,0.06)] p-6 flex flex-col justify-between gap-6 cursor-pointer transition-all"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">
                    Today Dashboard
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EEF5F0] text-[#1E4D2B] font-mono text-[11px]">
                    Command View
                  </span>
                </div>
                <h3 className="font-headline text-xl sm:text-2xl font-medium text-[#141416]">
                  Your entire day at a calm glance
                </h3>
                <p className="text-sm text-[#5A5A62]">
                  Top priorities, today&apos;s schedule, active focus timer, and daily habit pulse—unified without clutter.
                </p>
              </div>

              <div className="bg-[#FAF9F7] rounded-xl border border-[#ECEAE4] p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-[11px] text-[#5A5A62] uppercase">Today · Priorities</span>
                    <div className="font-headline text-base font-medium text-[#141416]">Top 3 Focus</div>
                  </div>
                  <span className="font-mono text-xs text-[#B83B12] tabular-nums">2 / 3 Done</span>
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="bg-white rounded-lg border border-[#ECEAE4] px-3 py-2 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="material-symbols-outlined text-[16px] text-[#F25C2A] shrink-0"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        check_box
                      </span>
                      <span className="text-xs text-[#5A5A62] line-through truncate">
                        Finalize Q4 reflection note
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#5A5A62] tabular-nums">09:00</span>
                  </div>
                  <div className="bg-white rounded-lg border border-[#ECEAE4] px-3 py-2 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="material-symbols-outlined text-[16px] text-[#F25C2A] shrink-0"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                      >
                        check_box
                      </span>
                      <span className="text-xs text-[#5A5A62] line-through truncate">
                        Deep work: API architecture
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#5A5A62] tabular-nums">11:30</span>
                  </div>
                  <div className="bg-white rounded-lg border border-[#ECEAE4] px-3 py-2 flex items-center justify-between">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-[16px] text-[#8E8E96] shrink-0">
                        check_box_outline_blank
                      </span>
                      <span className="text-xs font-medium text-[#141416] truncate">
                        Review weekly journey pace
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#B83B12] tabular-nums">16:00</span>
                  </div>
                </div>
              </div>
            </article>

            {/* Card 2: Day Planner */}
            <article
              onClick={() => onEnterApp('day')}
              className="lg:col-span-4 bg-white rounded-xl border border-[#E6E4DF] hover:border-[#F25C2A]/50 shadow-[0_1px_3px_rgba(20,20,22,0.04)] hover:shadow-[0_10px_28px_rgba(20,20,22,0.06)] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all"
            >
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Day Planner</span>
                <h3 className="font-headline text-xl font-medium text-[#141416]">Time-blocked schedule</h3>
                <p className="text-xs sm:text-sm text-[#5A5A62]">
                  Morning, Afternoon, and Evening windows with built-in focus sessions.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Morning', count: '2h 30m', active: true },
                  { label: 'Afternoon', count: '2h 00m', active: false },
                  { label: 'Evening', count: '45m', active: false },
                ].map((block) => (
                  <div
                    key={block.label}
                    className={`rounded-lg border p-2.5 ${
                      block.active ? 'bg-[#FFEDE8]/70 border-[#F25C2A]/40' : 'bg-[#FAF9F7] border-[#ECEAE4]'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-[#141416]">{block.label}</p>
                    <p className="font-mono text-[11px] text-[#5A5A62] mt-0.5">{block.count}</p>
                  </div>
                ))}
              </div>
            </article>

            {/* Card 3: Quick Actions */}
            <article
              onClick={() => onEnterApp('today')}
              className="lg:col-span-3 bg-white rounded-xl border border-[#E6E4DF] hover:border-[#F25C2A]/50 shadow-[0_1px_3px_rgba(20,20,22,0.04)] hover:shadow-[0_10px_28px_rgba(20,20,22,0.06)] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Quick Actions</span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[#FAF9F7] border border-[#E6E4DF] text-[#5A5A62]">
                  K
                </span>
              </div>
              <div>
                <h3 className="font-headline text-xl font-medium text-[#141416]">Capture fast</h3>
                <p className="text-xs text-[#5A5A62] mt-1">
                  Add tasks, focus timers, events, notes, or check-ins from any screen.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Add Task', 'Start Focus', 'Quick Note', 'Check-in'].map((chip) => (
                  <span
                    key={chip}
                    className="font-mono text-[10px] px-2.5 py-1 rounded-full bg-[#FAF9F7] border border-[#E6E4DF] text-[#141416]"
                  >
                    {chip}
                  </span>
                ))}
              </div>
            </article>

            {/* Card 4: Health & Habits */}
            <article
              onClick={() => onEnterApp('health')}
              className="lg:col-span-3 bg-white rounded-xl border border-[#E6E4DF] hover:border-[#F25C2A]/50 shadow-[0_1px_3px_rgba(20,20,22,0.04)] hover:shadow-[0_10px_28px_rgba(20,20,22,0.06)] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all"
            >
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Health</span>
                <h3 className="font-headline text-lg font-medium text-[#141416]">Unified Habit Graph</h3>
              </div>
              <div className="grid grid-cols-7 gap-1.5 bg-[#FAF9F7] p-3 rounded-lg border border-[#ECEAE4]">
                {CONTRIBUTION_CELLS.map((lvl, i) => (
                  <span
                    key={i}
                    className={`h-3 rounded-xs ${
                      lvl === 0
                        ? 'bg-[#ECEAE4]'
                        : lvl === 1
                          ? 'bg-[#F25C2A]/30'
                          : lvl === 2
                            ? 'bg-[#F25C2A]/65'
                            : 'bg-[#B83B12]'
                    }`}
                  />
                ))}
              </div>
            </article>

            {/* Card 5: Reports & Journeys */}
            <article
              onClick={() => onEnterApp('reports')}
              className="lg:col-span-4 bg-white rounded-xl border border-[#E6E4DF] hover:border-[#F25C2A]/50 shadow-[0_1px_3px_rgba(20,20,22,0.04)] hover:shadow-[0_10px_28px_rgba(20,20,22,0.06)] p-5 flex flex-col justify-between gap-4 cursor-pointer transition-all"
            >
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">
                  Reports &amp; Journeys
                </span>
                <h3 className="font-headline text-xl font-medium text-[#141416]">Plan vs Reality</h3>
                <p className="text-xs sm:text-sm text-[#5A5A62]">
                  See honest progress across periods, focus logs, and long-term journeys.
                </p>
              </div>
              <div className="flex flex-col gap-2 bg-[#FAF9F7] p-3.5 rounded-lg border border-[#ECEAE4]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#5A5A62]">Planned pace</span>
                  <span className="font-mono text-[#141416]">80%</span>
                </div>
                <div className="h-2 rounded-full bg-[#ECEAE4] overflow-hidden">
                  <div className="h-full w-4/5 bg-[#141416]/75 rounded-full" />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#5A5A62]">Actual execution</span>
                  <span className="font-mono text-[#B83B12]">72%</span>
                </div>
                <div className="h-2 rounded-full bg-[#ECEAE4] overflow-hidden">
                  <div className="h-full w-[72%] bg-[#F25C2A] rounded-full" />
                </div>
              </div>
            </article>

            {/* Card 6: Notes & Pinboard */}
            <article
              onClick={() => onEnterApp('notes')}
              className="md:col-span-2 lg:col-span-12 bg-white rounded-xl border border-[#E6E4DF] hover:border-[#F25C2A]/50 shadow-[0_1px_3px_rgba(20,20,22,0.04)] hover:shadow-[0_10px_28px_rgba(20,20,22,0.06)] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 cursor-pointer transition-all"
            >
              <div className="max-w-md flex flex-col gap-1.5">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">
                  Notes &amp; Pinboard
                </span>
                <h3 className="font-headline text-xl font-medium text-[#141416]">Sticky notes &amp; workspace</h3>
                <p className="text-xs sm:text-sm text-[#5A5A62]">
                  Pin fleeting thoughts, keep long-form essays in your Notebook, and shape your Vision Board.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                <div className="p-3.5 rounded-xl bg-[#FFEDE8]/65 border border-[#F25C2A]/30">
                  <span className="font-mono text-[10px] uppercase text-[#B83B12]">Pinned</span>
                  <p className="text-xs font-semibold text-[#141416] mt-1">Lead with outcomes, not checklists</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-[#ECEAE4]">
                  <span className="font-mono text-[10px] uppercase text-[#5A5A62]">Notebook</span>
                  <p className="text-xs font-semibold text-[#141416] mt-1">Weekly Architecture Memo</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF9F7] border border-[#ECEAE4]">
                  <span className="font-mono text-[10px] uppercase text-[#B83B12]">Vision Board</span>
                  <p className="text-xs font-medium text-[#141416] mt-1">&ldquo;Build fewer, deeper things.&rdquo;</p>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. CORE WORKFLOW — 5-STAGE INTERACTIVE LOOP (LIGHT)
          ===================================================================== */}
      <section id="workflow" className="bg-[#FAF9F7] text-[#141416] py-16 sm:py-24 border-y border-[#ECEAE4]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col gap-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end">
            <div className="lg:col-span-7 flex flex-col gap-2">
              <span className="font-mono text-xs text-[#B83B12] uppercase tracking-wider">Core Workflow</span>
              <h2 className="font-display text-3xl sm:text-4xl font-normal tracking-tight text-[#141416] text-balance">
                Plan → Execute → Capture → Reflect → Improve
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-base text-[#5A5A62] text-pretty">
                Instead of forcing rigid rituals, LifeOS connects each phase of your day into one continuous loop.
              </p>
            </div>
          </div>

          <div
            role="tablist"
            aria-label="LifeOS Core Workflow"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
          >
            {WORKFLOW_STAGES.map((stage) => {
              const selected = stage.id === activeStageId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveStageId(stage.id)}
                  className={`text-left rounded-xl p-5 border flex flex-col gap-2 transition-all ${
                    selected
                      ? 'bg-white border-[#F25C2A] shadow-[0_8px_24px_rgba(242,92,42,0.10)]'
                      : 'bg-white/80 border-[#E6E4DF] hover:border-[#C8C8CE] hover:bg-white'
                  }`}
                >
                  <span
                    className={`font-mono text-[11px] uppercase tracking-wider ${
                      selected ? 'text-[#F25C2A] font-semibold' : 'text-[#B83B12]'
                    }`}
                  >
                    {stage.num}
                  </span>
                  <span className="font-headline text-xl font-medium text-[#141416]">{stage.label}</span>
                  <span className="text-xs leading-relaxed text-[#5A5A62]">{stage.summary}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-white border border-[#E6E4DF] shadow-[0_2px_10px_rgba(20,20,22,0.03)] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="max-w-2xl">
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#B83B12]">
                {activeStage.num} · {activeStage.label}
              </span>
              <p className="text-sm sm:text-base text-[#141416] mt-1">{activeStage.detail}</p>
            </div>
            <button
              type="button"
              onClick={() => onEnterApp(activeStage.targetTab)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F25C2A] text-white text-xs font-medium hover:bg-[#B83B12] transition-colors shrink-0 self-start sm:self-auto"
            >
              <span>{activeStage.ctaLabel}</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. THREE PILLARS — BUILT AROUND THE WHOLE PERSON (LIGHT)
          ===================================================================== */}
      <section id="pillars" className="bg-white text-[#141416] py-16 sm:py-24">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col gap-10">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-mono text-xs text-[#B83B12] uppercase tracking-wider">Three Pillars</span>
            <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#141416]">
              Built around the whole person.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <article className="lg:col-span-4 bg-white rounded-2xl border border-[#E6E4DF] shadow-[0_1px_3px_rgba(20,20,22,0.04)] p-7 flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">
                  Pillar · Personal Life
                </span>
                <h3 className="font-display text-2xl font-normal text-[#141416]">Personal Life</h3>
                <p className="text-sm text-[#5A5A62]">
                  Build sustainable health habits, protect rest, and keep personal routines steady without guilt.
                </p>
              </div>
              <div className="bg-[#FAF9F7] rounded-xl border border-[#ECEAE4] p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#141416]">Morning Movement</span>
                  <span
                    className="material-symbols-outlined text-[16px] text-[#F25C2A]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    check_circle
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#141416]">Evening Wind-Down</span>
                  <span
                    className="material-symbols-outlined text-[16px] text-[#F25C2A]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    check_circle
                  </span>
                </div>
              </div>
            </article>

            <article className="lg:col-span-4 bg-[#FFFDFB] rounded-2xl border border-[#F25C2A]/40 shadow-[0_8px_24px_rgba(242,92,42,0.06)] p-7 flex flex-col justify-between gap-6 lg:mt-8">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[11px] text-[#F25C2A] uppercase tracking-wider">
                  Pillar · Productivity
                </span>
                <h3 className="font-display text-2xl font-normal text-[#141416]">Productivity</h3>
                <p className="text-sm text-[#5A5A62]">
                  Protect deep work with Top 3 priorities, intentional time blocks, and calm task recovery.
                </p>
              </div>
              <div className="bg-[#FAF9F7] rounded-xl border border-[#ECEAE4] p-4 flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#5A5A62]">Focus Session</span>
                  <p className="text-sm font-medium text-[#141416] mt-0.5">25:00 Deep Work</p>
                </div>
                <span className="w-8 h-8 rounded-full bg-[#F25C2A] text-white flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">play_arrow</span>
                </span>
              </div>
            </article>

            <article className="lg:col-span-4 bg-white rounded-2xl border border-[#E6E4DF] shadow-[0_1px_3px_rgba(20,20,22,0.04)] p-7 flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">
                  Pillar · Learning &amp; Growth
                </span>
                <h3 className="font-display text-2xl font-normal text-[#141416]">Learning &amp; Growth</h3>
                <p className="text-sm text-[#5A5A62]">
                  Track deliberate practice, long-term journeys, and honest reflections that compound over time.
                </p>
              </div>
              <div className="bg-[#FAF9F7] rounded-xl border border-[#ECEAE4] p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#141416]">Active Journeys</span>
                  <span className="font-mono text-[#B83B12]">Plan vs Reality</span>
                </div>
                <div className="h-2 rounded-full bg-[#ECEAE4] overflow-hidden">
                  <div className="h-full w-3/4 bg-[#F25C2A] rounded-full" />
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. THOUGHTFUL DETAILS FOR REAL LIFE (PREMIUM LIGHT)
          ===================================================================== */}
      <section id="craft" className="bg-[#FAF9F7] text-[#141416] py-16 sm:py-24 border-y border-[#ECEAE4]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col gap-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-end">
            <div className="lg:col-span-7 flex flex-col gap-2">
              <span className="font-mono text-xs text-[#B83B12] uppercase tracking-wider">
                What Makes LifeOS Different
              </span>
              <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#141416]">
                Thoughtful details for real life.
              </h2>
            </div>
            <div className="lg:col-span-5">
              <p className="text-base text-[#5A5A62]">
                Designed for how real weeks unfold—including missed days, shifting energy, and quiet reflection.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-stretch">
            <article className="lg:col-span-7 bg-white rounded-xl border border-[#E6E4DF] shadow-[0_1px_3px_rgba(20,20,22,0.04)] p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Journeys</span>
                <h3 className="font-headline text-xl font-medium text-[#141416]">Journeys: Plan vs Reality</h3>
                <p className="text-sm text-[#5A5A62]">
                  Compare what you planned against what actually happened—so you learn your true pace without guesswork.
                </p>
              </div>
              <div className="bg-[#FAF9F7] rounded-xl border border-[#ECEAE4] p-4 flex flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#141416]">Planned Milestones</span>
                  <span className="font-mono text-[#5A5A62]">6 Sessions / wk</span>
                </div>
                <div className="h-2 rounded-full bg-[#ECEAE4] overflow-hidden">
                  <div className="h-full w-4/5 bg-[#141416]/75 rounded-full" />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#141416]">Actual Completed</span>
                  <span className="font-mono text-[#B83B12]">5 Sessions · Honest Record</span>
                </div>
                <div className="h-2 rounded-full bg-[#ECEAE4] overflow-hidden">
                  <div className="h-full w-2/3 bg-[#F25C2A] rounded-full" />
                </div>
              </div>
            </article>

            <article className="lg:col-span-5 bg-white rounded-xl border border-[#E6E4DF] shadow-[0_1px_3px_rgba(20,20,22,0.04)] p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Smart Recovery</span>
                <h3 className="font-headline text-xl font-medium text-[#141416]">
                  Miss a day, never lose momentum
                </h3>
                <p className="text-sm text-[#5A5A62]">
                  Overdue items wait calmly for you to reschedule to Today, Tomorrow, or skip—never auto-deleted or hidden.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full bg-[#FAF9F7] border border-[#E6E4DF] text-xs text-[#141416]">
                  Move to Today
                </span>
                <span className="px-3 py-1 rounded-full bg-[#FAF9F7] border border-[#E6E4DF] text-xs text-[#141416]">
                  Pick Date
                </span>
                <span className="px-3 py-1 rounded-full bg-[#FAF9F7] border border-[#E6E4DF] text-xs text-[#5A5A62]">
                  Skip
                </span>
              </div>
            </article>

            <article className="lg:col-span-4 bg-white rounded-xl border border-[#E6E4DF] shadow-[0_1px_3px_rgba(20,20,22,0.04)] p-6 flex flex-col gap-2">
              <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Notes</span>
              <h3 className="font-headline text-lg font-medium text-[#141416]">Sticky Notes &amp; Pinboard</h3>
              <p className="text-sm text-[#5A5A62]">
                Keep fleeting reminders visible beside long-form Notebook entries and Vision Board anchors.
              </p>
            </article>

            <article className="lg:col-span-4 bg-white rounded-xl border border-[#E6E4DF] shadow-[0_1px_3px_rgba(20,20,22,0.04)] p-6 flex flex-col gap-2">
              <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Consistency</span>
              <h3 className="font-headline text-lg font-medium text-[#141416]">Unified Habit Graph</h3>
              <p className="text-sm text-[#5A5A62]">
                7-day micro-strips and contribution heatmaps that respect rest days and real schedules.
              </p>
            </article>

            <article className="lg:col-span-4 bg-white rounded-xl border border-[#E6E4DF] shadow-[0_1px_3px_rgba(20,20,22,0.04)] p-6 flex flex-col gap-2">
              <span className="font-mono text-[11px] text-[#B83B12] uppercase tracking-wider">Architecture</span>
              <h3 className="font-headline text-lg font-medium text-[#141416]">Everything connected</h3>
              <p className="text-sm text-[#5A5A62]">
                Tasks, Focus sessions, Health check-ins, and Reports stay grounded in your local-first personal workspace.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. CLOSING CTA (LIGHT)
          ===================================================================== */}
      <section id="cta" className="bg-white text-[#141416] py-20 sm:py-24">
        <div className="max-w-[920px] mx-auto px-5 sm:px-8 text-center flex flex-col items-center gap-6">
          <span className="font-mono text-xs text-[#B83B12] uppercase tracking-wider">LifeOS · 2026</span>
          <h2 className="font-display text-3xl sm:text-5xl font-normal tracking-tight text-[#141416] text-balance">
            Make room for a more <em className="italic text-[#F25C2A]">intentional</em> life.
          </h2>
          <p className="text-base sm:text-lg text-[#5A5A62] max-w-prose text-pretty">
            Bring your daily plans, habits, notes, and personal growth into one calm workspace built to last.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onEnterApp('today')}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#F25C2A] text-white hover:bg-[#B83B12] text-sm font-medium shadow-[0_6px_18px_rgba(242,92,42,0.22)] transition-colors"
            >
              <span>Get Started Free</span>
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('workspace')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white border border-[#E6E4DF] hover:border-[#C8C8CE] text-[#141416] text-sm font-medium transition-colors"
            >
              <span>Explore LifeOS</span>
            </button>
          </div>
        </div>
      </section>

      {/* =====================================================================
          7. FOOTER (LIGHT)
          ===================================================================== */}
      <footer className="bg-white border-t border-[#ECEAE4] py-8">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-sm bg-[#F25C2A] text-white flex items-center justify-center">
              <span className="material-symbols-outlined text-[15px]">grid_view</span>
            </span>
            <span className="font-display text-lg font-medium text-[#141416]">LifeOS</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            {(
              [
                { label: 'Today', tab: 'today' },
                { label: 'Day', tab: 'day' },
                { label: 'Health', tab: 'health' },
                { label: 'Notes', tab: 'notes' },
                { label: 'Reports', tab: 'reports' },
              ] as const
            ).map((item) => (
              <button
                key={item.tab}
                type="button"
                onClick={() => onEnterApp(item.tab)}
                className="text-xs font-medium text-[#5A5A62] hover:text-[#141416]"
              >
                {item.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-xs text-[#5A5A62]">© 2026 LifeOS</span>
        </div>
      </footer>
    </div>
  );
};

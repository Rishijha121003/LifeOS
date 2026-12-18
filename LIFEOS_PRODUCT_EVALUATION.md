# LifeOS — Product-Level Evaluation & Target Information Architecture

**Date:** 2026-12-15  
**Perspective:** Single person using LifeOS daily as a calm, cohesive personal operating system inspired by Pebble Planner (`https://pebbleplanner.app/`).  
**Guiding Principle:** Simplicity, daily usability, and coherence over feature count.

---

## 1. Executive Product Verdict

LifeOS currently suffers from **module sprawl**. Over eight incremental builds, it accumulated **12 inner app tabs** (`dashboard`, `planner`, `journeys`, `notes`, `today`, `upcoming`, `completed`, `habits`, `trackers`, `goals`, `progress`, `settings`), many of which solve the **same** user need in slightly different ways:

- **5 overlapping places to view tasks:** `Dashboard`, `Today`, `Upcoming`, `Completed`, and `Planner`.
- **4 overlapping ways to track progress/consistency:** `Habits` (7-day micro-strips), `Trackers` (contribution heatmaps), `Goals` (milestones), and `Journeys` (commitment templates, daily reality plans, execution logs, pause/resume, reports).
- **2 separate places for reflection/review:** `DailyReviewModal` and `Journeys` (`DayNoteModal` + `DailyRealityReport`).

For a single person opening LifeOS every morning, this creates **decision fatigue** ("Where do I log this? Is it a Task, a Habit, a Tracker, a Goal milestone, or a Journey commitment?").

Rebuilding around Pebble Planner's four human-centered pillars — **Day, Health, Home & Money, Notes** — gives us the chance to **prune redundant modules, merge overlapping ones, and elevate the missing daily essentials** (Focus Timer, Calendar, Health routines, Meal/Grocery/Money, Notebook, Vision Board, and safe AI Capture).

---

## 2. Module-by-Module Product Evaluation

### 2.1 Home / Today Dashboard (`DashboardView.tsx`)
1. **Problem it solves:** Gives the user a single morning-to-evening command center without clicking through multiple pages.
2. **Current functionality:** 6-card overview: Today's Tasks (inline add), Notes Board, Habit Tracker (7-day dots), Upcoming Events, Top 2 Goals, and Progress Overview (spline + donut).
3. **Useful for personal LifeOS?** **Yes — essential**, though currently cramped and missing focus/health/money context.
4. **Overlaps with:** `TodayView`, `UpcomingView`, `ProgressView`, `HabitsView`, `GoalsView`.
5. **Verdict:** **IMPROVE (Refocus as the "DAY" Home Screen).**
6. **Ideal UX:** One calm, scrollable Today view: *Today's Schedule / Time Blocks + Tasks + Persistent Reminders + Built-in Focus Timer + Quick Daily Check-in / Evening Review trigger*, with lightweight summary pills linking into Health, Home & Money, and Notes.
7. **Pebble integration:** Becomes the **Day → Today** screen — consolidating schedule, tasks, reminders, and focus timer on one surface.

---

### 2.2 Tasks (`TodayView.tsx`, `UpcomingView.tsx`, `CompletedView.tsx`)
1. **Problem it solves:** Captures and tracks actionable to-dos across today, upcoming dates, and completed history.
2. **Current functionality:** Three separate pages (`TodayView`, `UpcomingView`, `CompletedView`) using legacy `app_ui.css`, largely hidden from `CreativeSidebar`.
3. **Useful for personal LifeOS?** Task management is essential, but **3 separate legacy pages are not**.
4. **Overlaps with:** `DashboardView` (Today's Tasks), `PlannerView` (Scheduled & Unscheduled tasks).
5. **Verdict:** **MERGE & REMOVE LEGACY PAGES.**
6. **Ideal UX:** Today's tasks live directly on **Day → Today**; future/backlog tasks and completed history live inside **Day → Planner / Calendar** (with a clean "Completed" toggle/filter). No separate `today`, `upcoming`, or `completed` routes.
7. **Pebble integration:** Unifies all task interactions into **Day** (Today + Planner/Calendar).

---

### 2.3 Daily Planner (`PlannerView.tsx`)
1. **Problem it solves:** Helps the user intentionally arrange tasks into Morning, Afternoon, and Evening blocks rather than staring at an unprioritized list.
2. **Current functionality:** Day & Week views, drag-and-drop between unscheduled backlog, `StickyPinboard` checklist items, and Morning/Afternoon/Evening blocks, plus overload warning.
3. **Useful for personal LifeOS?** **Yes — one of LifeOS's strongest, most human features.**
4. **Overlaps with:** `UpcomingView` and `TodayView`.
5. **Verdict:** **KEEP & IMPROVE.**
6. **Ideal UX:** Combine `PlannerView` with a **Calendar** toggle (Day Blocks / Week / Month) so planning tomorrow, dragging sticky-note ideas into time blocks, and viewing upcoming dates happen in one place. Fix the weekday-alignment bug.
7. **Pebble integration:** Powers **Day → Planner & Calendar**.

---

### 2.4 Smart Plan & Smart Recovery (`SmartPlanWidget.tsx`, `SmartRecoveryModal.tsx`, `planning_service.py`)
1. **Problem it solves:** Reduces guilt and friction when a day gets overloaded or unfinished tasks remain at night.
2. **Current functionality:** Deterministic capacity-based day suggestion (`/planning/suggest` & `/apply`) and end-of-day recovery modal (move to tomorrow, keep, or skip).
3. **Useful for personal LifeOS?** **Yes — especially Smart Recovery.**
4. **Overlaps with:** Journey rescheduling (`RescheduleModal`).
5. **Verdict:** **KEEP & INTEGRATE (as contextual actions, not standalone widgets).**
6. **Ideal UX:** Smart Recovery should appear naturally as a gentle end-of-day prompt or evening banner on **Today** ("2 unfinished tasks from yesterday — move to today or skip?"). Smart Plan should sit subtly inside **Planner** ("Auto-fit into open blocks").
7. **Pebble integration:** Fits the calm, forgiving **Day** rhythm without cluttering the sidebar.

---

### 2.5 Daily Review (`DailyReviewModal.tsx`)
1. **Problem it solves:** Encourages a 60-second evening reflection on what worked, what slipped, and tomorrow's focus.
2. **Current functionality:** Modal with 1–5 rating, 3 reflection prompts, and automatic planned/completed/rescheduled/skipped counts.
3. **Useful for personal LifeOS?** **Yes — when quick and optional.**
4. **Overlaps with:** `Journeys` `DayNoteModal` (`biggest_win`, `quick_note`) and `DailyRealityReport`.
5. **Verdict:** **IMPROVE & MERGE.**
6. **Ideal UX:** A single lightweight Daily Check-in / Evening Reflection accessible from **Day → Today** (and archived into **Notes → Notebook / Journal** if the user wants to read past reflections).
7. **Pebble integration:** Bridges **Day** (closing the day) and **Notes** (personal reflection history).

---

### 2.6 Habits (`HabitsView.tsx`, `HabitMicroStrip.tsx`)
1. **Problem it solves:** Builds daily consistency on binary routines without streaks becoming punishing.
2. **Current functionality:** CRUD, archive/restore, priority filter, 7-day Micro-Strip per habit card, Dashboard check-in card.
3. **Useful for personal LifeOS?** **Yes — core daily value.**
4. **Overlaps with:** `Trackers` (binary habits vs numeric trackers) and `Journeys` (binary daily commitments).
5. **Verdict:** **KEEP & MOVE UNDER HEALTH.**
6. **Ideal UX:** Fast 1-tap check-in on **Today** (for today's active habits) and full habit management + 7-day Micro-Strips inside **Health → Habits & Routines** (alongside AM/PM skincare and supplements).
7. **Pebble integration:** Core component of **Health**.

---

### 2.7 Trackers (`TrackersView.tsx`, `TrackerContributionGrid.tsx`)
1. **Problem it solves:** Tracks measurable daily quantities or durations (water, coding hours, DSA problems, reading minutes) with a contribution heatmap.
2. **Current functionality:** Numeric/count/duration trackers, quick-step buttons, custom date/note logs, optional 12-month contribution grid.
3. **Useful for personal LifeOS?** **Yes**, especially for study/health metrics that aren't binary.
4. **Overlaps with:** `Habits` and `Journeys` measurable commitments (`metric_type="numeric"`).
5. **Verdict:** **KEEP & INTEGRATE UNDER HEALTH (or as Custom Trackers).**
6. **Ideal UX:** Keep quick-log pills accessible on **Health** (and pinned favorites optionally on **Today**), with the GitHub-style Contribution Grid inside the individual tracker detail drawer/card.
7. **Pebble integration:** Fits directly into **Health → Custom Trackers** (water, sleep, workouts, study hours).

---

### 2.8 Goals & Milestones (`GoalsView.tsx`, `MilestoneList.tsx`)
1. **Problem it solves:** Connects high-level personal objectives to concrete milestones and tasks.
2. **Current functionality:** Goal CRUD, category tag, target date, milestone checklist, linked tasks.
3. **Useful for personal LifeOS?** **Partially — useful as lightweight direction, but too isolated as a top-level daily tab.**
4. **Overlaps with:** **Heavily overlaps with `Journeys`** (which even has a `goal_id` FK) and with Pebble's **Vision Board** + **Financial Goals**.
5. **Verdict:** **MERGE / SIMPLIFY.**
6. **Ideal UX:** A single person doesn't need *both* "Goals & Milestones" and "Journeys" as two separate top-level tabs. Merge lightweight milestone goals into either **Notes → Vision & Goals** (for life/career aspirations) or **Home & Money → Financial Goals** (for savings targets), and allow tasks to link to a Goal when desired.
7. **Pebble integration:** Eliminates the Goals vs. Journeys confusion.

---

### 2.9 Journeys (`JourneysView.tsx`, `journey_service.py`)
1. **Problem it solves:** Tracks bounded multi-week sprints (e.g., 45-day placement prep) comparing planned commitments vs. actual execution, Time Realization, pauses, and historical snapshots.
2. **Current functionality:** Technically the most mature subsystem in LifeOS (auth-scoped, timezone-authoritative, 6 UI sections, templates, materialization, finalization, weekly intelligence, timeline).
3. **Useful for personal LifeOS?** **Mixed — high engineering quality, but high daily cognitive overhead.** Requiring explicit "materialize today's plan", "finalize day", "templates vs snapshots", and "pause/resume" makes sense for a strict study-sprint tracker, *not* for a calm everyday life OS where you already have Tasks, Habits, and Trackers.
4. **Overlaps with:** `Tasks`, `Habits`, `Trackers`, `Goals`, and `Daily Review`.
5. **Verdict:** **KEEP AS OPTIONAL / DEMOTE FROM PRIMARY DAILY FLOW (or MERGE into Focus Sprints).**
6. **Ideal UX:** Do **not** force everyday users through Journeys materialization/finalization to organize their day. Keep Journeys as an **optional "Sprints / Journeys" mode** (reachable from **Day** or **Settings → Optional Modules**) for users doing structured 30–90 day prep challenges, without duplicating Habits/Goals on the main sidebar.
7. **Pebble integration:** Pebble does not have a heavy Journey-engine concept; keeping it optional preserves your existing engineering investment without bloating the core 4-pillar UX.

---

### 2.10 Notes & Sticky Pinboard (`NotesView.tsx`, `StickyPinboard.tsx`)
1. **Problem it solves:** Captures fleeting ideas, reminders, and checklists quickly on physical-feeling pastel notes and lets you turn checklist lines into tasks.
2. **Current functionality:** Freeform drag/resize/pinboard (`pos_x/y`, `width/height`, `z_index`, `rotation`), 6 paper colors, search, pin/archive/duplicate, checklist-to-task conversion.
3. **Useful for personal LifeOS?** **Yes — iconic to LifeOS's personality.**
4. **Overlaps with:** None directly, though it currently tries to serve as *both* quick sticky notes and long-form notes.
5. **Verdict:** **KEEP & EXPAND INTO THE NOTES PILLAR.**
6. **Ideal UX:** Keep **Quick Sticky Pinboard** (accessible from **Today** / **Planner** for drag-to-schedule and inside **Notes**), and pair it with a proper **Long-Form Notebook** (clean ruled/markdown pages for writing, ideas, and saved reflections) and **Vision Board**.
7. **Pebble integration:** Forms the **Notes** pillar alongside Notebook, Vision Board, and AI Capture Assistant.

---

### 2.11 Progress / Analytics (`ProgressView.tsx`)
1. **Problem it solves:** Shows completion rates, priority splits, and capacity trends over 7/30 days.
2. **Current functionality:** Dedicated tab calling `analytics.py` + `reviews.py`, rendering spline charts, donuts, and deterministic insight bullets.
3. **Useful for personal LifeOS?** **Low as a standalone page.** One person rarely wants a "BI analytics dashboard" for their personal life; seeing 7-day habit dots, tracker heatmaps, and weekly spending/budget bars *in context* is far more motivating and calm.
4. **Overlaps with:** `DashboardView` (Progress Overview card), `TrackersView` (Contribution Grid), `HabitsView` (Micro-Strip), and `Journeys` (Weekly Intelligence).
5. **Verdict:** **REMOVE AS TOP-LEVEL TAB (inline relevant metrics into Day, Health, and Money).**
6. **Ideal UX:** Move the simple "This Week's Rhythm" summary into **Day → Review / Weekly Glance** and keep habit/tracker visuals inside **Health**.
7. **Pebble integration:** Removes generic SaaS analytics clutter.

---

### 2.12 Settings (`SettingsView.tsx`)
1. **Problem it solves:** Lets the user configure timezone, day boundaries, week start, and export personal data.
2. **Current functionality:** Only `userName` (`localStorage`) and JSON export work; `weekStart`, `defaultTab`, `themePref`, `accentPref`, and notification toggles are dead UI state; `settings` DB table has no API.
3. **Useful for personal LifeOS?** **Yes, if minimal and actually functional.**
4. **Overlaps with:** `PATCH /api/v1/auth/me/timezone`.
5. **Verdict:** **REPLACE WITH A LEAN, WIRED SETTINGS VIEW.**
6. **Ideal UX:** Compact preferences page/modal covering: Profile & IANA Timezone, Day-end time (`23:00`), Week Start (Mon/Sun), Optional Modules toggle (e.g., show/hide Journeys), Auth/Session management, and JSON Export. Remove fake theme/notification toggles until actually implemented.
7. **Pebble integration:** Clean utility footer item in the sidebar, never cluttering primary navigation.

---

### 2.13 Landing Page (`LandingView.tsx`)
1. **Problem it solves:** Introduces LifeOS with the warm cream, editorial serif, pastel aesthetic.
2. **Current functionality:** Approved `Hero03` 3D tunnel + 5 editorial sections (`The LifeOS Rhythm`, `One Cohesive System`, `See Your Progress`, `Our Philosophy`, `Final CTA`).
3. **Verdict:** **KEEP** (only update copy/previews later if new pillars like Health/Money/AI are added).

---

## 3. Structural Findings Summary

### Missing Foundational Features (Required for Target Product)
1. **Day:** Interactive **Focus Timer** (Pomodoro / deep-work session timer), **Dedicated Calendar** (month/week view), and **Persistent Reminders**.
2. **Health:** **Workout Tracking**, **AM/PM Skincare & Haircare Routines**, **Supplements**, and **Daily Wellness Check-ins** (sleep/energy/mood).
3. **Home & Money:** **Weekly Meal Planner → Auto-Compiled Grocery List**, **Expense & Income Log**, **Monthly Budgets**, and **Financial Goals**.
4. **Notes & Intelligence:** **Long-Form Personal Notebook**, **Vision Board**, and **Natural-Language AI Capture Assistant** (with confirmation-before-write and transparent memory).

### Unnecessary Complexity & Duplicate Functionality
- **3 legacy task views (`Today`, `Upcoming`, `Completed`)** duplicating `Dashboard` and `Planner`.
- **Standalone `Progress / Analytics` tab** duplicating inline progress across Dashboard, Habits, Trackers, and Journeys.
- **Both `Goals` and `Journeys`** competing to represent long-term targets.
- **Unwired `SettingsView` toggles** creating broken expectations.
- **20+ dead components and 3 unused 3D packages** (`three`, `@react-three/fiber`, `@react-three/drei`) inflating bundle size.

### Placement Matrix: Today Screen vs. Dedicated Pages vs. Optional

| Access Level | Features |
|---|---|
| **Accessible Directly from Today / Home** | Today's Schedule (time blocks), Today's Tasks, Persistent Reminders, Focus Timer widget, Quick Sticky Note capture, Today's Habits & AM/PM Routine quick-check, Evening Reflection / Smart Recovery prompt, AI Quick-Capture bar (future). |
| **Deserves Dedicated Pages** | **Day** (`Today` + `Planner & Calendar`), **Health** (`Habits & Routines`, `Workouts`, `Trackers`, `Supplements`), **Home & Money** (`Meals & Groceries`, `Expenses, Income & Budgets`, `Financial Goals`), **Notes** (`Sticky Pinboard`, `Notebook`, `Vision Board`). |
| **Should Remain Optional** | **Journeys** (structured multi-week prep sprints with templates/finalization), **Deep Analytics / History**, **JSON Export**, and **AI Memory Controls**. |

---

## 4. Proposed Final LifeOS Information Architecture

A calm, Pebble-inspired sidebar with **4 core pillars + Home**, keeping navigation shallow (5–6 primary items max) and placing secondary sub-views as clean in-page tabs:

```text
LifeOS Sidebar
├── 🏠 Today (Home)
│     └─ Unified daily screen: Schedule blocks, Today's tasks, Persistent reminders,
│        Focus Timer, Today's habits/routine quick-checks, Smart Recovery & Evening Review
│
├── ☀️ Day
│     ├─ Planner & Time Blocks (Morning / Afternoon / Evening + Sticky Note drag-in)
│     ├─ Calendar (Week & Month view + Backlog / Completed tasks)
│     └─ Focus History (optional session log)
│
├── 🌿 Health
│     ├─ Daily Check-in & Routines (Habits 7-day strips, AM/PM Skincare, Supplements)
│     ├─ Workouts (Exercise logs & templates)
│     └─ Custom Trackers (Numeric/duration logs + Contribution Heatmaps)
│
├── 🏡 Home & Money
│     ├─ Meal Plan & Groceries (Weekly menu → auto-compiled grocery list)
│     ├─ Expenses, Income & Budgets (Cashflow log + category limits)
│     └─ Financial Goals (Savings targets & milestones)
│
├── 📝 Notes
│     ├─ Sticky Pinboard (Quick ideas, checklists → tasks)
│     ├─ Notebook (Long-form writing & saved daily reflections)
│     └─ Vision Board (Visual aspirations & life goals)
│
├── ✨ Capture Assistant (Floating / Drawer — Natural-language input with confirm & memory)
│
└── ⚙️ Footer Utilities
      ├─ Sprints / Journeys (Optional toggleable module for structured prep sprints)
      └─ Settings (Timezone, day-end, week start, optional modules, export, auth)
```

### Mobile Bottom Navigation (5 Core Tabs)
1. **Today**
2. **Day** (Planner & Calendar)
3. **Health**
4. **Money & Home**
5. **Notes** *(plus quick Capture/Timer FAB)*

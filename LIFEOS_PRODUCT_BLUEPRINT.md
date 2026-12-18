# LifeOS — Complete Product Blueprint & Rebuild Strategy

**Date:** 2026-12-15  
**Direction:** **Hybrid LifeOS** — unifying Personal Life Management, Productivity & Daily Execution, and Learning & Personal Growth into one calm, personal-first operating system.  
**Reference Inspiration:** Pebble Planner (`https://pebbleplanner.app/` — public product capabilities only).  
**Status:** Blueprint only. No source code, database schemas, or configurations were modified.

---

## 1. Product Vision & Philosophy

### What LifeOS Is
LifeOS is a **single-user personal operating system** designed for one person to run their day, care for their body and home, manage their money, capture thoughts, and build long-term skills — without switching between five disconnected apps.

### Problems It Solves
1. **App Fragmentation:** Replaces separate to-do lists, habit apps, study trackers, meal/grocery notes, expense sheets, and scratchpads with one connected workspace.
2. **Guilt-Driven Productivity:** Replaces red overdue badges and rigid streak punishment with capacity-aware time blocking, honest end-of-day recovery, and non-punishing progress.
3. **Disconnected Effort:** Links daily actions (tasks, focus sessions, study logs) to broader goals, budgets, and reflections without forcing heavy project-management ceremonies.

### Core Product Principles
1. **Today-First Simplicity:** Opening LifeOS lands on a calm **Today** view where ~80% of daily actions happen in 1–2 clicks.
2. **Honest Over Optimistic:** Missing a day or rescheduling is recorded truthfully (`No Record` stays `No Record`, rescheduled tasks move cleanly) rather than faking streaks or shaming the user.
3. **One Underlying Engine, Domain-Specific Views:** Reuse shared primitives (tasks, trackers, goals, notes) underneath while presenting domain-appropriate UI (Health vs. Learning vs. Money).
4. **Confirm Before Mutate:** Any natural-language AI capture proposes structured edits for explicit user confirmation — never silent writes.
5. **Progressive Disclosure:** Advanced or structured tools (e.g., *Sprints / Journeys*) remain optional so everyday life planning stays effortless.

### How Personal Life, Productivity, and Learning Coexist
- **Productivity & Daily Execution** (`Today`, `Day`): Time blocks, tasks, reminders, focus timer, and evening recovery organize *when* things happen.
- **Personal Life Management** (`Health`, `Home & Money`, `Notes`): Habits, routines, workouts, meals, groceries, budgets, and reflections ground *how* you live.
- **Learning & Personal Growth** (`Growth` — Trackers, Milestones, optional Journeys): Measurable study logs, contribution heatmaps, and bounded sprints track *how* you compound skills over weeks and months.

### What LifeOS Must Deliberately NOT Become
- **Not a multi-tenant SaaS or team collaboration tool** (no workspaces, org roles, shared boards, or monetization paywalls).
- **Not a Notion-style blank database builder** (opinions and calm defaults beat infinite configuration).
- **Not a punitive gamified habit app** (no XP, leaderboards, or streak-freeze microtransactions).
- **Not an autonomous AI agent** that alters schedules, budgets, or memories without explicit approval.

---

## 2. Final Information Architecture

### Approved Product-Owner Decisions
1. **Desktop Sidebar:** `Growth` is the **6th primary desktop navigation item** (`Today`, `Day`, `Health`, `Home & Money`, `Notes`, `Growth`).
2. **Mobile Navigation:** Mobile retains **5 bottom navigation tabs** (`Today`, `Day`, `Health`, `Money`, `Notes`), with `Growth` accessible through the **More / drawer navigation**.
3. **Sprints / Journeys Visibility:** Hidden by default; becomes visible automatically when explicitly enabled in Settings **or** when the user creates/enables a journey.
4. **Capture Assistant:** Starts with a **deterministic local parser**; external LLM integration is explicitly deferred.
5. **Default Currency:** **INR (`₹`)** by default, with configurable currency preferences in Settings.
6. **Meal Planning Scope:** Lightweight meals + ingredient tags for grocery list generation; **calorie and macro tracking are out of scope**.

### Desktop Sidebar Structure (6 Primary + 1 Utility)
```text
LifeOS Sidebar (Creative Canvas — Soft Lavender Rail)
├── 🏠 Today                  (/today — Default Home)
├── ☀️ Day                    (/day — Planner, Calendar, Focus History)
├── 🌿 Health                 (/health — Habits, AM/PM Routines, Supplements, Workouts, Check-ins)
├── 🏡 Home & Money           (/home-money — Meals & Groceries, Cashflow & Budgets, Financial Goals)
├── 📝 Notes                  (/notes — Sticky Pinboard, Notebook, Vision Board)
├── 📈 Growth                 (/growth — Learning & Custom Trackers, Milestones, Sprints/Journeys [opt.])
└── ── ── ── ── ── ── ── ──
    ✨ Quick Capture (⌘K)     (Global Drawer / Modal — Text/Voice-ready AI & Quick Add)
    ⚙️ Settings               (/settings — Profile, Timezone, Day-End, Optional Modules, Export)
```

### Mobile Navigation (Bottom Bar + Quick Capture + More)
- **Mobile Bottom Bar (5 thumb-reachable tabs):** `Today` · `Day` · `Health` · `Money` · `Notes`
- **Floating Action Button (FAB):** `+ / ✨` opens **Quick Capture / Capture Assistant**.
- **More / Drawer Navigation:** Accesses `Growth` (Trackers, Milestones & optional Sprints/Journeys) and `Settings` cleanly without overcrowding the 5-tab mobile bar.

---

## 3. Module-by-Module Product Specification

### 3.1 Today (`/today` — Home Screen)
- **Purpose:** Single daily command center for executing today without navigating multiple tabs.
- **Problems Solved:** Morning overwhelm, forgotten reminders, scattered daily check-ins.
- **Main Screen Layout:** Two-column calm canvas (`1.35fr` left execution, `0.95fr` right daily rhythm):
  - *Left:* Date greeting + **Persistent Reminders** strip (uncompleted carry-over/pinned reminders) → **Today's Schedule & Tasks** (grouped by Morning / Afternoon / Evening + Unscheduled, inline quick-add) → **Focus Timer** compact card (25/50m or custom countdown, linked to selected task).
  - *Right:* **Today's Habits & AM/PM Routine** 1-tap checklist → **Evening Check-in / Smart Recovery** banner (appears after `day_end_time - 3h` or when yesterday has unfinished tasks) → **Quick Sticky Note** preview.
- **Primary Actions:** Complete/reopen task, start/pause focus timer, 1-tap habit/routine check-in, quick-add task, trigger Smart Recovery.
- **Secondary Actions:** Edit task duration/time block, snooze reminder, open Daily Review modal.
- **Empty States:** *"Nothing scheduled for today yet — drag a note, pick a task from your backlog, or use Quick Capture."*
- **Workflows:** Daily (morning glance → focus execution → evening recovery/review).
- **Data Required:** `Task` (due today + `time_block`), `Reminder` (active/snoozed persistent reminders, optionally linked to `Task`), `FocusSession`, `Habit` + `HabitLog`, `RoutineTemplate` + `RoutineLog`, `StickyNote` (pinned), `DailyReview`.
- **Connections:** Reads `Day` time blocks, updates `Health` habits/routines, archives reflection to `Notes`.
- **Optional:** Focus Timer auto-logging, evening reflection prompts.

### 3.2 Day (`/day` — Planner + Calendar)
- **Purpose:** Intentional scheduling across days, weeks, and months.
- **Problems Solved:** Overstuffed days, invisible backlog, disconnected calendar vs. task list.
- **Main Screen Layout:** Top view switcher (`Day Planner` | `Week` | `Month Calendar` | `Completed`):
  - *Day Planner:* Left drawer of **Unscheduled Backlog & Pinned Sticky Checklists**; Right **Morning / Afternoon / Evening** drag-and-drop time blocks with capacity bar (warns softly above 6h or 6 tasks) + `"Auto-Fit Day"` (existing `planning_service`).
  - *Week / Month Calendar:* Visual grid of scheduled tasks, deadlines, and meal/workout markers; click any date to inspect or add.
- **Primary Actions:** Drag-and-drop task/checklist item into time block, move date, reorder within block, switch Day/Week/Month.
- **Secondary Actions:** Auto-fit unscheduled tasks, filter completed history, convert sticky checklist line to task.
- **Empty States:** *"A clean slate for this day. Drag tasks from your backlog or add a time block."*
- **Data Required:** `Task` (range queries by `due_date`), `StickyNote` + `NoteChecklistItem`, `FocusSession` (history tab).
- **Connections:** Feeds `Today`, pulls checklist items from `Notes`, respects `Settings.week_start` and `Settings.day_end_time`.
- **Optional:** `"Auto-Fit Day"` deterministic planner, Focus History log.

### 3.3 Health (`/health`)
- **Purpose:** Consolidate physical wellness, daily routines, workouts, and body check-ins.
- **Problems Solved:** Scattering habits, skincare steps, supplements, and workouts across generic to-dos.
- **Main Screen Layout:** In-page sub-tabs (`Overview & Check-in` | `Habits & Routines` | `Workouts` | `Health Trackers`):
  - *Daily Check-in:* Quick morning/evening sliders/chips for Energy (1–5), Sleep (hrs), Mood, and Water.
  - *Habits & Routines:* Binary **Habits** (with 7-day `HabitMicroStrip`) + **AM / PM Routine Checklists** (Skincare, Haircare, **Supplements** with dosage/timing).
  - *Workouts:* Quick workout log (activity type, duration, optional exercises/sets/reps or cardio distance, notes) + weekly workout count.
  - *Health Trackers:* Domain-filtered `Tracker` cards (e.g., Water, Steps) with contribution grids.
- **Primary Actions:** 1-tap habit/routine check-in, log workout, log wellness check-in, increment health tracker.
- **Secondary Actions:** Create/archive habit or routine step, view 12-month tracker heatmap.
- **Empty States:** *"Start small — add one morning habit, supplement, or workout routine."*
- **Data Required:** `Habit`, `HabitLog`, `RoutineTemplate`, `RoutineLog`, `WorkoutLog`, `HealthCheckIn`, `Tracker` (`domain='health'`), `TrackerLog`.
- **Connections:** Surfaces today's active habits & AM/PM routines on `Today`.
- **Optional:** Detailed exercise sets/reps, supplement dosages.

### 3.4 Home & Money (`/home-money`)
- **Purpose:** Manage household rhythm (meals & groceries) and personal finances (cashflow, budgets, savings goals).
- **Problems Solved:** "What's for dinner?", forgotten grocery items, blind spending without enterprise accounting complexity.
- **Main Screen Layout:** In-page sub-tabs (`Meals & Groceries` | `Expenses & Budgets` | `Financial Goals`):
  - *Meals & Groceries:* 7-day Meal Grid (Breakfast / Lunch / Dinner) with reusable meal names and **ingredient tags** (calorie and macro tracking are out of scope) → **"Generate Grocery List"** button compiles unpurchased ingredients into a categorized checklist (`Produce`, `Pantry`, `Dairy`, etc.).
  - *Expenses & Budgets:* Monthly summary bar (`Income`, `Spent`, `Remaining` formatted in **INR `₹`** by default, configurable in Settings) + quick "+ Log Expense / Income" + category budget progress bars + recent transaction list.
  - *Financial Goals:* Dedicated savings targets (`target_amount`, `current_saved`, `currency` defaulting to `₹`), progress bar, and "+ Add Contribution" action.
- **Primary Actions:** Plan a meal, compile/check off groceries, log expense/income, set monthly category budget, contribute to financial goal.
- **Secondary Actions:** Edit/delete transaction, filter by month/category, mark pantry staple on-hand.
- **Empty States:** *"Plan even 3 dinners this week to auto-build your grocery list."* / *"Log your first expense to see monthly spending clearly."*
- **Data Required:** `MealPlanEntry`, `GroceryItem`, `FinancialTransaction`, `Budget`, `FinancialGoal`.
- **Connections:** Grocery reminders or bill-due tasks can optionally surface in `Today` via Capture Assistant.
- **Optional:** Income tracking (user may track expenses only), meal recipe notes.

### 3.5 Notes (`/notes`)
- **Purpose:** Separate fast, messy thought capture from calm long-form writing and visual aspiration.
- **Problems Solved:** Sticky notes getting cluttered with long essays; nowhere for visual goals.
- **Main Screen Layout:** In-page sub-tabs (`Sticky Pinboard` | `Notebook` | `Vision Board`):
  - *Sticky Pinboard:* Existing drag/resize/color-coded pinboard (`StickyPinboard`) with checklist-to-task conversion and pin-to-Today.
  - *Notebook:* Clean two-pane writer (left: note list + tags + pinned reflections; right: warm cream distraction-free editor for ideas, book notes, and archived Daily Reviews).
  - *Vision Board:* Calm masonry grid of uploaded/linked images, short quotes, and linked life goals.
- **Primary Actions:** Jot sticky note, convert checklist line to task, write notebook page, pin vision card.
- **Secondary Actions:** Archive/duplicate note, filter by tag/color, search across notes.
- **Empty States:** *"Capture a passing thought on a sticky note, or open a fresh notebook page."*
- **Data Required:** `StickyNote`, `NoteChecklistItem`, `NotebookPage`, `VisionBoardItem`.
- **Connections:** Checklist items convert to `Task`; `DailyReview` reflections can be viewed/opened in Notebook.
- **Optional:** Freeform x/y pinboard positioning on mobile (stacks cleanly as cards), Vision Board.

### 3.6 Growth (`/growth` — Trackers, Milestones & Optional Journeys)
- **Purpose:** Serve the **Learning & Personal Growth** dimension without cluttering daily task execution.
- **Problems Solved:** Tracking long-term skill building (e.g., DSA, system design, reading) and multi-week prep sprints honestly.
- **Main Screen Layout:** In-page sub-tabs (`Learning & Custom Trackers` | `Milestones & Goals` | `Sprints / Journeys [if enabled]`):
  - *Trackers:* Domain-filtered `Tracker` cards (`domain in ('learning', 'general')`) with quick-step logging and 12-month `TrackerContributionGrid`.
  - *Milestones & Goals:* Personal/learning `Goal` cards with `GoalMilestone` checklists and linked tasks.
  - *Sprints / Journeys:* Existing `JourneysView` — **hidden by default** and shown automatically when explicitly enabled in Settings or when the user creates/enables a journey.
- **Primary Actions:** Log study count/duration, inspect contribution heatmap, toggle milestone, (optional) log Journey commitment reality.
- **Data Required:** `Tracker`, `TrackerLog`, `Goal`, `GoalMilestone`, `Journey*` tables.
- **Connections:** Goals link to `Task`s; Journey commitments can appear optionally on `Today` if active.
- **Optional:** The entire `Sprints / Journeys` sub-tab (toggled in Settings).

### 3.7 Capture Assistant (Global `⌘K` Drawer / Modal)
- **Purpose:** Let the user type (or paste) one natural thought and route it into the right LifeOS module safely.
- **Problems Solved:** Friction of deciding where an item belongs while in a hurry.
- **Main Screen Layout:** Compact modal/drawer with single input (`"Gym at 7, spent ₹350 on lunch, buy oat milk, read 20 pages"`) → **Proposed Actions Preview** (editable cards showing parsed target: Task / Reminder / Expense / Grocery / Tracker / Note) → **"Confirm & Save"** button + **"Memory"** tab.
- **Safety & Memory Controls:** Zero silent writes; money entries always highlight amount (`₹` default) and category for review; user can view, edit, or delete stored parser rules/memory (e.g., *"lunch = Food budget"*) at any time.
- **Parser Strategy:** Uses a **deterministic local parser** (dates, times, currency amounts `₹`/`INR`/`$`, `#tags`, `"buy ..."`, `"remind me ..."`) with zero external LLM dependency; external LLM integration is deferred.

---

## 4. Cross-Module Workflows

```text
[Sticky Note Checklist] ──(1-click convert)──▶ [Task (backlog)] ──(drag)──▶ [Day Time Block] ──▶ [Today Screen]
                                                                                                       │
[Weekly Meal Plan] ──(compile ingredients)──▶ [Grocery List]                                           ▼
                                                                                              [Focus Timer Session]
[Capture Assistant] ──(parse + user confirm)──▶ [Task / Expense / Habit / Note]                        │
                                                                                                       ▼
[Morning/Evening] ──▶ [Smart Recovery (rollover/skip)] + [Daily Review] ──(archive)──▶ [Notes: Notebook]
```

1. **Thought → Task → Today:** Capture idea in `Notes → Sticky Pinboard` → convert checklist line into `Task` (`converted_task_id` link prevents duplicates) → drag onto `Day → Planner` Morning block → appears automatically on `Today`.
2. **Weekly Plan → Today:** Plan Monday–Sunday in `Day → Week` → each morning `Today` queries `Task` by `authoritative_today`, showing only today's blocks and uncompleted persistent reminders.
3. **Missed Task → Smart Recovery:** When `due_date < authoritative_today` and `completed=False, skipped=False`, `Today` shows a calm recovery prompt → user clicks *Move to Today*, *Reschedule*, or *Skip* (updates `rescheduled_count` and `rescheduled_from_date` in-place, never duplicating).
4. **Daily DSA Learning → Monthly Review:** Log `2 questions, 60 min` in `Growth → Trackers` (or via active Journey) → `TrackerLog` updates the 12-month `TrackerContributionGrid` immediately with zero duplicate summary tables.
5. **Meal Plan → Grocery List:** Add meals for Mon–Fri in `Home & Money → Meals` → click *Generate Grocery List* → deduplicated ingredients populate `GroceryItem` (`source_meal_id` / week reference), keeping pantry items separate.
6. **Expense → Budget Review:** Log `$18` under `Groceries` in `Home & Money → Expenses` (or via Capture Assistant with confirmation) → `Budget` progress bar computes `SUM(amount)` for the authoritative month live.
7. **Long-Term Goal ↔ Tasks & Milestones:** Create a `Goal` (e.g., *Launch Portfolio*) with `GoalMilestone`s → link existing or new `Task`s via `task.goal_id` → completing tasks updates goal progress automatically.

---

## 5. Design System & User Experience (**Creative Canvas**)

### Canonical Design Tokens (Replacing 5 Fragmented Stylesheets)
- **Surfaces:** Canvas `#FFFBE1` / `#FAF5EC`, Elevated Card `#FFFDF8`, Soft Lavender Rail `#EFE7FE` (border `#DFD3F8`), Subtle Hairline `#E4DCC0` / `#D7CFA4`.
- **Accents:** Warm Terracotta/Ochre `#B55828` (primary warm highlight), Butter Yellow `#FFF4B8`, Blush Pink `#FCE8EE`, Sage `#E5F2E4` / `#3C8C57`, Muted Lavender `#6F4BC4`.
- **Ink:** Primary `#1D1D1D`, Secondary `rgba(29, 29, 29, 0.68)`, Muted `rgba(29, 29, 29, 0.50)`.
- **Typography:** Headings: `Instrument Serif` (editorial display, `font-weight: 400`); Body & UI: `Inter Tight` / `Plus Jakarta Sans` (`14px–16px`, `tabular-nums` for times/money/counts). Remove redundant Google Fonts `@import`s from `globals.css`.
- **Elevation & Shape:** `border: 1px solid var(--border-hairline)`, `border-radius: 16px–22px` cards, `10px–12px` inputs/buttons, soft warm shadows `0 10px 28px rgba(58, 40, 15, 0.06)` (no neon glows, no purple gradients, no heavy backdrop-blur).

### Reusable Components & Accessibility
- **Keep & Polish:** `LifeOSFormModal` (add focus trap + initial/return focus restoration; keep `notebook` variant for reflective/planning forms), `HabitMicroStrip`, `TrackerContributionGrid`, `StickyPinboard`.
- **Mobile Performance:** Keep DOM flat, avoid WebGL/Three.js inside the app workspace, stack tilted/freeform pinboards into clean cards below `640px`, enforce `>= 44px` touch targets, and respect `prefers-reduced-motion`.

---

## 6. Data Architecture

### Critical Evaluation of Core Architectural Decisions (A–E)

#### A. Task Scheduling: `Task`, `TimeBlock`, and `Reminder`
- **`Task` (Actionable Work):** Represents something to get done (`title`, `completed`, `skipped`, `estimated_duration_minutes`, `priority`, `due_date`, `goal_id`).
- **Day-Part Buckets (`Task.time_block` = `morning | afternoon | evening`, `plan_order`):** Remain on `Task` purely for **lightweight coarse planning** (fast drag-and-drop without forcing clock precision).
- **`TimeBlock` (Actual Calendar Time Scheduling):** When the user schedules exact clock slots on the calendar (`09:00–10:30 Deep Work`), a dedicated **`TimeBlock`** entity (`owner_user_id`, `block_date`, `start_time`, `end_time`, `title`, `block_type: focus|event|routine`, optional `linked_task_id` FK `tasks.id ON DELETE SET NULL`) handles it cleanly without conflating calendar events with task completion.
  - *Validation & Overlap:* Enforce `end_time > start_time`. Overlapping `TimeBlock`s trigger a soft visual conflict indicator rather than a hard error, since real-world schedules overlap.
  - *Rescheduling & Linkage:* Moving a `TimeBlock` updates its `block_date`/`start_time`/`end_time`; if linked to a `Task`, the UI offers to sync `Task.due_date` without duplicating the `Task`.
- **`Reminder` (Persistent Nag/Notification):** Dedicated **`Reminder`** entity (`owner_user_id`, `title`, `remind_at`, `snoozed_until`, `recurrence_rule`, `status: active|snoozed|done`, optional `linked_task_id` FK `tasks.id ON DELETE SET NULL`) so snooze/recurrence never distorts task completion or Smart Recovery.

#### B. `Goal` Model vs. Separate `FinancialGoal` Entity
- **Evaluation:** Personal/Learning `Goal`s (`Goal` + `GoalMilestone` + linked `Task`s) measure **discrete checklist/milestone completion**, whereas Financial Goals measure **monetary accumulation** (`target_amount` in `₹`, `current_saved`, contributions). Merging them into one table with `goal_type` creates sparse nullable columns and `if goal_type == 'financial'` branching across schemas, progress math, and forms.
- **Decision:** **Keep them separate.** `Goal` + `GoalMilestone` remain strictly for Personal & Learning milestones (`Growth` / `Notes`), while **`FinancialGoal`** is a clean dedicated entity in `Home & Money`.

#### C. Unified `Tracker` Model Across Learning, Health, and Custom Metrics
- **Evaluation:** Health trackers (`Water`, `Sleep`) and Learning/Custom trackers (`DSA Problems`, `Reading Minutes`) share identical mechanics: `(name, unit, target_value, step_value, icon, color, archived)` + `(logged_date, value, note)` + 12-month contribution heatmap. Only structured **Workouts** (exercises/sets/reps) and **AM/PM Skincare/Supplement Routines** (multi-step checklists/dosage) have distinct schemas.
- **Decision:** **Keep one unified `Tracker` + `TrackerLog` model** with a `domain` field (`health | learning | general`) used purely for UI tab filtering — zero conditional business logic — while modeling `WorkoutLog` and `RoutineTemplate`/`RoutineLog` separately.

#### D. Account Ownership, Deletion & Authorization Strategy
1. **Mandatory `owner_user_id` with `ON DELETE RESTRICT`:** Every user-owned table (all 11 legacy unowned tables + all new Day/Health/Money/Notes tables) includes `owner_user_id` (`FK users.id ON DELETE RESTRICT`, `NOT NULL`, indexed). **Never use blanket `ON DELETE CASCADE` from `users`** — a stray `DELETE FROM users` must never silently erase years of personal tasks, notes, health logs, or financial records.
2. **Explicit Account Deletion, Export & Recovery Lifecycle:**
   - **Soft Deactivation First:** Deleting an account sets `users.is_active = False` + `deactivated_at` and revokes all `UserAuthToken`s immediately, preserving all data for recovery.
   - **Mandatory Pre-Purge Backup/Export:** Account purge requires generating/downloading a full JSON export of all owned tables first.
   - **Explicit Bottom-Up Purge:** Permanent erasure is only executed by an explicit CLI/service command (`purge-user-data --confirm-username ...`) that removes child records in deterministic bottom-up order inside one transaction.
3. **Parent-Child FK Safety:** Cross-entity optional links (`tasks.goal_id`, `note_checklist_items.converted_task_id`, `reminders.linked_task_id`, `time_blocks.linked_task_id`, `focus_sessions.task_id`, `vision_board_items.linked_goal_id`) **must** use `ON DELETE SET NULL` so deleting a goal, note, or task never erases unrelated records. `ON DELETE CASCADE` is reserved strictly for true owned sub-items (`habit_logs` → `habits`, `goal_milestones` → `goals`, `tracker_logs` → `trackers`, `note_checklist_items` → `sticky_notes`, `routine_logs` → `routine_templates`).
4. **Centralized Guard & Composite Uniques:** Enforce `require_owned_resource()` in `app/api/deps.py` (returning `404` on cross-user IDs), replace global uniques on `daily_reviews.review_date` and `settings.key` with `(owner_user_id, review_date)` and `(owner_user_id, key)`, and scope all date queries via `time_authority.get_authoritative_today(current_user)`.

#### E. Database Migration & Verification Strategy
1. **Pre-Migration Backup & Integrity Check:** Create a timestamped backup (`backups/lifeos_pre_phase1_<ts>.db`), run `PRAGMA integrity_check;`, and record exact row counts for every existing table before any migration.
2. **Disposable Copy Testing First:** Copy `lifeos.db` to a temporary disposable file and run `alembic upgrade head` → `alembic downgrade <prev>` → `alembic upgrade head` on the **copy** (plus a fresh empty SQLite DB) before touching the real database.
3. **Non-Destructive Backfill:** Add nullable `owner_user_id` → assign all existing rows to the primary local `User` (creating one if empty) → use SQLite-safe `batch_alter_table` to enforce `NOT NULL`, `ON DELETE RESTRICT` FKs, indexes, and composite uniques.
4. **Post-Migration Data, FK & Ownership Validation:**
   - Assert every pre-existing table's row count equals the pre-migration snapshot (`tasks`, `sticky_notes`, `note_checklist_items`, `habits`, `habit_logs`, `trackers`, `tracker_logs`, `goals`, `goal_milestones`, `daily_reviews`, `settings`, `journeys`).
   - Assert `owner_user_id IS NULL` count is `0` across all user-owned tables.
   - Run `PRAGMA foreign_key_check;` (0 violations) and verify single Alembic head.
5. **Rollback / Recovery:** Keep `downgrade()` reversible using `migration_ownership_markers`; if any verification check fails on the real DB, abort and restore from the verified timestamped backup immediately.
6. **Module Retirement Without Data Loss:** Retiring `TodayView`, `UpcomingView`, `CompletedView`, and `ProgressView` deletes zero tables or rows; existing `trackers` backfill `domain` (`health` / `learning` / `general`); existing `journeys` auto-enable `Settings.show_journeys`.

### Existing vs. Proposed Entities

| Domain | Existing Entities (Keep / Extend) | Proposed New Entities |
|---|---|---|
| **Core** | `User`, `UserAuthToken`, `Setting` (`owner_user_id`, composite unique `(owner_user_id, key)`, preferences for `currency`, `week_start`, `day_end_time`, `show_journeys`) | — |
| **Day** | `Task` (`owner_user_id`, `time_block`, `plan_order`, indexes on `original_due_date`, `(owner_user_id, due_date, completed, skipped)`), `DailyReview` | `TimeBlock` (`owner_user_id`, `block_date`, `start_time`, `end_time`, `title`, `block_type`, optional `linked_task_id`), `Reminder` (`owner_user_id`, `title`, `remind_at`, `snoozed_until`, `recurrence_rule`, `status`, optional `linked_task_id`), `FocusSession` (`owner_user_id`, `task_id` nullable, `planned_minutes`, `actual_minutes`, `started_at`, `ended_at`, `status`) |
| **Health** | `Habit`, `HabitLog`, `Tracker` (`domain: 'health'\|'learning'\|'general'`), `TrackerLog` (composite index `(tracker_id, logged_date)`) | `RoutineTemplate` (`am\|pm`, `kind: skincare\|haircare\|supplement\|custom`, steps/dosage), `RoutineLog`, `WorkoutLog` (`activity_type`, `duration_minutes`, `exercises_json`, `logged_date`), `HealthCheckIn` (`checkin_date`, `energy`, `sleep_hours`, `mood`, `note`) |
| **Home & Money** | — | `MealPlanEntry` (`meal_date`, `slot`, `title`, `ingredients_json`), `GroceryItem` (`name`, `category`, `quantity`, `checked`, `week_start_date`), `FinancialTransaction` (`kind: expense\|income`, `amount`, `currency`, `category`, `tx_date`, `note`), `Budget` (`month_key`, `category`, `limit_amount`, `currency`), `FinancialGoal` (`title`, `target_amount`, `current_saved`, `currency`, `target_date`) |
| **Notes & AI** | `StickyNote` (unify `width=244`), `NoteChecklistItem` | `NotebookPage` (`title`, `content_md`, `tags_json`, `pinned`, `archived`), `VisionBoardItem` (`title`, `image_url`, `caption`, `linked_goal_id`), `AssistantMemory` (`key`, `value`, `owner_user_id`), `AssistantCaptureLog` (audit/undo) |
| **Growth** | `Goal`, `GoalMilestone`, `Journey`, `JourneyPausePeriod`, `JourneyCommitmentTemplate`, `JourneyDayPlan`, `JourneyDailyCommitment`, `JourneyExecutionLog` | — *(add FK indexes on `journeys.goal_id`, `journey_daily_commitments.template_id`)* |

---

## 7. Existing LifeOS Migration Strategy

| Existing Module / View | Decision | Rationale & Data Preservation |
|---|---|---|
| `JourneysView` & `Journey*` | **KEEP (Optional)** | Preserves all 6 Journey tables and user records intact; move behind `Growth → Sprints / Journeys` toggle in Settings. |
| `DashboardView` | **IMPROVE → `Today`** | Refocuses existing cards onto `Today`; preserves all task/habit/note data; fixes `getWeekDates` weekday bug. |
| `TodayView`, `UpcomingView`, `CompletedView` | **MERGE → `Today` & `Day`** | Preserves 100% of `tasks` rows; removes 3 redundant views and legacy `app_ui.css`. |
| `PlannerView` | **IMPROVE → `Day`** | Preserves `time_block` and `plan_order` columns; adds Month Calendar toggle and Focus History. |
| `SmartPlanWidget` & `SmartRecoveryModal` | **IMPROVE (Contextual)** | Preserves `planning_service` & recovery flow; surfaces contextually inside `Today` and `Day`. |
| `DailyReviewModal` | **IMPROVE** | Preserves `daily_reviews` rows (backfilled with `owner_user_id`); links past reviews into `Notes → Notebook`. |
| `HabitsView` & `HabitMicroStrip` | **KEEP & MOVE → `Health`** | Preserves `habits` & `habit_logs`; adds `owner_user_id` backfill and AM/PM routine grouping. |
| `TrackersView` & `TrackerContributionGrid` | **KEEP & SPLIT BY DOMAIN** | Preserves `trackers` & `tracker_logs`; tags existing trackers by `domain` so Health & Growth show relevant trackers without duplicating tables. |
| `GoalsView` & `MilestoneList` | **KEEP & MOVE → `Growth`** | Preserves `goals` & `goal_milestones` for personal & learning milestones; financial savings targets use dedicated `FinancialGoal` in `Home & Money`. |
| `NotesView` & `StickyPinboard` | **KEEP → `Notes`** | Preserves `sticky_notes` & `note_checklist_items`; pairs with new `Notebook` and `Vision Board` tabs. |
| `ProgressView` | **REMOVE (Top-level)** | No unique data stored (`analytics_service` computes from tasks/habits/goals); useful summaries move inline into `Today`, `Health`, `Growth`. |
| `SettingsView` | **REPLACE** | Replaces dead `localStorage` switches with backend-persisted preferences (`day_end_time`, `week_start`, `timezone`, optional module flags). |
| `LandingView` + `Hero03` | **KEEP** | Preserves approved marketing entry; remove unused `Hero3D`, `hero-19`, `hero-37`, and `three` deps during cleanup. |
| 20+ Dead Components & `app/schemas/setting.py` | **REMOVE** | Safe cleanup after confirming zero active imports. |

*Backfill Rule:* Before adding `NOT NULL` on `owner_user_id`, an Alembic migration assigns all pre-existing rows in the 11 legacy tables to the primary local `User` (creating one if none exists in single-user upgrade), then tightens constraints safely.

---

## 8. Pebble Planner Comparison

- **Similar Capabilities:** Daily schedule + tasks + reminders + focus timer on one Today screen; habits + custom trackers; sticky notes + notebook; calm warm-cream aesthetic.
- **Missing Capabilities LifeOS Will Build:** Focus Timer, dedicated Calendar, AM/PM Skincare & Supplements, Workouts, Weekly Meal Plan → Grocery List, Expenses/Income/Budgets/Financial Goals, Long-Form Notebook, Vision Board, and AI Capture Assistant with confirmation + memory controls.
- **Capabilities LifeOS Should Intentionally Avoid:** Anything requiring multi-user/family sharing, complex bank-sync (Plaid) integrations, or heavy SaaS billing/onboarding funnels.
- **Opportunities to Do Better:**
  - LifeOS already has **Sticky Pinboard → Task checklist conversion** and **Morning/Afternoon/Evening capacity-aware Smart Recovery**, which feel uniquely tactile and forgiving.
  - LifeOS's **12-month Contribution Heatmaps** and optional **Sprints / Journeys** give learners/builders deeper skill-growth tracking than general lifestyle planners.

---

## 9. Prioritized Implementation Roadmap

### Phase 1 — Platform Unification, Security & Design System (5 Testable Milestones)

#### Milestone 1.1 — API Foundation
- **Scope:** Unify all 10 `frontend/src/api/*.ts` modules onto one shared `apiClient` (`VITE_API_BASE_URL`, `Authorization: Bearer`, `401` retry, `AbortSignal`); add `AppLayout` auth bootstrap; sync `?tab=` URL routing; fix `CORSMiddleware` (`allow_origins` explicit list instead of `"*"` + `allow_credentials=True`).
- **Dependencies:** Existing `/api/v1/auth` endpoints.
- **Acceptance Criteria:** Zero hardcoded `localhost:8000` URLs outside `apiClient`; browser refresh preserves active tab; `401` triggers clean dev bootstrap or manual token prompt.
- **Regression Tests:** Frontend unit tests for `apiClient` auth header injection, `401` retry, `AbortSignal` cancellation, and URL tab sync.

#### Milestone 1.2 — Data Security
- **Scope:** Add `get_current_user` + `require_owned_resource()` ownership scoping across all 8 legacy routers (`tasks`, `planning`, `habits`, `goals`, `reviews`, `analytics`, `notes`, `trackers`) and new `/settings`; enforce `Journey.goal_id` owner check; implement account deactivation (`is_active=False`, `deactivated_at`) + explicit export/purge rules.
- **Dependencies:** Milestone 1.1 (`apiClient` sends Bearer tokens) + Milestone 1.3 (`owner_user_id` columns).
- **Acceptance Criteria:** Every non-auth endpoint returns `401` when unauthenticated and `404` on cross-user resource IDs; deleting a goal/note never deletes linked tasks.
- **Regression Tests:** Negative pytest integration tests for unauthenticated (`401`) and cross-user (`404`) access on every router, plus `ON DELETE RESTRICT` / `ON DELETE SET NULL` verification.

#### Milestone 1.3 — Database Hardening
- **Scope:** Non-destructive Alembic backfill migration (`owner_user_id` `ON DELETE RESTRICT` on `users.id`), composite uniques on `(owner_user_id, review_date)` and `(owner_user_id, key)`, missing FK/query indexes, schema validation (`Habit`, `Goal`, `TaskUpdate`, `planning.py`), `StickyNote` width alignment (`244`), and replacing brittle live-DB row-count test.
- **Dependencies:** Pre-migration timestamped backup + disposable DB copy test.
- **Acceptance Criteria:** `alembic upgrade head` / `downgrade` / `upgrade` passes on both fresh DB and disposable copy of `lifeos.db` with 100% row preservation, `0` null `owner_user_id` rows, and `0` `PRAGMA foreign_key_check` violations.
- **Regression Tests:** Alembic upgrade/downgrade tests on fresh + copied `lifeos.db`; Pydantic validation boundary tests.

#### Milestone 1.4 — Time & Reliability
- **Scope:** Replace all naive `date.today()` / `datetime.now()` in legacy services (`task_service`, `habit_service`, `planning`, `reviews`, `analytics_service`, `tracker_service`) with `time_authority.get_authoritative_today(current_user)` and UTC timestamps; eliminate full-table `Task` scans and N+1 queries (`daily_review_service`, `planning`, `analytics_service`, `goal_service`, `journey_service`); fix `getWeekDates` Monday alignment bug and `AppLayout` goal toast bug.
- **Dependencies:** Milestone 1.2 & 1.3.
- **Acceptance Criteria:** Changing user timezone updates `Today`, habit streaks, and review stats immediately; weekday habit strips align Mon–Sun accurately.
- **Regression Tests:** Timezone boundary pytests (23:55 vs 00:05 UTC/IST), query-count/eager-load checks, and frontend `getWeekDates` unit tests.

#### Milestone 1.5 — Creative Canvas Design System
- **Scope:** Consolidate `tokens.css`, `app_ui.css`, `creative_dashboard.css`, `lifeos_forms.css`, and `journeys.css` into one canonical Creative Canvas token system (`#FFFBE1`, `Instrument Serif`, `Inter Tight`); deduplicate `globals.css` Google Fonts `@import`s; add focus trap + return-focus to `LifeOSFormModal`; retire legacy `TodayView`/`UpcomingView`/`CompletedView`/`ProgressView` & dead 3D components/`three` deps; wire `SettingsView` to backend preferences.
- **Dependencies:** Milestones 1.1–1.4.
- **Acceptance Criteria:** `tsc --noEmit` (`0` errors), `oxlint` (`0` errors), `vite build` passes without `three` bundle bloat, `LifeOSFormModal` traps focus, and Settings preferences persist across reloads.
- **Regression Tests:** Frontend build, lint, modal focus/variant SSR tests, and responsive checks (`1440px`, `1024px`, `390px`).

### Phase 2 — Complete the DAY Pillar
- **Objective:** Make daily execution effortless.
- **Scope:** Refocus `Today` screen (`TodayView` + `Dashboard` unified), add **Focus Timer** (`FocusSession` backend + compact Today widget), add **Persistent Reminders**, add **Month Calendar** view in `Day`, and integrate `SmartRecovery` + `DailyReview` cleanly.
- **Acceptance Criteria:** User can plan a week, run a focus session tied to a task, snooze/complete a reminder, and recover missed tasks in one cohesive Day flow.

### Phase 3 — Expand the HEALTH Pillar
- **Objective:** Support daily physical care alongside habits.
- **Scope:** Unify `Habits` + `Health Trackers` under `/health`; add **AM/PM Routines & Supplements**, **Workout Logs**, and **Daily Wellness Check-ins**; surface today's habits & AM/PM routine quick-checks on `Today`.
- **Acceptance Criteria:** User can check off morning/evening routines, log a workout, and view 7-day habit micro-strips + tracker heatmaps under one Health workspace.

### Phase 4 — Build the HOME & MONEY Pillar
- **Objective:** Bring household planning and personal cashflow into LifeOS.
- **Scope:** Implement **Weekly Meal Planner → Grocery List** compilation, **Expenses & Income**, **Monthly Budgets** (timezone-authoritative month boundaries), and **Financial Goals** (`Goal` extension).
- **Acceptance Criteria:** Planning 3 meals compiles a categorized grocery list; logging an expense updates monthly budget remaining immediately.

### Phase 5 — Complete NOTES, GROWTH & Capture Assistant
- **Objective:** Complete long-form reflection, visual aspiration, learning growth, and low-friction capture.
- **Scope:** Add **Long-Form Notebook** & **Vision Board** to `Notes`; organize **Growth** (`Learning Trackers`, `Milestones`, optional `Journeys` toggle); implement **Capture Assistant (`⌘K`)** with structured parsing, mandatory user confirmation preview, and editable `AssistantMemory`.
- **Acceptance Criteria:** Natural-language input parses into editable draft items across Day/Health/Money/Notes, never saves without confirmation, and memory entries can be inspected/deleted.

---

## 10. Product Quality Review (Architectural Challenge)

Challenging our own blueprint honestly to prevent overbuilding:

1. **Overengineering Risk — `Journeys` vs. `Goals`:** Maintaining a 6-table `Journey*` engine *plus* `Goals` *plus* `Trackers` for one user is heavy. **Recommendation:** Keep `Journeys` strictly **opt-in** via Settings ("Enable Structured Prep Sprints") so 90% of users never see template/materialization/finalization terminology, while power users keep all existing Journey capabilities intact.
2. **Duplicate Functionality — `Health` vs. `Growth` Trackers:** Creating separate tracker tables for Health vs. Learning would duplicate heatmap/logging code. **Recommendation:** Keep **one** `Tracker` + `TrackerLog` backend model with a `domain` field (`health | learning | general`) so UI views stay clean without backend duplication.
3. **UX Friction — Capture Assistant Dependency:** Relying on an external paid LLM API for `⌘K` Quick Capture would break offline/local use or add latency. **Recommendation:** Build a fast **deterministic local parser first** (dates, amounts `$50`, `#tags`, `"buy X"`) with optional LLM enhancement if an API key is configured.
4. **Feature Bloat Risk — Overly Complex Workout & Meal Builders:** Building a full macro/calorie database or 500-exercise gym library would bloat LifeOS into MyFitnessPal. **Recommendation:** Keep **Workouts** to lightweight session logs + simple exercise lines, and **Meals** to meal names + plain ingredient tags for grocery compilation.
5. **Consistency Risk — Reminders vs. Tasks:** Rather than overloading `Task` with reminder snooze/recurrence fields, `Reminder` is modeled as a separate entity with an optional `linked_task_id` FK so persistent reminders and actionable tasks stay cleanly decoupled.

---

## Final Summary

1. **Final Recommended Navigation:**
   - **Desktop Sidebar:** `Today`, `Day`, `Health`, `Home & Money`, `Notes`, `Growth` + utility `Quick Capture (⌘K)` and `Settings`.
   - **Mobile Bottom Bar:** `Today`, `Day`, `Health`, `Money`, `Notes` + floating Quick Capture & `More`/drawer access to `Growth` / `Settings`.
2. **Final Module List:** `Today` · `Day (Planner + Calendar + Focus)` · `Health (Habits + Routines + Supplements + Workouts + Check-ins)` · `Home & Money (Meals + Groceries + Cashflow + Budgets + Financial Goals)` · `Notes (Sticky Pinboard + Notebook + Vision Board)` · `Growth (Trackers + Milestones + Optional Journeys)` · `Capture Assistant (Global)` · `Settings`.
3. **Key Architectural Decisions:** Single authenticated `apiClient`; `owner_user_id` + `time_authority` enforced across every table and endpoint; `Task.time_block` kept on `Task` while `Reminder` and `FinancialGoal` are separate dedicated models; unified `Tracker(domain)` across Health & Learning; one canonical Creative Canvas CSS token system; hidden-by-default `Journeys`; deterministic local `Capture Assistant`.
4. **Phase-wise Implementation Order:** Phase 1 (Platform Unification & Hardening) → Phase 2 (Day Pillar) → Phase 3 (Health Pillar) → Phase 4 (Home & Money Pillar) → Phase 5 (Notes, Growth & Capture Assistant).
5. **Approved Product-Owner Baseline:**
   - `Growth` is the 6th primary desktop navigation item; Mobile keeps 5 bottom tabs with `Growth` in `More`/drawer.
   - `Sprints / Journeys` hidden by default unless enabled in Settings or when the user creates/enables a journey.
   - `Capture Assistant` uses a deterministic local parser first (external LLM deferred).
   - Default currency is **INR (`₹`)** (configurable); Meal planning stays lightweight (meals + ingredient tags; no calorie/macro tracking).

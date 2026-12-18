# LifeOS — Complete Pre-Rebuild Audit

**Date:** 2026-12-15  
**Scope:** Read-only architectural, feature, database, UI/UX, code-quality, and Pebble-inspired gap audit prior to major rebuild.  
**Reference Product:** Pebble Planner (`https://pebbleplanner.app/` — evaluated from publicly accessible documentation/descriptions only).

---

## 1. Executive Summary

LifeOS is currently a **working, feature-rich personal productivity MVP** built on **FastAPI + SQLAlchemy 2.0 + Alembic (SQLite/PostgreSQL)** and **React 19 + TypeScript + Vite + Tailwind CSS v4**. Over eight iterative versions (`v0.1` through `v0.8`), the project has accumulated **19 database tables**, **10 API routers**, **12 frontend view tabs**, and **3,000+ lines of custom CSS per major module**.

However, **the codebase exhibits sharp architectural splits** that must be resolved before expanding into the four Pebble-inspired pillars (**Day, Health, Home & Money, Notes**):

1. **Two-tier Security & Time Architecture:** Only `/api/v1/auth` and `/api/v1/journeys` enforce Bearer-token authentication, user ownership isolation (`owner_user_id`), and IANA timezone-aware server dates (`time_authority.py`). The other **8 core routers** (`tasks`, `planning`, `habits`, `goals`, `reviews`, `analytics`, `notes`, `trackers`) are completely unauthenticated, lack `owner_user_id` columns, and rely on naive `date.today()` / `datetime.now()`.
2. **Split Frontend API Layer & State Management:** `src/api/auth.ts` and `src/api/journeys.ts` use `VITE_API_BASE_URL`, Bearer headers, `401` retry, and `AbortSignal`. All other 8 `src/api/*.ts` modules hardcode `http://localhost:8000/api/v1/...`, send no `Authorization` header, and lack cancellation.
3. **Conflicting Design Systems & Legacy Drift:** `src/styles/tokens.css` defines a Warm Paper palette (`#E9E4DC`, `#4B7458`), while `creative_dashboard.css` (3,447 lines), `lifeos_forms.css`, and `journeys.css` use hardcoded Soft Lavender/Pastel values (`#1F192E`, `#7C3AED`, `#F7F5FC`), and `TodayView`/`UpcomingView`/`CompletedView` still use legacy `app_ui.css` (3,833 lines).
4. **Significant Pebble Pillar Gaps:** While **Day** (tasks, planner, review, recovery) and **Notes** (sticky pinboard) have strong foundations, **Focus Timer**, **dedicated Calendar**, **Health** (workouts, skincare, supplements), **Home & Money** (meals, groceries, expenses, budgets, financial goals), **Vision Board**, and **AI Assistant** are completely missing.
5. **Bloat & Dead Code:** `frontend/package.json` bundles unused 3D libraries (`three`, `@react-three/fiber`, `@react-three/drei` only used in dead landing components), and over 20 unused dashboard/landing components remain in `src/components/`.

---

## 2. Existing Architecture

### 2.1 Backend Stack & Structure
- **Dependencies (`requirements.txt`):** `fastapi>=0.110.0`, `uvicorn>=0.28.0`, `sqlalchemy>=2.0.0`, `alembic>=1.13.0`, `pydantic>=2.6.0`, `psycopg2-binary>=2.9.9`, `pytest>=8.0.0`, `httpx>=0.27.0`, `python-dotenv>=1.0.0`. (No `pyproject.toml`.)
- **Entrypoint:** `app/main.py` (`create_app()`, `app`). Configures `CORSMiddleware` (`allow_origins=["*"]`, `allow_credentials=True`), mounts 10 routers under `/api/v1`, and calls `Base.metadata.create_all(bind=engine)` when `should_auto_create_tables()` is true.
- **Database & Configuration (`app/db/session.py`, `app/db/base.py`):**
  - Supports `APP_ENV` (`development`, `test`, `production`), `DATABASE_URL` (falls back to `sqlite:///./lifeos.db` in dev if `ALLOW_SQLITE_FALLBACK=true`), `AUTO_CREATE_TABLES`.
  - Enables `PRAGMA foreign_keys=ON` on SQLite connections via SQLAlchemy event listener.
  - Note: No `app/core/` directory exists; core concerns live in `app/db/`, `app/api/deps.py`, `app/services/auth_service.py`, and `app/services/time_authority.py`.
- **Authentication & Authorization (`app/api/deps.py`, `app/services/auth_service.py`, `app/cli/auth.py`):**
  - `los_` CSPRNG tokens stored as SHA-256 hashes in `user_auth_tokens`.
  - `POST /api/v1/auth/local-session` is mounted only when `APP_ENV=development` and `ALLOW_DEV_LOCAL_AUTH=true` and restricted to loopback IPs.
  - Production CLI (`python -m app.cli.auth`) supports `provision-user`, `issue-token`, `revoke-all-tokens`.
- **Time Authority (`app/services/time_authority.py`):** Validates IANA timezones via `zoneinfo.ZoneInfo`, derives `authoritative_today` from the authenticated user's stored timezone (defaulting to `LIFEOS_DEFAULT_TIMEZONE` or `UTC`). Currently consumed **only** by `auth` and `journeys`.
- **Migrations (`alembic/env.py`, `alembic/versions/`):** 8 linear revisions (`d6faf63c10f5` → `e4b08_v0_8_journey_reality_engine`), using `render_as_batch=True` for SQLite and `migration_ownership_markers` (`app/db/migration_helpers.py`) for safe downgrade on pre-existing tracker tables.
- **Backend Tests (`tests/`):** 16 pytest files using SQLite `:memory:` (`tests/conftest.py`), plus `tests/test_auth_and_time_authority.py` which also inspects the live `lifeos.db`.
  - **Safe Check Result (`pytest -q`):** **91 passed, 1 failed** (`test_real_lifeos_db_migrated_with_all_existing_records_preserved` failed because `sticky_notes` in `lifeos.db` has `1` row instead of expected `4`).

### 2.2 Frontend Stack & Structure
- **Dependencies (`frontend/package.json`):** `react` `^19.2.8`, `react-dom` `^19.2.8`, `typescript` `~6.0.2`, `vite` `^8.2.0`, `tailwindcss` `^4.3.5`, `@tailwindcss/postcss`, `lucide-react` `^1.33.0`, `motion` `^15.0.2`, `oxlint` `^1.75.0`, plus unused `@react-three/fiber`, `@react-three/drei`, `three`.
- **Routing (`src/App.tsx`, `src/types/task.ts`):** Custom state-based routing (`currentScreen: 'landing' | 'app'`, `activeTab: ActiveTab`). Reads `?tab=` and `?preview=design` on initial load, but **does not sync URL query params on tab switch**.
- **State Management (`src/components/dashboard/AppLayout.tsx`):** Centralized React state (`useState`) for core workspace entities (`tasks`, `habits`, `goals`, `notes`, `archivedNotes`, `analytics`, `reviewSummary`), while `HabitsView`, `GoalsView`, `TrackersView`, and `JourneysView` manage independent local fetch/loading/error states.
- **Frontend Tests (`frontend/tests/`):** 3 `node:test` suites using Vite SSR (`journeys.test.mjs`, `notebook_form.test.mjs`, `tracking_features.test.mjs`).
  - **Safe Check Results:** `tsc --noEmit`: **0 errors**; `oxlint`: **0 errors, 29 warnings**; `node --test`: **17/17 passed**.

---

## 3. Complete Feature Inventory

| Feature | Frontend Entry | Backend Router & Service | Database Tables |
|---|---|---|---|
| **Landing Page** | `LandingView.tsx`, `Hero03`, `LandingSectionPreviews.tsx` | None (static + navigation) | None |
| **Home Dashboard** | `DashboardView.tsx`, `AppLayout.tsx` | Multiple (`/tasks`, `/notes`, `/habits`, `/goals`, `/analytics`, `/reviews`) | `tasks`, `sticky_notes`, `habits`, `goals`, `daily_reviews` |
| **Tasks** | `TodayView.tsx`, `UpcomingView.tsx`, `CompletedView.tsx`, `TaskCard.tsx` | `tasks.py` → `task_service.py` | `tasks` |
| **Daily Planner** | `PlannerView.tsx`, `StickyPinboard.tsx` | `tasks.py`, `notes.py`, `planning.py` | `tasks`, `sticky_notes`, `note_checklist_items` |
| **Smart Reschedule** | `SmartPlanWidget.tsx`, `ApplyPlanModal.tsx`, `SmartRecoveryModal.tsx` | `planning.py` → `planning_service.py` | `tasks`, `settings` |
| **Notes & Pinboard** | `NotesView.tsx`, `StickyPinboard.tsx`, `AddNoteModal.tsx` | `notes.py` → `note_service.py` | `sticky_notes`, `note_checklist_items` |
| **Habits & Micro-Strip** | `HabitsView.tsx`, `HabitMicroStrip.tsx`, `AddHabitModal.tsx` | `habits.py` → `habit_service.py` | `habits`, `habit_logs` |
| **Trackers & Grid** | `TrackersView.tsx`, `TrackerContributionGrid.tsx`, `AddTrackerModal.tsx` | `trackers.py` → `tracker_service.py` | `trackers`, `tracker_logs` |
| **Goals & Milestones** | `GoalsView.tsx`, `MilestoneList.tsx`, `AddGoalModal.tsx` | `goals.py` → `goal_service.py` | `goals`, `goal_milestones`, `tasks` |
| **Journeys & Reality** | `JourneysView.tsx`, `src/components/journeys/*` | `journeys.py` → `journey_service.py`, `journey_scoring.py` | `journeys`, `journey_pause_periods`, `journey_commitment_templates`, `journey_day_plans`, `journey_daily_commitments`, `journey_execution_logs` |
| **Daily Review** | `DailyReviewModal.tsx` | `reviews.py` → `daily_review_service.py` | `daily_reviews`, `tasks` |
| **Progress / Analytics** | `ProgressView.tsx` | `analytics.py` → `analytics_service.py`, `reviews.py` | `tasks`, `habits`, `habit_logs`, `goals`, `daily_reviews` |
| **Settings** | `SettingsView.tsx` | `auth.py` (timezone only) | `users.timezone`, `settings` (unused by UI) |
| **Auth / Local Bootstrap** | `src/api/auth.ts`, `JourneysView.tsx` | `auth.py` → `auth_service.py`, `deps.py` | `users`, `user_auth_tokens` |

---

## 4. Feature-by-Feature Implementation Status

- **Dashboard (`DashboardView.tsx`):** **EXISTS AND WORKS.** Real 6-card overview (Today's Tasks, Notes Board, Habit Tracker 7-day strip, Upcoming Events, Top 2 Goals, Progress Overview). *Bug:* `getWeekDates(todayStr)` passes today instead of Monday, misaligning weekday dots.
- **Tasks (`TodayView.tsx`, `UpcomingView.tsx`, `CompletedView.tsx`):** **EXISTS AND WORKS**, but `today`/`upcoming`/`completed` are omitted from `CreativeSidebar`, lack auth/ownership, and use legacy `app_ui.css`.
- **Daily Planner (`PlannerView.tsx`):** **EXISTS AND WORKS.** Day/Week view, Morning/Afternoon/Evening blocks, drag-and-drop from backlog and `StickyPinboard` checklist items, overload warning (>360m or >6 tasks).
- **Calendar:** **MISSING.** Only `PlannerView` (week view) and `UpcomingView` (list) exist; no dedicated month/week calendar page or event model.
- **Focus Timer:** **MISSING.** Dashboard displays total estimated minutes as "Focus Time", but no Pomodoro/countdown/session timer exists.
- **Goals and Milestones (`GoalsView.tsx`):** **EXISTS AND WORKS.** CRUD, milestone toggle, task linking, progress calculation. *Copy bug:* `AppLayout.tsx:528` toast says `"New personal tracker created"` on goal creation.
- **Habits and Habit Logs (`HabitsView.tsx`, `HabitMicroStrip.tsx`):** **EXISTS AND WORKS.** Binary daily/weekly metadata, 7-day Micro-Strip, streak/30-day rate stats, archive/restore.
- **Trackers (`TrackersView.tsx`, `TrackerContributionGrid.tsx`):** **EXISTS AND WORKS.** Numeric/duration/count trackers, step increments, custom logs, 30–365 day contribution heatmap.
- **Notes and Pinboard (`NotesView.tsx`, `StickyPinboard.tsx`):** **EXISTS AND WORKS.** Freeform layout (`pos_x/y`, `width/height`, `z_index`, `rotation`), 6 colors, pin/archive/duplicate, checklist-to-task conversion.
- **Journeys (`JourneysView.tsx`):** **EXISTS AND WORKS.** Most mature architecture: auth-scoped, server-timezone-authoritative, immutable daily snapshots, Time Realization, pause/resume, atomic finalization, weekly intelligence, timeline.
- **Daily Review (`DailyReviewModal.tsx`):** **EXISTS AND WORKS.** Rating (1–5), structured prompts, planned/completed/rescheduled/skipped snapshot counts.
- **Analytics (`ProgressView.tsx`, `analytics_service.py`):** **EXISTS AND WORKS.** 7/30-day rates, priority breakdown, capacity vs workload, deterministic rule-based insights.
- **Smart Reschedule (`SmartPlanWidget.tsx`, `SmartRecoveryModal.tsx`, `planning_service.py`):** **EXISTS AND WORKS.** Capacity-based deterministic suggestion + transactional apply, plus end-of-day carry-over/skip recovery.
- **AI Assistant:** **MISSING.** No LLM/NLP parser, chat interface, or memory controls exist (`SmartPlanWidget` is deterministic rule logic).
- **Settings (`SettingsView.tsx`):** **PARTIALLY IMPLEMENTED (mostly UI-only).** `userName` (`localStorage`) and JSON workspace export work; `weekStart`, `defaultTab`, `themePref`, `accentPref`, `notifReview`, `notifHabits` are saved to `localStorage` and **never read anywhere**. Backend `settings` table (`day_end_time`) has **no API endpoint**, and `app/schemas/setting.py` is unused.
- **Resources:** **MISSING.** No bookmarks/links/files/resources feature exists.

---

## 5. Database Schema Inventory

19 SQLAlchemy models in `app/models/` + 1 migration helper table (`migration_ownership_markers`):

| Table | Key Columns | FKs / Unique / Check Constraints | Ownership (`user_id`)? |
|---|---|---|---|
| `users` | `id`, `username`, `display_name`, `timezone`, `is_active`, timestamps | `uq_users_username` (+ redundant `ix_users_username`) | Root user table |
| `user_auth_tokens` | `id`, `user_id`, `token_hash`, `label`, `expires_at`, `revoked_at`, `last_used_at` | FK `users.id` CASCADE; `uq_user_auth_tokens_hash` (+ redundant `ix_user_auth_tokens_token_hash`) | Yes (`user_id`) |
| `tasks` | `id`, `title`, `due_date`, `due_time`, `priority`, `completed`, `estimated_duration_minutes`, `rescheduled_from_date`, `rescheduled_count`, `goal_id`, `time_block`, `plan_order`, `skipped`, `original_due_date` | FK `goals.id` SET NULL; missing index on `original_due_date`, `rescheduled_from_date`, `(due_date, completed, skipped)` | **No** |
| `settings` | `id`, `key`, `value` | `key` unique; **disconnected from API/UI** | **No** |
| `habits` | `id`, `title`, `frequency_type`, `target_days_per_week`, `priority`, `archived` | Missing DB `CheckConstraint` on `frequency_type` & `priority` | **No** |
| `habit_logs` | `id`, `habit_id`, `completed_date` | FK `habits.id` CASCADE; `uq_habit_date (habit_id, completed_date)` | **No** |
| `goals` | `id`, `title`, `category`, `target_date`, `status` | Missing DB `CheckConstraint` on `status` | **No** |
| `goal_milestones` | `id`, `goal_id`, `title`, `completed`, `due_date`, `order_index` | FK `goals.id` CASCADE | **No** |
| `daily_reviews` | `id`, `review_date`, `productivity_rating`, structured reflection fields, snapshot counts | `review_date` unique (prevents multi-user!); `check_productivity_rating_range` (1–5) | **No** |
| `sticky_notes` | `id`, `title`, `content`, `color`, `pinned`, `archived`, `pos_x/y`, `width`, `height`, `z_index`, `rotation`, `planned_date`, `category` | Note: `StickyNote` defaults `width=244` while `note_service.create_note` defaults `width=264` | **No** |
| `note_checklist_items` | `id`, `note_id`, `text`, `checked`, `order_index`, `converted_task_id` | FK `sticky_notes.id` CASCADE; FK `tasks.id` SET NULL | **No** |
| `trackers` | `id`, `name`, `category`, `unit`, `target_value`, `step_value`, `icon`, `color`, `archived` | None | **No** |
| `tracker_logs` | `id`, `tracker_id`, `logged_date`, `value`, `note` | FK `trackers.id` CASCADE; missing composite index `(tracker_id, logged_date)` | **No** |
| `journeys` | `id`, `owner_user_id`, `title`, `category`, `status`, `start_date`, `target_end_date`, `target_active_days`, `auto_extend_on_pause`, `goal_id` | FK `users.id` CASCADE, FK `goals.id` SET NULL (missing index on `goal_id`); `ck_journeys_status`, `ck_journeys_target_active_days`, `ix_journeys_owner_status` | **Yes** |
| `journey_pause_periods` | `id`, `journey_id`, `paused_on_date`, `resumed_on_date`, `reason` | FK `journeys.id` CASCADE; `ck_jpp_resume_after_pause`, `ix_journey_pause_periods_journey_date` | Via `journey` |
| `journey_commitment_templates` | `id`, `journey_id`, `title`, `metric_type`, `target_value`, `planned_duration_minutes`, `recurrence_days`, `active`, `effective_from_date`, `retired_on_date` | FK `journeys.id` CASCADE; 5 check constraints, `ix_jct_journey_active` | Via `journey` |
| `journey_day_plans` | `id`, `journey_id`, `plan_date`, `active_day_number`, `status`, `biggest_win`, `quick_note` | FK `journeys.id` CASCADE; `uq_journey_day_plans_journey_date` (+ redundant `ix_jdp_journey_date`) | Via `journey` |
| `journey_daily_commitments` | `id`, `day_plan_id`, `journey_id`, `plan_date`, `template_id`, snapshot fields, `is_rescheduled_out`, `rescheduled_to_date`, `rescheduled_from_commitment_id` | FKs `day_plans`, `journeys`, `templates` (missing index on `template_id`), self-FK | Via `journey` |
| `journey_execution_logs` | `id`, `daily_commitment_id`, `outcome`, `actual_value`, `actual_duration_minutes`, `executed_time_block`, `blocker_tag`, `note` | FK `journey_daily_commitments.id` CASCADE; `uq_journey_exec_logs_commitment` | Via `journey` |

### New Models Likely Required for Target Product
- **DAY:** `FocusSession` (Pomodoro/focus timer history linked optionally to task/journey commitment), `Reminder` (or `is_persistent_reminder` / dedicated table).
- **HEALTH:** `WorkoutLog` / `WorkoutExercise`, `RoutineTemplate` & `RoutineLog` (skincare/haircare/supplements AM/PM), `HealthCheckIn` (energy/sleep/mood/water if separated from generic trackers).
- **HOME & MONEY:** `MealPlanEntry` (day/meal_slot/recipe/ingredients), `GroceryItem`, `FinancialTransaction` (expense/income, category, date), `Budget` (monthly/category limit), `FinancialGoal` (or `Goal` extension).
- **NOTES:** `NotebookPage` / `JournalEntry` (long-form notebook distinct from sticky pinboard), `VisionBoardItem` (image/quote/goal pinboard), `AssistantMessage` / `AssistantMemory` (with explicit confirmation & memory controls).

*Migration Note:* Adding `owner_user_id` to the 11 legacy unowned tables (`tasks`, `habits`, `goals`, `daily_reviews`, `sticky_notes`, `trackers`, `settings`, etc.) requires a non-destructive backfill migration assigning existing rows to the primary local user and replacing single-column unique constraints like `daily_reviews.review_date` and `settings.key` with composite `(owner_user_id, review_date)` / `(owner_user_id, key)`.

---

## 6. UI/UX Audit

- **Design Token Fragmentation:** `tokens.css` defines Warm Paper (`#E9E4DC`, `#4B7458`), whereas `creative_dashboard.css` (3,447 lines), `lifeos_forms.css` (998 lines), and `journeys.css` (1,518 lines) hardcode Soft Lavender (`#1F192E`, `#7C3AED`, `#F7F5FC`), and `app_ui.css` (3,833 lines) powers legacy views (`TodayView`, `UpcomingView`, `CompletedView`).
- **Typography:** `globals.css:1-4` fires 4 redundant Google Fonts `@import` chains loading ~20+ fonts (with `Instrument Serif` loaded 4× and `Inter Tight` 3×), duplicating `index.html`.
- **Navigation & Mobile Usability:**
  - `CreativeSidebar.tsx` exposes 9 routes (`dashboard`, `planner`, `journeys`, `notes`, `habits`, `trackers`, `goals`, `progress`, `settings`), hiding `today`, `upcoming`, `completed`.
  - `MobileNav.tsx` exposes only 5 items and **mislabeled** `dashboard` as `"Today"` and `goals` as `"Trackers"`, leaving `journeys`, `trackers`, `progress`, and `settings` unreachable from mobile bottom nav.
- **Reusable Components:** `LifeOSFormModal` (`src/components/forms/LifeOSFormModal.tsx` with `notebook` variant), `HabitMicroStrip`, `TrackerContributionGrid`, `StickyPinboard`, and `AppLayout` shell are solid foundations.
- **Accessibility Gaps:** `LifeOSFormModal` implements `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, and Escape close, but **lacks focus trapping and initial/return focus restoration**.
- **Target Alignment:** The landing page (`LandingView.tsx`) already embodies the warm cream (`#FFFBE1`), editorial serif (`Instrument Serif`), muted orange (`#B55828`), and soft lavender card aesthetic requested for the rebuild; the inner workspace (`creative_dashboard.css`) skews heavier toward `#7C3AED` purple and `Plus Jakarta Sans` rather than warm cream + editorial serif.

---

## 7. Code Quality and Reliability Findings

- **TypeScript / Lint:** `tsc --noEmit` passes with `0` errors; `oxlint` passes with `0` errors and `29` warnings (primarily `react/set-state-in-effect` inside modals and `react-hooks/exhaustive-deps` in `SmartPlanWidget.tsx`).
- **CORS Misconfiguration:** `app/main.py` sets `allow_origins=["*"]` with `allow_credentials=True`.
- **N+1 & Full-Table Scans:**
  - `daily_review_service.get_detailed_daily_task_stats()` and `planning.py` load **all** `Task` rows (`select(Task)`) into Python memory.
  - `analytics_service.compute_analytics_summary()` runs 4 separate `Task` queries plus N+1 `habit.logs` lazy loads.
  - `goal_service.list_goals()` triggers N+1 lazy loads for `milestones` and `tasks`.
  - `journey_service.list_journeys()` queries `JourneyDayPlan` per journey in a loop.
- **Validation & Consistency Bugs:**
  - `Habit` (`frequency_type`, `priority`) and `Goal` (`status`) schemas accept arbitrary strings.
  - `TaskUpdate.rescheduled_count` lacks `ge=0`.
  - `planning.py` query params (`target_end_time`, `current_time`, `current_date`) can raise unhandled `ValueError` (HTTP 500) on malformed input.
  - `getWeekDates(todayStr)` weekday-alignment bug in `DashboardView.tsx:134`, `PlannerView.tsx:175`, `ProgressView.tsx:68`.
  - `AppLayout.tsx:528` shows wrong toast text on goal creation.
  - Brittle live-DB test `test_real_lifeos_db_migrated_with_all_existing_records_preserved` fails whenever local `lifeos.db` row counts change during normal usage.

---

## 8. Pebble-Inspired Feature Gap Analysis

*Note: Pebble Planner capabilities below are verified from publicly accessible product pages (`pebbleplanner.app`), not private/paid app screens.*

| Target Capability | Existing LifeOS Implementation | Gap | Recommendation |
|---|---|---|---|
| **DAY: Daily Planner** | `PlannerView.tsx`, `tasks.py`, `time_block` + `plan_order` | Lacks unified auth/timezone; week strip weekday-alignment bug | **IMPROVE** |
| **DAY: Tasks** | `TodayView`, `UpcomingView`, `CompletedView`, `Task` model | Missing from sidebar/mobile nav; unauthenticated; legacy `app_ui.css` | **IMPROVE / MERGE** |
| **DAY: Time Blocking & Scheduling** | Morning/Afternoon/Evening blocks + drag-and-drop + `SmartPlanWidget` | No hourly calendar grid; `planning.py` full-table scan | **IMPROVE** |
| **DAY: Persistent Reminders** | Dashboard "Upcoming Events" card shows upcoming dated tasks | No dedicated persistent reminder entity or snooze/nag behavior | **IMPROVE / EXTEND** |
| **DAY: Focus Timer** | Dashboard only sums estimated minutes as "Focus Time" | No interactive Pomodoro/countdown timer or session log | **MISSING → BUILD** |
| **DAY: Daily Planning & Review** | `DailyReviewModal.tsx`, `SmartRecoveryModal.tsx`, `reviews.py` | Unauthenticated; `review_date` unique constraint blocks multi-user | **IMPROVE** |
| **DAY: Dedicated Calendar** | `PlannerView` week mode & `UpcomingView` list only | No month/week calendar view | **MISSING → BUILD** |
| **HEALTH: Habit Tracking** | `HabitsView.tsx`, `HabitMicroStrip.tsx`, `Habit` + `HabitLog` | Unauthenticated; naive `date.today()`; no AM/PM grouping | **KEEP & IMPROVE** |
| **HEALTH: Custom Trackers** | `TrackersView.tsx`, `TrackerContributionGrid.tsx`, `Tracker` | Unauthenticated; missing `(tracker_id, logged_date)` index | **KEEP & IMPROVE** |
| **HEALTH: Workout Tracking** | Generic `Trackers` only | No workout sets/reps/duration/exercise templates | **MISSING → BUILD** |
| **HEALTH: Skincare & Routines** | Generic `Habits` only | No AM/PM step-by-step skincare/haircare routine checklist | **MISSING → BUILD** |
| **HEALTH: Supplements** | Generic `Habits` / `Trackers` only | No dosage, timing, or supplement stack tracking | **MISSING → BUILD** |
| **HEALTH: Daily Check-ins** | `DailyReviewModal` (evening productivity rating only) | No morning/health wellness check-in (sleep, energy, mood) | **MISSING → BUILD** |
| **HOME & MONEY: Meal Planning** | None | Entire domain missing | **MISSING → BUILD** |
| **HOME & MONEY: Grocery Lists** | None (only generic `StickyNote` checklists) | No meal-to-grocery auto-compilation or pantry/aisle list | **MISSING → BUILD** |
| **HOME & MONEY: Expense Tracking** | None | Entire domain missing | **MISSING → BUILD** |
| **HOME & MONEY: Income & Budgets** | None | Entire domain missing | **MISSING → BUILD** |
| **HOME & MONEY: Financial Goals** | Generic `Goal` (`category` string) | No currency/target_amount/saved_amount tracking | **MISSING → BUILD** |
| **NOTES: Personal Notebook** | `StickyPinboard` / `NotesView` (canvas sticky notes) | No long-form rich notebook/pages for writing & reflection | **IMPROVE / ADD NOTEBOOK** |
| **NOTES: Ideas & Thoughts** | `StickyNote` + `NoteChecklistItem` + convert-to-task | Unauthenticated; `width` default mismatch (`244` vs `264`) | **KEEP & IMPROVE** |
| **NOTES: Vision Board** | None | No visual image/quote/aspiration board | **MISSING → BUILD** |
| **NOTES: AI Assistant (Arfee-style)** | None (`SmartPlanWidget` is deterministic rules) | No natural-language capture, confirmation flow, or editable memory | **MISSING → BUILD** |
| **Cross-Cutting: Journeys** | `JourneysView.tsx`, `Journey*` models/services | Strongest subsystem; needs unified design tokens & optional health/goal links | **KEEP** |
| **Cross-Cutting: Settings** | `SettingsView.tsx` (writes unused `localStorage` keys) | `settings` table unused by API; preferences have no effect | **REPLACE / WIRE** |

---

## 9. KEEP / IMPROVE / MERGE / REPLACE / REMOVE Recommendations

- **KEEP:**
  - `Journeys` subsystem (`app/models/journey.py`, `app/services/journey_*.py`, `JourneysView.tsx`) as the architectural gold standard for auth, timezone authority, and atomic state transitions.
  - `auth_service.py`, `time_authority.py`, `app/cli/auth.py`, `LifeOSFormModal` (`notebook` variant), `HabitMicroStrip`, `TrackerContributionGrid`, `LandingView` + `Hero03`.
- **IMPROVE:**
  - `tasks`, `habits`, `goals`, `notes`, `trackers`, `reviews`, `planning`, `analytics` — add `owner_user_id`, Bearer auth, `time_authority`, N+1/full-scan query fixes, and schema validation.
  - `src/api/*.ts` — unify all 10 API clients onto one shared `apiClient` (`VITE_API_BASE_URL`, Bearer token, `401` refresh, `AbortSignal`).
  - `DashboardView.tsx`, `PlannerView.tsx`, `ProgressView.tsx` — fix `getWeekDates` Monday alignment bug; add focus trap to `LifeOSFormModal`.
  - `SettingsView.tsx` — wire preferences to backend `User`/settings API and apply them across the app.
- **MERGE:**
  - Merge `TodayView`, `UpcomingView`, and `CompletedView` into a unified **Day → Tasks** view (or remove `app_ui.css` legacy styling and adopt unified Creative Canvas tokens).
  - Unify `CreativeSidebar` and `MobileNav` navigation labels and route coverage, and sync `?tab=` (or React Router) with browser history.
- **REPLACE:**
  - Replace the 4 fragmented CSS systems (`tokens.css`, `app_ui.css`, `creative_dashboard.css`, `lifeos_forms.css`, `journeys.css`) with **one canonical Warm Cream + Editorial Serif + Pastel Creative Canvas token sheet** matching the approved Landing aesthetic.
  - Replace duplicate Google Fonts `@import`s in `globals.css` with clean font loading.
- **REMOVE:**
  - Unused 3D dependencies (`three`, `@react-three/fiber`, `@react-three/drei`) if `Hero3D.tsx` and `hero-19` are retired.
  - 20+ dead components (`LandingPage.tsx`, `Hero3D.tsx`, `originkit/hero-19*`, `originkit/hero-37*`, `originkit/venom-button.tsx`, unused dashboard cards like `Sidebar.tsx`, `Topbar.tsx`, `PebbleProgressIllustration.tsx`, etc.).
  - Unused backend `app/schemas/setting.py`, `daily_review_service.get_actual_daily_task_stats()`, and unused imports in `analytics_service.py`.

---

## 10. Proposed Future LifeOS Architecture

Organize both navigation and backend domains around the four Pebble-inspired pillars plus a shared Core platform:

```
LifeOS Platform Core
├── Auth & User Ownership (Bearer + optional HttpOnly cookie, owner_user_id on ALL tables)
├── Time Authority (IANA user timezone for ALL date-based queries & logs)
├── Unified API Client & Router (React Router or URL-synced routes + single fetch wrapper)
└── Canonical Design System (Warm Cream #FFFBE1/#FAF5EC, Editorial Serif + Sans, Pastel Accents)

4 Product Pillars
├── 1. DAY        -> Today Overview, Tasks, Daily Planner (Time Blocks), Calendar, Focus Timer, Daily Review & Smart Recovery
├── 2. HEALTH     -> Habits (7-day strips), Custom Trackers (Heatmaps), Workouts, Skincare & Routines, Supplements, Wellness Check-ins
├── 3. HOME & $   -> Weekly Meal Planner, Auto-Compiled Grocery List, Expenses & Income, Monthly Budgets, Financial Goals
└── 4. NOTES      -> Sticky Pinboard (Quick Ideas), Long-Form Notebook, Vision Board, AI Capture Assistant (with Confirmation & Memory)
```
*(Existing **Journeys** can sit cleanly inside **DAY / Long-Term Execution** or as a dedicated milestone layer linking across pillars.)*

---

## 11. Dependency and Implementation Risks

1. **Unauthenticated Legacy Endpoints & Missing `owner_user_id`:** Migrating 11 existing tables to user-owned schemas without breaking existing `lifeos.db` data requires careful Alembic batch migrations and composite unique constraint updates (`daily_reviews`, `settings`).
2. **Timezone Mismatch Across Modules:** Mixing `time_authority` (in Journeys) with naive `date.today()` (in Tasks/Habits/Reviews/Trackers) causes day-boundary bugs around midnight.
3. **Frontend API Client Split:** 8 of 10 API modules bypass auth headers and `VITE_API_BASE_URL`, meaning any deployment outside `localhost:8000` or behind auth fails immediately.
4. **CSS & Token Debt (~10,000+ lines across 5 CSS files):** Building new Health / Home & Money / Notes screens on top of conflicting `tokens.css`, `app_ui.css`, and `creative_dashboard.css` will multiply visual inconsistencies.
5. **AI Assistant Safety & Cost Risk:** Introducing natural-language capture into tasks, habits, and money requires strict confirmation gates, schema validation, rate limiting, and inspectable memory—never silent mutations.

---

## 12. Prioritized Rebuild Roadmap

1. **Milestone 1 — Platform Unification & Hardening (Foundation):**
   - Unify `src/api/` onto one authenticated `apiClient`, add `AppLayout` auth bootstrap + `?tab=` URL sync, fix `getWeekDates` & toast bugs, clean up dead code/deps, and consolidate CSS tokens into Warm Cream + Editorial Serif.
   - Add `owner_user_id`, Bearer auth, `time_authority`, and N+1 query/index fixes across all existing backend routers & tables via a non-destructive Alembic migration.
2. **Milestone 2 — Complete the DAY Pillar:**
   - Add **Focus Timer** (Pomodoro + session log), dedicated **Calendar** (month/week view), persistent **Reminders**, and unify `Today`/`Upcoming`/`Completed`/`Planner`/`Daily Review` under the canonical design system.
3. **Milestone 3 — Expand the HEALTH Pillar:**
   - Group Habits + Trackers + new **AM/PM Skincare & Supplement Routines**, **Workout Logs**, and **Daily Health Check-ins** under one cohesive Health workspace.
4. **Milestone 4 — Build the HOME & MONEY Pillar:**
   - Implement **Meal Planner → Grocery List** compilation, **Expense & Income Tracking**, **Budgets**, and **Financial Goals**.
5. **Milestone 5 — Complete the NOTES Pillar & AI Capture Assistant:**
   - Add **Long-Form Notebook** and **Vision Board** alongside Sticky Pinboard, then layer in the **Natural-Language Capture Assistant** with confirmation previews and transparent memory controls.

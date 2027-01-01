# Product Requirements Document (PRD) — Study Hub

**Version:** 3.1  
**Status:** Active (Production-ready)  
**Platform:** Responsive Web App & iOS-ready Web App (Add to Home Screen)

---

## 1. Overview

**Study Hub** is a personal learning management and academic tracking web application built for university students. It brings courses, topic roadmaps, lecture notes, learning resources, task deadlines, academic calendar events, a focus timer, study analytics, and a 30-day English learning plan into one private workspace backed by Supabase.

### Goals
- Provide a calm, uncluttered study desk that works smoothly on both **laptop** and **iPhone**.
- Keep personal academic data isolated per account using Supabase Auth and Row Level Security (RLS).
- Support real-time cross-device sync and offline awareness.
- Help build daily English habits through an interactive **EN / ID** language switcher and a 30-day English plan.

---

## 2. Target User

- University student (default template: Informatics Semester 4, 8 courses / 21 credits, editable to match any schedule) who wants a single place to track coursework, deadlines, study hours, and daily English practice.

---

## 3. Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, `lucide-react`
- **Backend / Database:** Supabase (PostgreSQL, Auth, Realtime, PostgREST)
- **Typography:** `DM Sans` with fluid responsive scaling (`clamp(15px, 0.28vw + 14px, 18px)`) and `tabular-nums` for numbers/timers
- **Theme:** Light mode (`#F6F7F9` / `#FFFFFF` / `#2B5B84`) and Soft Dimmed Slate Dark mode (`#1E242D` / `#272E3A` / `#7CB4E8`)

---

## 4. Core Features

### 4.1 Authentication & Account Isolation
- Sign in, Sign up (with email verification support), Forgot password, and Password recovery flow.
- Protected routes prevent unauthenticated access to workspace data.
- Every table uses RLS scoped strictly to the signed-in owner (`to authenticated`, `(select auth.uid()) = user_id`).

### 4.2 Dashboard (Home)
- Time-aware greeting, formatted local date, and urgent deadline summary.
- Semester progress card showing overall understood topics percentage, next suggested topic, and quick action button.
- Quick-access shortcuts for Tasks, Timer, Calendar, English, and Progress.
- Upcoming tasks list and course progress overview with real-time updates.

### 4.3 Courses & Course Detail
- Full CRUD for courses (unique code per user, name, credits, display order).
- One-click idempotent starter seed: loads 8 Informatics Semester 4 courses (21 credits) with initial Fundamental and Core topics.
- Course Detail page with 3 tabs:
  - **Topics (Roadmap):** Fundamental and Core sections with quick status updates (`Not started`, `In progress`, `Understood`, `Needs review`) and priority badges.
  - **Notes & Links:** Debounced auto-saving course note (800 ms) plus full CRUD for learning resources (YouTube, Article, Documentation, E-book, Module, Other) with HTTP/HTTPS URL validation.
  - **Overview:** Summary metrics and total study duration logged for the course.
- **Progress rule:** Only topics marked `Understood` count toward completion percentage.

### 4.4 Tasks
- Full CRUD for tasks with optional course link, category, priority, status, notes, and deadline.
- Filter tabs (`All`, `To do`, `In progress`, `Completed`, `Overdue`) plus search, course, priority, and category filters.
- Optimistic status toggling with rollback on error.
- Deadlines sync automatically to the Calendar via `linked_task_id` without duplicates.

### 4.5 Academic Calendar
- Monthly and Weekly views with a selected-day agenda panel.
- Full CRUD for standalone calendar events (title, notes, date, category, optional start/end time).
- Linked task deadlines appear automatically and redirect to Tasks for editing.

### 4.6 Study Timer (Tracker)
- Presets (25, 45, 60 min) and custom duration (1–360 min).
- Timestamp-based clock stays accurate across inactive tabs and locked mobile screens.
- Optional course, topic, and study goal before starting.
- Canceled sessions are discarded; finished sessions (≥ 5 s) prompt for notes before saving to history.
- Session history list with delete support.

### 4.7 30-Day English Plan
- Structured 4-week daily practice plan (Listening & Basic Vocabulary, Reading & Pronunciation, Writing Simple Sentences, Speaking & Practice).
- Each day includes activity instructions, YouTube search shortcut, status, understanding level, date, duration, and vocabulary notes.
- Real-time summary progress bar and completed day/minute counter updated immediately upon save.

### 4.8 Progress & Analytics
- Overall topic completion, total study time, total sessions, average session length, and today's progress against daily study goal.
- 7-day study activity bar chart.
- Per-course breakdown showing understood ratio and total logged study time.

### 4.9 Settings & Data Management
- Profile editing (full name, semester, academic year).
- Language switcher (`English` / `Bahasa Indonesia`) persisted in `localStorage` (`study-hub-lang`).
- Learning preferences (daily study goal, default timer duration) and Light/Dark theme toggle (synced to `<meta name="theme-color">`).
- **JSON Backup & Restore (schema v3.0):** Exports 9 core academic tables (`profiles`, `settings`, `courses`, `topics`, `notes`, `resources`, `tasks`, `calendar_events`, `study_sessions`), validates uploaded JSON with preview before importing, and avoids wiping existing data prematurely.
- **Reset Data:** Requires typing `RESET` to confirm before clearing academic data (account login stays active).

### 4.10 Study Prayers
- **Prayer before studying:** Shown calmly once per browser session when opening the workspace (`sessionStorage`), with RTL Arabic (`Noto Naskh Arabic`), Latin transliteration, and EN/ID meaning.
- **Prayer after studying:** Shown automatically after saving a finished Study Timer session and anytime via the **Finish studying / Selesai belajar** button in the sidebar and mobile menu (with an option to sign out right after).

---

## 5. UX, Accessibility & iOS Readiness

- **Bilingual UI (EN / ID):** Instant switching across navigation, labels, badges, dates, forms, notifications, and 30-day English plan instructions via `LanguageContext` + `src/lib/i18n.js`.
- **iPhone Web App Support:**
  - `viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`, and `public/manifest.webmanifest`.
  - Safe-area padding (`env(safe-area-inset-top)` / `env(safe-area-inset-bottom)`) on header, bottom tab bar, drawer, modals, and toasts.
  - `100dvh` layout height to avoid Safari address bar jumps.
  - `16px` input font size on mobile to prevent iOS Safari auto-zoom.
  - Balanced 5-tab mobile bottom navigation (`Home`, `Tasks`, `Timer`, `Courses`, `More`).
- **Accessibility:** Semantic headings, keyboard-accessible modals (`Escape` to close), visible `:focus-visible` outlines, and `prefers-reduced-motion` support.

---

## 6. Database Schema (Supabase / PostgreSQL)

All tables live in `public` with RLS enabled:

| Table | Purpose | Key Notes |
| --- | --- | --- |
| `profiles` | User profile metadata | PK `id` → `auth.users(id)` |
| `courses` | Student courses | Unique `(user_id, code)` |
| `topics` | Course roadmap topics | `level` (`fundamental`, `core`), `status`, `priority` |
| `notes` | One rich text note per course | Auto-saved via upsert on `(user_id, course_id)` |
| `resources` | Course study links | URL validated as `http://` or `https://` |
| `tasks` | Academic tasks & deadlines | Syncs to `calendar_events` via `linked_task_id` |
| `calendar_events` | Schedules & synced deadlines | Unique nullable `linked_task_id` |
| `study_sessions` | Completed timer logs | `duration_seconds > 0` |
| `settings` | Daily target, timer, theme | Unique `user_id` |
| `english_progress` | 30-day English tracker | PK `(user_id, day)`, `day` 1–30, `minutes` 0–600, `updated_at` trigger |

---

## 7. Known Limitations & Future Ideas

- `english_progress` is not yet included in JSON Export/Import/Reset in Settings.
- Adding a PNG `public/apple-touch-icon.png` (180×180) and referencing it in `index.html` will give a sharper iPhone Home Screen icon (iOS ignores SVG for `apple-touch-icon`).
- Offline writes are blocked until connectivity returns; full offline queue/sync can be explored in a future iteration.
- Pre-existing Supabase security advisor notices (`public.rls_auto_enable()` exposure and Auth leaked password protection) remain tracked separately.

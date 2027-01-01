-- ============================================================================
-- STUDY HUB V3 — INITIAL DATABASE SCHEMA, TRIGGERS, RLS & REALTIME
-- Migration: 20261223000001_study_hub_v3_init.sql
-- Target: Supabase PostgreSQL 17+
-- ============================================================================

-- Dedicated non-exposed schema for internal privileged trigger functions
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. UTILITY TRIGGER FUNCTION: auto-update updated_at
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- 2.1 profiles (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  semester integer not null default 4 check (semester between 1 and 14),
  academic_year text not null default '2026/2027',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.2 courses (8 courses totaling 21 SKS)
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code text not null,
  name text not null,
  credits integer not null check (credits between 1 and 10),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint courses_user_code_unique unique (user_id, code)
);

-- 2.3 topics (Learning Roadmap: fundamental & core)
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  description text not null default '',
  level text not null check (level in ('fundamental', 'core')),
  priority text not null default 'important' check (priority in ('fundamental', 'important', 'advanced')),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'understood', 'needs_review')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topics_course_level_title_unique unique (course_id, level, title)
);

-- 2.4 notes (1 auto-saved note per course per user)
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  content text not null default '',
  updated_at timestamptz not null default now(),
  constraint notes_user_course_unique unique (user_id, course_id)
);

-- 2.5 resources (learning links per course)
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  url text not null check (url ~* '^https?://'),
  category text not null default 'other' check (category in ('youtube', 'article', 'documentation', 'ebook', 'module', 'other')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.6 tasks (academic tasks & deadlines)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  title text not null,
  description text not null default '',
  category text not null default 'assignment' check (category in ('assignment', 'project', 'quiz', 'midterm_exam', 'final_exam', 'presentation', 'other')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'completed')),
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2.7 calendar_events (manual events + synced task deadlines)
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'other' check (category in ('assignment_deadline', 'project_deadline', 'quiz', 'uts', 'uas', 'presentation', 'study_schedule', 'other')),
  event_date date not null,
  start_time time,
  end_time time,
  linked_task_id uuid references public.tasks (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_linked_task_unique unique (linked_task_id),
  constraint calendar_events_time_range_check check (end_time is null or start_time is null or end_time >= start_time)
);

-- 2.8 study_sessions (completed study timer sessions)
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  topic_id uuid references public.topics (id) on delete set null,
  duration_seconds integer not null check (duration_seconds > 0),
  started_at timestamptz not null,
  finished_at timestamptz not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint study_sessions_time_range_check check (finished_at >= started_at)
);

-- 2.9 settings (1 settings row per user)
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  daily_study_target integer not null default 120 check (daily_study_target between 15 and 720),
  default_timer integer not null default 25 check (default_timer between 5 and 180),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES
-- ----------------------------------------------------------------------------
create index if not exists courses_user_sort_idx on public.courses (user_id, sort_order);

create index if not exists topics_user_id_idx on public.topics (user_id);
create index if not exists topics_course_level_sort_idx on public.topics (course_id, level, sort_order);
create index if not exists topics_user_status_idx on public.topics (user_id, status);

create index if not exists notes_course_id_idx on public.notes (course_id);

create index if not exists resources_user_id_idx on public.resources (user_id);
create index if not exists resources_course_id_idx on public.resources (course_id);

create index if not exists tasks_user_deadline_idx on public.tasks (user_id, deadline);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status);
create index if not exists tasks_course_id_idx on public.tasks (course_id);

create index if not exists calendar_events_user_date_idx on public.calendar_events (user_id, event_date);

create index if not exists study_sessions_user_started_idx on public.study_sessions (user_id, started_at desc);
create index if not exists study_sessions_course_id_idx on public.study_sessions (course_id);
create index if not exists study_sessions_topic_id_idx on public.study_sessions (topic_id);

-- ----------------------------------------------------------------------------
-- 4. TRIGGERS
-- ----------------------------------------------------------------------------

-- updated_at triggers
drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_courses_updated_at on public.courses;
create trigger set_courses_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

drop trigger if exists set_topics_updated_at on public.topics;
create trigger set_topics_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

drop trigger if exists set_notes_updated_at on public.notes;
create trigger set_notes_updated_at
  before update on public.notes
  for each row execute function public.set_updated_at();

drop trigger if exists set_resources_updated_at on public.resources;
create trigger set_resources_updated_at
  before update on public.resources
  for each row execute function public.set_updated_at();

drop trigger if exists set_tasks_updated_at on public.tasks;
create trigger set_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

drop trigger if exists set_calendar_events_updated_at on public.calendar_events;
create trigger set_calendar_events_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

drop trigger if exists set_settings_updated_at on public.settings;
create trigger set_settings_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

-- Task deadline -> Calendar Event sync (prevents duplicate deadline events)
create or replace function public.sync_task_calendar_event()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_event_category text;
begin
  if new.deadline is null then
    delete from public.calendar_events
    where linked_task_id = new.id
      and user_id = new.user_id;
    return new;
  end if;

  v_event_category := case new.category
    when 'assignment' then 'assignment_deadline'
    when 'project' then 'project_deadline'
    when 'quiz' then 'quiz'
    when 'midterm_exam' then 'uts'
    when 'final_exam' then 'uas'
    when 'presentation' then 'presentation'
    else 'other'
  end;

  insert into public.calendar_events (
    user_id,
    title,
    description,
    category,
    event_date,
    linked_task_id
  )
  values (
    new.user_id,
    new.title,
    new.description,
    v_event_category,
    new.deadline,
    new.id
  )
  on conflict (linked_task_id) do update set
    title = excluded.title,
    description = excluded.description,
    category = excluded.category,
    event_date = excluded.event_date,
    updated_at = now();

  return new;
end;
$$;

drop trigger if exists sync_task_to_calendar on public.tasks;
create trigger sync_task_to_calendar
  after insert or update of title, description, category, deadline on public.tasks
  for each row execute function public.sync_task_calendar_event();

-- Auto-create profile & default settings when a user is created in Supabase Auth
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, semester, academic_year)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    4,
    '2026/2027'
  )
  on conflict (id) do nothing;

  insert into public.settings (user_id, daily_study_target, default_timer, theme)
  values (new.id, 120, 25, 'light')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. GRANTS & ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

-- Defense-in-depth: Study Hub V3 has no public/anon data access
revoke all on table public.profiles from anon;
revoke all on table public.courses from anon;
revoke all on table public.topics from anon;
revoke all on table public.notes from anon;
revoke all on table public.resources from anon;
revoke all on table public.tasks from anon;
revoke all on table public.calendar_events from anon;
revoke all on table public.study_sessions from anon;
revoke all on table public.settings from anon;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.courses to authenticated;
grant select, insert, update, delete on table public.topics to authenticated;
grant select, insert, update, delete on table public.notes to authenticated;
grant select, insert, update, delete on table public.resources to authenticated;
grant select, insert, update, delete on table public.tasks to authenticated;
grant select, insert, update, delete on table public.calendar_events to authenticated;
grant select, insert, update, delete on table public.study_sessions to authenticated;
grant select, insert, update, delete on table public.settings to authenticated;

-- Enable RLS on every user table
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.topics enable row level security;
alter table public.notes enable row level security;
alter table public.resources enable row level security;
alter table public.tasks enable row level security;
alter table public.calendar_events enable row level security;
alter table public.study_sessions enable row level security;
alter table public.settings enable row level security;

-- profiles policies (id = auth.uid())
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated
  using ((select auth.uid()) = id);

-- courses policies
drop policy if exists "courses_select_own" on public.courses;
create policy "courses_select_own" on public.courses
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "courses_insert_own" on public.courses;
create policy "courses_insert_own" on public.courses
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "courses_update_own" on public.courses;
create policy "courses_update_own" on public.courses
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "courses_delete_own" on public.courses;
create policy "courses_delete_own" on public.courses
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- topics policies
drop policy if exists "topics_select_own" on public.topics;
create policy "topics_select_own" on public.topics
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "topics_insert_own" on public.topics;
create policy "topics_insert_own" on public.topics
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "topics_update_own" on public.topics;
create policy "topics_update_own" on public.topics
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "topics_delete_own" on public.topics;
create policy "topics_delete_own" on public.topics
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- notes policies
drop policy if exists "notes_select_own" on public.notes;
create policy "notes_select_own" on public.notes
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "notes_insert_own" on public.notes;
create policy "notes_insert_own" on public.notes
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "notes_update_own" on public.notes;
create policy "notes_update_own" on public.notes
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "notes_delete_own" on public.notes;
create policy "notes_delete_own" on public.notes
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- resources policies
drop policy if exists "resources_select_own" on public.resources;
create policy "resources_select_own" on public.resources
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "resources_insert_own" on public.resources;
create policy "resources_insert_own" on public.resources
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "resources_update_own" on public.resources;
create policy "resources_update_own" on public.resources
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "resources_delete_own" on public.resources;
create policy "resources_delete_own" on public.resources
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- tasks policies
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- calendar_events policies
drop policy if exists "calendar_events_select_own" on public.calendar_events;
create policy "calendar_events_select_own" on public.calendar_events
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "calendar_events_insert_own" on public.calendar_events;
create policy "calendar_events_insert_own" on public.calendar_events
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "calendar_events_update_own" on public.calendar_events;
create policy "calendar_events_update_own" on public.calendar_events
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "calendar_events_delete_own" on public.calendar_events;
create policy "calendar_events_delete_own" on public.calendar_events
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- study_sessions policies
drop policy if exists "study_sessions_select_own" on public.study_sessions;
create policy "study_sessions_select_own" on public.study_sessions
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "study_sessions_insert_own" on public.study_sessions;
create policy "study_sessions_insert_own" on public.study_sessions
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_sessions_update_own" on public.study_sessions;
create policy "study_sessions_update_own" on public.study_sessions
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "study_sessions_delete_own" on public.study_sessions;
create policy "study_sessions_delete_own" on public.study_sessions
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- settings policies
drop policy if exists "settings_select_own" on public.settings;
create policy "settings_select_own" on public.settings
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "settings_insert_own" on public.settings;
create policy "settings_insert_own" on public.settings
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "settings_update_own" on public.settings;
create policy "settings_update_own" on public.settings
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "settings_delete_own" on public.settings;
create policy "settings_delete_own" on public.settings
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ----------------------------------------------------------------------------
-- 6. REALTIME PUBLICATION (idempotent)
-- ----------------------------------------------------------------------------
do $$
declare
  v_table text;
  v_tables text[] := array[
    'profiles',
    'courses',
    'topics',
    'notes',
    'resources',
    'tasks',
    'calendar_events',
    'study_sessions',
    'settings'
  ];
begin
  foreach v_table in array v_tables loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;

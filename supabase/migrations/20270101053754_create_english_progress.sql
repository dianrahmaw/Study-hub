create table if not exists public.english_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  day integer not null check (day >= 1 and day <= 30),
  status text not null default 'Belum Mulai' check (status in ('Belum Mulai', 'Sedang Belajar', 'Selesai')),
  understanding text not null default '' check (understanding in ('', 'Belum Paham', 'Cukup Paham', 'Sangat Paham')),
  minutes integer not null default 20 check (minutes >= 0 and minutes <= 600),
  done_on date,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

drop trigger if exists set_english_progress_updated_at on public.english_progress;
create trigger set_english_progress_updated_at
  before update on public.english_progress
  for each row
  execute function public.set_updated_at();

alter table public.english_progress enable row level security;

revoke all on table public.english_progress from anon;
grant select, insert, update, delete on table public.english_progress to authenticated;

drop policy if exists english_progress_select_own on public.english_progress;
create policy english_progress_select_own
  on public.english_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists english_progress_insert_own on public.english_progress;
create policy english_progress_insert_own
  on public.english_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists english_progress_update_own on public.english_progress;
create policy english_progress_update_own
  on public.english_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists english_progress_delete_own on public.english_progress;
create policy english_progress_delete_own
  on public.english_progress
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';

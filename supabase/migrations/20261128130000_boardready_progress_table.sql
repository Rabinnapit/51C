-- Board Ready accounts (Supabase project 51C, ref efnoeusptnedvlaiomaa). Applied 28 November 2026.
-- Board Ready signs in with the same accounts as B2B Exam Prep. One row per account: that reader's Board Ready
-- progress (the part of the app's state that follows them), kept apart from their B2B Exam Prep row in public.progress.
create table public.boardready_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  constraint boardready_progress_state_size check (pg_column_size(state) < 2000000)
);

alter table public.boardready_progress enable row level security;

-- Each reader can see and change only their own row.
create policy "read own board ready progress" on public.boardready_progress
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own board ready progress" on public.boardready_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own board ready progress" on public.boardready_progress
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "remove own board ready progress" on public.boardready_progress
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Nobody signed out can touch it; a signed-in reader gets the four row operations and nothing else.
revoke all on public.boardready_progress from anon, authenticated;
grant select, insert, update, delete on public.boardready_progress to authenticated;

-- updated_at always reflects the latest save (the same trigger function as public.progress).
create trigger boardready_progress_touch before insert or update on public.boardready_progress
  for each row execute function public.touch_progress();

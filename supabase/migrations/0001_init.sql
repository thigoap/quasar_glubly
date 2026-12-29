-- Glubly · initial schema
-- Run in the Supabase SQL editor or with `supabase db push`.
--
-- Tables (all protected by RLS, scoped to the authenticated user):
--   profiles               - display name, timezone, onboarding flag, reserved plan_tier
--   hydration_preferences  - daily goal (ml), local reminder schedule, theme
--   water_entries          - water intake records with soft-delete tombstones and
--                            a client timestamp for last-write-wins merges

-- ---------------------------------------------------------------------------
-- Updated-at trigger helper
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  timezone text not null default 'UTC',
  onboarding_completed boolean not null default false,
  -- Reserved for a future premium tier. Everything in the MVP is 'free'.
  plan_tier text not null default 'free' check (plan_tier in ('free', 'premium')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.profiles.plan_tier is
  'Reserved for future plan tiers. Clients only read it; there is no billing in the MVP.';

-- ---------------------------------------------------------------------------
-- hydration_preferences (metric units only: water in milliliters)
-- ---------------------------------------------------------------------------

create table if not exists public.hydration_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  daily_goal_ml integer not null default 2000 check (daily_goal_ml between 500 and 10000),
  reminders_enabled boolean not null default false,
  reminder_start_time text not null default '08:00'
    check (reminder_start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  reminder_end_time text not null default '22:00'
    check (reminder_end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  reminder_frequency text not null default 'interval'
    check (reminder_frequency in ('interval', 'fixed_times')),
  reminder_interval_minutes integer not null default 60
    check (reminder_interval_minutes between 5 and 720),
  reminder_times text[] not null default array['09:00', '12:00', '15:00', '18:00', '21:00']
    check (cardinality(reminder_times) <= 96),
  -- 0 = Sunday ... 6 = Saturday (local device time, like JavaScript's getDay()).
  reminder_days smallint[] not null default array[0, 1, 2, 3, 4, 5, 6]
    check (
      cardinality(reminder_days) between 1 and 7
      and reminder_days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
    ),
  theme text not null default 'auto' check (theme in ('auto', 'light', 'dark')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- water_entries
-- ---------------------------------------------------------------------------

create table if not exists public.water_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount_ml integer not null check (amount_ml between 1 and 5000),
  consumed_at timestamptz not null,
  -- Soft delete tombstone so deletions replicate across devices.
  deleted_at timestamptz,
  -- Last local modification set by the client; decides last-write-wins merges.
  client_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column public.water_entries.client_updated_at is
  'Client-side modification time used for last-write-wins conflict resolution.';

create index if not exists water_entries_user_consumed_idx
  on public.water_entries (user_id, consumed_at desc);

create index if not exists water_entries_user_updated_idx
  on public.water_entries (user_id, updated_at);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists hydration_preferences_set_updated_at on public.hydration_preferences;
create trigger hydration_preferences_set_updated_at
  before update on public.hydration_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists water_entries_set_updated_at on public.water_entries;
create trigger water_entries_set_updated_at
  before update on public.water_entries
  for each row execute function public.set_updated_at();

-- Creates the profile row for every new auth user (Google OAuth included).
-- Preferences are intentionally not created here: the client pushes them on the
-- first sync so guest onboarding choices can be preserved.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 60)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.hydration_preferences enable row level security;
alter table public.water_entries enable row level security;

-- profiles: a user can only see and change their own row.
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

-- hydration_preferences: one row per user, owned by that user.
drop policy if exists "hydration_preferences_select_own" on public.hydration_preferences;
create policy "hydration_preferences_select_own" on public.hydration_preferences
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "hydration_preferences_insert_own" on public.hydration_preferences;
create policy "hydration_preferences_insert_own" on public.hydration_preferences
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "hydration_preferences_update_own" on public.hydration_preferences;
create policy "hydration_preferences_update_own" on public.hydration_preferences
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "hydration_preferences_delete_own" on public.hydration_preferences;
create policy "hydration_preferences_delete_own" on public.hydration_preferences
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- water_entries: each user only reads and writes entries they own.
drop policy if exists "water_entries_select_own" on public.water_entries;
create policy "water_entries_select_own" on public.water_entries
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "water_entries_insert_own" on public.water_entries;
create policy "water_entries_insert_own" on public.water_entries
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "water_entries_update_own" on public.water_entries;
create policy "water_entries_update_own" on public.water_entries
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "water_entries_delete_own" on public.water_entries;
create policy "water_entries_delete_own" on public.water_entries
  for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Privileges: anonymous visitors have no table access (store service-role
-- credentials are never used by the app).
-- ---------------------------------------------------------------------------

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.hydration_preferences from anon, authenticated;
revoke all on table public.water_entries from anon, authenticated;

grant select, insert, update, delete on table public.profiles to authenticated;
grant select, insert, update, delete on table public.hydration_preferences to authenticated;
grant select, insert, update, delete on table public.water_entries to authenticated;

-- MuslimHabits v1: data model (SPECS §10), access rules (§11), complete_habit (§7.4).
--
-- Clients reach the tables through the Data API as `authenticated`. Grants decide
-- which operations exist at all, Row Level Security decides which rows.

-- ── Tables ─────────────────────────────────────────────────────────────────

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  locale text not null default 'en' check (locale in ('en', 'ar')),
  timezone text not null default 'UTC',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  preset_slug text,
  title text not null,
  days_of_week smallint[] not null,
  -- Not in §10.3. The weekdays that applied before each edit, oldest first:
  -- [{"until": "YYYY-MM-DD", "daysOfWeek": [..]}]. It keeps earned streaks and
  -- rates still when a schedule changes (see EarlierSchedule in
  -- lib/habits/schedule.ts). Written only by the trigger below.
  earlier_schedules jsonb not null default '[]',
  reminder_time time,
  -- The default is never kept: the insert trigger always overwrites it.
  start_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,

  constraint user_habits_title_length check (char_length(btrim(title)) between 1 and 80),
  -- cardinality, not array_length: array_length('{}') is null, and a null check passes.
  constraint user_habits_days_count check (cardinality(days_of_week) between 1 and 7),
  constraint user_habits_days_valid check (days_of_week <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[])
);

create index user_habits_user_id_idx on public.user_habits (user_id);

create table public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id),
  habit_id uuid not null references public.user_habits (id),
  occurrence_date date not null,
  completed_at timestamptz not null default now(),
  timezone_at_completion text not null,

  constraint habit_completions_habit_date_key unique (habit_id, occurrence_date)
);

create index habit_completions_user_id_idx on public.habit_completions (user_id);

-- ── Triggers ───────────────────────────────────────────────────────────────

-- A check constraint cannot query pg_timezone_names, so a trigger does.
create function public.validate_profile_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid_timezone' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger validate_timezone
  before insert or update of timezone on public.profiles
  for each row execute function public.validate_profile_timezone();

create function public.set_profile_server_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.user_id := old.user_id;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

create trigger set_server_fields
  before update on public.profiles
  for each row execute function public.set_profile_server_fields();

-- Owns every habit column a client must not decide. Also trims the title (§7.5),
-- so tabs and newlines cannot slip past the btrim() check, and sorts and
-- de-duplicates the weekdays.
create function public.set_habit_server_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_today date;
  v_until date;
begin
  new.title := regexp_replace(new.title, '^\s+|\s+$', '', 'g');
  new.days_of_week := array(select distinct d from unnest(new.days_of_week) as d order by d);

  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.user_id := old.user_id;
  end if;

  select (now() at time zone p.timezone)::date into v_today
  from public.profiles p
  where p.user_id = new.user_id;

  if tg_op = 'INSERT' then
    new.start_date := v_today;
    new.earlier_schedules := '[]';
    -- clock_timestamp, so habits inserted in one statement keep their order (§7.3).
    new.created_at := clock_timestamp();
    new.updated_at := new.created_at;
    new.archived_at := null;
    return new;
  end if;

  new.start_date := old.start_date;
  new.created_at := old.created_at;
  new.updated_at := now();
  -- The server clock stamps archiving. Archiving again keeps the first date.
  if new.archived_at is not null then
    new.archived_at := coalesce(old.archived_at, now());
  end if;

  -- Same rules as withScheduleChange(): the old days stay in force up to yesterday.
  new.earlier_schedules := old.earlier_schedules;
  v_until := v_today - 1;
  if new.days_of_week <> old.days_of_week
    and v_until >= old.start_date
    and v_until > coalesce((old.earlier_schedules -> -1 ->> 'until')::date, '-infinity')
  then
    new.earlier_schedules := old.earlier_schedules
      || jsonb_build_object('until', v_until, 'daysOfWeek', to_jsonb(old.days_of_week));
  end if;
  return new;
end;
$$;

create trigger set_server_fields
  before insert or update on public.user_habits
  for each row execute function public.set_habit_server_fields();

-- The client never creates a profile (§7.1).
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that existed before this migration.
insert into public.profiles (user_id)
select id from auth.users
on conflict (user_id) do nothing;

-- ── Access (§11) ───────────────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.user_habits enable row level security;
alter table public.habit_completions enable row level security;

-- Start from nothing: the default privileges include TRUNCATE, which ignores RLS.
revoke all on table public.profiles, public.user_habits, public.habit_completions
  from anon, authenticated;

grant select, update on table public.profiles to authenticated;
grant select, insert, update on table public.user_habits to authenticated;
grant select on table public.habit_completions to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy user_habits_select_own on public.user_habits
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy user_habits_insert_own on public.user_habits
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Covers editing, archiving and restoring. There is no delete policy.
create policy user_habits_update_own on public.user_habits
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Read only. Rows are written by complete_habit and never changed.
create policy habit_completions_select_own on public.habit_completions
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ── complete_habit (§7.4) ──────────────────────────────────────────────────

-- The only way for a client to write a completion. Failures raise with the code
-- as the message: not_found, archived, not_scheduled, before_start. Completing
-- the same day twice returns the existing row.
create function public.complete_habit(habit_id uuid)
returns public.habit_completions
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_user_id uuid := auth.uid();
  v_habit public.user_habits;
  v_timezone text;
  v_today date;
  v_completion public.habit_completions;
begin
  -- Someone else's habit is reported as missing, so ids cannot be probed.
  -- The lock makes an in-flight archive or schedule edit finish first.
  select * into v_habit
  from public.user_habits h
  where h.id = complete_habit.habit_id and h.user_id = v_user_id
  for share;

  if not found then
    raise exception 'not_found';
  end if;
  if v_habit.archived_at is not null then
    raise exception 'archived';
  end if;

  -- "Today" is the server clock read in the profile timezone, never the browser's.
  select p.timezone into strict v_timezone
  from public.profiles p
  where p.user_id = v_user_id;
  v_today := (now() at time zone v_timezone)::date;

  if extract(dow from v_today)::smallint <> all (v_habit.days_of_week) then
    raise exception 'not_scheduled';
  end if;
  if v_today < v_habit.start_date then
    raise exception 'before_start';
  end if;

  insert into public.habit_completions (user_id, habit_id, occurrence_date, timezone_at_completion)
  values (v_user_id, v_habit.id, v_today, v_timezone)
  on conflict (habit_id, occurrence_date) do nothing
  returning * into v_completion;

  if v_completion.id is null then
    select * into strict v_completion
    from public.habit_completions c
    where c.habit_id = v_habit.id and c.occurrence_date = v_today;
  end if;

  return v_completion;
end;
$$;

-- ── Function privileges ────────────────────────────────────────────────────

-- New functions are executable by everyone unless that is taken back.
revoke all on function
  public.complete_habit(uuid),
  public.handle_new_user(),
  public.validate_profile_timezone(),
  public.set_profile_server_fields(),
  public.set_habit_server_fields()
from public, anon, authenticated;

grant execute on function public.complete_habit(uuid) to authenticated;

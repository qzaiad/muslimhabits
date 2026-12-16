-- Onboarding in one transaction, a readable server clock, sign-up settings applied by the
-- profile trigger, and an index for reading completion history.

-- ── Sign-up settings (§7.1) ────────────────────────────────────────────────

-- Sign-up sends the browser's timezone and the chosen language as user metadata, so the
-- profile starts with them. Metadata is user-controlled: anything invalid gets the default.
-- create or replace keeps the function's privileges and its trigger.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_timezone text := new.raw_user_meta_data ->> 'timezone';
  v_locale text := new.raw_user_meta_data ->> 'locale';
begin
  if v_timezone is null
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = v_timezone)
  then
    v_timezone := 'UTC';
  end if;
  if v_locale is null or v_locale not in ('en', 'ar') then
    v_locale := 'en';
  end if;
  insert into public.profiles (user_id, timezone, locale) values (new.id, v_timezone, v_locale);
  return new;
end;
$$;

-- ── finish_onboarding (§7.2) ───────────────────────────────────────────────

-- All or nothing: the settings, the chosen habits and the flag. Calling it again once
-- onboarding is complete does nothing, so a retry cannot add the habits twice. It runs as
-- the caller, so grants and RLS still apply.
--
-- p_habits: [{"title": "...", "days_of_week": [0, 1], "preset_slug": "..."}]
create function public.finish_onboarding(p_timezone text, p_locale text, p_habits jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_done boolean;
begin
  -- The lock makes a concurrent second call wait, then see the flag.
  select p.onboarding_completed into v_done
  from public.profiles p
  where p.user_id = v_user_id
  for update;

  if not found then
    raise exception 'not_found';
  end if;
  if v_done then
    return;
  end if;

  -- The timezone goes first: the habit trigger dates each start_date with it.
  update public.profiles
  set timezone = p_timezone, locale = p_locale
  where user_id = v_user_id;

  insert into public.user_habits (user_id, preset_slug, title, days_of_week)
  select
    v_user_id,
    h.item ->> 'preset_slug',
    h.item ->> 'title',
    array(select d::smallint from jsonb_array_elements_text(h.item -> 'days_of_week') as d)
  from jsonb_array_elements(p_habits) with ordinality as h (item, n)
  order by h.n;

  update public.profiles set onboarding_completed = true where user_id = v_user_id;
end;
$$;

-- ── server_now ─────────────────────────────────────────────────────────────

-- The server clock, so the app shows the same "today" that complete_habit uses even when
-- the browser's clock is wrong.
create function public.server_now()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now() $$;

revoke all on function
  public.finish_onboarding(text, text, jsonb),
  public.server_now()
from public, anon, authenticated;

grant execute on function
  public.finish_onboarding(text, text, jsonb),
  public.server_now()
to authenticated;

-- ── Completion history ─────────────────────────────────────────────────────

-- The app pages through completions in completion order, then asks only for newer ones.
-- The new index also serves everything the user_id index did.
create index habit_completions_user_completed_idx
  on public.habit_completions (user_id, completed_at, id);
drop index public.habit_completions_user_id_idx;

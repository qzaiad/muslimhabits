-- Database tests: complete_habit, access rules, triggers, finish_onboarding (SPECS §16).
--
-- Everything happens inside a sub-block that ends by raising, so nothing is kept, whichever
-- database this runs on. A failed assert stops the script with an error.
-- Run with: sh supabase/tests/run.sh

do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  -- 26 hours apart, so their local dates always differ.
  east constant text := 'Pacific/Kiritimati';
  west constant text := 'Etc/GMT+12';
  daily constant smallint[] := '{0,1,2,3,4,5,6}';
  h public.user_habits;
  p public.profiles;
  done public.habit_completions;
  again public.habit_completions;
  daily_id uuid;
  other_id uuid;
  n int;
  chosen jsonb := '[
    {"title": "First", "days_of_week": [5], "preset_slug": "kahf"},
    {"title": "Second", "days_of_week": [4, 1], "preset_slug": null}
  ]';
begin
  begin
    -- ── Sign-up ──────────────────────────────────────────────────────────
    insert into auth.users (id, email, aud, role, raw_user_meta_data) values
      (a, a || '@test.invalid', 'authenticated', 'authenticated',
        '{"timezone": "Asia/Riyadh", "locale": "ar"}'),
      (b, b || '@test.invalid', 'authenticated', 'authenticated',
        '{"timezone": "Mars/Base", "locale": "fr"}'),
      (c, c || '@test.invalid', 'authenticated', 'authenticated', null);

    select * into p from public.profiles where user_id = a;
    assert p.timezone = 'Asia/Riyadh' and p.locale = 'ar', 'sign-up settings applied';
    select count(*) into n from public.profiles
    where user_id in (b, c) and timezone = 'UTC' and locale = 'en';
    assert n = 2, 'invalid or missing sign-up settings fall back';

    perform set_config('request.jwt.claims', json_build_object('sub', a)::text, true);
    set local role authenticated;

    -- ── The habit trigger and constraints ────────────────────────────────
    insert into public.user_habits
      (user_id, title, days_of_week, reminder_time, start_date, earlier_schedules, archived_at)
    values
      (a, E'  Padded \t', '{3,1,1}', '07:30', '2000-01-01', '[{"until": "2000-01-01"}]', now())
    returning * into h;
    assert h.title = 'Padded', 'title trimmed';
    assert h.days_of_week = '{1,3}', 'weekdays sorted and unique';
    assert h.start_date = (now() at time zone 'Asia/Riyadh')::date, 'start_date is the local date';
    assert h.earlier_schedules = '[]' and h.archived_at is null, 'server columns ignore the client';

    begin
      insert into public.user_habits (user_id, title, days_of_week) values (a, '   ', daily);
      assert false, 'a blank title was accepted';
    exception when check_violation then null;
    end;
    begin
      insert into public.user_habits (user_id, title, days_of_week) values (a, repeat('x', 81), daily);
      assert false, 'an over-long title was accepted';
    exception when check_violation then null;
    end;
    begin
      insert into public.user_habits (user_id, title, days_of_week) values (a, 'No days', '{}');
      assert false, 'a habit without weekdays was accepted';
    exception when check_violation then null;
    end;
    begin
      insert into public.user_habits (user_id, title, days_of_week) values (a, 'Day 7', '{7}');
      assert false, 'weekday 7 was accepted';
    exception when check_violation then null;
    end;
    begin
      update public.profiles set timezone = 'Mars/Base' where user_id = a;
      assert false, 'an unknown timezone was accepted';
    exception when check_violation then null;
    end;

    -- ── complete_habit ───────────────────────────────────────────────────
    insert into public.user_habits (user_id, title, days_of_week)
    values (a, 'Daily', daily) returning id into daily_id;
    done := public.complete_habit(daily_id);
    again := public.complete_habit(daily_id);
    assert done.id = again.id, 'completing twice returns the first row';
    select count(*) into n from public.habit_completions where habit_id = daily_id;
    assert n = 1, 'completing twice makes one row';
    assert done.occurrence_date = (now() at time zone 'Asia/Riyadh')::date, 'local occurrence date';
    assert done.timezone_at_completion = 'Asia/Riyadh', 'timezone recorded';

    insert into public.user_habits (user_id, title, days_of_week)
    values (a, 'Tomorrow only',
      array[(extract(dow from now() at time zone 'Asia/Riyadh')::int + 1) % 7]::smallint[])
    returning id into other_id;
    begin
      perform public.complete_habit(other_id);
      raise exception 'was allowed';
    exception when raise_exception then assert sqlerrm = 'not_scheduled', sqlerrm;
    end;

    -- "Today" follows the profile timezone, not the server's.
    update public.profiles set timezone = east where user_id = a;
    insert into public.user_habits (user_id, title, days_of_week)
    values (a, 'East', daily) returning id into other_id;
    done := public.complete_habit(other_id);
    assert done.occurrence_date = (now() at time zone east)::date, 'date in the eastern zone';

    update public.profiles set timezone = west where user_id = a;
    begin
      perform public.complete_habit(other_id);
      raise exception 'was allowed';
    exception when raise_exception then assert sqlerrm = 'before_start', sqlerrm;
    end;
    insert into public.user_habits (user_id, title, days_of_week)
    values (a, 'West', daily) returning * into h;
    done := public.complete_habit(h.id);
    assert done.occurrence_date = (now() at time zone west)::date, 'date in the western zone';
    assert done.occurrence_date < (now() at time zone east)::date, 'the two zones differ';

    -- ── Schedule history ─────────────────────────────────────────────────
    -- Created "yesterday or earlier" as seen from the east, so there is history to keep.
    update public.profiles set timezone = east where user_id = a;
    update public.user_habits set days_of_week = '{1}' where id = h.id returning * into h;
    assert h.earlier_schedules = jsonb_build_array(jsonb_build_object(
      'until', (now() at time zone east)::date - 1, 'daysOfWeek', to_jsonb(daily))),
      'the old weekdays are recorded up to yesterday';
    update public.user_habits set days_of_week = '{2}' where id = h.id returning * into h;
    assert jsonb_array_length(h.earlier_schedules) = 1, 'a second edit the same day adds nothing';
    update public.user_habits set earlier_schedules = '[]' where id = h.id returning * into h;
    assert jsonb_array_length(h.earlier_schedules) = 1, 'the client cannot rewrite history';

    -- ── Archiving ────────────────────────────────────────────────────────
    update public.user_habits set archived_at = '2000-01-01' where id = daily_id returning * into h;
    assert h.archived_at = now(), 'archived_at comes from the server clock';
    begin
      perform public.complete_habit(daily_id);
      raise exception 'was allowed';
    exception when raise_exception then assert sqlerrm = 'archived', sqlerrm;
    end;
    update public.user_habits set archived_at = null where id = daily_id;
    perform public.complete_habit(daily_id);
    select count(*) into n from public.habit_completions where habit_id = daily_id;
    assert n >= 1, 'history survives archive and restore';

    -- ── What a client may never do ───────────────────────────────────────
    begin
      insert into public.habit_completions (user_id, habit_id, occurrence_date, timezone_at_completion)
      values (a, daily_id, '2000-01-01', 'UTC');
      assert false, 'a direct completion insert was allowed';
    exception when insufficient_privilege then null;
    end;
    begin
      update public.habit_completions set occurrence_date = '2000-01-01' where habit_id = daily_id;
      assert false, 'a completion update was allowed';
    exception when insufficient_privilege then null;
    end;
    begin
      delete from public.habit_completions where habit_id = daily_id;
      assert false, 'a completion delete was allowed';
    exception when insufficient_privilege then null;
    end;
    begin
      delete from public.user_habits where id = daily_id;
      assert false, 'a habit delete was allowed';
    exception when insufficient_privilege then null;
    end;
    begin
      insert into public.profiles (user_id) values (gen_random_uuid());
      assert false, 'a client profile insert was allowed';
    exception when insufficient_privilege then null;
    end;
    begin
      insert into public.user_habits (user_id, title, days_of_week) values (b, 'Theirs', daily);
      assert false, 'a habit for another user was accepted';
    exception when insufficient_privilege then null;
    end;

    assert public.server_now() = now(), 'server_now is the server clock';

    -- ── Another user ─────────────────────────────────────────────────────
    perform set_config('request.jwt.claims', json_build_object('sub', b)::text, true);
    select count(*) into n from public.user_habits;
    assert n = 0, 'another user sees no habits';
    select count(*) into n from public.habit_completions;
    assert n = 0, 'another user sees no completions';
    select count(*) into n from public.profiles;
    assert n = 1, 'a user sees only their own profile';
    update public.user_habits set title = 'x' where id = daily_id;
    get diagnostics n = row_count;
    assert n = 0, 'another user cannot edit';
    begin
      perform public.complete_habit(daily_id);
      raise exception 'was allowed';
    exception when raise_exception then assert sqlerrm = 'not_found', sqlerrm;
    end;

    -- ── finish_onboarding ────────────────────────────────────────────────
    begin
      perform public.finish_onboarding('Asia/Riyadh', 'ar',
        chosen || '[{"title": " ", "days_of_week": [1]}]');
      assert false, 'a blank title passed onboarding';
    exception when check_violation then null;
    end;
    select count(*) into n from public.user_habits;
    select * into p from public.profiles where user_id = b;
    assert n = 0 and p.timezone = 'UTC' and not p.onboarding_completed, 'a failure saves nothing';

    perform public.finish_onboarding('Asia/Riyadh', 'ar', chosen);
    perform public.finish_onboarding('Europe/London', 'en', chosen);
    select count(*) into n from public.user_habits;
    assert n = 2, 'a second call adds nothing';
    select * into p from public.profiles where user_id = b;
    assert p.timezone = 'Asia/Riyadh' and p.locale = 'ar' and p.onboarding_completed,
      'onboarding saved once';
    assert (select string_agg(title, ',' order by created_at) from public.user_habits)
      = 'First,Second', 'habits keep their order';
    assert (select bool_and(start_date = (now() at time zone 'Asia/Riyadh')::date)
      from public.user_habits), 'start_date uses the timezone chosen in the same call';

    -- ── Signed out ───────────────────────────────────────────────────────
    reset role;
    perform set_config('request.jwt.claims', '', true);
    set local role anon;
    begin
      perform 1 from public.user_habits;
      assert false, 'anon can read habits';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.complete_habit(daily_id);
      assert false, 'anon can complete';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.finish_onboarding('UTC', 'en', '[]');
      assert false, 'anon can onboard';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.server_now();
      assert false, 'anon can read the clock';
    exception when insufficient_privilege then null;
    end;

    -- Undo everything above.
    raise exception using errcode = 'RB000';
  exception when sqlstate 'RB000' then
    raise notice 'database tests passed';
  end;
end
$test$;

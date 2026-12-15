-- Deleting an account removes its completions too, as it already does for the
-- profile and habits.
--
-- habit_id deliberately keeps no cascade, so a habit with history still cannot be
-- deleted on its own (SPECS §7.7). Account deletion passes that check because it
-- runs after all of the account's cascades have finished.
alter table public.habit_completions
  drop constraint habit_completions_user_id_fkey,
  add constraint habit_completions_user_id_fkey
    foreign key (user_id) references auth.users (id) on delete cascade;

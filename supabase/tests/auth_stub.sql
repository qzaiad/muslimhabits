-- Just enough of Supabase for the migrations to run on a plain Postgres (see run.sh).
-- Never run this against a Supabase project.

create role anon nologin;
create role authenticated nologin;

create schema auth;

create table auth.users (
  id uuid primary key,
  email text,
  aud text,
  role text,
  raw_user_meta_data jsonb
);

create function auth.uid() returns uuid language sql stable as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
$$;

grant usage on schema auth, public to anon, authenticated;

-- Supabase grants these roles everything on new objects by default. Without the same here,
-- the tests could not tell whether the migrations take it back.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;

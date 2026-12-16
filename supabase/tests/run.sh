#!/bin/sh
# Applies the migrations to a throwaway Postgres in Docker and tests them.
# It never touches the Supabase project. Usage: sh supabase/tests/run.sh
set -eu
cd "$(dirname "$0")/.."

name="muslimhabits-db-test-$$"
docker run -d --rm --name "$name" -e POSTGRES_PASSWORD=test postgres:16-alpine >/dev/null
trap 'docker rm -f "$name" >/dev/null' EXIT

sql() { docker exec -i "$name" psql -q -v ON_ERROR_STOP=1 -U postgres "$@"; }

# The image restarts once while initialising; only the final server listens on TCP.
until docker exec "$name" pg_isready -q -h 127.0.0.1 -U postgres; do sleep 1; done

sql <tests/auth_stub.sql
for file in migrations/*.sql; do
  sql <"$file"
done
sql <tests/database_test.sql

# Two sessions complete the same habit at once: one row, and both succeed (SPECS §16.6).
user=00000000-0000-0000-0000-0000000000c1
habit=00000000-0000-0000-0000-0000000000c2
sql <<SQL
insert into auth.users (id) values ('$user');
insert into public.user_habits (id, user_id, title, days_of_week)
values ('$habit', '$user', 'Race', '{0,1,2,3,4,5,6}');
SQL
call="begin;
select set_config('request.jwt.claims', '{\"sub\":\"$user\"}', true);
set local role authenticated;
select 'completion=' || id from public.complete_habit('$habit');"

first_output=$(mktemp)
# The first session holds its transaction open while the second one calls.
echo "$call select pg_sleep(3); commit;" | sql -At >"$first_output" &
first_pid=$!
sleep 1
second=$(echo "$call commit;" | sql -At | grep '^completion=')
wait "$first_pid"
first=$(grep '^completion=' "$first_output")
rm -f "$first_output"
rows=$(echo "select count(*) from public.habit_completions where habit_id = '$habit';" | sql -At)

if [ "$first" != "$second" ] || [ "$rows" != 1 ]; then
  echo "concurrency test FAILED: $first / $second / $rows rows" >&2
  exit 1
fi
echo "concurrency test passed"

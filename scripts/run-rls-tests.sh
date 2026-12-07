#!/usr/bin/env bash
# Spins up a throwaway local PostgreSQL, applies the shim + migrations + seed, and runs the
# isolation tests. Requires PostgreSQL server binaries (initdb, pg_ctl, psql) and python3.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -1)"
PGDATA="${PGDATA:-/var/lib/postgresql/studybloom-test}"
PGPORT="${PGPORT:-54329}"
DB=studybloom_test

as_pg() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }

if [ ! -d "$PGDATA/base" ]; then
  mkdir -p "$PGDATA"; [ "$(id -u)" = 0 ] && chown postgres:postgres "$PGDATA"
  as_pg "$PGBIN/initdb" -D "$PGDATA" -A trust >/dev/null
fi

as_pg "$PGBIN/pg_ctl" -D "$PGDATA" -o "-p $PGPORT -k $PGDATA -c listen_addresses=''" -w -l "$PGDATA/server.log" start >/dev/null
trap 'as_pg "$PGBIN/pg_ctl" -D "$PGDATA" -m fast stop >/dev/null' EXIT

PSQL_BASE="$PGBIN/psql -X -q -h $PGDATA -p $PGPORT"
run_sql() { as_pg $PSQL_BASE -v ON_ERROR_STOP=1 -d "$1" -f "$2"; }

# roles are cluster-wide, so drop them along with the database for a clean slate
as_pg $PSQL_BASE -d postgres -c "drop database if exists $DB" >/dev/null
for r in anon authenticated service_role; do
  as_pg $PSQL_BASE -d postgres -c "drop role if exists $r" 2>/dev/null || true
done
as_pg $PSQL_BASE -d postgres -c "create database $DB" >/dev/null

echo "== Applying shim, migrations and seed"
run_sql $DB "$ROOT/tests/rls/00_supabase_shim.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do echo "   $(basename "$f")"; run_sql $DB "$f"; done
run_sql $DB "$ROOT/tests/rls/01_seed.sql"

echo "== Running isolation tests"
export PSQL_CMD="runuser -u postgres -- $PSQL_BASE -d $DB"
[ "$(id -u)" = 0 ] || export PSQL_CMD="$PSQL_BASE -d $DB"
python3 "$ROOT/tests/rls/run_tests.py" | tee "$ROOT/tests/rls/last-run.txt"

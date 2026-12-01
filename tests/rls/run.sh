#!/usr/bin/env bash
# Rebuilds a throwaway database, applies the stub + migrations, runs the RLS tests.
# Usage: DB_SUPERUSER_CMD="su postgres -c" ./tests/rls/run.sh   (default works with a local Postgres as root)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PSQL=${PSQL_CMD:-"su postgres -c"}
run() { $PSQL "psql -v ON_ERROR_STOP=1 -q $1"; }
$PSQL "psql -q -c 'drop database if exists mzansi_test' -c 'create database mzansi_test'"
files=(tests/rls/00_supabase_stub.sql supabase/migrations/*.sql tests/rls/10_rls_tests.sql)
for f in "${files[@]}"; do
  echo "== $f"; run "-d mzansi_test -f $ROOT/$f" 2>&1 | grep -E "PASS|FAIL|ERROR|ALL RLS|result|^-+$" || true
done

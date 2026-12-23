#!/usr/bin/env bash
# Applies the files in database/migrations that this database does not have yet, in order.
# Connects as psql normally does (PGHOST, PGUSER, PGDATABASE, ...); sign in as the owner, nacro_owner.
set -euo pipefail
cd "$(dirname "$0")/migrations"

psql -qX -v ON_ERROR_STOP=1 -c "set client_min_messages = warning; create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())"
for file in *.sql; do
  if [ "$(psql -qXAt -v ON_ERROR_STOP=1 -c "select count(*) from schema_migrations where name = '$file'")" = 0 ]; then
    # One transaction: a file that fails leaves nothing behind.
    psql -qX -v ON_ERROR_STOP=1 --single-transaction -f "$file" -c "insert into schema_migrations (name) values ('$file')"
    echo "Applied $file"
  fi
done

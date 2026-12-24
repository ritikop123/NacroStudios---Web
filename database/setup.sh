#!/usr/bin/env bash
# Sets up the website's database on a Debian or Ubuntu server that has PostgreSQL installed.
# It gets a PostgreSQL server of its own (a "cluster"), with its own data, settings and port, reachable
# from this machine only. Whatever else runs here is not opened, changed or restarted.
# Safe to run again: it keeps the data and the password, and adds only new tables.
# It never prints the password, so what it shows can be shared.
set -euo pipefail

CLUSTER=nacro
DATABASE=nacro
OWNER=nacro_owner
WEB=nacro_web
SECRET=/root/nacro-database.txt
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

stop() { echo; echo "STOPPED: $*"; exit 1; }
ours() { pg_lsclusters -h | awk -v name="$CLUSTER" '$2 == name'; }

[ "$(id -u)" = 0 ] || stop "run this as root."
for program in pg_lsclusters pg_createcluster openssl ss; do
  command -v "$program" >/dev/null || stop "$program is missing. Nothing was changed."
done
cd /

if [ -z "$(ours)" ]; then
  [ ! -e "$SECRET" ] || stop "$SECRET exists, but its database does not. Nothing was changed."
  [ "$(df --output=avail -m /var/lib | tail -1)" -gt 2000 ] || stop "less than 2 GB of disk is free. Nothing was changed."
  version="$(ls /usr/lib/postgresql | sort -n | tail -1)"
  [ "$version" -ge 13 ] || stop "PostgreSQL $version is too old. Nothing was changed."
  # A port nothing listens on, and that no stopped PostgreSQL is set to use.
  taken=" $( { ss -Hltn | awk '{print $4}' | sed 's/.*://'; pg_lsclusters -h | awk '{print $3}'; } | tr '\n' ' ')"
  port=5433
  while [[ "$taken" == *" $port "* ]]; do port=$((port + 1)); done
  echo "Creating a separate PostgreSQL $version on port $port..."
  pg_createcluster "$version" "$CLUSTER" --port "$port" --encoding UTF8 --locale C.UTF-8 -- --auth-local=peer --auth-host=scram-sha-256 >/dev/null
  settings="/etc/postgresql/$version/$CLUSTER/conf.d/nacro.conf"
  printf "listen_addresses = 'localhost'\nssl = on\n" >"$settings"
  chown postgres:postgres "$settings"
fi

read -r version _ port state _ <<<"$(ours)"
if [ "${state%%,*}" != online ]; then
  if [ -d /run/systemd/system ]; then
    systemctl daemon-reload
    systemctl start "postgresql@$version-$CLUSTER"
  else
    pg_ctlcluster "$version" "$CLUSTER" start
  fi
fi

pg() { runuser -u postgres -- psql -qXAt -v ON_ERROR_STOP=1 -p "$port" "$@" </dev/null; }

# Cloudflare Hyperdrive only connects with encryption on.
[ "$(pg -c 'show ssl')" = on ] || stop "encryption is off in the new PostgreSQL."

[ "$(pg -c "select count(*) from pg_roles where rolname = '$OWNER'")" = 1 ] || pg -c "create role $OWNER nologin"
[ "$(pg -c "select count(*) from pg_roles where rolname = '$WEB'")" = 1 ] || pg -c "create role $WEB login"
if [ ! -s "$SECRET" ]; then
  password="$(openssl rand -hex 24)"
  # On standard input, so it does not show in the list of running programs.
  runuser -u postgres -- psql -qX -v ON_ERROR_STOP=1 -p "$port" <<<"set log_statement = 'none'; alter role $WEB password '$password';"
  ( umask 077; printf 'Database: %s\nUser: %s\nPassword: %s\n' "$DATABASE" "$WEB" "$password" >"$SECRET" )
fi
[ "$(pg -c "select count(*) from pg_database where datname = '$DATABASE'")" = 1 ] || pg -c "create database $DATABASE owner $OWNER"
pg -c "revoke all on database $DATABASE from public" -c "grant connect on database $DATABASE to $WEB"
# Before PostgreSQL 15 every account could create tables here.
pg -d "$DATABASE" -c "alter schema public owner to $OWNER" -c "revoke create on schema public from public"

# Tables, from a copy the postgres account can read.
copy="$(mktemp -d)"
trap 'rm -rf "$copy"' EXIT
cp -r "$HERE/migrate.sh" "$HERE/migrations" "$copy/"
chown -R postgres "$copy"
runuser -u postgres -- env PGPORT="$port" PGDATABASE="$DATABASE" PGOPTIONS="-c role=$OWNER" bash "$copy/migrate.sh" </dev/null

# Prove the website's own sign-in works, encrypted.
encrypted="$(PGPASSWORD="$(sed -n 's/^Password: //p' "$SECRET")" psql -qXAt -v ON_ERROR_STOP=1 \
  "host=127.0.0.1 port=$port dbname=$DATABASE user=$WEB sslmode=require connect_timeout=10" \
  -c 'select ssl from pg_stat_ssl, (select count(*) from users) as readable where pid = pg_backend_pid()' </dev/null)" ||
  stop "the database is there, but signing in as $WEB failed."
[ "$encrypted" = t ] || stop "the connection was not encrypted."

echo
echo "== Done"
echo "Tables: $(pg -d "$DATABASE" -c "select count(*) from pg_tables where schemaname = 'public'"). Signing in as $WEB over an encrypted connection works."
echo "Listens on: $(ss -Hltn | awk '{print $4}' | grep ":$port\$" | paste -sd' ')"
echo "The Cloudflare tunnel should lead to: tcp://localhost:$port"
echo "The password is in $SECRET, which only root can read. Don't share it."
echo "All PostgreSQL servers here:"
pg_lsclusters

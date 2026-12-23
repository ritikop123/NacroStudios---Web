#!/usr/bin/env bash
# Sets up the website's database on a Debian or Ubuntu server.
#   sudo bash setup.sh --check   shows what is there and changes nothing
#   sudo bash setup.sh           shows the same, asks, then installs
# Safe to run again: it keeps the data and the password, and adds only what is missing.
# It never prints the password, so what it shows can be shared.
set -euo pipefail

DATABASE=nacro
OWNER=nacro_owner
WEB=nacro_web
SECRET=/root/nacro-database.txt
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

stop() { echo; echo "STOPPED: $*" >&2; exit 1; }
has() { command -v "$1" >/dev/null 2>&1; }

[ "$(id -u)" = 0 ] || stop "run this with sudo."
cd /

# Look ------------------------------------------------------------------------
clusters() { if has pg_lsclusters; then pg_lsclusters -h | awk '{print $1, $2, $3, $4}'; fi; }

echo "== This server =="
( . /etc/os-release && echo "System: $PRETTY_NAME, $(uname -m)" )
echo "Processors: $(nproc)"
echo "Memory: $(awk '/MemTotal/ {t=$2} /MemAvailable/ {a=$2} END {printf "%d MB, %d MB available", t/1024, a/1024}' /proc/meminfo)"
echo "Free disk: $(df -h --output=avail / | tail -1 | tr -d ' ')"
found="$(clusters)"
echo "PostgreSQL: $(if [ -n "$found" ]; then echo "$found" | awk '{printf "%sversion %s %s on port %s, %s", (NR > 1 ? "; " : ""), $1, $2, $3, $4}'; else echo none; fi)"
if has ss; then
  echo "Database ports in use: $(ss -Hltn | awk '{print $4}' | grep -E ':(5432|5433|3306)$' | sort -u | paste -sd' ' | grep . || echo none)"
fi
tunnel=none
if pgrep -x cloudflared >/dev/null 2>&1; then
  tunnel=running
  if has systemctl && systemctl is-active -q cloudflared 2>/dev/null; then tunnel="running as a service"; fi
fi
if has docker && docker ps --format '{{.Image}}' 2>/dev/null | grep -q cloudflared; then tunnel="running in Docker"; fi
echo "Cloudflare tunnel: $tunnel"

if [ "${1:-}" = --check ]; then echo; echo "Nothing was changed."; exit 0; fi

# Stop early where going on could disturb something ---------------------------
has apt-get || stop "this script is for Debian and Ubuntu."
[ "$(echo "$found" | grep -c .)" -le 1 ] || stop "there is more than one PostgreSQL here."
[ -d "$HERE/migrations" ] || stop "the migrations folder is missing next to this script."

# A PostgreSQL that belongs to something else is left alone. Ours has a password file from an earlier run.
[ -z "$found" ] || [ -s "$SECRET" ] || stop "there is already a PostgreSQL here that this script did not set up. Nothing was changed."

echo
echo "This will install PostgreSQL if needed, and create or update the database '$DATABASE' in it."
read -r -p "Continue? Type yes: " answer
[ "$answer" = yes ] || stop "nothing was changed."

# Install ----------------------------------------------------------------------
if [ -z "$found" ]; then
  echo "Installing PostgreSQL..."
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq postgresql openssl >/dev/null
  found="$(clusters)"
  [ -n "$found" ] || stop "PostgreSQL was installed, but has no database server."
fi
has openssl || stop "openssl is missing. Install it with: apt-get install openssl"
read -r version cluster port state <<<"$found"
[ "$version" -ge 13 ] || stop "PostgreSQL $version is too old. It needs 13 or later."
[ "${state%%,*}" = online ] || pg_ctlcluster "$version" "$cluster" start

pg() { runuser -u postgres -- psql -qXAt -v ON_ERROR_STOP=1 -p "$port" "$@"; }

# Cloudflare Hyperdrive only connects with encryption on.
[ "$(pg -c 'show ssl')" = on ] || stop "encryption (ssl) is off in this PostgreSQL. Send this output back before going on."

# Accounts and database --------------------------------------------------------
[ "$(pg -c "select count(*) from pg_roles where rolname = '$OWNER'")" = 1 ] || pg -c "create role $OWNER nologin"
[ "$(pg -c "select count(*) from pg_roles where rolname = '$WEB'")" = 1 ] || pg -c "create role $WEB login"
if [ ! -s "$SECRET" ]; then
  password="$(openssl rand -hex 24)"
  # On standard input, so it does not show in the list of running programs.
  pg <<<"set log_statement = 'none'; set password_encryption = 'scram-sha-256'; alter role $WEB password '$password';"
  ( umask 077; printf 'Database: %s\nUser: %s\nPassword: %s\n' "$DATABASE" "$WEB" "$password" >"$SECRET" )
fi
[ "$(pg -c "select count(*) from pg_database where datname = '$DATABASE'")" = 1 ] ||
  pg -c "create database $DATABASE owner $OWNER encoding 'UTF8' template template0"
pg -c "revoke all on database $DATABASE from public" -c "grant connect on database $DATABASE to $WEB"
# Before PostgreSQL 15 every account could create tables here.
pg -d "$DATABASE" -c "alter schema public owner to $OWNER" -c "revoke create on schema public from public"

# Tables, from a copy the postgres account can read ----------------------------
copy="$(mktemp -d)"
trap 'rm -rf "$copy"' EXIT
cp -r "$HERE/migrate.sh" "$HERE/migrations" "$copy/"
chown -R postgres "$copy"
runuser -u postgres -- env PGPORT="$port" PGDATABASE="$DATABASE" PGOPTIONS="-c role=$OWNER" bash "$copy/migrate.sh"

# Prove the website's own sign-in works, encrypted -------------------------------
encrypted="$(PGPASSWORD="$(sed -n 's/^Password: //p' "$SECRET")" psql -qXAt -v ON_ERROR_STOP=1 \
  "host=127.0.0.1 port=$port dbname=$DATABASE user=$WEB sslmode=require connect_timeout=10" \
  -c 'select ssl from pg_stat_ssl, (select count(*) from users) as readable where pid = pg_backend_pid()')" ||
  stop "the database is ready, but signing in as $WEB failed."
[ "$encrypted" = t ] || stop "the connection was not encrypted."

echo
echo "== Done =="
echo "PostgreSQL $version, port $port, listening on: $(pg -c 'show listen_addresses')"
echo "Database '$DATABASE' has $(pg -d "$DATABASE" -c "select count(*) from pg_tables where schemaname = 'public'") tables, and signing in as $WEB over an encrypted connection works."
echo "Cloudflare tunnel: $tunnel. It should point to: tcp://localhost:$port"
echo "The password is in $SECRET, which only root can read. Don't share it."

#!/usr/bin/env bash
# Gives the website's database sign-in a new random password. Paste this whole file into a root shell on the server.
# Only the separate PostgreSQL called "nacro" is touched. It never prints the password, so what it shows can be shared.
# Afterwards the Cloudflare Hyperdrive configuration needs the new password too.
bash <<'NACRO_FILE'
set -euo pipefail
SECRET=/root/nacro-database.txt
stop() { echo; echo "STOPPED: $*"; exit 1; }
main() {
  command -v pg_lsclusters >/dev/null || stop "this is not the VPS. Nothing was changed."
  [ "$(id -u)" = 0 ] || stop "run this as root. Nothing was changed."
  port="$(pg_lsclusters -h | awk '$2 == "nacro" {print $3}')"
  [ -n "$port" ] && [ -s "$SECRET" ] || stop "the website's database is not on this server. Nothing was changed."
  cd /
  password="$(openssl rand -hex 24)"
  runuser -u postgres -- psql -qXAt -v ON_ERROR_STOP=1 -p "$port" >/dev/null <<<"set log_statement = 'none'; set log_min_duration_statement = -1; set log_min_error_statement = 'panic';
    alter role nacro_web password '$password';" || stop "the password was not changed."
  ( umask 077; printf 'Database: nacro\nUser: nacro_web\nPassword: %s\n' "$password" >"$SECRET.new" )
  mv "$SECRET.new" "$SECRET"
  # Whoever is still signed in with the old one has to sign in again.
  runuser -u postgres -- psql -qXAt -p "$port" -c "select pg_terminate_backend(pid) from pg_stat_activity where usename = 'nacro_web'" </dev/null >/dev/null
  works="$(PGPASSWORD="$password" psql -qXAt "host=127.0.0.1 port=$port dbname=nacro user=nacro_web sslmode=require connect_timeout=10" -c 'select 1' </dev/null)" || true
  [ "$works" = 1 ] || stop "the password was changed, but signing in with it failed. Paste this block again."
  echo; echo "== Done: new password set on port $port and saved in $SECRET. Signing in with it works."
}
main
NACRO_FILE

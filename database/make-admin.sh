#!/usr/bin/env bash
# Makes a registered account an admin of the website: bash make-admin.sh name@example.com
# Runs on the database server, so nobody can do this through the website.
set -euo pipefail
[ $# = 1 ] || { echo "Usage: bash make-admin.sh name@example.com"; exit 1; }
port="$(pg_lsclusters -h | awk '$2 == "nacro" {print $3}')"
[ -n "$port" ] || { echo "The website's database is not on this server."; exit 1; }
cd /
name="$(runuser -u postgres -- psql -qXAt -v ON_ERROR_STOP=1 -v email="$1" -p "$port" -d nacro \
  <<<"update users set role = 'admin' where lower(email) = lower(:'email') returning username;")"
if [ -n "$name" ]; then echo "$name is an admin now. Refresh the website to see the Admin button."; else echo "No account uses $1. Register on the website first."; exit 1; fi

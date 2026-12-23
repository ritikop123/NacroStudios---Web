#!/usr/bin/env bash
# Shows what runs on this server, to plan where the website's database can go.
# Only reads: it installs, changes, starts and stops nothing, opens no database, and prints no passwords.
has() { command -v "$1" >/dev/null 2>&1; }
none() { grep . || echo "  none found"; }

[ "$(id -u)" = 0 ] || echo "Note: run this with sudo, or some lines will be missing."

echo "== Server"
( . /etc/os-release 2>/dev/null; echo "  $PRETTY_NAME, $(uname -m), $(nproc) processors" )
awk '/MemTotal/ {t=$2} /MemAvailable/ {a=$2} /SwapTotal/ {s=$2} END {printf "  Memory: %d MB, %d MB available, swap %d MB\n", t/1024, a/1024, s/1024}' /proc/meminfo
echo "  Disk: $(df -h / | awk 'NR==2 {print $2 ", " $4 " free"}')"

echo "== Database programs running (program, how many processes)"
ps -eo comm= | grep -Ei '^(postgres|postmaster|mysqld|mariadbd|mongod|redis-server|valkey-server|clickhouse)' | sort | uniq -c | awk '{print "  " $2 ", " $1}' | none

echo "== PostgreSQL installed on the server itself"
if has pg_lsclusters; then pg_lsclusters -h | awk '{print "  version " $1 ", " $2 ", port " $3 ", " $4}' | none; else echo "  none found"; fi

echo "== Ports programs listen on (address, program)"
if has ss; then
  ss -Hltnp | awk '{p = "?"; if (match($0, /\(\("[^"]+"/)) p = substr($0, RSTART + 3, RLENGTH - 4); print "  " $4 "  " p}' | sort -u | none
else echo "  could not look: ss is missing"; fi

echo "== Docker containers (name, image, status, ports)"
if has docker; then docker ps -a --format '  {{.Names}} | {{.Image}} | {{.Status}} | {{.Ports}}' 2>/dev/null | none; else echo "  no Docker"; fi

echo "== Cloudflare tunnel"
if pgrep -x cloudflared >/dev/null 2>&1; then echo "  cloudflared is running"; else echo "  cloudflared is not running"; fi
if has systemctl; then
  systemctl list-units --all --plain --no-legend 'cloudflared*' 2>/dev/null | awk '{print "  service " $1 ": " $3 ", " $4}'
fi
routes=0
for file in /etc/cloudflared/config.y*ml /root/.cloudflared/config.y*ml /home/*/.cloudflared/config.y*ml; do
  [ -r "$file" ] || continue
  routes=1
  echo "  routes in $file:"
  # Only the public names and where they lead, with any sign-in part of an address left out.
  grep -E '^[[:space:]]*(-[[:space:]]*)?(hostname|service):' "$file" | sed -E 's#//[^/@]*@#//#; s/^/  /'
done
[ "$routes" = 1 ] || echo "  no routes file here, so its routes are probably set in the Cloudflare dashboard"

echo "== Nothing was changed"

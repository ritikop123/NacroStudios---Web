#!/usr/bin/env bash
# Prints the setup as one block to paste into a root shell on the server.
set -euo pipefail
cd "$(dirname "$0")"
echo "mkdir -p /root/nacro-setup/migrations && cd /root/nacro-setup"
for file in setup.sh migrate.sh make-admin.sh migrations/*.sql; do
  echo "cat > $file <<'NACRO_FILE'"
  # Without the comments and empty lines, to keep the block short. The first line of a script stays.
  awk 'NR == 1 && /^#!/ || !/^[[:space:]]*(#|--|$)/' "$file"
  echo "NACRO_FILE"
done
echo "bash setup.sh"

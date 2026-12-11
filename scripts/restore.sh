#!/usr/bin/env bash
set -euo pipefail

file=${1:?Usage: scripts/restore.sh backups/<file>.dump}
[[ -f "$file" ]] || { echo "File not found: $file" >&2; exit 1; }
file=$(cd "$(dirname "$file")" && pwd)/$(basename "$file")

cd "$(dirname "$0")/.."
export COMPOSE_FILE=${COMPOSE_FILE:-compose.yaml:compose.prod.yaml}
export APP_IMAGE=${APP_IMAGE:-$(cat .deploy/current-image 2>/dev/null || echo tiketkampus:local)}
compose=(docker compose)

read -r -p "This replaces all data in the database with $file. Type RESTORE to continue: " answer
[[ "$answer" == "RESTORE" ]] || { echo "Cancelled."; exit 1; }

"${compose[@]}" stop app
"${compose[@]}" exec -T db sh -c \
  'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner --single-transaction' < "$file"
"${compose[@]}" start app
echo "Restore done from $file"

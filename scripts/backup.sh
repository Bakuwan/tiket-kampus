#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
export COMPOSE_FILE=${COMPOSE_FILE:-compose.yaml:compose.prod.yaml}
export APP_IMAGE=${APP_IMAGE:-$(cat .deploy/current-image 2>/dev/null || echo tiketkampus:local)}
compose=(docker compose)
keep=${BACKUP_KEEP:-7}

umask 077
mkdir -p backups
file="backups/tiketkampus-$(date -u +%Y%m%dT%H%M%SZ).dump"
"${compose[@]}" exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$file"
echo "Backup: $file ($(du -h "$file" | cut -f1))"

if [[ -n "${BACKUP_S3_URI:-}" ]]; then
  aws s3 cp "$file" "${BACKUP_S3_URI%/}/"
fi

# Keep only the newest local dumps.
ls -1t backups/tiketkampus-*.dump | tail -n +"$((keep + 1))" | xargs -r rm --

#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
export COMPOSE_FILE=${COMPOSE_FILE:-compose.yaml:compose.prod.yaml}
compose=(docker compose)
state_dir=.deploy
mkdir -p "$state_dir"
previous_image=$(cat "$state_dir/current-image" 2>/dev/null || true)

image=${1:-}
if [[ -z "$image" ]]; then
  image="tiketkampus:$(git rev-parse --short HEAD)"
  APP_IMAGE="$image" "${compose[@]}" build app
elif ! docker image inspect "$image" >/dev/null 2>&1; then
  docker pull "$image"
fi
export APP_IMAGE="$image"
echo "Deploying $APP_IMAGE"

"${compose[@]}" up -d --wait db
# Migrations are forward only: a rollback restores the old image, not the old schema.
"${compose[@]}" run --rm --no-deps app npm run db:migrate

if "${compose[@]}" up -d --no-build --remove-orphans --wait --wait-timeout 120 \
  && "${compose[@]}" exec -T app node -e "fetch('http://127.0.0.1:3000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"; then
  echo "$APP_IMAGE" > "$state_dir/current-image"
  echo "Deploy OK: $APP_IMAGE"
  exit 0
fi

echo "Health check failed for $APP_IMAGE" >&2
if [[ -n "$previous_image" && "$previous_image" != "$APP_IMAGE" ]]; then
  echo "Rolling back to $previous_image" >&2
  APP_IMAGE="$previous_image" "${compose[@]}" up -d --no-build --wait --wait-timeout 120 app
fi
exit 1

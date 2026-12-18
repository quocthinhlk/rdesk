#!/usr/bin/env sh
# task e2e:down: stop the fake agent and the e2e services; --keep-data keeps the database volume.
set -eu
cd "$(dirname "$0")/../.."
if [ -f .e2e/fakeagent.pid ]; then
  kill "$(cat .e2e/fakeagent.pid)" 2>/dev/null || true
  rm -f .e2e/fakeagent.pid
fi
if [ -f .env ]; then
  VOL="-v"
  [ "${1:-}" = "--keep-data" ] && VOL=""
  set -a; . ./.env; set +a
  RDESK_TURN_SECRET="${RDESK_TURN_SECRET:-unused}" \
    docker compose -p rdesk-e2e --env-file .env -f deploy/docker-compose.dev.yml -f deploy/docker-compose.e2e.yml down $VOL
fi
rm -rf .e2e/state

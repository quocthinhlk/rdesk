#!/usr/bin/env sh
# task e2e:down: stop the fake agent and the e2e services; --keep-data keeps the database volume.
set -eu
cd "$(dirname "$0")/../.."
if [ -f .e2e/fakeagent.pid ]; then
  PID=$(cat .e2e/fakeagent.pid)
  kill "$PID" 2>/dev/null || true
  # Wait for it to exit: a new agent started right after would find the debug port still taken.
  i=0
  while kill -0 "$PID" 2>/dev/null && [ "$i" -lt 100 ]; do sleep 0.1; i=$((i + 1)); done
  kill -9 "$PID" 2>/dev/null || true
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
# The seeded admin's password and TOTP secret belong to the database that was just removed.
[ "${1:-}" = "--keep-data" ] || rm -f .e2e/admin.json .e2e/playwright-totp-step-*

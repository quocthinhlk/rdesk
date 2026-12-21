#!/usr/bin/env sh
# task e2e:up: dev services + coturn + server, then a fake agent on the host, enrolled with a fresh token.
# The fake agent is built and run on the host on purpose: it is a test tool and must not be in any image.
set -eu
cd "$(dirname "$0")/../.."

[ -f .env ] || { echo "Missing .env. Run: cp .env.example .env and fill it in (see .env.example)." >&2; exit 1; }
set -a; . ./.env; set +a
: "${RDESK_TURN_SECRET:?set RDESK_TURN_SECRET in .env (openssl rand -hex 24)}"

PORT="${RDESK_HTTP_PORT:-8080}"
DEBUG_PORT="${E2E_DEBUG_PORT:-9191}"
USERNAME="${E2E_USERNAME:-e2e}"
PASSWORD="${E2E_PASSWORD:-e2e-password-0123456789}"
# A fixed TOTP secret (RDESK_ENV=dev only) so that a browser or a test can sign in: base32 of 20 bytes.
TOTP_SECRET="${E2E_TOTP_SECRET:-JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP}"
COMPOSE="docker compose -p rdesk-e2e --env-file .env -f deploy/docker-compose.dev.yml -f deploy/docker-compose.e2e.yml"

"$(dirname "$0")/e2e-down.sh" --keep-data >/dev/null 2>&1 || true
mkdir -p .e2e
ROOT=$(pwd)

# The web service (Caddy) serves the built viewer.
pnpm -C web install --frozen-lockfile >/dev/null
pnpm -C web --filter @rdesk/viewer build >/dev/null

$COMPOSE up -d --build --wait

# The owner exists after the first run; bootstrap fails harmlessly when it does.
CODE=$(go -C server run ../deploy/scripts/totp.go "$TOTP_SECRET")
printf '%s\n%s\n%s\n' "$PASSWORD" "$PASSWORD" "$CODE" |
  $COMPOSE run --rm -T migrate admin bootstrap --username "$USERNAME" --org-name e2e --totp-secret "$TOTP_SECRET" >/dev/null 2>"$ROOT/.e2e/bootstrap.log" ||
  grep -q "already exists" .e2e/bootstrap.log || { cat .e2e/bootstrap.log >&2; exit 1; }

TOKEN=$($COMPOSE run --rm -T migrate admin token create --org "$USERNAME" 2>/dev/null | tail -n 1)
case "$TOKEN" in rdt_*) ;; *) echo "Could not create an enrollment token (got: '$TOKEN')." >&2; exit 1 ;; esac

go -C server build -o ../.e2e/fakeagent ./cmd/fakeagent
rm -rf .e2e/state
START=$(date +%s)
.e2e/fakeagent --server "http://localhost:$PORT" --token "$TOKEN" --state-dir .e2e/state --sandbox .e2e/sandbox \
  --debug-addr "127.0.0.1:$DEBUG_PORT" >.e2e/fakeagent.log 2>&1 &
echo $! >.e2e/fakeagent.pid

i=0
until curl -fsS "http://127.0.0.1:$DEBUG_PORT/debug/state" 2>/dev/null | grep -q '"connected":true'; do
  i=$((i + 1))
  if [ "$i" -gt 50 ]; then
    echo "fakeagent was not ONLINE after 5 seconds; see .e2e/fakeagent.log" >&2
    exit 1
  fi
  sleep 0.1
done
echo "fakeagent ONLINE after $(( $(date +%s) - START )) s"
echo "web:           http://localhost:${E2E_WEB_PORT:-8088}"
echo "server:        http://localhost:$PORT"
echo "sign in:       $USERNAME / $PASSWORD / TOTP secret $TOTP_SECRET"
echo "fakeagent:     http://127.0.0.1:$DEBUG_PORT/debug/state (log: .e2e/fakeagent.log)"

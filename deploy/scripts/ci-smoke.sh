#!/usr/bin/env sh
# CI smoke test: the real server binary against a PostgreSQL service, with the fake agent enrolled by
# a token from the CLI. Expects RDESK_DATABASE_URL, RDESK_DATA_KEY and RDESK_PUBLIC_URL in the environment
# and the binaries in server/bin. Fails unless the fake agent is ONLINE within 5 seconds.
set -eu
cd "$(dirname "$0")/../.."
export RDESK_ENV=dev RDESK_HTTP_ADDR=127.0.0.1:18080 RDESK_METRICS_ADDR=127.0.0.1:19090
BIN=server/bin
WORK=$(mktemp -d)
trap 'kill $(cat "$WORK"/*.pid 2>/dev/null) 2>/dev/null || true' EXIT

$BIN/server migrate up
SECRET=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP
CODE=$(go -C server run ../deploy/scripts/totp.go "$SECRET")
printf 'ci-password-0123456789\nci-password-0123456789\n%s\n' "$CODE" |
  $BIN/server admin bootstrap --email ci@rdesk.local --org-name ci --totp-secret "$SECRET" >/dev/null
TOKEN=$($BIN/server admin token create | tail -n 1)

$BIN/server serve --role=all >"$WORK/server.log" 2>&1 &
echo $! >"$WORK/server.pid"
i=0; until curl -fsS http://127.0.0.1:18080/readyz >/dev/null 2>&1; do
  i=$((i + 1)); [ "$i" -gt 100 ] && { cat "$WORK/server.log"; echo "server did not start" >&2; exit 1; }; sleep 0.1
done

$BIN/fakeagent --server http://127.0.0.1:18080 --token "$TOKEN" --state-dir "$WORK/state" --sandbox "$WORK/sandbox" \
  --debug-addr 127.0.0.1:19191 >"$WORK/agent.log" 2>&1 &
echo $! >"$WORK/agent.pid"
i=0; until curl -fsS http://127.0.0.1:19191/debug/state 2>/dev/null | grep -q '"connected":true'; do
  i=$((i + 1)); [ "$i" -gt 50 ] && { cat "$WORK/agent.log" "$WORK/server.log"; echo "fakeagent not ONLINE within 5 s" >&2; exit 1; }; sleep 0.1
done
echo "fakeagent ONLINE"

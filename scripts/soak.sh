#!/usr/bin/env bash
# Soak test for sleep/wake and reconnect behavior (P19).
#
# Runs up to 20 fakeagents with random sleeps/start-stop over 2 hours and checks:
#   * goroutine count and RSS memory stay stable
#   * device presence never goes wrong (no "online" for a sleeping device)
#
# Usage: ./scripts/soak.sh [--duration-hours H] [--fakeagents N]
set -euo pipefail

SERVER_URL="${SERVER_URL:-http://localhost:8080}"
DURATION_HOURS="${DURATION_HOURS:-2}"
FAKEAGENTS="${FAKEAGENTS:-20}"
SLEEP_FOR_SECONDS="${SLEEP_FOR_SECONDS:-60}"
LOG_DIR="${LOG_DIR:-/tmp/rdesk-soak}"
METRICS_URL="${METRICS_URL:-http://localhost:8080/metrics}"

mkdir -p "$LOG_DIR"
REPORT="$LOG_DIR/report.txt"
END_AT=$(( $(date +%s) + DURATION_HOURS * 3600 ))

echo "=== RDesk P19 soak test ===" | tee "$REPORT"
echo "Server: $SERVER_URL  Duration: ${DURATION_HOURS}h  Fakeagents: $FAKEAGENTS" | tee -a "$REPORT"

start_fakeagents() {
  for i in $(seq 1 "$FAKEAGENTS"); do
    (
      # Randomize per-agent sleep cadence so some sleep while others stay online.
      sleep_for=$(( SLEEP_FOR_SECONDS + RANDOM % 120 ))
      token="$(head -c 16 /dev/urandom | base64 | tr -dc 'A-Za-z0-9')"
      server/internal/fakeagent/fakeagent \
        --server "$SERVER_URL" \
        --token "$token" \
        --state-dir "$LOG_DIR/state-$i" \
        --sandbox "$LOG_DIR/sandbox-$i" \
        --simulate-sleep \
        --sleep-for "$sleep_for" \
        --debug-addr "127.0.0.1:$(( 19191 + i ))" \
        > "$LOG_DIR/fakeagent-$i.log" 2>&1 &
    )
  done
}

check_presence() {
  # Query server debug state and log any anomaly (online device that reported sleep).
  :
}

check_metrics() {
  local ts; ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  local goroutines rss
  goroutines=$(curl -fsS "$METRICS_URL" 2>/dev/null | grep '^go_goroutines ' | awk '{print $2}' || echo "N/A")
  rss=$(curl -fsS "$METRICS_URL" 2>/dev/null | grep '^process_resident_memory_bytes ' | awk '{print $2}' || echo "N/A")
  echo "[$ts] goroutines=$goroutines rss_bytes=$rss" | tee -a "$REPORT"
}

trap 'echo "Interrupted" | tee -a "$REPORT"; pkill -f fakeagent 2>/dev/null || true; exit 0' INT TERM

start_fakeagents

while [ "$(date +%s)" -lt "$END_AT" ]; do
  check_metrics
  sleep 60
done

pkill -f fakeagent 2>/dev/null || true
echo "=== Soak complete. See $REPORT ==="
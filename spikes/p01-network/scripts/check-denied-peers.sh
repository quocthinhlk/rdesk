#!/bin/sh
# Verifies that coturn refuses to relay to private addresses and to the VPS itself.
# Run from a machine other than the VPS. Needs docker and curl.
#   DOMAIN=... TURN_DOMAIN=... VPS_IP=... SPIKE_KEY=... scripts/check-denied-peers.sh
set -eu
: "${DOMAIN:?}" "${TURN_DOMAIN:?}" "${VPS_IP:?}" "${SPIKE_KEY:?}"

creds=$(curl -fsS ${CURL_OPTS:-} "${CREDS_BASE:-https://$DOMAIN}/creds?key=$SPIKE_KEY")
user=$(printf %s "$creds" | sed -n 's/.*"username":"\([^"]*\)".*/\1/p')
pass=$(printf %s "$creds" | sed -n 's/.*"credential":"\([^"]*\)".*/\1/p')
[ -n "$user" ] && [ -n "$pass" ] || { echo "cannot parse /creds" >&2; exit 1; }

probe() {
  docker run --rm ${DOCKER_OPTS:-} --entrypoint timeout coturn/coturn:4.19.2 15 \
    turnutils_uclient -v -c -n 1 -m 1 -u "$user" -w "$pass" -e "$1" -r 9 "$TURN_DOMAIN" 2>&1 || true
}

failed=0
check() { # peer, expected: denied|allowed
  out=$(probe "$1")
  if ! printf %s "$out" | grep -q 'allocate response received'; then got=no-allocation
  elif printf %s "$out" | grep -q 'channel bind: error 403'; then got=denied
  elif printf %s "$out" | grep -q 'success: 0x'; then got=allowed
  else got=unknown; fi
  if [ "$got" = "$2" ]; then verdict=PASS; else verdict=FAIL; failed=1; fi
  printf '%-4s %-18s expected=%-8s got=%s\n' "$verdict" "$1" "$2" "$got"
}

for peer in 10.0.0.1 172.16.0.1 172.31.255.254 192.168.1.1 127.0.0.1 169.254.169.254 100.64.0.1 "$VPS_IP"; do
  check "$peer" denied
done
# Control: TEST-NET-3 is not denied, so a pass above is not just a broken setup.
check 203.0.113.1 allowed
exit $failed

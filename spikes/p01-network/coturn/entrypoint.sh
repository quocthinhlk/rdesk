#!/bin/sh
# Waits for the certificate issued by Caddy, then builds the final config in tmpfs.
set -eu

: "${TURN_DOMAIN:?}" "${TURN_SECRET:?}" "${VPS_IP:?}" "${CERT_CA_DIR:?}"

cert="/caddy-data/caddy/certificates/${CERT_CA_DIR}/${TURN_DOMAIN}/${TURN_DOMAIN}.crt"
key="${cert%.crt}.key"

waited=0
until [ -s "$cert" ] && [ -s "$key" ]; do
  [ $((waited % 30)) -eq 0 ] && echo "waiting for certificate: $cert"
  sleep 2
  waited=$((waited + 2))
done

# Without these, coturn also relays from Docker bridge addresses, which peers cannot reach.
local_ip="${VPS_PRIVATE_IP:-$VPS_IP}"

conf=/run/coturn/turnserver.conf
umask 077
cp /etc/coturn/turnserver.conf "$conf"
{
  echo "realm=${TURN_DOMAIN}"
  echo "static-auth-secret=${TURN_SECRET}"
  echo "cert=${cert}"
  echo "pkey=${key}"
  echo "listening-ip=${local_ip}"
  # The SNI router reaches coturn over loopback.
  echo "listening-ip=127.0.0.1"
  echo "relay-ip=${local_ip}"
  echo "denied-peer-ip=${VPS_IP}"
  if [ -n "${VPS_PRIVATE_IP:-}" ]; then
    echo "external-ip=${VPS_IP}/${VPS_PRIVATE_IP}"
    echo "denied-peer-ip=${VPS_PRIVATE_IP}"
  else
    echo "external-ip=${VPS_IP}"
  fi
} >>"$conf"

exec turnserver -c "$conf"

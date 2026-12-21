#!/bin/sh
# Builds the final config in tmpfs so the secret never reaches the disk or the process list.
set -eu
: "${TURN_DOMAIN:?}" "${TURN_SECRET:?}" "${VPS_IP:?}"
conf=/run/coturn/turnserver.conf
umask 077
cp /etc/coturn/turnserver.conf "$conf"
{
  echo "realm=${TURN_DOMAIN}"
  echo "static-auth-secret=${TURN_SECRET}"
  echo "cert=/etc/letsencrypt/live/${TURN_DOMAIN}/fullchain.pem"
  echo "pkey=/etc/letsencrypt/live/${TURN_DOMAIN}/privkey.pem"
  echo "listening-ip=${VPS_IP}"
  echo "relay-ip=${VPS_IP}"
  echo "external-ip=${VPS_IP}"
  echo "denied-peer-ip=${VPS_IP}"
} >>"$conf"
exec turnserver -c "$conf"

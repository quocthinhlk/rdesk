#!/bin/sh
# nginx and coturn read the certificate only at start or reload.
case " $RENEWED_DOMAINS " in *" hollytrang.tech "*) ;; *) exit 0 ;; esac
systemctl reload nginx
docker restart rdesk-coturn-1

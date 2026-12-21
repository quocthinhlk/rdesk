# Triển khai VPS

Production chạy tại `https://hollytrang.tech`, thư mục `/opt/rdesk` trên VPS Ubuntu. nginx của máy chủ đứng trước
([ADR-0018](../adr/0018-nginx-production-proxy.md)); PostgreSQL, server và coturn chạy bằng Docker Compose.

| File trong repo | Vị trí trên VPS |
|---|---|
| `deploy/docker-compose.prod.yml`, `deploy/coturn/` | dùng tại chỗ trong `/opt/rdesk` |
| `deploy/nginx/rdesk.conf` | `/etc/nginx/sites-available/`, có symlink ở `sites-enabled/` |
| `deploy/nginx/rdesk-headers.conf` | `/etc/nginx/snippets/` |
| `deploy/scripts/cert-renewed.sh` | `/etc/letsencrypt/renewal-hooks/deploy/rdesk.sh` |

## Cài lần đầu

1. Trỏ bản ghi A của tên miền về VPS. Clone repo vào `/opt/rdesk`.
2. Tạo `/opt/rdesk/.env` với quyền 600. Các biến cần có: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`,
   `RDESK_DATA_KEY`, `RDESK_PUBLIC_URL`, `RDESK_HTTP_PORT` (8090), `TURN_DOMAIN`, `VPS_IP`, `RDESK_TURN_SECRET`,
   `RDESK_TURN_URLS`, `RDESK_STUN_URLS` (xem cuối `.env.example`).
3. Lấy chứng chỉ trước khi bật `rdesk.conf`, vì nginx và coturn cần file cert để khởi động. Khi đó chỉ bật khối
   `listen 80` của `rdesk.conf`, rồi chạy:
   `certbot certonly --webroot -w /var/www/letsencrypt -d hollytrang.tech -d www.hollytrang.tech`
4. Mở firewall cho TURN: 3478/tcp, 3478/udp, 5349/tcp, 49160:49200/udp.
5. Build web và chạy dịch vụ như mục Cập nhật.
6. **Trước khi bật khối HTTPS của nginx**, thay mật khẩu mặc định `admin/123456` (lệnh hỏi mật khẩu mới):
   `docker compose --env-file .env -f deploy/docker-compose.prod.yml run --rm server admin user reset-password --username admin`
7. Bật toàn bộ `rdesk.conf`, chạy `nginx -t && systemctl reload nginx`.

## Cập nhật

```sh
cd /opt/rdesk
git pull --ff-only
docker run --rm -v "$PWD/web:/web" -w /web node:24-alpine \
  sh -c "npm i -g pnpm@12.29.0 && pnpm install --frozen-lockfile && pnpm --filter @rdesk/viewer build"
docker compose --env-file .env -f deploy/docker-compose.prod.yml up -d --build
curl -fsS http://127.0.0.1:8090/readyz
```

Migration tự chạy trước khi server khởi động. Phiên bản pnpm phải khớp `packageManager` trong `web/package.json`.

## Sao lưu

Chưa có sao lưu tự động. Cần giữ một bản của `/opt/rdesk/.env` ở nơi an toàn: mất `RDESK_DATA_KEY` thì mọi TOTP phải
đăng ký lại. Sao lưu database:

```sh
docker exec rdesk-postgres-1 sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > rdesk-$(date +%F).sql.gz
```

# deploy

- `docker-compose.dev.yml`: PostgreSQL cho máy dev. Chạy bằng `task up`, dừng bằng `task down`.
- `docker-compose.prod.yml`, `Caddyfile`, `turnserver.conf`: thêm khi triển khai VPS.
- [scripts/](scripts/): script vận hành.

Cấu hình TURN thử nghiệm nằm ở [spikes/p01-network](../spikes/p01-network/).

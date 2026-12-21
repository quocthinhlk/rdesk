# deploy

- `docker-compose.dev.yml`: PostgreSQL cho máy dev. Chạy bằng `task up`, dừng bằng `task down`.
- `docker-compose.prod.yml`, `nginx/`, `coturn/`: production trên VPS. Cách triển khai: [docs/ops/deploy.md](../docs/ops/deploy.md).
- [scripts/](scripts/): script vận hành.

Cấu hình TURN thử nghiệm nằm ở [spikes/p01-network](../spikes/p01-network/).

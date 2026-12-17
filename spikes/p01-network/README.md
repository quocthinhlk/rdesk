# Spike P01: kiểm tra đường mạng

Trang `/test` cho biết STUN, TURN và WSS có đi được từ một mạng bất kỳ tới VPS hay không.
Đây là code thử nghiệm, không dùng cho production. Server này cũng phục vụ trang `/viewer` của [spike P02](../p02-media/README.md). Kết quả ghi vào [docs/poc/P01-network.md](../../docs/poc/P01-network.md).

## 1. Chuẩn bị VPS

- Docker Compose từ bản 2.24.4 trở lên (file override dùng `!override`).
- Bản ghi A của `DOMAIN` và `TURN_DOMAIN` trỏ thẳng về VPS. Nếu dùng Cloudflare, chọn "DNS only".
- Không có bản ghi AAAA, vì spike chỉ chạy IPv4.
- Mở firewall, gồm cả firewall của nhà cung cấp VPS:

| Cổng | Giao thức | Dùng cho |
|---|---|---|
| 80, 443 | TCP | Caddy, ACME, TURNS 443 |
| 3478 | UDP và TCP | STUN, TURN |
| 5349 | TCP | TURNS |
| 49160-49200 | UDP | Cổng relay |

## 2. Cấu hình

```sh
cp .env.example .env
openssl rand -hex 32   # TURN_SECRET
openssl rand -hex 32   # SPIKE_KEY
ip -4 addr             # card mạng có IP public không?
```

Nếu card mạng của VPS chỉ có IP private (NAT 1:1), điền IP đó vào `VPS_PRIVATE_IP`.

## 3. Chạy

Nên bật luôn cấu hình (e) để chỉ phải thử một lần ở công ty. Đặt `TURN_TLS_443_ENABLED=true` trong `.env` rồi chạy:

```sh
docker compose -f docker-compose.yml -f docker-compose.sni443.yml up -d --build
docker compose logs -f coturn
```

Khi đó nginx nhận cổng 443 và đọc SNI: `TURN_DOMAIN` đi tới coturn:5349, phần còn lại đi tới Caddy. Không cần IP thứ hai.

Để chạy không có (e), giữ `TURN_TLS_443_ENABLED=false` và dùng `docker compose up -d --build`.

Lần đầu, coturn in `waiting for certificate` cho tới khi Caddy lấy được cert. File cert trong volume `caddy-data`:

```
/data/caddy/certificates/acme-v02.api.letsencrypt.org-directory/<TURN_DOMAIN>/<TURN_DOMAIN>.crt
/data/caddy/certificates/acme-v02.api.letsencrypt.org-directory/<TURN_DOMAIN>/<TURN_DOMAIN>.key
```

coturn không tự nạp cert mới. Nếu giữ spike đủ lâu để cert được gia hạn, hãy chạy `docker compose restart coturn`.

## 4. Đo

Trên từng máy, mở `https://<DOMAIN>/test`:

1. Chọn nơi chạy, nhập `SPIKE_KEY`, bấm **Chạy kiểm tra**. Nếu mọi cấu hình đều bị chặn, việc này mất khoảng một phút.
2. Bấm **Copy kết quả JSON**.
3. Bấm vào biểu tượng cạnh thanh địa chỉ, xem cert do ai cấp. Nếu không phải Let's Encrypt thì mạng có TLS inspection.

Cách đọc kết quả:

- **OK** ở (a) nghĩa là có candidate `srflx`. **OK** ở (b) đến (e) nghĩa là coturn đã cấp candidate `relay` qua đúng giao thức đó.
- Trang chỉ gom candidate, không truyền media. OK chưa chứng minh băng thông hay độ ổn định.
- Một dòng lỗi `701 ... host lookup` đi kèm kết quả OK là vô hại. Nó đã xuất hiện khi thử local dù candidate vẫn có.
- Lỗi `486` nghĩa là coturn hết quota. Đợi 2 phút rồi chạy lại.

## 5. Kiểm tra coturn chặn IP private

Chạy từ máy khác VPS, cần Docker và curl:

```sh
DOMAIN=... TURN_DOMAIN=... VPS_IP=... SPIKE_KEY=... scripts/check-denied-peers.sh
```

Mọi dòng phải là `PASS`. Dòng cuối là đối chứng: một IP được phép, để chắc rằng coturn không chặn tất cả.

## 6. Dọn dẹp

`SPIKE_KEY` nằm trên URL và ai có nó đều dùng được TURN, nên hãy tắt spike khi đo xong. Dùng đúng các file `-f` như lúc chạy:

```sh
docker compose -f docker-compose.yml -f docker-compose.sni443.yml down -v
```

`down -v` xóa cả cert. Tránh lặp lại nhiều lần trong tuần vì Let's Encrypt giới hạn số cert trùng nhau.

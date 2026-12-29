# Hướng dẫn Triển khai & Vận hành — MTS | P14G DSAPP

- **Tên sản phẩm**: `MTS | P14G DSAPP` (xây dựng từ Appsmith CE đã rebrand & loại bỏ các mục Business/Enterprise không dùng được)
- **Domain production**: `https://p14g-dsapp.lavn.qzz.io`
- **Email hỗ trợ**: `p14g@mtsc.vn`
- **Nhánh Git**: `mts-p14g-dsapp`
- **Thư mục triển khai**: `deploy/mts-p14g-dsapp/`

---

## 1. Yêu cầu hạ tầng

| Hạng mục | Tối thiểu (Testing / Nội bộ nhỏ) | Khuyến nghị (Production) |
| :--- | :--- | :--- |
| CPU | 2–4 vCPU | 4+ vCPU |
| RAM | 8 GB (+ 4 GB swap khi build) | 16 GB RAM |
| Ổ cứng | 30 GB SSD | 50+ GB SSD (cho image + MongoDB + backup) |
| OS | Ubuntu 22.04 / 24.04 LTS | Ubuntu 24.04 LTS |
| Phần mềm | Docker Engine ≥ 24, Docker Compose v2 | Docker Engine ≥ 26, Docker Compose v2 |

Kiểm tra nhanh trên máy chủ:
```bash
docker --version
docker compose version
free -h
df -h /
```

---

## 2. Cấu hình biến môi trường (`.env`)

Di chuyển vào thư mục triển khai và tạo file `.env` từ mẫu:

```bash
cd deploy/mts-p14g-dsapp
cp .env.example .env
```

Sinh 2 khoá mã hoá bắt buộc (lưu giữ cẩn thận, **tuyệt đối không thay đổi** sau khi đã có dữ liệu):

```bash
echo "APPSMITH_ENCRYPTION_PASSWORD=$(openssl rand -hex 32)"
echo "APPSMITH_ENCRYPTION_SALT=$(openssl rand -hex 32)"
```

Mở `.env` và điền các giá trị chính:

```env
APP_VERSION=v1.0.0-mts-p14g-dsapp
HTTP_PORT=8080
HTTPS_PORT=8443

APPSMITH_INSTANCE_NAME="MTS | P14G DSAPP"
APPSMITH_BASE_URL=https://p14g-dsapp.lavn.qzz.io
APPSMITH_ADMIN_EMAILS=p14g@mtsc.vn
APPSMITH_MAIL_SUPPORT=p14g@mtsc.vn
APPSMITH_REPLY_TO=p14g@mtsc.vn

APPSMITH_ENCRYPTION_PASSWORD=<chuỗi_hex_32_byte>
APPSMITH_ENCRYPTION_SALT=<chuỗi_hex_32_byte>

APPSMITH_DISABLE_TELEMETRY=true
APPSMITH_DISABLE_INTERCOM=true
APPSMITH_DISABLE_BETTERBUGS=true
```

---

## 3. Build & Khởi chạy bằng Docker Compose

`deploy/mts-p14g-dsapp/Dockerfile` sử dụng kiến trúc **multi-stage build**:
1. **`server-builder`** (`maven:3.9-eclipse-temurin-25`): build backend Java (`server.jar` + plugins MongoDB).
2. **`client-builder`** (`node:24-bookworm`): build frontend React, RTS (Real-Time Server) và MCP server.
3. **Runtime** (`appsmith/base-ce:release`): đóng gói toàn bộ ứng dụng cùng MongoDB, Redis, Nginx và Supervisor.

Thực hiện build & khởi chạy:

```bash
cd deploy/mts-p14g-dsapp

# Build image (lần đầu mất khoảng 10–25 phút tuỳ CPU/mạng)
DOCKER_BUILDKIT=1 docker compose build

# Khởi chạy container ở chế độ nền
docker compose up -d mts-p14g-dsapp

# Theo dõi trạng thái khởi động và healthcheck
docker compose ps
docker compose logs -f mts-p14g-dsapp
```

Khi `STATUS` chuyển sang `(healthy)`, kiểm tra nhanh:

```bash
curl -sf http://localhost:8080/api/v1/health
curl -s http://localhost:8080/ | grep -i "<title>"
# Kỳ vọng: <title>MTS | P14G DSAPP</title>
```

---

## 4. Map domain `p14g-dsapp.lavn.qzz.io` trên Cloudflare

Có 2 phương án. **Khuyến nghị Phương án 1 (Cloudflare Tunnel)** nếu muốn bảo mật tối đa (không cần mở port 80/443 trên firewall VPS, tự động có HTTPS).

### Phương án 1 (Khuyến nghị): Cloudflare Tunnel (`cloudflared`)

1. Đăng nhập **Cloudflare Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel**.
2. Chọn **Cloudflared** → đặt tên `mts-p14g-dsapp` → **Save tunnel**.
3. Copy **Tunnel Token** (chuỗi sau `--token ...`) và điền vào `.env`:
   ```env
   CLOUDFLARE_TUNNEL_TOKEN=<token_của_bạn>
   ```
4. Ở tab **Public Hostname** trong cấu hình Tunnel:
   - **Subdomain**: `p14g-dsapp`
   - **Domain**: `lavn.qzz.io`
   - **Service Type**: `HTTP`
   - **URL**: `mts-p14g-dsapp:80`
5. Khởi chạy kèm profile `cloudflare-tunnel`:
   ```bash
   cd deploy/mts-p14g-dsapp
   docker compose --profile cloudflare-tunnel up -d
   docker compose ps
   ```
6. Truy cập `https://p14g-dsapp.lavn.qzz.io` để kiểm tra.

### Phương án 2: Cloudflare DNS Proxy (A Record) + IP tĩnh VPS

1. Tạo API Token tại Cloudflare (**My Profile → API Tokens → Create Token**):
   - Quyền: **Zone → DNS → Edit** (chỉ giới hạn cho zone `lavn.qzz.io`).
2. Chạy script tự động có sẵn trong repo:
   ```bash
   cd deploy/mts-p14g-dsapp
   CLOUDFLARE_API_TOKEN="<cf_token>" \
   TARGET_IP="<ip_public_vps>" \
   ./scripts/cloudflare-dns-map.sh
   ```
3. Kiểm tra trong Cloudflare Dashboard cho zone `lavn.qzz.io`:
   - **DNS**: bản ghi `A` `p14g-dsapp` → `<ip_public_vps>`, **Proxy status = Proxied (mây cam)**.
   - **Network → WebSockets**: **BẬT (ON)** — *bắt buộc để tính năng cộng tác/realtime (RTS) hoạt động*.
   - **SSL/TLS → Overview**:
     - Khuyến nghị `Full (strict)` nếu cài Cloudflare Origin Certificate vào reverse proxy (Nginx/Caddy/Traefik) trước container.
     - Hoặc `Flexible` nếu VPS chỉ mở port 80 (lưu ý `HTTP_PORT=80` trong `.env`).

---

## 5. Thiết lập ban đầu sau khi lên domain

1. Truy cập `https://p14g-dsapp.lavn.qzz.io`.
2. Tạo tài khoản **Administrator** đầu tiên (dùng email nằm trong `APPSMITH_ADMIN_EMAILS`, ví dụ `p14g@mtsc.vn`).
3. Vào **Admin Settings → Organisation → Email** để cấu hình SMTP (hoặc cấu hình sẵn qua `.env`):
   - **From Email**: `p14g@mtsc.vn`
   - **Reply-To Email**: `p14g@mtsc.vn`
   - Nhấn **Send test email** để xác nhận email mang thương hiệu `MTS | P14G DSAPP`.
4. Kiểm tra các mục **Admin Settings**:
   - Chỉ hiển thị các mục hoạt động được ở bản CE (*Account*, *General*, *Email*, *AI Assistant*, *Authentication: Google/GitHub/Form*, *Account recovery*, *Admin central*, *Instance settings*, *Configuration*, *MCP Server*, *Support/Diagnostics*).
   - Không còn mục *Branding*, *Audit Logs*, *User Settings*, *Provisioning*, *Access Control*, *OIDC/SAML* bị khoá hoặc watermark *Built on Appsmith*.

---

## 6. Vận hành, Backup & Bảo trì

### 6.1 Backup dữ liệu

Dữ liệu toàn bộ (MongoDB, cấu hình `.env`, git-storage, logs) nằm trong thư mục `./stacks`.

```bash
# Backup nóng bằng appsmithctl (file .tar.gz lưu vào ./stacks/data/backup/)
docker exec mts-p14g-dsapp appsmithctl backup

# Liệt kê bản backup đã tạo
ls -lh deploy/mts-p14g-dsapp/stacks/data/backup/
```

Thiết lập cronjob backup tự động 02:00 sáng mỗi ngày và giữ 14 ngày gần nhất:

```bash
(crontab -l 2>/dev/null; echo "0 2 * * * docker exec mts-p14g-dsapp appsmithctl backup && find /path/to/repo/deploy/mts-p14g-dsapp/stacks/data/backup -name '*.tar.gz' -mtime +14 -delete") | crontab -
```

### 6.2 Restore dữ liệu

```bash
# Xem danh sách archive và làm theo hướng dẫn tương tác
docker exec -it mts-p14g-dsapp appsmithctl restore
```

> **Lưu ý**: Khi restore sang máy chủ mới, phải dùng **cùng** `APPSMITH_ENCRYPTION_PASSWORD` và `APPSMITH_ENCRYPTION_SALT` với bản backup.

### 6.3 Theo dõi logs các service bên trong container

```bash
# Log tổng hợp của container
docker compose logs -f --tail=200 mts-p14g-dsapp

# Log riêng từng thành phần bên trong
docker exec mts-p14g-dsapp tail -f /appsmith-stacks/logs/backend/backend.log
docker exec mts-p14g-dsapp tail -f /appsmith-stacks/logs/rts/rts.log
docker exec mts-p14g-dsapp tail -f /appsmith-stacks/logs/mongodb/mongodb.log
docker exec mts-p14g-dsapp tail -f /appsmith-stacks/logs/editor/access.log
```

### 6.4 Nâng cấp & Rollback

```bash
cd /path/to/appsmithce-p14g
git checkout mts-p14g-dsapp
git pull origin mts-p14g-dsapp

# 1) Backup trước khi nâng cấp
docker exec mts-p14g-dsapp appsmithctl backup

# 2) Giữ tag image cũ để rollback nếu cần
docker tag mts-p14g-dsapp:v1.0.0-mts-p14g-dsapp mts-p14g-dsapp:rollback

# 3) Build tag mới & restart
cd deploy/mts-p14g-dsapp
APP_VERSION=v1.0.1-mts-p14g-dsapp DOCKER_BUILDKIT=1 docker compose build
APP_VERSION=v1.0.1-mts-p14g-dsapp docker compose up -d mts-p14g-dsapp
```

**Rollback nhanh** (khi phiên bản mới lỗi):
```bash
cd deploy/mts-p14g-dsapp
APP_VERSION=rollback docker compose up -d mts-p14g-dsapp
```

---

## 7. Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân phổ biến | Cách khắc phục |
| :--- | :--- | :--- |
| Cloudflare trả **502 Bad Gateway** | Container chưa khởi động xong (`starting`) hoặc sai port Tunnel/A-record | Chờ `docker compose ps` báo `healthy`, kiểm tra `curl http://localhost:8080/api/v1/health` và URL service `http://mts-p14g-dsapp:80` |
| Realtime / multiplayer bị mất kết nối | Cloudflare chưa bật WebSockets | Vào Cloudflare → **Network → WebSockets → ON** |
| Build client bị lỗi OOM (`JavaScript heap out of memory`) | Máy build thiếu RAM | Tăng swap lên 8 GB hoặc chạy build trên máy có ≥ 16 GB RAM |
| Không giải mã được mật khẩu datasource sau khi restart/migrate | Đổi `APPSMITH_ENCRYPTION_PASSWORD` hoặc `APPSMITH_ENCRYPTION_SALT` | Khôi phục đúng cặp khoá ban đầu trong `.env` rồi `docker compose up -d` |
| Link reset password / invite trỏ về `http://localhost` | Chưa đặt `APPSMITH_BASE_URL` đúng domain | Đặt `APPSMITH_BASE_URL=https://p14g-dsapp.lavn.qzz.io` trong `.env` rồi recreate container |

Liên hệ hỗ trợ kỹ thuật: **p14g@mtsc.vn**.

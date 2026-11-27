# Quy trình triển khai và rollback

## Cloudflare Worker

`wrangler.jsonc` khai báo Worker `chuavn`, tên miền `chuavn.top`, Assets từ `public/`, D1 `chuavn-db`, R2 `chuavn-media` và cron mỗi 15 phút. Theo [AGENTS.md](AGENTS.md), cần xác nhận trước khi push Git, deploy hoặc ghi dữ liệu từ xa.

1. Xác định file sẽ triển khai, phạm vi dữ liệu liên quan và phiên bản Worker hiện đang phục vụ. Kiểm tra đích triển khai và các binding theo cấu hình. Lưu phương án quay lui và sao lưu dữ liệu liên quan nếu bản phát hành có bước ghi dữ liệu.
2. Chạy kiểm tra cú pháp và test theo [README.md](README.md#kiểm-thử). Kiểm tra nội dung công khai và ẩn, URL cũ, canonical, ảnh và luồng quản trị bị ảnh hưởng trên môi trường thử.
3. Khi đã được duyệt, chạy `npx wrangler deploy` từ thư mục gốc, theo lệnh đang được tài liệu dự án sử dụng. Ghi lại phiên bản được triển khai. Đồng bộ dữ liệu theo phạm vi đã duyệt nếu bản phát hành cần bước này.
4. Xác minh trang chủ, danh bạ, một trang chùa và bài viết, ảnh, `/robots.txt`, `/sitemap.xml` và các luồng thay đổi. Với cập nhật dữ liệu, đối chiếu danh mục R2 sau lượt đồng bộ.

## Xuất bản cẩm nang

Cẩm nang lấy từ `public/temple-guides-data.js`. Script ghi bản ghi `guides` theo mã chùa. Thay `TEMPLE_ID` bằng ID đã xác minh. Dùng đường dẫn tới bản SQLite thử nếu chỉ kiểm tra thao tác.

```sh
node scripts/sync-temple-guides.mjs --sqlite data/directory.sqlite --slug TEMPLE_ID
```

Sau khi bước ghi D1 từ xa được duyệt, có thể cập nhật riêng cẩm nang đó bằng lệnh sau.

```sh
node scripts/sync-temple-guides.mjs --remote --slug TEMPLE_ID
```

## Cloudflare Tunnel

Repo có cách chạy bản Node.js công khai qua Tunnel. `start-chuavn.cmd origin` chạy origin tại `127.0.0.1:8097` với `PAGODA_PUBLIC_MODE=1` và origin `https://chuavn.top`. Bản này dùng chung SQLite với máy chủ local theo cấu hình mặc định. Quản trị thực hiện qua bản local.

Khi phương án Tunnel được duyệt, cấu hình Tunnel do chủ tài khoản quản lý trỏ tới `http://127.0.0.1:8097` và chạy `start-chuavn.cmd tunnel`. Script đọc token từ `data/chuavn-tunnel-token.txt`. Giữ token và bí mật ngoài Git. Phương án này phụ thuộc vào máy chạy Node.js và kết nối Tunnel.

## Sao lưu và rollback

- Với SQLite, dừng các tiến trình đang dùng cơ sở dữ liệu trước khi sao lưu nguyên thư mục dữ liệu. Kiểm tra khả năng đọc bản sao trong môi trường cô lập trước khi dùng để khôi phục.
- Nếu lỗi nằm ở bản phát hành Worker hoặc Assets, xác định phiên bản ổn định đã ghi nhận, xin duyệt và kích hoạt lại phiên bản đó qua Cloudflare. Sau đó chạy lại các bước xác minh. Repo chưa ghi sẵn ID phiên bản quay lui hoặc kết quả diễn tập.
- Nếu bản phát hành đã ghi SQLite, D1 hoặc R2, kiểm tra tác động dữ liệu riêng. Xác định bản sao và các bản ghi hay đối tượng cần phục hồi. Phải được duyệt trước khi ghi đè. Xác minh lại dữ liệu và bản danh mục công khai sau khi phục hồi.

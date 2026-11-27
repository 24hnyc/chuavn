# Quy tắc làm việc chung

## Kiến trúc và dữ liệu

- Chùa Việt là website tiếng Việt đang vận hành tại `chuavn.top`. Giao diện dùng HTML, CSS và JavaScript trong `public/`. `server.mjs` chạy trên Node.js 24+ và dùng SQLite qua `node:sqlite`. `src/worker.mjs` là entry point của Cloudflare Worker, dùng D1 (`DB`), R2 (`BUCKET`) và Cloudflare Assets (`ASSETS`) theo `wrangler.jsonc`.
- `src/` chứa logic tuyến URL, danh bạ và nội dung công khai. `public/` chứa giao diện, ảnh và tài nguyên tĩnh. `scripts/` chứa test và công cụ dữ liệu. Xem `README.md` để biết cách chạy và vận hành.
- SQLite mặc định ở `data/directory.sqlite`. SQLite và D1 dùng bảng `records` với khóa `(kind, id)` và nội dung JSON trong `body`. SQLite lưu ảnh tải lên trong bảng `images`. Worker dùng R2 cho ảnh tải lên và bản danh mục công khai. Danh sách, gợi ý tìm kiếm và sitemap của Worker đọc bản danh mục này, được cập nhật theo lịch 15 phút.

## Bảo trì và phát triển

- Sửa trong phạm vi yêu cầu, giữ các thay đổi đang có trong workspace và tái sử dụng logic hiện hữu. Với thay đổi dùng chung, kiểm tra cả Node.js và Worker. Giữ tương thích với API, dữ liệu cũ, tìm kiếm, lọc địa bàn, quản trị, phân quyền và quy trình kiểm duyệt có liên quan.
- Giữ ID, slug và liên kết giữa hồ sơ chùa, địa điểm, bài viết và ảnh. Xác minh tên chùa, địa chỉ, tọa độ, lịch sử, nguồn ảnh và giấy phép trước khi sửa các thông tin tương ứng. Giữ trạng thái xuất bản và quyền truy cập, kể cả với bản ghi cũ. Dùng dữ liệu cô lập để thử thao tác ghi.
- Cần được xác nhận riêng trước khi đổi schema, xóa dữ liệu, nâng cấp dependency lớn, chạy script ghi dữ liệu từ xa, push Git hoặc deploy production.

## SEO và hiệu suất

- Giữ URL công khai, nhất là `/chua/<id>` và `/chua/<id>/bai-viet/<post-id>`, cùng redirect cũ, canonical, sitemap, `robots.txt`, mã trạng thái HTTP và JSON-LD hiện có. Khi sửa tuyến hoặc trạng thái xuất bản, đối chiếu HTML trả về, canonical, redirect và sitemap. Chỉ đưa URL canonical công khai vào sitemap.
- Giữ nội dung chính và metadata hiện có trong HTML máy chủ trả về. Với trang được sửa, kiểm tra tiêu đề, mô tả, H1, cấu trúc heading, liên kết nội bộ, alt ảnh và nguồn trích dẫn. Dữ liệu có cấu trúc phải khớp nội dung hiển thị.
- Giữ ảnh đáp ứng theo kích thước màn hình, ưu tiên tải ảnh chính và tải trì hoãn ảnh ngoài màn hình. Kiểm tra LCP, INP và CLS trên thiết bị di động khi sửa giao diện, ảnh hoặc JavaScript. Giữ quy tắc cache hiện có và quyền truy cập ảnh chưa công khai.

## Kiểm thử và báo cáo

- Sau khi sửa code, chạy `npm run check`, `node --check` cho các tệp JavaScript đã sửa nằm ngoài phạm vi lệnh đó và `node --test` với các bộ test liên quan trong `scripts/`. Kiểm tra tuyến và luồng bị ảnh hưởng bằng môi trường local hoặc dữ liệu giả lập.
- Báo cáo các file đã sửa, rủi ro tương thích hoặc SEO, lệnh đã chạy và kết quả. Nêu rõ các kiểm tra còn thiếu và lý do.

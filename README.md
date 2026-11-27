# Chùa Việt

Danh bạ chùa tiếng Việt có tìm kiếm, gợi ý chùa, trang chùa và quản trị. Dữ liệu khởi đầu gồm 30 hồ sơ tham khảo và ba ảnh có ghi nguồn. Bộ lọc có 34 tỉnh/thành. Tên các tỉnh cũ được quy đổi khi nhập CSV hoặc truy cập đường dẫn lọc cũ. Chùa thiếu tọa độ vẫn có trong danh sách. Chỉ ghi ngày xác minh sau khi đối chiếu thông tin hồ sơ với nguồn phù hợp.

## Tài liệu dự án

| File | Nội dung |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Quy tắc làm việc chung |
| [README.md](README.md) | Tài liệu kỹ thuật |
| [PROJECT_STATUS.md](PROJECT_STATUS.md) | Tiến độ và công việc còn lại |
| [CHANGELOG.md](CHANGELOG.md) | Lịch sử nâng cấp website |
| [SEO.md](SEO.md) | Chiến lược và tiêu chuẩn SEO |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Quy trình triển khai và rollback |

## Kiến trúc

| Thành phần | Vai trò |
| --- | --- |
| `server.mjs` | Máy chủ Node.js trên loopback, dùng SQLite qua `node:sqlite` |
| `src/worker.mjs`, `wrangler.jsonc` | Cloudflare Worker cho `chuavn.top` với D1 (`DB`), R2 (`BUCKET`) và Cloudflare Assets (`ASSETS`) |
| `src/` | Logic dùng chung cho danh bạ, tuyến công khai và các loại nội dung |
| `public/` | Giao diện HTML, CSS, JavaScript, ảnh và tài nguyên tĩnh |
| `scripts/` | Kiểm thử và các công cụ xử lý dữ liệu |

SQLite và D1 dùng bảng `records` với khóa `(kind, id)` và nội dung JSON trong `body`. SQLite có bảng `images` cho ảnh tải lên. Worker lưu ảnh tải lên và bản danh mục công khai trong R2. Worker truy vấn nội dung theo từng chùa và nhúng vào HTML. Danh bạ, gợi ý và sitemap đọc bản danh mục công khai. Cron cập nhật bản này và tạo chỉ mục còn thiếu mỗi 15 phút. Nếu một lượt đồng bộ thất bại, Worker có thể tiếp tục dùng bản gần nhất. Trước lần đồng bộ đầu tiên, Worker có dữ liệu công khai dự phòng đi kèm bản triển khai.

## Chạy trên máy

Yêu cầu Node.js 24 trở lên. Trong thư mục chứa `package.json`, chạy `npm start` và mở http://127.0.0.1:8095/. Mở http://127.0.0.1:8095/quan-tri để tạo tài khoản quản trị đầu tiên, sau đó đăng nhập bằng tài khoản đó. Khách có thể bình luận bằng tên, email và nội dung.

SQLite lưu tại `data/directory.sqlite`. Có thể đổi thư mục bằng biến môi trường `PAGODA_DATA_DIR` và cổng bằng `PORT`. Xem [hướng dẫn sao lưu](DEPLOYMENT.md#sao-lưu-và-rollback) trước khi thao tác trên dữ liệu đang dùng.

Footer có trang Điều khoản và Chính sách bảo mật. Khi đưa website lên mạng, đặt `PAGODA_CONTACT_EMAIL` thành email của đơn vị vận hành để hiển thị đầu mối liên hệ. Hồ sơ mẫu Chùa Thiên Mụ có dữ liệu cho cả bốn tab, kèm nguồn và mốc sự kiện tham khảo để xem bộ đếm.

Bài giới thiệu Chùa Thiên Mụ được xuất ngay trong HTML và dùng cùng nội dung với tab Giới thiệu. `PAGODA_PUBLIC_ORIGIN` là địa chỉ HTTPS dùng để tạo canonical và URL ảnh chia sẻ tuyệt đối. Worker cấu hình giá trị này là `https://chuavn.top`.

## Cẩm nang chùa

Biên tập bài trong `public/temple-guides-data.js`. Trang chùa dùng bản ghi `guides` tương ứng với từng mã chùa. Xem [quy trình đồng bộ](DEPLOYMENT.md#xuất-bản-cẩm-nang) để cập nhật SQLite hoặc D1.

## Quản trị

- Mục **Chùa** cho phép thêm, sửa hoặc nhập CSV UTF-8. Tải mẫu tại **Nhập CSV**, kiểm tra trước rồi mới lưu. Mỗi lượt tối đa 500 hồ sơ. Nếu gặp hồ sơ trùng hoặc sai dữ liệu, thao tác nhập cả lô được hủy.
- Hồ sơ chùa, sự kiện, bài viết và ảnh có trạng thái **Bản nháp**, **Công khai** và **Đã ẩn**. Các biểu mẫu tạo mới và nhập CSV mặc định lưu bản nháp. Khi ẩn hồ sơ chùa, nội dung và ảnh thuộc hồ sơ cũng tạm biến mất khỏi trang công khai. Chọn **Công khai** để khôi phục.
- Mục **Sự kiện** nhập giờ Việt Nam. Với sự kiện cả ngày, chọn **Chỉ có ngày**. Nếu có ghi chú âm lịch, điền cả ngày dương đã xác nhận.
- Mục **Ảnh** nhận tệp JPG, PNG, WebP tối đa 4 MB hoặc liên kết ảnh HTTPS. Có thể chọn ảnh đại diện, điền tác giả, nguồn ảnh và giấy phép.
- Mục **Góp ý** hiển thị giá trị lúc gửi, giá trị hiện tại và đề xuất. Khi duyệt, hồ sơ được cập nhật và quyết định được lưu lại.
- Mục **Bình luận** hiển thị hàng chờ duyệt theo ảnh hoặc bài viết. Chỉ bình luận đã duyệt xuất hiện công khai. Thành viên theo dõi trạng thái góp ý và bình luận mới trong **Tài khoản → Đóng góp của tôi**, kèm ghi chú của quản trị viên.

### Email thông báo bình luận

Xác minh tên miền gửi trong Resend và tạo API key có quyền **Sending access**. Cấu hình `RESEND_API_KEY` dưới dạng bí mật trên tiến trình quản trị Node.js hoặc Worker. Đặt `PAGODA_MAIL_FROM` làm địa chỉ gửi và `PAGODA_PUBLIC_ORIGIN` để liên kết trong thư dẫn về trang công khai. Giá trị địa chỉ gửi trên production do môi trường vận hành cung cấp.

Khách thấy thông báo chờ duyệt ngay trên trang. Sau khi quản trị viên duyệt, Resend nhận yêu cầu gửi một email có liên kết đến bình luận. Trạng thái gửi hiển thị trong mục **Bình luận**. Nếu thiếu cấu hình hoặc dịch vụ báo lỗi, quyết định duyệt vẫn được lưu.

Vào **Quản trị → Mẫu email** để sửa tiêu đề, lời nhắn và chữ ký, rồi xem trước và lưu. Liên kết tới bình luận tự được chèn khi gửi.

## Kiểm thử

`npm run check` kiểm tra cú pháp các file được liệt kê trong `package.json`. Các bộ kiểm thử danh bạ, địa bàn, bình luận và tu tập chạy bằng Node.js.

```sh
node --test scripts/public-reads.test.mjs scripts/test-temple-localities.mjs scripts/comments.test.mjs scripts/practice.test.mjs
```

Danh sách tỉnh/thành tham chiếu [Cổng Thông tin điện tử Chính phủ](https://xaydungchinhsach.chinhphu.vn/chi-tiet-34-don-vi-hanh-chinh-cap-tinh-tu-12-6-2025-119250612141845533.htm). Hồ sơ có đường dẫn nguồn ngay trong trang chi tiết.

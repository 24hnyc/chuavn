# Chùa Việt

Danh bạ chùa tiếng Việt có tìm kiếm, bản đồ, trang chùa và quản trị. Dữ liệu khởi đầu gồm 30 hồ sơ tham khảo và ba ảnh có ghi nguồn. Bộ lọc có 34 tỉnh/thành. Tên các tỉnh cũ được quy đổi khi nhập CSV hoặc truy cập đường dẫn lọc cũ. Chùa thiếu tọa độ vẫn có trong danh sách. Chỉ ghi ngày xác minh sau khi đối chiếu thông tin hồ sơ với nguồn phù hợp.

## Chạy trên máy

Yêu cầu Node.js 24 trở lên. Trong thư mục chứa `package.json`, chạy `npm start` và mở http://127.0.0.1:8095/. Mở http://127.0.0.1:8095/quan-tri để tạo tài khoản quản trị đầu tiên, sau đó đăng nhập bằng tài khoản đó. Khách có thể bình luận bằng tên, email và nội dung.

SQLite lưu tại `data/directory.sqlite`. Có thể đổi thư mục bằng biến môi trường `PAGODA_DATA_DIR` và cổng bằng `PORT`. Bản đồ nền OpenStreetMap cần Internet. Tắt tiến trình trước khi sao lưu nguyên thư mục dữ liệu.

Footer có trang Điều khoản và Chính sách bảo mật. Khi đưa website lên mạng, đặt `PAGODA_CONTACT_EMAIL` thành email của đơn vị vận hành để hiển thị đầu mối liên hệ. Hồ sơ mẫu Chùa Thiên Mụ có dữ liệu cho cả bốn tab, kèm nguồn và mốc sự kiện tham khảo để xem bộ đếm.

Bài giới thiệu Chùa Thiên Mụ được xuất ngay trong HTML và dùng cùng nội dung với tab Giới thiệu. Khi có tên miền chính thức, đặt `PAGODA_PUBLIC_ORIGIN` thành địa chỉ HTTPS của website để tạo URL canonical và ảnh chia sẻ tuyệt đối.

## Quản trị

- Mục **Chùa** cho phép thêm, sửa hoặc nhập CSV UTF-8. Tải mẫu tại **Nhập CSV**, kiểm tra trước rồi mới lưu. Mỗi lượt tối đa 500 hồ sơ. Nếu gặp hồ sơ trùng hoặc sai dữ liệu, thao tác nhập cả lô được hủy.
- Hồ sơ chùa, sự kiện, bài viết và ảnh có trạng thái **Bản nháp**, **Công khai** và **Đã ẩn**. Các biểu mẫu tạo mới và nhập CSV mặc định lưu bản nháp. Khi ẩn hồ sơ chùa, nội dung và ảnh thuộc hồ sơ cũng tạm biến mất khỏi trang công khai. Chọn **Công khai** để khôi phục.
- Mục **Sự kiện** nhập giờ Việt Nam. Với sự kiện cả ngày, chọn **Chỉ có ngày**. Nếu có ghi chú âm lịch, điền cả ngày dương đã xác nhận.
- Mục **Ảnh** nhận tệp JPG, PNG, WebP tối đa 4 MB hoặc liên kết ảnh HTTPS. Có thể chọn ảnh đại diện, điền tác giả, nguồn ảnh và giấy phép. Ảnh tải lên được lưu cùng cơ sở dữ liệu.
- Mục **Góp ý** hiển thị giá trị lúc gửi, giá trị hiện tại và đề xuất. Khi duyệt, hồ sơ được cập nhật và quyết định được lưu lại.
- Mục **Bình luận** hiển thị hàng chờ duyệt theo ảnh hoặc bài viết. Chỉ bình luận đã duyệt xuất hiện công khai. Thành viên theo dõi trạng thái góp ý và bình luận mới trong **Tài khoản → Đóng góp của tôi**, kèm ghi chú của quản trị viên.

### Email thông báo bình luận

Xác minh tên miền gửi trong Resend và tạo API key có quyền **Sending access**. Cấu hình `RESEND_API_KEY` dưới dạng bí mật trên tiến trình quản trị Node.js hoặc Worker. Đặt `PAGODA_MAIL_FROM` (hiện dùng `Admin@chuavn.top` trên Worker) và `PAGODA_PUBLIC_ORIGIN` (ví dụ `https://chuavn.top`) để liên kết trong thư dẫn về trang công khai. Với Cloudflare Tunnel, tiến trình quản trị thường chạy ở cổng 8095 và dùng chung dữ liệu với bản công khai.

Khách thấy thông báo chờ duyệt ngay trên trang. Sau khi quản trị viên duyệt, Resend nhận yêu cầu gửi một email có liên kết đến bình luận. Trạng thái gửi hiển thị trong mục **Bình luận**. Nếu thiếu cấu hình hoặc dịch vụ báo lỗi, quyết định duyệt vẫn được lưu.

Vào **Quản trị → Mẫu email** để sửa tiêu đề, lời nhắn và chữ ký, rồi xem trước và lưu. Liên kết tới bình luận tự được chèn khi gửi.

### Hạn mức đọc Cloudflare D1

Worker truy vấn nội dung theo từng chùa và nhúng kết quả vào HTML. Danh bạ, gợi ý tìm kiếm và sitemap dùng một bản danh mục công khai lưu trong R2. Cron cập nhật bản này và tạo chỉ mục còn thiếu mỗi 15 phút, nên thay đổi danh mục có thể xuất hiện trễ khoảng một chu kỳ đồng bộ. Nếu cron gặp lỗi D1, R2 vẫn giữ bản gần nhất. Trước lần đồng bộ đầu tiên, Worker dùng dữ liệu công khai đi kèm bản triển khai.

Máy chủ mặc định chỉ lắng nghe trên địa chỉ loopback. Bản này chạy thử tại máy, với dữ liệu mở rộng qua CSV và quản trị.

## Chạy với Cloudflare Tunnel

Chạy `start-chuavn.cmd origin` để khởi động bản công khai trên cổng loopback 8097. Bản công khai dùng chung cơ sở dữ liệu với bản local, chỉ nhận hostname `chuavn.top` và dành thao tác quản trị cho bản local. Trỏ Cloudflare Tunnel trong tài khoản sở hữu tên miền đến `http://127.0.0.1:8097`. Chạy `start-chuavn.cmd tunnel` sau khi lưu token của tunnel do Cloudflare quản lý vào `data/chuavn-tunnel-token.txt`. Website phụ thuộc vào máy chạy Node.js và kết nối tunnel.

Danh sách tỉnh/thành tham chiếu [Cổng Thông tin điện tử Chính phủ](https://xaydungchinhsach.chinhphu.vn/chi-tiet-34-don-vi-hanh-chinh-cap-tinh-tu-12-6-2025-119250612141845533.htm). Hồ sơ có đường dẫn nguồn ngay trong trang chi tiết.

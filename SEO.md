# Chiến lược và tiêu chuẩn SEO

Ưu tiên để người đọc tìm đúng chùa theo tên và địa bàn. Trang chùa là nơi người đọc tra cứu thông tin tổng quan. Bài viết, cẩm nang và ảnh nên bổ sung chi tiết có nguồn và dẫn về hồ sơ liên quan.

## SEO kỹ thuật

- Giữ `/chua/<id>`, `/chua/<id>/bai-viet/<post-id>` và các tuyến công khai hiện có. Dùng quy tắc redirect tập trung trong `src/public-routes.mjs` và logic của tuyến tương ứng. Với URL cũ đã có đích hợp lệ, kiểm tra redirect `301` tới URL canonical, giữ tham số theo hành vi hiện có và tránh thêm chuỗi redirect. Giữ `404` cho trang không tồn tại.
- Kiểm tra canonical tuyệt đối theo `PAGODA_PUBLIC_ORIGIN`, metadata chia sẻ và JSON-LD trong HTML trả về. Dữ liệu có cấu trúc phải khớp nội dung người đọc nhìn thấy. Kiểm tra cả Node.js và Worker khi sửa phần dùng chung.
- Worker sinh `/sitemap.xml` từ danh mục công khai và xử lý `/robots.txt`. Bản robots tĩnh nằm ở `public/robots.txt`. Kiểm tra tính nhất quán của hai bản robots khi sửa. Sitemap chỉ chứa URL công khai hợp lệ. Giữ chặn thu thập `/quan-tri`, `/tai-khoan` và `/api/` cùng các ràng buộc quyền truy cập và `noindex` ở các tuyến áp dụng.
- Khi đổi trạng thái xuất bản, kiểm tra trang chi tiết và sitemap sau khi danh mục R2 cập nhật. Kiểm tra URL ảnh và cache để ảnh nháp hoặc đã ẩn chỉ truy cập được theo quyền hiện có.

## SEO on-page

- Viết title, mô tả và H1 riêng theo nội dung. Dùng tên chùa, địa bàn hoặc tên gọi khác khi đã xác minh. Sắp heading theo thứ tự đọc và liên kết tới hồ sơ chùa hoặc bài có liên quan.
- Giữ nguồn cho địa chỉ, lịch sử, mốc xác minh, tác giả và giấy phép ảnh. Viết alt theo nội dung ảnh có ý nghĩa. Dùng alt rỗng cho ảnh trang trí khi phù hợp.
- Giữ nội dung chính đọc được từ HTML máy chủ trả về. Với ảnh, giữ kích thước hiển thị ổn định, `srcset` khi có biến thể, ưu tiên tải ảnh chính và trì hoãn tải ảnh ngoài màn hình. Khi sửa giao diện, ảnh hoặc JavaScript, so sánh LCP, INP và CLS trên thiết bị di động trong điều kiện đo tương đương.

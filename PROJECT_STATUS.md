# Tiến độ và công việc còn lại

Rà soát theo workspace ngày 27/11/2026. Các mục dưới đây phản ánh source và cấu hình tại máy, chưa đối chiếu với phiên bản đang phục vụ trên Cloudflare.

## Đã có trong source

- Danh bạ, gợi ý tìm kiếm, lọc theo địa bàn, trang chùa, cẩm nang, bài viết, sự kiện và ảnh.
- Quản trị hồ sơ, nhập CSV có bước xem trước, trạng thái xuất bản, góp ý, duyệt bình luận và thông báo email khi có cấu hình Resend.
- Các tuyến `/thong-tin`, `/kinh-phat` và `/tu-tap/` cùng các bộ kiểm thử liên quan trong workspace.
- Worker cấu hình cho `chuavn.top`, với danh mục công khai ở R2 phục vụ danh bạ, tìm kiếm và sitemap. Node.js và SQLite phục vụ môi trường local.

## Còn cần xác nhận

| Hạng mục | Việc cần làm |
| --- | --- |
| Phạm vi bản production | Đối chiếu phiên bản Worker đang phục vụ với workspace trước khi đánh dấu tính năng đã phát hành. |
| Nội dung và ảnh | Khi duyệt từng hồ sơ, kiểm tra địa chỉ, nguồn, giấy phép ảnh và sự nhất quán giữa trang chùa, bài viết và danh bạ. Đánh dấu đã xác minh sau khi có đối chiếu nguồn. |
| SEO và hiệu suất | Ghi kết quả smoke test cho tuyến công khai, canonical, sitemap và robots. Cập nhật số đo LCP, INP, CLS khi có dữ liệu đo. |
| Vận hành và khôi phục | Ghi nhận phiên bản quay lui, phạm vi sao lưu và kết quả diễn tập nếu có. Quy trình nằm trong [DEPLOYMENT.md](DEPLOYMENT.md). |

Khi cập nhật tiến độ, ghi ngày, phạm vi và bằng chứng như commit, kết quả test hoặc phiên bản Worker.

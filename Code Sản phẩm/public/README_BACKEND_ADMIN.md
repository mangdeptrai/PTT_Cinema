> Bản đối chiếu báo cáo: xem README_RA_SOAT.md và RA_SOAT_32_USE_CASE.md. Nội dung bên dưới mô tả bản nền trước khi sửa; nếu có khác biệt, ưu tiên README_RA_SOAT.md.

# PTT Cinema — Bản sửa luồng đặt vé

1. Giải nén ZIP vào một thư mục mới và mở thư mục có `app.py` trong VS Code. Gói này đã gồm giao diện `public/` và SQL. Nếu đã cấu hình `.env` ở thư mục cũ, chép tệp đó sang thư mục mới, cùng cấp với `app.py`.
2. Chạy `python -m pip install -r requirements.txt` với Python 3.10 trở lên.
3. Dùng MySQL 8. Nếu đã có cơ sở dữ liệu của bài thì dùng tiếp. Nếu cài mới, import `DBTMDT.sql` của bài gốc.
4. Dùng `.env` hiện có hoặc tạo từ `.env.example`, điền thông tin MySQL và tạo `SESSION_SECRET` riêng dài ít nhất 32 ký tự.
5. Chạy `python app.py` rồi mở `http://localhost:5000`.

## Thử khách đặt vé và admin kiểm tra

- Nếu các suất mẫu đã qua, trong **Quản lý lịch chiếu**, tạo một suất **Mở bán** trong tương lai với phòng và định dạng đã có ghế và giá.
- Khách đăng ký hoặc đăng nhập, chọn suất, ghế, combo và ưu đãi nếu có, rồi bấm **Đặt vé**. Máy chủ lưu đơn **Chờ thanh toán** và giữ ghế tối đa 10 phút kể từ khi tạo đơn.
- Mở trình duyệt khác, đăng nhập admin và vào **Quản lý đơn đặt vé**. So sánh mã đơn, suất chiếu, ghế, combo và tổng tiền. Tài khoản mẫu trong SQL là `admin@cinema.vn`, mật khẩu `Admin@Cinema2026`.
- Admin xác nhận thu tiền sau khi đối soát bên ngoài và nhập mã giao dịch. Khi đó khách mở đơn để lấy mã QR, còn nhân viên có thể soát vé, đổi sang ghế cùng loại còn trống hoặc gửi lại thông báo vé.
- Khách có thể hủy đơn chờ trước giờ chiếu. Đơn đã thanh toán được hủy nếu chưa có vé đã soát và còn ít nhất 2 giờ. Bản sửa dùng chính sách hoàn toàn bộ tiền đã thanh toán, phí hủy 0 ₫. Admin chỉ xác nhận hoàn tiền sau khi đã thực hiện giao dịch bên ngoài.
- Đơn cũ trong `localStorage` không tự chuyển sang MySQL. Hãy tạo đơn mới để thử.

## Cấu hình tùy chọn và phạm vi

- Google và Facebook cần OAuth Client ID và Client Secret. Đăng ký URL chuyển hướng `PUBLIC_BASE_URL/api/auth/social/google/callback` hoặc `PUBLIC_BASE_URL/api/auth/social/facebook/callback` với nhà cung cấp và truy cập website theo đúng `PUBLIC_BASE_URL`.
- Email vé cần cấu hình SMTP có TLS trong `.env`. Khách luôn có thông báo trong tài khoản khi đơn được xác nhận. Chưa tích hợp SMS hoặc cổng thanh toán tự động.
- Ghế được giữ khi tạo đơn ở cuối checkout. Sơ đồ ghế hiển thị trạng thái rảnh sau hạn giữ. Trạng thái đơn và lượt ưu đãi hết hạn được cập nhật khi đọc danh sách đơn hoặc thao tác đặt/hủy vé.

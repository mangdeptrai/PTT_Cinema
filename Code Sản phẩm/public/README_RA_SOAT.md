# Chạy bản PTT Cinema đối chiếu báo cáo

Đây là bản sửa từ ZIP gốc, không phải bản chứng nhận đã đạt mọi Use Case. Xem RA_SOAT_32_USE_CASE.md.

## Windows / VS Code
1. Giải nén thư mục mới. Mở terminal tại thư mục có app.py.
2. Sao lưu CSDL hiện tại. Dùng MySQL 8, nếu chưa có DB thử nghiệm thì import DBTMDT.sql (có DROP TABLE; không chạy trên DB thật). Không import lại nếu muốn giữ dữ liệu.
3. `python -m pip install -r requirements.txt`
4. Copy `.env.example` thành `.env`. Điền DB_HOST, DB_USER, DB_PASSWORD, DB_NAME và SESSION_SECRET ngẫu nhiên dài ít nhất 32 ký tự. Có thể tạo secret bằng `python -c "import secrets; print(secrets.token_hex(32))"`.
5. Chỉ trên CSDL demo, đặt `DEMO_PAYMENTS=1` để thử thành công/thất bại mà không thu tiền. Chạy `python app.py`, mở http://localhost:5000.
6. Các suất mẫu cũ có ngày cố định; tạo suất tương lai trong Admin hoặc chạy DEMO_SHOWTIMES.sql trên DB demo.
7. Khách đăng ký → đăng nhập → chọn phim, suất, ghế, combo → nhập mã (nếu có) → đặt vé. Admin mở cửa sổ ẩn danh, vào quản lý đơn đặt vé. Khách có thể thanh toán mô phỏng; mở lại đơn để xem QR, thử hủy/hoàn tiền mô phỏng.

## Phạm vi
- Mã nguồn chưa được push lên GitHub. Giữ nguyên .env riêng của bạn, không upload lên GitHub. `.gitignore` đã thêm. SQL chứa dữ liệu mẫu và hash mật khẩu; kiểm tra dữ liệu trước khi công khai, chuyển repo thành Private nếu nội bộ.
- Tài khoản mẫu trong DB: xem README_BACKEND_ADMIN.md; đổi mật khẩu mặc định nếu dùng ngoài máy demo.
- OAuth và SMTP cần cấu hình riêng; không có tích hợp thanh toán thật. Chế độ mô phỏng tắt mặc định, không được bật ở production.
- Xem `RA_SOAT_32_USE_CASE.md` và `KET_QUA_TEST.txt` để biết phạm vi đã sửa và chưa kiểm thử.

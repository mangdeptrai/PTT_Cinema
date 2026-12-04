# PTT Cinema – Đối chiếu báo cáo nhóm 5 (Lớp 1)

Nguồn: `NHÓM 5 - LỚP 1(1).docx`, Buổi 2 (UC01–UC32), Buổi 4 (CSDL và wireframes). Mã nguồn nền: `Code Sản phẩm(2).zip` (57 mục trong ZIP). Không truy cập/chỉnh sửa repository GitHub, ảnh chụp commit hiển thị 61 file nên có thể có khác biệt với ZIP. Không sửa báo cáo gốc. Giữ giao diện hiện có, không thay công nghệ Flask + MySQL.

**Trạng thái kiểm thử:** Đã kiểm tra cú pháp Python/JS; 9 kiểm thử hàm JavaScript với fixture trong Node VM và 3 kiểm thử SMTP giả lập đạt. Không có MySQL, Flask, mysql-connector, Authlib trong môi trường hiện tại; cài thư viện không thành công. Chromium không được phép mở localhost ở đây. Do đó các luồng DB, trình duyệt đầy đủ và tích hợp ngoài **chưa được xác nhận**. Không đánh dấu UC nào đạt end-to-end khi chưa chạy.

| Mã | Chức năng | Đối chiếu / thay đổi trong bản ZIP | Còn phải kiểm thử hoặc bổ sung |
|---|---|---|---|
| UC01 | Đăng ký | Sửa kiểm tra số điện thoại, điều khoản, mật khẩu nhập lại ở API; không tự đăng nhập; gọi email xác nhận | Kiểm tra trùng dữ liệu, mật khẩu yếu, SMTP thật |
| UC02 | Đăng nhập | Thêm số điện thoại, đếm sai, khóa 15 phút sau 5 lần, reset sau thành công; khách về trang chủ | Kiểm tra khóa và phân quyền DB đồng thời |
| UC03 | Đăng nhập MXH | Có Google/Facebook OAuth, giữ xác thực nhà cung cấp | Chưa chạy OAuth thật; còn thiếu liên kết email đã tồn tại bằng xác minh an toàn và bổ sung email |
| UC04 | Tìm kiếm và xem phim | Sửa lọc ngôn ngữ; thêm rạp, ngày, định dạng, phân trang 12 phim, link trailer hợp lệ, đánh giá đã duyệt; tránh lỗi ID phim không tồn tại | Test browser và trailer thật; VM đạt lọc, phân trang |
| UC05 | Xem lịch chiếu | Sửa vô hiệu suất hết ghế, kiểm tra suất mở bán, có SQL tạo lịch demo tương lai | Suất đã chiếu đang ẩn thay vì hiển thị nhãn; kiểm tra lịch DB |
| UC06 | Đặt vé | Giữ cơ chế tạo đơn MySQL/idempotency, thêm hiển thị tổng và đồng hồ, chế độ mô phỏng | Chưa kiểm tra khách đặt/Admin nhìn thấy đơn thật; giữ ghế vẫn bắt đầu ở cuối checkout |
| UC07 | Chọn ghế | Kiểm tra ghế đã bán/khóa, tối đa 8, tính giá | VM đạt hiển thị ghế bán; chưa giữ ghế ngay lúc xác nhận chọn ghế trước combo như báo cáo; test tranh chấp DB |
| UC08 | Combo | Giữ danh mục và tính giá API/JS; escape nội dung | VM đạt tính tiền; test DB combo thay giá/ẩn |
| UC09 | Thanh toán | Thêm mô phỏng thành công/thất bại và thử lại, chỉ bật bằng DEMO_PAYMENTS=1 | Không có cổng thật, callback, timeout/đối soát thật |
| UC10 | Mã giảm giá | Thêm nhập mã, kiểm tra đơn tối thiểu; API tính lại giá và kiểm tra hạn/lượt | VM đạt tính giảm giá; cần test đồng thời; điều kiện đối tượng chưa đầy đủ |
| UC11 | Lịch sử | Thêm lọc trạng thái, ngày tạo; chi tiết combo và thanh toán | Test DB/đơn của người khác, trạng thái rỗng |
| UC12 | Hủy vé | Bảo toàn điều kiện 2 giờ, chưa soát, lý do; hoàn mô phỏng với giao dịch DEMO | Test cả trước/sau hạn; hoàn thật chờ đối soát |
| UC13 | Đánh giá | API có điều kiện đã mua, suất đã kết thúc; thêm hiển thị review đã duyệt công khai | Cần test tạo/duyệt/từ chối; chưa kiểm tra vé thực tế đã soát |
| UC14 | Hồ sơ | Có sửa hồ sơ; thêm thiết lập mật khẩu cho tài khoản OAuth chưa có mật khẩu và kiểm tra xác nhận | Chưa hỗ trợ ảnh đại diện; cần test profile DB |
| UC15 | Tình trạng ghế | Có bảng nhân viên và API theo suất | Chưa chạy trên MySQL |
| UC16 | Soát vé | Có tra mã, kiểm tra hợp lệ, xác nhận, khóa giao dịch | Chưa test soát lần hai, camera/QR thật |
| UC17 | Sự cố vé | Có ghi nhận, đổi ghế, gửi lại, chuyển Admin | Chưa test DB từng loại sự cố/hoàn tiền |
| UC18 | Quản lý người dùng | Có tạo, sửa vai trò, khóa/mở, bảo vệ Admin cuối | Chưa test tạo/sửa/xóa quyền đồng thời |
| UC19 | Rạp và phòng | Có CRUD rạp/phòng, sửa sơ đồ ghế | Chưa test phụ thuộc vé/suất, xóa có FK |
| UC20 | Phim | Có CRUD, ngừng chiếu; bỏ giao diện CRUD giả cũ lưu localStorage | Chưa test tạo/sửa/ẩn/xóa DB |
| UC21 | Lịch chiếu | Thêm tự tính giờ kết thúc, chặn trùng phòng (+15 phút dọn), kiểm tra giá | Chưa tự động hủy suất có đơn và hoàn tiền hàng loạt; hiện chặn sửa nếu có đơn hoạt động để bảo toàn dữ liệu |
| UC22 | Giá vé | Có CRUD giá theo ghế, ngày, giờ, định dạng | Chưa có lịch ngày lễ thực tế; cần test hiệu lực/trùng bảng giá |
| UC23 | Combo | Có CRUD và trạng thái bán | Chưa test trên DB |
| UC24 | Khuyến mãi | Chặn sửa điều kiện khi đã dùng; tùy chọn gửi thông báo web cho khách chọn push | Cần test cạnh tranh số lượt; chưa đủ gửi email/SMS quảng bá, phân nhóm đối tượng |
| UC25 | Đơn đặt vé | Có đọc đơn, chi tiết, xác nhận đối soát, hủy/hoàn; giữ chung DB | Bắt buộc test luồng khách đặt → Admin thấy đúng mã đơn, số tiền, ghế và combo |
| UC26 | Duyệt đánh giá | Có duyệt/từ chối kèm lý do/ẩn; công khai chỉ review đã duyệt | Chưa test DB; xóa vật lý bị chặn trong API cũ, nên dùng ẩn |
| UC27 | Doanh thu | Có thống kê và xuất XLSX | Chưa test doanh thu/hoàn thật; dữ liệu demo không dùng làm báo cáo kinh doanh |
| UC28 | Phim hot/combo | Có thống kê và xuất XLSX | Chưa đối chiếu số liệu DB |
| UC29 | Xử lý giao dịch | Chế độ demo có kết quả thất bại/thành công, lưu mã DEMO, từ chối xác nhận lặp | Chưa tích hợp VNPAY/MoMo/ZaloPay thật và xác minh chữ ký/callback |
| UC30 | Hoàn tiền | Có tạo yêu cầu và Admin xác nhận sau đối soát; tự hoàn mô phỏng với giao dịch DEMO | Chưa có gateway refund thật/timeout/hoàn do hủy suất đồng loạt |
| UC31 | Vé điện tử | Thêm gửi email với QR đính kèm, nội dung vé, gửi lại có giới hạn 60 giây; lưu mã QR website | SMTP giả lập đạt; chưa gửi email thật; chưa gửi SMS |
| UC32 | Gửi thông báo | Thêm log thành công/thất bại SMTP, thử tối đa 3 lần; đăng ký, thông báo vé; thông báo web tùy chọn cho khuyến mãi | SMTP thật, SMS, tùy chọn quảng bá hoàn chỉnh và thông báo email hủy/hoàn chưa đủ |

## Quyết định triển khai
- Thanh toán mô phỏng mặc định tắt. Chỉ bật trên CSDL demo riêng; dữ liệu giao dịch mô phỏng có mã DEMO và không phải tiền thật. Không dùng báo cáo của CSDL demo cho kinh doanh.
- Giữ chính sách hiện có: tối đa 8 ghế, giữ 10 phút từ lúc tạo đơn, hủy trước ít nhất 2 giờ, hoàn toàn bộ (phí hủy 0), phí tiện ích 6.000đ/đơn. Báo cáo không quy định cụ thể số phí tiện ích; cần nhóm xác nhận nếu muốn bỏ. Thời gian dọn phòng chọn 15 phút vì báo cáo không nêu con số.
- Tắt chức năng CRUD/soát vé giả cũ trên localStorage để không tạo kết quả ảo. Giữ lưu giỏ hàng và menu giao diện.
- Không sửa trực tiếp dữ liệu lịch sử trong DBTMDT.sql. SQL này là bản dump có DROP TABLE, chỉ import vào CSDL mới/đã sao lưu; có tài khoản và dữ liệu mẫu, không công khai thông tin thật. DEMO_SHOWTIMES.sql tạo suất demo tương lai nếu chưa có.

## Kiểm thử trên máy có MySQL
1. Dùng CSDL thử nghiệm riêng, import SQL mẫu; cấu hình .env, DEMO_PAYMENTS=1, chạy Flask.
2. Chạy `node tests/frontend_unit.cjs`, `python tests/notification_unit.py` để lặp kiểm thử đã đạt. Browser script `tests/browser_mock.py` dùng fixture, cần Playwright + Chromium; chưa chạy thành công ở đây.
3. Với CSDL demo riêng, đặt biến môi trường `PTT_TEST_DB=1` rồi chạy `python tests/integration_smoke.py`; script thêm dữ liệu test (không tự dọn). Script chưa chạy trong môi trường tạo bản ZIP. Không chạy trên CSDL thật.
4. Kiểm tra thủ công toàn bộ 32 UC theo bảng, cả luồng chính và ngoại lệ; chú ý Admin thấy đơn, hai khách tranh ghế, thanh toán thất bại/thử lại, QR, hủy đúng chính sách, nhân viên soát 2 lần, duyệt review, export Excel.
5. Kiểm tra các thao tác làm thay đổi dữ liệu trong 2 trình duyệt khác nhau, không dùng chung session. Đối chiếu trực tiếp các bảng bookings, showtime_seats, payments, tickets, refunds, notifications.

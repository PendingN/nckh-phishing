# Chính sách quyền riêng tư của NCKH Phishing

Áp dụng từ phiên bản 0.14.0 · cập nhật ngày 19/12/2026. Bản hiển thị trong tiện ích: `extension/chinh-sach.html` (sửa một chỗ thì sửa cả hai).

## Tóm tắt

NCKH Phishing **không thu thập, không bán và không gửi đi** dữ liệu cá nhân hay lịch sử duyệt web của bạn. Mọi phân tích trang chạy ngay trong trình duyệt trên máy bạn.

## Tiện ích đọc gì, và để làm gì

- **Địa chỉ trang đang mở và địa chỉ các đường link**: để so với danh sách lừa đảo và với địa chỉ chính thức của ngân hàng, ví điện tử, dịch vụ công.
- **Nội dung trang (HTML)**: để nhận ra trang tự xưng là thương hiệu nào và các dấu hiệu của bộ công cụ lừa đảo. Việc đọc diễn ra trên máy, kết quả không rời khỏi máy.
- **Chữ bạn bôi đen** (khi bật "Kiểm tra khi bôi đen"): chỉ để tìm địa chỉ web trong đó. Tiện ích không đọc vùng bôi đen trong ô nhập.

Tiện ích **không lưu và không gửi đi chữ bạn gõ** vào ô mật khẩu, OTP hay bất kỳ ô nhập nào. Nó chỉ cần biết trang có ô như vậy để quyết định khi nào cảnh báo. Riêng khi ô nhập đang bị khóa vì trang nguy hiểm, tiện ích giữ tạm nội dung cũ của ô ngay trong trang để xóa ký tự lỡ gõ vào, và bỏ đi khi bạn rời trang.

## Tiện ích lưu gì trên máy

- Danh sách tên miền bạn chọn "Luôn tin tưởng".
- Bản sao danh sách trang lừa đảo đã tải về.
- Bộ đếm số lần cảnh báo hiện ra và bạn đã chọn gì (không kèm địa chỉ trang), để bạn tự xem ở trang Cài đặt.

Những dữ liệu này nằm trong bộ nhớ của tiện ích trên máy bạn và bị xóa khi bạn gỡ tiện ích.

## Tiện ích kết nối ra ngoài khi nào

- **Tải danh sách trang lừa đảo** 6 giờ một lần từ raw.githubusercontent.com (dự án ChongLuaDao-Phishing-Blocklist). Yêu cầu tải này không chứa thông tin gì về bạn hay trang bạn xem.
- **Máy chủ kiểm tra sâu** (tắt sẵn): chỉ khi bạn tự bật và nhập địa chỉ máy chủ ở trang Cài đặt, tiện ích gửi tới máy chủ đó **tên miền** của trang bị nghi ngờ (ví dụ `vn-sc.top`; không gửi đường dẫn đầy đủ hay nội dung trang). Máy chủ do bạn hoặc tổ chức của bạn vận hành, không phải của nhóm phát triển.

## Chia sẻ với bên thứ ba

Không có. Tiện ích không có quảng cáo, không có công cụ phân tích hành vi, không có tài khoản người dùng. Việc sử dụng dữ liệu tuân theo chính sách Sử dụng có giới hạn (Limited Use) của Chrome Web Store: dữ liệu chỉ dùng cho mục đích duy nhất là cảnh báo trang giả mạo.

## Thay đổi chính sách và liên hệ

Nếu cách tiện ích xử lý dữ liệu thay đổi, chúng tôi sẽ cập nhật trang này và báo cho bạn ngay trong tiện ích trước khi thay đổi có hiệu lực.

Liên hệ: nhóm đề tài NCKH Phishing qua trang hỗ trợ ghi trên Chrome Web Store.

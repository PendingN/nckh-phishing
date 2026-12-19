# Hướng dẫn xem thành quả

Thư mục này chứa tiện ích Chrome phát hiện trang giả mạo (phishing), trang demo và máy chủ tùy chọn.

## 1. Cài tiện ích (2 phút)

1. Mở Chrome, vào `chrome://extensions`, bật **Chế độ nhà phát triển** (Developer mode).
2. Bấm **Tải tiện ích đã giải nén** (Load unpacked), chọn thư mục `extension/` của repo (hoặc tải gói `.zip` ở mục Releases trên GitHub, giải nén rồi chọn thư mục đó).
3. Ghim biểu tượng tiện ích lên thanh công cụ.

## 2. Chạy demo

```
npm run demo
```

Mở http://localhost:8080 (cần Node 20 trở lên). Trang liệt kê 8 kịch bản, mỗi kịch bản mở ở một tên miền `*.localhost` riêng. Trang "nguy hiểm" hiện hộp cảnh báo ngay khi mở; trang "đáng ngờ" hiện thẻ cảnh báo khi **bấm vào ô nhập** (và ô bị khóa tới khi bạn xác nhận). Nhìn thêm dấu "!" hoặc "?" trên biểu tượng tiện ích; bấm biểu tượng để xem lý do.

Ảnh chụp kết quả thật nằm ở `docs/images/demo/`. Kết quả mong đợi (v0.10): 7 kịch bản đầu cảnh báo (2 trang giả bị chặn trước khi tải, 4 "nguy hiểm", 1 "đáng ngờ"), kịch bản thư giả lập hiện nhãn và chặn khi bấm (và từ v0.10 có thêm banner "đáng ngờ" ngay khi mở vì là giao diện Gmail trên miền lạ), kịch bản cuối (blog đăng nhập bình thường) **không** cảnh báo.

## 3. Các lớp bảo vệ

1. **Trước khi tải trang.** Tên miền trong danh sách ChongLuaDao bị chặn ngay bằng `declarativeNetRequest` (14 luật cho 34.352 tên miền, chuyển sang trang cảnh báo của tiện ích). Ngoài ra, tên miền **nhái thương hiệu** (`vietcornbank.com.vn`, `vietcombank.vn-sc.top`, `m0mo.vn`, tên miền IDN giống chữ...) bị chặn khi bắt đầu điều hướng. Trang cảnh báo có nút "Quay lại nơi an toàn" và "Tôi hiểu rủi ro, vẫn truy cập" (cho phép miền đó đến hết phiên trình duyệt).
2. **Khi thấy liên kết** (Gmail, Zalo web, Facebook, trang bất kỳ). Tiện ích giải các liên kết bọc (`google.com/url?q=`, `l.facebook.com/l.php?u=`, Outlook SafeLinks, Proofpoint...) để lấy **đích thật**, rồi kiểm tra đích bằng danh sách chặn, tên miền nhái và so chữ hiển thị với đích (chữ ghi `vietcombank.com.vn` nhưng link đi nơi khác là nguy hiểm). Link nguy hiểm được khoanh đỏ ngay khi hiện trên màn hình, rê chuột hiện nhãn kèm đích thật, bấm vào thì bị chặn bằng hộp thoại. Link rút gọn (bit.ly...) chỉ hiện "lưu ý" vì chưa biết đích.
   **Khi bôi đen một địa chỉ** (v0.12, giống nút dịch nhanh của Google Dịch). Trên bất kỳ trang nào, bôi đen một địa chỉ web, tên miền hay email (kể cả chữ thường không phải link, ví dụ tin nhắn "truy cập vietcombank.vn-sc.top để mở khóa", hay kiểu viết `vpbank[.]vn-sc[.]top`): một nút tròn hiện ngay cạnh vùng chọn, màu đỏ "Nguy hiểm", cam "Đáng ngờ", xanh lá "✓" (đúng tên miền chính thức trong `brands.json`) hoặc xanh dương "i" (chưa thấy dấu hiệu, không có nghĩa là an toàn). Bấm vào nút để xem thẻ giải thích: tên miền với phần quyết định chủ sở hữu in đậm, lý do bằng lời thường, trang thật của thương hiệu bị giả. Bôi đen email thì kiểm tra tên miền gửi thư (phần sau @); bôi đen chữ của một liên kết thì kiểm tra cả đích thật của liên kết đó. Chữ trong ô nhập và ô soạn thảo không bao giờ được đọc. Tắt được ở trang Cài đặt. Thử ở kịch bản 8 (mục "Bôi đen để kiểm tra") hoặc ngay trên trang chỉ mục demo.

   ![Bôi đen chữ vietcombank.vn-sc.localhost trên trang chỉ mục demo](images/demo/chon-nguy-hiem.png)
3. **Khi mở trang.** Từ v0.10 mô hình học máy chấm **mọi trang** (không chỉ trang có ô mật khẩu/OTP). Trang có ô nhạy cảm: cảnh báo khi bấm vào ô nhập. Trang không có ô nhạy cảm nhưng mô hình đánh giá là lừa đảo (trang thu email, mồi nhử, trang trung gian): cảnh báo ngay khi mở.

## 4. Các mức cảnh báo

- **Nguy hiểm** (hộp thoại chặn): tự nhận một thương hiệu trong `brands.json` nhưng sai tên miền, nằm trong danh sách ChongLuaDao, hoặc script chứa token Telegram/webhook Discord/gửi tới IP trần.
- **Nguy hiểm** cũng được bật khi mô hình học máy chấm từ 0,9991 trở lên (báo nhầm khoảng 0,01% trên PhreshPhish).
- **Đáng ngờ** (banner): mô hình học máy chấm từ 0,9863 (báo nhầm khoảng 0,1% trên PhreshPhish), mồi nhử ví crypto, hoặc từ 2 dấu hiệu hành vi mức vừa khi mô hình cũng nghiêng về lừa đảo (≥ 0,5).
- Mô hình không cảnh báo một mình trên 8.392 miền phổ biến (Chrome UX Report), trừ dịch vụ cho người dùng tự đăng nội dung (Google Forms/Sites, SharePoint...). Chi tiết và số liệu: [`bao-cao-nang-cap-v0.10.md`](bao-cao-nang-cap-v0.10.md).
- Nút "Luôn tin tưởng" lưu miền vào danh sách trắng; quản lý ở trang Cài đặt của tiện ích.

### Cách cảnh báo hiện ra (v0.11)

Thiết kế dựa trên nghiên cứu tâm lý người dùng, chi tiết và số liệu đo ở [`thiet-ke-canh-bao.md`](thiet-ke-canh-bao.md).

- **Nguy hiểm**: hộp thoại giữa màn hình hiện ngay khi trang tải xong, trang phía sau bị làm mờ, mọi ô nhập bị khóa. Nút chính là "Đến trang [ngân hàng] chính thức" (khi biết thương hiệu bị giả) hoặc "Rời khỏi trang này". Muốn ở lại phải mở "Chi tiết" và **gõ lại tên miền** đang bị cảnh báo.
- **Đáng ngờ, trang có ô nhập**: khi bấm vào ô, thẻ cảnh báo hiện ngay cạnh ô, hỏi "Đây có đúng là trang ... không?" và khóa ô tới khi bấm "Đúng trang tôi cần, tiếp tục".
- **Đáng ngờ, trang không có ô nhập**: thanh cam ở đầu trang, không chặn.
- Quyết định "tiếp tục/ở lại" được nhớ theo tên miền đến khi đóng trình duyệt. Trang Cài đặt có bảng thống kê phản ứng với cảnh báo (chỉ lưu trên máy, không lưu địa chỉ) và nút "Xuất JSON" cho khảo sát người dùng.

## 5. Máy chủ tùy chọn

Xem [`server/README.md`](../server/README.md). Bật trong Cài đặt tiện ích (chuột phải biểu tượng, **Tùy chọn**), nhập `http://localhost:8787`.

## 6. Kiểm thử

```
npm test
```

Giao diện cảnh báo v0.11: `npm run test:e2e:canh-bao` (27 kiểm tra trong Chrome thật). Kiểm tra khi bôi đen (v0.12): `npm run test:e2e:chon` (40 kiểm tra: bôi đen bằng chuột thật, màu nút, nội dung thẻ, không thuật ngữ, Esc/bấm ra ngoài để đóng, không đọc chữ trong ô nhập). Đã kiểm tra tự động trong Chrome thật bằng `tests/e2e/kiem-tra-tu-dong.mjs` (8/8 kịch bản trang) và `tests/e2e/kiem-tra-truoc-khi-tai.mjs` (chặn trước khi tải và kiểm tra liên kết).

## 7. Điều cần biết trước khi dùng thật

- `extension/brands.json` là bản khởi tạo 25 thương hiệu, cần đối chiếu miền chính chủ (việc T014).
- Mô hình học máy huấn luyện trên PhreshPhish (xem [`bao-cao-nang-cap-v0.10.md`](bao-cao-nang-cap-v0.10.md)): chưa kiểm chứng trên trang Việt Nam. Từ v0.10 mô hình được cảnh báo một mình, nên báo nhầm trên trang Việt Nam và trang trên nền tảng miễn phí (vercel.app, github.io, blogspot...) cần được theo dõi.
- Bản sao danh sách ChongLuaDao trên GitHub (`elliotwutingfeng/ChongLuaDao-Phishing-Blocklist`) cho thấy nội dung **giống hệt nhau** ở 4 phiên bản mình kiểm tra từ 8/2025 đến 10/2026, nên có thể không được làm mới thật. Với bảo vệ thật cần nguồn danh sách cập nhật hằng ngày.
- Chưa thử trên Gmail/Zalo web thật (cần đăng nhập): việc giải link bọc kiểm thử bằng trang giả lập và đơn vị test; định dạng link bọc của Zalo chưa xác minh. Chưa giải link rút gọn.
- Tên miền nhái chỉ bắt khoảng 1 đến 2% tên miền phishing (đa số không chứa tên thương hiệu); danh sách chặn mới là lớp chính trước khi tải.
- Chưa có so logo bằng ảnh chụp, chưa có Firefox/Edge, chưa thử trên máy người dùng thật.
- Trang trong demo là trang thử nghiệm do nhóm tạo; không phải trang lừa đảo thật.

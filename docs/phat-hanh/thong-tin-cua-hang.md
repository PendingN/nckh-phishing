# Thông tin điền vào Chrome Web Store

Tài liệu này là bản nháp sẵn để chép vào [bảng điều khiển nhà phát triển](https://chrome.google.com/webstore/devconsole) khi gửi bản 0.14.0. `scripts/kiem-tra-phat-hanh.mjs` đối chiếu danh sách quyền trong `manifest.json` với mục "Giải trình quyền" bên dưới: thêm quyền mới mà chưa giải trình ở đây thì `npm run kiem-tra-phat-hanh` báo lỗi.

## Thẻ "Gói" (Package)

- Tệp tải lên: `dist/nckh-phishing-v0.14.0.zip` (tạo bằng `npm run dong-goi`).

## Thẻ "Thông tin cửa hàng" (Store listing)

**Tên:** NCKH Phishing · Cảnh báo trang giả mạo *(tên tạm, xem mục 6 của kế hoạch phát hành)*

**Mô tả ngắn** (lấy từ `description` trong manifest, tối đa 132 ký tự):

> Cảnh báo trước khi bạn nhập mật khẩu, OTP vào trang giả ngân hàng, ví điện tử, VNeID. Phân tích ngay trên máy.

**Mô tả chi tiết:**

> Kẻ gian dựng trang giống hệt ngân hàng, ví điện tử, VNeID hay Cổng dịch vụ công để lấy mật khẩu và mã OTP của bạn. NCKH Phishing cảnh báo bạn TRƯỚC khi bạn kịp gõ.
>
> Tiện ích bảo vệ bạn ở ba lúc:
> • Trước khi trang mở ra: chặn địa chỉ nằm trong danh sách lừa đảo đã biết (ChongLuaDao) và địa chỉ nhái tên thương hiệu như vietcornbank, m0mo.
> • Khi bạn bấm hoặc bôi đen một đường link: cho biết link thật sự dẫn tới đâu, kể cả link bị bọc qua Facebook, Google, Outlook.
> • Trước khi bạn gõ mật khẩu hay OTP: nếu trang tự xưng là một ngân hàng nhưng không nằm ở địa chỉ chính thức của ngân hàng đó, ô nhập bị khóa cho tới khi bạn chọn, và tiện ích chỉ cho bạn địa chỉ chính thức.
>
> Hai mức cảnh báo, "Nguy hiểm" và "Đáng ngờ", để bạn không bị làm phiền trên trang thật. Câu chữ ngắn, không thuật ngữ.
>
> Quyền riêng tư: mọi phân tích chạy ngay trên máy bạn. Tiện ích không lưu, không gửi đi chữ bạn gõ, không gửi lịch sử duyệt web, không quảng cáo, không cần tài khoản.
>
> Sản phẩm của đề tài nghiên cứu khoa học sinh viên. Tiện ích không thay thế sự cẩn thận của bạn: ngân hàng không bao giờ yêu cầu bạn đọc mã OTP cho người khác.

**Danh mục:** Công cụ (Tools). **Ngôn ngữ:** Tiếng Việt.

**Hình ảnh** (tạo bằng `node scripts/tao-anh-cua-hang.mjs`, nằm trong `docs/phat-hanh/anh-cua-hang/`):

| Tệp | Cỡ | Dùng cho |
|---|---|---|
| `bieu-tuong-128.png` | 128×128 | Biểu tượng cửa hàng (chép từ `extension/icons/128.png`) |
| `1-trang-chan.png` … `5-boi-den.png` | 1280×800 | Ảnh chụp màn hình (tối thiểu 1, tối đa 5) |
| `o-quang-cao-nho.png` | 440×280 | Ô quảng cáo nhỏ (bắt buộc) |

**Trang web chính thức / hỗ trợ:** cần một địa chỉ công khai (xem mục 3 kế hoạch). **Email liên hệ:** email của tài khoản nhà phát triển, bắt buộc xác minh.

## Thẻ "Quyền riêng tư" (Privacy practices)

**Mục đích duy nhất (Single purpose):**

> Cảnh báo người dùng trước khi họ nhập mật khẩu, mã OTP hoặc thông tin thẻ vào trang web giả mạo ngân hàng, ví điện tử và dịch vụ công.

### Giải trình quyền

- `host_permissions` (`http://*/*`, `https://*/*`): tiện ích phải xem địa chỉ và nội dung của trang đang mở để nhận ra trang giả mạo một thương hiệu, và phải chạy trên mọi trang vì trang lừa đảo có thể nằm ở bất kỳ tên miền nào. Không thể thu hẹp danh sách: trang giả không bao giờ nằm trên tên miền thật. Mọi phân tích chạy trên máy, không gửi nội dung trang đi.
- `scripting`: khi người dùng bấm vào biểu tượng tiện ích, cửa sổ nhỏ chạy một hàm đọc các ô đăng nhập trên trang (loại ô, nơi biểu mẫu gửi tới) để giải thích kết luận. Hàm không đọc giá trị trong ô.
- `storage`: lưu danh sách trang người dùng chọn "Luôn tin tưởng", bản sao danh sách lừa đảo, cài đặt, và kết luận của từng thẻ trong phiên.
- `alarms`: hẹn giờ 6 tiếng một lần để cập nhật danh sách trang lừa đảo.
- `declarativeNetRequest`: chặn địa chỉ lừa đảo đã biết trước khi trang kịp tải (chuyển sang trang cảnh báo của tiện ích) và cho phép lại trang người dùng đã tin tưởng.
- `webNavigation`: kiểm tra địa chỉ nhái thương hiệu ngay lúc trình duyệt bắt đầu mở trang, trước khi trang giả hiện ra.

**Mã từ xa (Remote code):** Không. Mọi mã nằm trong gói. Thứ duy nhất tải về là danh sách tên miền lừa đảo (tệp văn bản) và, nếu người dùng tự bật máy chủ riêng, tệp trọng số mô hình dạng JSON; cả hai là dữ liệu, không phải mã.

**Dữ liệu thu thập** (bảng "Data usage"): đánh dấu **không** mục nào được thu thập và gửi đi. Giải thích nếu người duyệt hỏi:

- "Website content" và "Web history": tiện ích *đọc* trên máy để phân tích nhưng không truyền ra khỏi máy, nên theo định nghĩa của Chrome Web Store là không thu thập. Ngoại lệ duy nhất là máy chủ tùy chọn do người dùng tự cấu hình (tắt sẵn), chỉ nhận tên miền đăng ký của trang đáng ngờ; nếu người duyệt coi đây là thu thập thì đánh dấu "Web history" và ghi rõ là tùy chọn.
- Ba cam kết: không bán dữ liệu cho bên thứ ba; không dùng dữ liệu cho mục đích ngoài mục đích duy nhất; không dùng dữ liệu để xét tín dụng hay cho vay. Đánh dấu cả ba.

**Chính sách quyền riêng tư (URL):** đăng `docs/phat-hanh/chinh-sach-quyen-rieng-tu.md` lên một địa chỉ công khai (xem kế hoạch, mục 3). Bản trong tiện ích: `chinh-sach.html`.

## Thẻ "Phân phối" (Distribution)

- Miễn phí. Khu vực: tất cả (người dùng chủ yếu ở Việt Nam).
- Lần đầu nên chọn **Không công khai (Unlisted)** để nhóm và người khảo sát cài qua đường link, rồi mới chuyển **Công khai** sau khi qua đợt thử (kế hoạch, mục 5).
- Khai báo: không phải thương nhân (non-trader), vì là đề tài sinh viên phi thương mại. Nếu sau này thu tiền thì phải đổi.

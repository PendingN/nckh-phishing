# Phân tích hành vi trang (nhóm B, C, D): đặc tả để ghép

Mã nguồn: `features.js` (một file duy nhất, không phụ thuộc DOM hay thư viện). Nhóm A (thương hiệu tự nhận) nằm ở `detect.js`.

## Cách dùng

```js
// Trong extension: content script đã nạp features.js trước content.js
const kq = NCKHFeatures.phanTich(document.documentElement.outerHTML, location.href);
// Trong Node (huấn luyện, test):
await import("./features.js"); const F = globalThis.NCKHFeatures;
F.extract(html, url)   // { tên_đặc_trưng: số } cho mô hình
F.vector(html, url)    // mảng số, thứ tự theo F.names (71 phần tử, cố định)
```

`phanTich` trả về:

| Trường | Ý nghĩa |
| --- | --- |
| `dacTrung` | Đối tượng 71 đặc trưng số (đầu vào mô hình) |
| `tinHieu` | Danh sách `{ma, nhom, manh, moTa, bangChung}`; `manh` là `manh`, `vua` hoặc `yeu` |
| `ketLuan` | `nguy-hiem` (≥1 tín hiệu mạnh), `dang-ngo` (≥2 vừa, hoặc 1 vừa + 2 yếu), `khong-ro` |
| `diemDenGuiDuLieu` | Danh sách host mà script gọi fetch/XHR/beacon/WebSocket tới (khác host trang) |

Vì sao dùng chuỗi HTML thay vì DOM: huấn luyện trên PhreshPhish chỉ có HTML tải về, còn extension thấy DOM sau JS. Cả hai đều quy về chuỗi, nên số liệu giống nhau. Hạn chế: trang dựng toàn bộ form bằng JS sau khi tải sẽ khác HTML gốc; extension thấy bản đầy đủ hơn, nên khi huấn luyện cần hiểu mô hình sẽ gặp trang "giàu" hơn lúc chạy thật.

Không đọc giá trị người dùng nhập (nguyên tắc G5). Chỉ đọc `type/name/id/placeholder/aria-label/autocomplete` của ô nhập.

## Các nhóm

**B. Nơi gửi dữ liệu** (`b_*`): token bot Telegram, webhook Discord, dịch vụ nhận form (Formspree, Web3Forms, Google Apps Script, ngrok, workers.dev...), script gửi tới IP trần, form action ngoài miền/`mailto:`/file `send.php`, tra IP nạn nhân (ipapi, ipify...). Số host ngoài mà script gọi tới.

**C. Dấu vết kit** (`c_*`): `eval`/`atob`/`fromCharCode`, định danh `_0x…` của javascript-obfuscator, `document.write(unescape(...))`, chặn chuột phải/F12/`debugger`, né bot (`navigator.webdriver`), iframe ẩn hoặc nạp từ `srcdoc/blob/data`, dấu `saved from url` (trang sao chép), `<base>` ngoài miền, tỉ lệ link chết, meta refresh, khung trình duyệt giả (BitB).

**D. Loại thông tin bị hỏi** (`d_*`): số ô mật khẩu, OTP, số thẻ, CVV/hạn dùng, CCCD, SĐT, PIN, số tài khoản, ngày sinh; `d_kinds` (số loại khác nhau), `d_combo_financial` (thẻ cùng OTP/PIN/CCCD/mật khẩu), `d_combo_otp_password`.

**U và P**: đặc trưng URL (`u_*`) và cấu trúc chung (`p_*`) cho mô hình.

## Kiểm chứng trên PhreshPhish

Dữ liệu: 7 shard (3 train, 4 test), 7/2024 đến 12/2025, sau khi bỏ trùng HTML còn 40.244 trang: 15.832 phishing và 24.412 hợp lệ. Tập test chỉ gồm các host chưa xuất hiện trong train. Quy trình ở `train/README.md`.

**1. Phần lớn trang phishing không có ô nhạy cảm trong HTML.** Chỉ 15% trang phishing có ô mật khẩu/OTP/thẻ/CCCD (trang hợp lệ: 13%), nên "chỉ phân tích khi có ô nhạy cảm" bỏ qua đa số phishing trong tập này. Trong 12.046 trang phishing không có ô nhạy cảm (mẫu 4 shard đầu):

| Loại trang | Phishing | Hợp lệ | Phân biệt được? |
| --- | --- | --- | --- |
| Mồi nhử ví crypto (seed phrase, kết nối ví) | 15,5% | 0,6% | Có, mạnh |
| Chuyển hướng bằng JS/meta trên trang gần rỗng | 1,8% | 0,2% | Có, yếu |
| Trang gần rỗng | 4,9% | 1,8% | Yếu |
| Captcha/Cloudflare/chặn bot | 12,6% | 9,1% | Không |
| Form chỉ có email/SĐT/text, không mật khẩu | 24,9% | 46,6% | Không (ngược lại) |
| Tải tệp, trúng thưởng, hỗ trợ giả, tài liệu chia sẻ | 0,2 đến 2,7% mỗi loại | 0,1 đến 5,6% | Không |

Hệ quả: thêm tín hiệu `D_MOI_NHU_VI_CRYPTO` (10,2% phishing có mồi nhử ví, 0,06% trang hợp lệ), và coi mồi nhử ví cũng là điều kiện kích hoạt phân tích. Các loại còn lại không đủ phân biệt để làm luật.

**2. Tín hiệu trong trang có ô nhạy cảm** (2.346 phishing, 3.119 hợp lệ). "Chính xác" là độ chính xác ước lượng nếu phishing chỉ chiếm 1/101 số trang (quy ước của dự án):

| Tín hiệu | Mức | Phishing | Hợp lệ | Chính xác |
| --- | --- | --- | --- | --- |
| B_TELEGRAM | mạnh | 0,6% | 0 | 100% (n=15) |
| B_DISCORD | mạnh | 0,4% | 0 | 100% (n=10) |
| D_MOI_NHU_VI_CRYPTO | đủ một mình | 2,5% | 0 | 100% |
| B_TRA_IP | vừa | 10,7% | 0,45% | 19% |
| C_CHAN_PHAN_TICH | vừa | 6,0% | 1,03% | 5,5% |
| B_DICH_VU_NHAN | vừa | 4,5% | 0,71% | 6% |
| B_FORM_NGOAI | vừa | 17,7% | 7,25% | 2,4% |
| C_NHIEU_LINK_CHET | yếu | 37,8% | 7,18% | 5% |
| D_HOI_GOP_THE | vừa | 2,1% | 1,06% | 1,9% |
| C_IFRAME_NOI_BO, C_TRINH_DUYET_GIA | yếu | 0,9%, 0,3% | 2,1%, 1,2% | dưới 1% |

Kết luận: chỉ vài tín hiệu đủ chính xác khi đứng một mình (Telegram, Discord, mồi nhử ví). Các tín hiệu còn lại chỉ có ý nghĩa khi cộng dồn hoặc đi kèm mô hình. Luật `ketLuan` hiện tại cảnh báo 0,8% trang hợp lệ có ô nhạy cảm (12/1.500 trên tập test) và bắt 3,4% phishing.

**3. Mô hình GBDT** (150 cây, độ sâu 3, 71 đặc trưng, `extension/data/model.json`, 54 KB). Huấn luyện trên 3.650 trang có ô nhạy cảm của train; test gồm 1.834 phishing và 1.220 hợp lệ (tách host).

| Ngưỡng | Recall (test) | Báo nhầm (test) | Ghi chú |
| --- | --- | --- | --- |
| 0,80 | 82% | 1,6% | quá nhiều báo nhầm |
| 0,90 | 77% | 0,41% | |
| **0,95 (dùng)** | **70%** | **0,08% (1/1.220)** | 0 báo nhầm trên 431 trang hợp lệ mới nhất của train |
| 0,98 | 56% | 0 | |

AUC test 0,97. **Cần đọc kèm:**

- Mục tiêu FPR 0,1% khó chứng minh với mẫu này: 1.220 trang hợp lệ nghĩa là 1 báo nhầm đã bằng 0,08%. Cần tập hợp lệ lớn hơn nhiều.
- Mô hình bị lệch theo thời gian: ngưỡng chọn bằng dữ liệu cũ cho tỉ lệ báo nhầm cao hơn dự kiến trên dữ liệu mới (ngưỡng ứng với FPR 1% ở validation cho 4,4% ở test). Cần huấn luyện lại định kỳ.
- Đặc trưng quan trọng nhất là `u_path_depth` (độ sâu đường dẫn URL), một phần là đặc điểm cách PhreshPhish thu mẫu. Bỏ toàn bộ đặc trưng URL thì recall giảm rõ (xem thử nghiệm: GBDT không URL đạt 35% tại FPR 1% so với 56% có URL, trên bản đặc trưng trước đó).
- Mô hình **không đứng một mình**: trên trang demo tối giản (một form đơn giản), mô hình cho điểm 100% dù là trang bình thường, vì chưa từng thấy trang nhỏ như vậy khi huấn luyện. Vì thế extension chỉ nâng lên "đáng ngờ" khi mô hình ≥ 0,95 **và** có ít nhất một tín hiệu hành vi mức vừa/mạnh. Tổ hợp này trên test cho recall 48%, 0 báo nhầm trong 1.500 trang hợp lệ.
- Dữ liệu hoàn toàn nước ngoài: chưa có trang Việt Nam. Đây là rủi ro lớn nhất khi ứng dụng.

## Cập nhật v0.10

Từ v0.10, `features.js` có 117 đặc trưng (thêm nhóm `i_` trang tự nhận, `t_` nội dung, URL mở rộng, nền tảng miễn phí, cấu trúc) và trả thêm `token` (túi từ băm). Mô hình mới chấm mọi trang. Các số liệu của mục 3 ở trên là của mô hình v0.9; số liệu, phương pháp và các lần thử của v0.10 nằm ở [`bao-cao-nang-cap-v0.10.md`](bao-cao-nang-cap-v0.10.md).

## Tích hợp (v0.9; xem báo cáo v0.10 cho thay đổi)

- `content.js` chỉ gọi `phanTich` khi trang có ô nhạy cảm, tối đa 1 lần mỗi 2 giây, và gửi `hanhVi` (tín hiệu, kết luận, điểm đến, 71 đặc trưng) cho service worker.
- `detect.js` → `danhGia` chỉ **nâng** mức do so thương hiệu, không hạ. Trang bị chặn và cổng thanh toán trong danh sách trắng được xử lý trước.
- Mô hình: `extension/model.js` chạy `extension/data/model.json`, khớp scikit-learn tới 1e-4 trên 200 mẫu (`tests/model.test.mjs`). Huấn luyện lại bằng `training/`: đặc trưng luôn trích bằng đúng `features.js` qua Node, nên không có chênh lệch Python/JS.

## Chạy test

```
npm test
```

Trang thử tay: `tests/fixtures/trang-gia-mau.html` (token Telegram giả, form ra ngoài, ô OTP hiện muộn).

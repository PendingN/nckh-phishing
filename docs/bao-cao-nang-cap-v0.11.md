# Thử nghiệm nâng cấp v0.11: kết quả âm tính, giữ mô hình v0.10

Ngày 18/12/2026. Mục tiêu: giảm mạnh tỉ lệ phishing bị lọt so với v0.10 (63,8% bắt được, 0,10% báo nhầm) mà vẫn giữ báo nhầm ≤ 0,1%. **Kết luận: không đạt.** Các thay đổi về mô hình không cải thiện mức "đáng ngờ", và làm tăng báo nhầm trên tập xác nhận, trong đó có 2 trang của một ngân hàng thật. Vì vậy tiện ích **giữ nguyên mô hình và đặc trưng của v0.10**; chỉ giữ lại công cụ đánh giá và tùy chọn huấn luyện.

## 1. Phân tích trang bị lọt ở v0.10 (12.535 trang phishing test)

| Loại trang phishing | Số trang | Lọt |
| --- | --- | --- |
| Có ô mật khẩu/OTP/thẻ | 2.975 | 17% |
| Chỉ có ô email/text | 2.819 | 51% |
| Gần rỗng (< 200 ký tự chữ) | 1.654 | 47% |
| Captcha / chặn bot (Cloudflare, Turnstile…) | 1.560 | 41% |
| Trang chết / lỗi / đỗ tên miền | 533 | 28% |
| Khác | 2.994 | 35% |

Nhận xét:
- Phần lớn trang bị lọt có điểm 0,90–0,98, tức là ngay dưới ngưỡng 0,986.
- Nhiều trang là tên miền nhái 1–2 ký tự (`kleinanzegien.de` nhái Kleinanzeigen), có thương hiệu nằm ở tên miền con (`www-sbisec-co-jp.nmgymx.com`), hoặc tên miền ngẫu nhiên.
- Khoảng một phần tư số trang lọt là trang captcha, trang gần rỗng hoặc trang chết. HTML tải về của các trang này gần như không chứa nội dung lừa đảo. Trong trình duyệt, tiện ích sẽ phân tích lại sau khi trang thật hiện ra, nhưng điều này không đo được bằng dữ liệu tải sẵn.

## 2. Những gì đã thử

| Thay đổi | Cách làm |
| --- | --- |
| Đặc trưng mới | `i_title_host_near`: một từ trong tiêu đề gần giống một nhãn của tên miền (sai 1–2 ký tự) nhưng không trùng hẳn. `i_title_in_sub_only`: từ trong tiêu đề chỉ xuất hiện ở tên miền con. `u_reg_consonant_run`, `u_reg_digit_mix`: nhãn miền trông ngẫu nhiên. `u_port` |
| Túi từ | Thêm n-gram 4 ký tự của host (`c4:`) |
| Dữ liệu | 23 → 35 shard train (181 → 280 nghìn trang), trích lại toàn bộ 41 shard |
| Mô hình | V1: GBDT 300 cây × độ sâu 4. V2: GBDT 600 × 5, learning rate 0,05. H: HistGradientBoosting 1.000 cây, 32 lá, learning rate 0,05 (thêm tùy chọn `--hgb` trong `huan_luyen.py`) |

Recall trên validation theo thời gian (dùng để chọn mô hình, không nhìn test):

| Mô hình | FPR 0,1% | FPR 0,05% | FPR 0,02% | FPR 0,01% |
| --- | --- | --- | --- | --- |
| V1 | 64,6% | 54,7% | 49,1% | 42,2% |
| V2 | 63,9% | 57,7% | 48,5% | 42,9% |
| **H (chọn)** | **68,6%** | **63,4%** | **57,6%** | 30,1% |

## 3. So sánh đầu-cuối trên cùng một tập trang

Cùng 22.446 trang test (12.514 phishing, 9.932 hợp lệ; bỏ host của cả 35 shard train). Mỗi phiên bản chạy với đặc trưng và mô hình của chính nó (`danh-gia-dau-cuoi.mjs --loc-url`).

| Phiên bản | Bắt (đáng ngờ + nguy hiểm) | Báo nhầm | Bắt ở mức nguy hiểm | Báo nhầm mức nguy hiểm |
| --- | --- | --- | --- | --- |
| v0.9 | 13,58% | 0,413% (41) | 0,06% | 0 |
| v0.10 | **63,82%** | 0,111% (11) | 24,17% | 0,010% (1) |
| v0.11 thử nghiệm | 63,42% | 0,091% (9) | 37,27% | 0,020% (2) |

Trên 3 shard xác nhận (test-002/010/018; 7.626 phishing, 5.679 hợp lệ):

| Phiên bản | Bắt | Báo nhầm | Bắt ở mức nguy hiểm | Báo nhầm mức nguy hiểm |
| --- | --- | --- | --- | --- |
| v0.9 | 13,01% | 0,335% (19) | 0,07% | 0 |
| v0.10 | **63,82%** | **0,070% (4)** | 24,61% | 0 |
| v0.11 thử nghiệm | 63,36% | 0,123% (7) | 36,90% | 0,018% (1) |

Các trang bị v0.11 báo nhầm thêm có 2 trang của ngân hàng Promerica (`promerica.fi.cr`, trang thẻ và trang liên hệ), một tệp PDF trên site thật, và `token.im`. Báo nhầm trên trang ngân hàng thật là rủi ro lớn nhất của sản phẩm, nên v0.11 không được phát hành.

## 4. Vì sao không cải thiện được

1. **Bão hòa:** từ v0.10, điểm từ ngữ chiếm khoảng 88–89% tầm quan trọng của mô hình cây. Thêm dữ liệu cùng nguồn, thêm cây hay thêm đặc trưng URL không tạo thêm thông tin mới. Recall ở FPR 0,1% (chọn ngưỡng ngay trên test) dao động 59–64% qua mọi cấu hình.
2. **Trôi theo thời gian:** validation (3–9/2025) và test (9–12/2025) khác nhau. Mô hình tốt hơn trên validation (H) không tốt hơn trên test.
3. **Giới hạn của dữ liệu:** khoảng một phần tư số trang lọt có HTML không chứa nội dung (captcha, trang rỗng, trang chết). Không mô hình nào dựa trên HTML tải sẵn bắt được loại này.

Mức "nguy hiểm" có tăng thật (24% → 37%), nhưng đi kèm thêm báo nhầm. Nếu muốn lấy phần này, nên làm như một thay đổi riêng và kiểm tra trên trang ngân hàng thật trước.

## 5. Hướng có khả năng tạo bước nhảy lớn

- **Dữ liệu Việt Nam:** gồm trang phishing từ ChongLuaDao và trang đăng nhập thật của ngân hàng, ví điện tử. Đây là đối tượng chính của đề tài nhưng hiện chưa đo được.
- **Tín hiệu chỉ có trong trình duyệt:** DOM sau khi chạy JS (sau captcha), chuỗi chuyển hướng, form được tạo động. Cần thu dữ liệu bằng trình duyệt thật.
- **Tuổi tên miền / chứng chỉ mới cấp** qua máy chủ tùy chọn: chỉ áp dụng với người dùng đồng ý.
- **Cách cảnh báo:** ở FPR 1%, mô hình v0.10 bắt khoảng 88% phishing. Một mức nhắc nhẹ không chặn (ví dụ chỉ đổi biểu tượng) có thể dùng vùng này. Việc này thuộc phần thiết kế cảnh báo.

## 6. Thay đổi được giữ lại trong mã

- `training/huan_luyen.py`: thêm `--hgb` (HistGradientBoosting, xuất cùng định dạng cây; ngưỡng không làm tròn để JS khớp Python) và `--toc-do-hoc`.
- `training/danh-gia-dau-cuoi.mjs`: thêm `--loc-url` để so nhiều phiên bản trên cùng một tập trang.

# Tổng hợp các phương pháp đã làm và hiệu quả

Bản gọn, cập nhật đến 18/12/2026 (phiên bản đang dùng: v0.10). Chi tiết từng lần nâng cấp: [`bao-cao-nang-cap-v0.10.md`](bao-cao-nang-cap-v0.10.md), [`bao-cao-nang-cap-v0.11.md`](bao-cao-nang-cap-v0.11.md), [`dac-trung-hanh-vi.md`](dac-trung-hanh-vi.md).

## 1. Kết quả chung theo phiên bản

Đo **đầu-cuối** (chạy đúng logic quyết định của tiện ích) trên trang PhreshPhish mới hơn dữ liệu huấn luyện, host chưa từng thấy. "Bắt" = tỉ lệ trang phishing bị cảnh báo; "báo nhầm" = tỉ lệ trang thật bị cảnh báo (mục tiêu ≤ 0,1%).

| Phiên bản | Cách tiếp cận chính | Bắt | Báo nhầm | Lọt |
| --- | --- | --- | --- | --- |
| v0.9 | Chỉ phân tích trang có ô mật khẩu/OTP; luật + GBDT nhỏ | 13,6% | 0,41% | 86,4% |
| v0.10 | Mô hình chấm mọi trang; mô hình từ ngữ + GBDT | 63,8% | 0,10% | 36,2% |
| v0.11 (thử nghiệm, không phát hành) | Thêm dữ liệu (35 shard), đặc trưng tên miền nhái, mô hình cây lớn hơn | 63,4% | 0,09% | 36,6% |

Xác nhận trên 3 shard test để riêng (chỉ chạy sau khi đã chốt mô hình): v0.9 13,0% / 0,32%; v0.10 63,7% / 0,06%; v0.11 63,4% / 0,12%, trong đó có báo nhầm trên trang ngân hàng thật, nên không phát hành.

## 2. Từng phương pháp và hiệu quả

### A. Dữ liệu

| Phương pháp | Kết quả | Kết luận |
| --- | --- | --- |
| PhiUSIIL (235.795 URL) | 100% URL hợp lệ có dạng `https://www.<miền>` không đường dẫn; một luật đơn giản bắt 98,97% phishing với 0% báo nhầm | **Loại**: dữ liệu có lối tắt, mô hình nào cũng đạt ~100%, không phản ánh thực tế |
| Mendeley 2020 (11.430 mẫu, 87 đặc trưng) | `sfh` = 0 ở mọi dòng, `login_form` sai nghĩa, `shortening_service` khớp chuỗi con | **Loại** khỏi đánh giá chính |
| PhreshPhish v1.0.1 (URL + HTML + ngày) | 7 shard (v0.8) → 23 shard (v0.10, 181 nghìn trang); thêm lên 35 shard (280 nghìn trang) ở v0.11 không cải thiện | **Dùng**: chia theo host và theo thời gian. Hạn chế: chưa có trang Việt Nam |

### B. Lớp trước khi tải trang

| Phương pháp | Hiệu quả | Ghi chú |
| --- | --- | --- |
| Danh sách chặn ChongLuaDao qua `declarativeNetRequest` (34.352 miền, 14 luật) | Chặn 100/100 tên miền thử **trước khi trang tải** (v0.8 chỉ cảnh báo khi bấm vào ô nhập: 0/100) | Chỉ bắt trang đã bị báo cáo; bản sao trên GitHub có dấu hiệu không được làm mới |
| Tên miền nhái thương hiệu (`typosquat.js`: thay ký tự, IDN giống chữ, thương hiệu ở tên miền con) | Bắt khoảng 1–2% tên miền phishing | Phần lớn tên miền phishing không chứa tên thương hiệu |
| Kiểm tra liên kết (giải link bọc Google/Facebook/SafeLinks, so chữ hiển thị với đích) | Đúng trên trang giả lập Gmail/Facebook | Chưa thử trên Gmail/Zalo thật; chưa giải link rút gọn |

### C. Lớp phân tích trang

| Phương pháp | Hiệu quả đo được | Ghi chú |
| --- | --- | --- |
| **Thương hiệu tự nhận ≠ miền đăng ký** (25 thương hiệu Việt, so bằng tldts/PSL) | Đúng 100% trên các kịch bản demo; 0% trên PhreshPhish vì tập này không có thương hiệu Việt | Lớp chính cho Việt Nam, cần đối chiếu danh sách miền chính chủ (T014) |
| Chỉ phân tích khi có ô mật khẩu/OTP/thẻ/CCCD (cổng) | Chỉ 29% trang phishing có ô này trong HTML | Từ v0.10 bỏ cổng cho mô hình, giữ cho luật |
| Tín hiệu hành vi mạnh: token bot Telegram, webhook Discord, gửi tới IP trần | Độ chính xác ~100% nhưng hiếm (0,4–0,6% phishing) | Đủ để báo "nguy hiểm" một mình |
| Mồi nhử ví crypto (seed phrase, kết nối ví) | 10,2% phishing, 0,06% trang thật | Đủ để báo "đáng ngờ" |
| Tín hiệu hành vi mức vừa (form gửi ra ngoài, chặn F12, tra IP, dịch vụ nhận form) | Độ chính xác 2–19% khi đứng một mình; gây 34/46 báo nhầm ở lần thử đầu của v0.10 | Từ v0.10 chỉ dùng khi mô hình cũng nghiêng về lừa đảo (≥ 0,5) |
| GBDT 71 đặc trưng chỉ trên trang có ô nhạy cảm (v0.8–v0.9) | 70% / 0,08% trên tập con có ô; đầu-cuối chỉ 13,6% | Lệch theo thời gian; chấm 100% trang demo tối giản |
| **Mô hình chấm mọi trang + 46 đặc trưng mới** (trang tự nhận, nền tảng miễn phí, nội dung) | Đầu-cuối 52% / 0,10% (×3,9 so với v0.9) | Đặc trưng mạnh: trang trên nền tảng tạo web miễn phí (33% phishing, 0,14% trang thật) |
| **Mô hình từ ngữ xếp chồng** (LR L1 trên túi từ băm → đặc trưng cho GBDT) | Trần ở FPR 0,1% tăng từ 50% lên 53–60% | Đặc trưng quan trọng nhất của GBDT (88%) |
| Chặn lá cây quá nhỏ (`min_samples_leaf = 50`) | Trần ở FPR 0,1%: 60% → 64%; ở FPR 0,01%: ~0% → 32% | Sửa lỗi trang thật bị chấm 100% |
| Gấp đôi dữ liệu (12 → 23 shard) | Trần ở FPR 0,1%: 64% → 68% | |
| Ngưỡng chọn trên validation theo thời gian, lấy một nửa mục tiêu (FPR 0,05%) | FPR test 0,10% thay vì 0,20% | Dữ liệu mới làm báo nhầm tăng khoảng gấp đôi so với validation |
| Miễn miền phổ biến (CrUX top 10k) | Không đổi số trên PhreshPhish | Giảm báo nhầm khi dùng thật trên web phổ biến |

### D. Những gì đã thử nhưng không giữ

| Thử | Kết quả | Vì sao bỏ |
| --- | --- | --- |
| Mô hình từ ngữ 2^16 ô, C = 1 | Trần ở FPR 0,1%: 49% | Kém hơn 2^18 ô |
| Danh sách miền phổ biến top 50k/100k | Giống top 10k trên PhreshPhish, tệp lớn gấp 5–10 lần | Giữ top 10k |
| Ngưỡng ở FPR validation 0,1% | Báo nhầm test 0,12–0,26% | Đổi sang 0,05% |
| v0.11: thêm 12 shard dữ liệu, đặc trưng tên miền nhái 1–2 ký tự, n-gram ký tự host, cây lớn hơn (600 cây, HistGradientBoosting 1.000 cây) | Mức đáng ngờ 63,4% / 0,09% (v0.10: 63,8% / 0,11%); mức nguy hiểm 37% (v0.10: 24%); tập xác nhận báo nhầm 0,12% (v0.10: 0,07%), có trang ngân hàng thật | Không tốt hơn v0.10 và tăng rủi ro báo nhầm. Mô hình đã bão hòa với dữ liệu hiện có ([báo cáo](bao-cao-nang-cap-v0.11.md)) |

## 3. Kết luận về hiệu quả

- Bước nhảy lớn nhất đến từ việc **đổi phạm vi**: chấm mọi trang thay vì chỉ trang có ô mật khẩu (×3,9). Tiếp theo là **mô hình từ ngữ** và **sửa lá cây nhỏ** (lên ×4,7, đồng thời báo nhầm ÷4).
- Với dữ liệu PhreshPhish hiện có, mô hình đã bão hòa ở khoảng 63–64% số trang phishing bị bắt khi báo nhầm 0,1%. Thêm dữ liệu cùng nguồn hay thêm cây không cải thiện (v0.11).
- Muốn tạo bước nhảy tiếp theo cần **dữ liệu mới**: trang Việt Nam, DOM sau khi chạy JS trong trình duyệt thật, tuổi tên miền. Một hướng khác là **cách cảnh báo** mềm hơn: ở FPR 1%, mô hình bắt khoảng 88%.

## 4. Hạn chế chung

- Chưa có trang phishing Việt Nam để đo; số liệu trên là của trang quốc tế (chủ yếu tiếng Anh).
- Huấn luyện trên HTML tải về, còn tiện ích thấy DOM sau khi chạy JS.
- Trang thật trên nền tảng miễn phí (vercel.app, github.io, blogspot) có nguy cơ bị báo nhầm cao hơn mức đo được.
- Cần huấn luyện lại định kỳ vì kiểu trang lừa đảo trôi theo thời gian.

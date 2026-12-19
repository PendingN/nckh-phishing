# Giao diện v0.13: một hệ thiết kế cho mọi bề mặt

v0.13 chỉ đổi giao diện. Bộ phát hiện, mô hình, câu chữ cảnh báo (`thong-diep.js`) và mọi quyết định tâm lý của v0.11
(xem `thiet-ke-canh-bao.md`) giữ nguyên: "nguy hiểm" hiện ngay khi tải, khóa ô nhập tới khi người dùng quyết định,
vượt "nguy hiểm" phải gõ lại tên miền, nút an toàn đứng đầu và được focus, phần chính không có thuật ngữ.

## Vì sao làm lại

- **Popup** (nơi người dùng chủ động bấm để hỏi "trang này có đáng tin không?") là bề mặt yếu nhất: tiêu đề "URL của tab hiện tại",
  bảng 7 đặc trưng kỹ thuật (Hostname, số dấu chấm...) và nút "Kiểm tra biểu mẫu" nằm ngay phần chính, câu kết luận chỉ là một dòng chữ đậm.
- Sáu bề mặt (popup, trang chặn, hộp thoại, thẻ cạnh ô nhập, thanh đầu trang, nhãn rê chuột, nút bôi đen, trang Cài đặt) được viết
  ở các thời điểm khác nhau nên mỗi chỗ một kiểu viền, bo góc, cỡ chữ và cách hiện địa chỉ. Người dùng khó nhận ra đó là cùng một tiện ích,
  trong khi nhận ra cảnh báo là của tiện ích (không phải của trang) là điều kiện để tin nó.

## Hệ thiết kế

| Thành phần | Quy ước |
|---|---|
| Màu | Chỉ mang nghĩa: đỏ `#b3261e` nguy hiểm, cam `#b85600` đáng ngờ, xanh lá `#2e7d32` chỉ cho địa chỉ chính thức, xanh dương `#1a5fb4` thông tin/mẹo. Nền trung tính xám lạnh. |
| Chữ | Be Vietnam Pro (OFL, thiết kế cho dấu tiếng Việt), đóng gói trong `extension/fonts/` (vi + latin + latin-ext, 400–700, ~200 KB). Trên trang web chỉ nạp khi có cảnh báo hiện ra, bằng `FontFace` từ dữ liệu nhị phân nên không bị CSP của trang chặn; lỗi thì dùng chữ hệ thống. Địa chỉ dùng chữ đơn cách để phân biệt 0/o, rn/m. |
| Biểu tượng | Một bộ nét 24×24 (`NCKHGiaoDien.bieuTuong` trong `giao-dien-canh-bao.js`), dùng chung cho mọi bề mặt; khiên là dấu nhận diện của tiện ích. Vẽ bằng SVG tĩnh, không `innerHTML`. |
| Bố cục cảnh báo | Huy hiệu màu + nhãn mức ("NGUY HIỂM"/"ĐÁNG NGỜ") → tiêu đề hành động → hậu quả → khối địa chỉ (✗ đang ở / ✓ trang thật) → tối đa 2 lý do → nút (xếp dọc, nút an toàn trên) → mẹo → "Chi tiết" → dòng ký tên có khiên. |
| Chuyển động | Hiện/nổi 0,15–0,25 s; tắt hết khi người dùng bật "giảm chuyển động". |

Biến thể chống quen (cảnh báo đa hình) vẫn giữ 3 kiểu nhưng đổi phần đầu hộp: nền nhạt, nền đỏ đặc, nền tối có vạch đỏ.

## Từng bề mặt

- **Popup** (`popup.html/js`): trả lời ngay bằng một thẻ kết luận theo màu, dùng lại `soanThongDiep` nên câu chữ giống hệt cảnh báo trên trang;
  có nút "Đến trang X chính thức"/"Rời khỏi trang này" ngay trong popup. Thêm các trạng thái trước đây không có: trang chính thức của thương hiệu
  (xanh lá ✓), trang đã tin tưởng (có nút "Bỏ tin tưởng"), chưa có kết quả (nút "Tải lại trang"), trang không phải web. Công tắc "Kiểm tra khi bôi đen"
  và nút Cài đặt đưa ra popup. Đặc trưng địa chỉ, lý do gốc, điểm mô hình và "Kiểm tra biểu mẫu" gom vào "Chi tiết kỹ thuật" (đóng sẵn). Cao ≤ 600 px (giới hạn popup của Chrome).
- **Trang chặn** (`canh-bao.html`): nền tối ấm có vầng đỏ, thanh thương hiệu và nhãn "Đã chặn trước khi trang kịp mở"; hộp thoại không làm mờ nền vì nền là của tiện ích.
- **Hộp thoại nguy hiểm, chặn link, thẻ cạnh ô nhập, thanh đầu trang** (`giao-dien-canh-bao.js`): theo bố cục chung ở trên; thanh đầu trang thành thẻ nổi giữa, không che hết chiều ngang.
- **Nhãn rê chuột** (`linkguard.js`): bỏ `innerHTML`, thêm huy hiệu và tách "Bấm vào sẽ đi tới" với tên miền in đậm.
- **Nút và thẻ bôi đen** (`chon-lien-ket.js`): cùng kiểu thẻ, thêm huy hiệu theo mức.
- **Cài đặt** (`options.html`): các nhóm thành thẻ, công tắc thay ô đánh dấu, trang tin tưởng thành chip, bảng thống kê gọn.

## Kiểm thử

62/62 test đơn vị; e2e trong Chrome thật: `kiem-tra-canh-bao.mjs` 27/27, `kiem-tra-chon.mjs` 40/40, `kiem-tra-truoc-khi-tai.mjs` như v0.12
(một khác biệt cũ: link rút gọn được đánh dấu "thong-tin", đã có từ trước). Ảnh trước/sau chụp bằng `tests/e2e/chup-giao-dien.mjs`
(`node tests/e2e/chup-giao-dien.mjs <extension-ASCII> <thư-mục-ảnh>`, biến `SCALE` đổi độ nét).

## Ảnh trước/sau

![Popup nguy hiểm](images/giao-dien/7a-popup-nguy-hiem.png)
![Popup đáng ngờ](images/giao-dien/7b-popup-dang-ngo.png)
![Popup chưa thấy dấu hiệu](images/giao-dien/7c-popup-an-toan.png)
![Trang chặn](images/giao-dien/1-trang-chan.png)
![Hộp thoại nguy hiểm](images/giao-dien/2-nguy-hiem-tren-trang.png)
![Thẻ đáng ngờ cạnh ô nhập](images/giao-dien/3-dang-ngo-canh-o-nhap.png)
![Thanh đầu trang](images/giao-dien/4-thanh-dau-trang.png)
![Nhãn rê chuột](images/giao-dien/5-nhan-khi-re-chuot.png)
![Chặn link](images/giao-dien/6-chan-lien-ket.png)
![Bôi đen](images/giao-dien/8b-boi-den-the.png)
![Cài đặt](images/giao-dien/9-cai-dat.png)

## Chưa làm

- Chưa thử trên Windows thật với thang chia 125–150% và chế độ tương phản cao.
- Chưa có giao diện tối cho popup/Cài đặt.
- Chưa đo lại thời gian ra quyết định với người thật sau khi đổi giao diện (đề cương ở mục 6 của `thiet-ke-canh-bao.md`).

# Đưa NCKH Phishing ra thị trường: còn thiếu gì và đã làm gì

Rà soát ngày 19/12/2026 trên bản 0.13 (giao diện mới), làm tiếp thành bản 0.14.0.

## 1. Kết luận

- **Về kỹ thuật, bản 0.14.0 đã đủ để gửi Chrome Web Store.** Gói qua kiểm tra tự động (`npm run kiem-tra-phat-hanh`: 0 lỗi), có biểu tượng, mô tả, chính sách quyền riêng tư, giải trình từng quyền, ảnh cửa hàng và tệp zip (`npm run dong-goi`, 50 tệp, 624 KB).
- **Chưa nên mở công khai cho mọi người ngay.** Ba việc chặn đường, đều không giải quyết được bằng code:
  1. **Chưa đo báo nhầm trên trang thật của Việt Nam.** Mọi số liệu (63,8% bắt được, 0,10% báo nhầm) đo trên PhreshPhish, toàn trang nước ngoài. Một lần báo nhầm trên trang ngân hàng thật là rủi ro sản phẩm lớn nhất (CLAUDE.md), và `brands.json` vẫn chưa được đối chiếu (việc T014).
  2. **Danh sách chặn có thể đã cũ.** Bản tải về hôm nay từ nguồn ChongLuaDao trên GitHub giống hệt từng byte bản đóng gói trong tiện ích (34.467 dòng), và ghi chú cũ đã thấy nó không đổi qua 4 phiên bản từ 8/2025 tới 10/2026. Lớp "chặn trước khi tải" vì vậy gần như chỉ dựa vào dữ liệu tĩnh.
  3. **Cần tài khoản và quyết định của nhóm**: tài khoản nhà phát triển (phí một lần), tên sản phẩm, giấy phép mã nguồn, nơi đăng chính sách quyền riêng tư công khai.
- **Đề xuất:** gửi ngay dưới dạng **Không công khai (Unlisted)**, nhóm và 20–30 người khảo sát cài qua link, làm 3 việc trên trong 2–3 tuần, rồi mới chuyển **Công khai**.

## 2. Đã làm trong bản 0.14.0

| Hạng mục | Trước | Sau |
|---|---|---|
| Biểu tượng | Không có (Chrome hiện chữ cái mặc định, cửa hàng từ chối) | `extension/icons/` 16/32/48/128, khiên có dấu tích; nguồn SVG ở `docs/phat-hanh/bieu-tuong.svg` |
| Manifest | Thiếu `description`, `icons`; thừa quyền `activeTab` | Có mô tả 110 ký tự, biểu tượng, `minimum_chrome_version` 116; bỏ `activeTab` (đã có quyền truy cập trang nên thừa, mà người duyệt soi từng quyền) |
| Lần cài đầu | Không có gì, người dùng không biết tiện ích đang chạy | Mở trang **Chào mừng** (`chao-mung.html`): 3 lúc tiện ích bảo vệ, 2 mức cảnh báo, cam kết dữ liệu, mẹo ghim biểu tượng |
| Quyền riêng tư | Chỉ một dòng ở chân trang Cài đặt | `chinh-sach.html` trong tiện ích + `docs/phat-hanh/chinh-sach-quyen-rieng-tu.md` để đăng công khai; liên kết từ trang Cài đặt |
| Giấy phép bên thứ ba | `tldts.js` bản rút gọn mất dòng bản quyền MIT; CrUX, PhreshPhish chưa ghi công | `extension/GIAY-PHEP-BEN-THU-BA.txt` đủ 6 thành phần (tldts MIT, Public Suffix List MPL-2.0, ChongLuaDao BSD-3, Be Vietnam Pro OFL, CrUX CC BY 4.0, PhreshPhish CC BY 4.0) |
| Kiểm tra trước khi gửi | Không có | `scripts/kiem-tra-phat-hanh.mjs`: manifest, cỡ biểu tượng, mọi tệp được trỏ tới, script nội tuyến/từ xa, `eval`, tệp rác, **mỗi quyền phải có giải trình** trong `thong-tin-cua-hang.md`. Chạy trong CI và trong `npm test` |
| Đóng gói | `zip` trong CI, gói cả tệp rác nếu có | `scripts/dong-goi.mjs` viết zip bằng Node (chạy được trên Windows), chỉ đóng gói khi kiểm tra không có lỗi, tên tệp có phiên bản; CI kiểm tra tag khớp phiên bản |
| Thông tin cửa hàng | Không có | `docs/phat-hanh/thong-tin-cua-hang.md`: mô tả ngắn và chi tiết, mục đích duy nhất, giải trình 6 quyền, trả lời bảng "Data usage", cách phân phối |
| Ảnh cửa hàng | Chỉ có ảnh ghép trước/sau | `docs/phat-hanh/anh-cua-hang/`: 5 ảnh 1280×800 có chú thích, ô quảng cáo 440×280, biểu tượng 128; tạo lại bằng `scripts/tao-anh-cua-hang.mjs` |
| Lời chính sách | Trang Cài đặt nói "không đọc giá trị nhập" | Sửa cho đúng code: khi ô đang bị khóa, `content.js` giữ tạm giá trị cũ trong trang để xóa ký tự lỡ gõ. Chính sách ghi rõ điều này thay vì hứa quá |

Kiểm thử sau khi sửa: 66/66 test đơn vị; trong Chrome thật: cảnh báo 27/27, bôi đen 40/40, chặn trước khi tải và chặn link đúng.

## 3. Việc nhóm cần tự làm (cần tài khoản hoặc tiền)

1. **Đăng ký tài khoản nhà phát triển Chrome Web Store** tại https://chrome.google.com/webstore/devconsole: phí đăng ký một lần (hiện là 5 USD), bật xác minh 2 bước cho tài khoản Google. Nên dùng một email riêng của nhóm vì không đổi được về sau. Khai báo **không phải thương nhân** (đề tài phi thương mại).
2. **Đăng chính sách quyền riêng tư ở một địa chỉ công khai.** Repo đang riêng tư nên GitHub Pages của nó không dùng được nếu không trả phí. Cách rẻ nhất: một repo công khai nhỏ chỉ chứa `chinh-sach-quyen-rieng-tu.md` (bật Pages), hoặc Google Sites. Địa chỉ này cũng dùng làm "trang hỗ trợ".
3. **Tải `dist/nckh-phishing-v0.14.0.zip` lên** và chép nội dung từ `thong-tin-cua-hang.md`. Vì xin quyền trên mọi trang web, bản gửi sẽ qua kiểm duyệt kỹ hơn bình thường, có thể mất vài ngày tới vài tuần.
4. (Tùy chọn) **Microsoft Edge Add-ons** nhận cùng tệp zip, không mất phí đăng ký: thêm người dùng Edge mà không phải sửa code.

## 4. Việc chất lượng trước khi mở công khai

| Việc | Vì sao | Cách làm |
|---|---|---|
| Đo báo nhầm trên trang Việt Nam | Rủi ro số 1. Chưa có số nào trên trang VN | Lấy khoảng 500 trang VN hay dùng (ngân hàng, ví, dịch vụ công, báo, thương mại điện tử), mở bằng Chrome có cài tiện ích, đếm cảnh báo. Mục tiêu: 0 cảnh báo "nguy hiểm" và tối đa 1–2 "đáng ngờ". Container của Claude bị chặn mạng ra các trang này, nên phải chạy trên máy nhóm |
| Đối chiếu `brands.json` (T014) | Thiếu một tên miền thật của ngân hàng là báo nhầm "nguy hiểm" trên trang thật | Đối chiếu từng thương hiệu với website chính thức và ứng dụng di động của ngân hàng; ghi nguồn và ngày kiểm |
| Nguồn danh sách chặn tươi hơn | Bản ChongLuaDao trên GitHub đứng yên | Hỏi ChongLuaDao về nguồn cập nhật chính thức; cân nhắc Google Safe Browsing Update API (tải cơ sở dữ liệu băm về máy, vẫn đúng nguyên tắc phân tích trên máy, cần khóa API và đọc điều khoản) |
| Khảo sát người dùng | Thiết kế cảnh báo v0.11 dựa trên tài liệu, chưa thử với người thật | Đề cương có sẵn ở mục 6 `docs/thiet-ke-canh-bao.md`; bộ đếm trên máy + nút Xuất JSON ở trang Cài đặt |
| Thử với bộ gõ Unikey/EVKey | Khóa ô nhập phải chặn được cả gõ dấu tiếng Việt | Thử tay trên Windows trong đợt Unlisted |
| Hiệu năng | Từ v0.10 phân tích mọi trang | Đo nhanh `phanTich` (dữ liệu giả, máy chủ đám mây): 5 ms với trang 100 KB, 15 ms với 500 KB, khoảng 70–90 ms với trang từ 2 MB trở lên. Với trang lớn, mức này đủ dài để hơi trễ; nên đo trên máy yếu và cân nhắc chuyển sang `requestIdleCallback` |
| Kênh báo nhầm | Người dùng không có cách báo lại | Thêm nút "Báo cảnh báo nhầm" mở email soạn sẵn chỉ chứa tên miền, do người dùng tự bấm gửi. Cần địa chỉ email của nhóm |

## 5. Pháp lý và thương hiệu (Việt Nam)

- **Luật Bảo vệ dữ liệu cá nhân 2025** (hiệu lực 1/1/2026) và **Nghị định 356/2025/NĐ-CP** thay Nghị định 13/2023. Vì tiện ích không thu thập và không truyền dữ liệu cá nhân ra khỏi máy, nhóm gần như không phát sinh nghĩa vụ của bên xử lý dữ liệu. Giữ nguyên tắc này khi thêm tính năng: mọi thứ gửi ra ngoài phải ghi vào chính sách và báo người dùng trước (đây cũng là yêu cầu của chính sách Chrome Web Store mới, áp dụng từ 1/8/2026).
- **Máy chủ kiểm tra sâu** (tắt sẵn) nhận tên miền đáng ngờ. Tổ chức nào tự chạy máy chủ thì tổ chức đó chịu trách nhiệm với dữ liệu nhận được; chính sách đã ghi rõ.
- **Tên và logo ngân hàng:** không dùng logo hay tên ngân hàng trong biểu tượng, ảnh quảng cáo hay tên tiện ích. Ảnh chụp có chữ "Vietcombank" trong nội dung cảnh báo là mô tả chức năng, nhưng nếu muốn an toàn tuyệt đối thì chụp lại với một thương hiệu giả.
- **Miễn trừ trách nhiệm:** trang Chào mừng và mô tả cửa hàng đã ghi tiện ích không thay thế sự cẩn thận của người dùng. Nên thêm điều khoản sử dụng ngắn khi có trang web công khai.

## 6. Quyết định của nhóm

| Câu hỏi | Đề xuất |
|---|---|
| Tên trên cửa hàng | "NCKH" khó hiểu với người ngoài. Gợi ý: "Khiên Việt · Chặn trang ngân hàng giả" hoặc "Cảnh Giác · Chống lừa đảo đăng nhập". Kiểm tra trùng tên trên cửa hàng và nhãn hiệu trước khi chốt. Đổi tên chỉ cần sửa `name` trong manifest và chữ trong giao diện |
| Giấy phép mã nguồn | Repo chưa có tệp LICENSE (mặc định là giữ mọi quyền). Nếu muốn công bố khoa học và để người khác kiểm chứng: MIT. Nếu muốn giữ quyền thương mại hóa sau này: để nguyên, hỏi trường về quyền sở hữu sản phẩm NCKH trước |
| Công khai ngay hay Unlisted | Unlisted trước, công khai sau khi đo báo nhầm trên trang VN |
| Giữ máy chủ tùy chọn trong bản công khai | Giữ, vẫn tắt sẵn. Nó không làm tăng quyền (dùng quyền trang web sẵn có) và đã khai báo |

## 7. Lộ trình gợi ý

1. **Tuần này:** đăng ký tài khoản, đăng chính sách, chốt tên, gửi bản 0.14.0 dạng Unlisted.
2. **Tuần 2–3:** đo báo nhầm trên 500 trang VN, xong T014, khảo sát 20–30 người qua bản Unlisted, thử Unikey/EVKey, thêm nút báo nhầm. Ra 0.15.0 với các sửa lỗi.
3. **Tuần 4:** chuyển Công khai; gửi thêm Edge Add-ons.
4. **Sau đó:** nguồn danh sách chặn tươi hơn; tiếng Anh (`_locales`) nếu muốn ra ngoài Việt Nam; Firefox cần sửa phần chặn trước khi tải vì API khác.

## Cách dùng các công cụ mới

```
npm run kiem-tra-phat-hanh   # kiểm tra extension/ trước khi gửi, mã thoát 1 nếu có lỗi
npm run dong-goi             # tạo dist/nckh-phishing-v<phiên bản>.zip
node scripts/tao-anh-cua-hang.mjs <thư mục ảnh chụp thô>   # sau tests/e2e/chup-giao-dien.mjs
```

Phát hành bản mới: sửa `version` ở cả `extension/manifest.json` và `package.json` (kiểm tra sẽ báo nếu lệch), đẩy tag `vX.Y.Z`, CI tạo Release kèm zip, tải zip đó lên cửa hàng.

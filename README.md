# NCKH Phishing: cảnh báo trang đăng nhập giả mạo

[![Kiểm thử](https://github.com/PendingN/nckh-phishing/actions/workflows/test.yml/badge.svg)](https://github.com/PendingN/nckh-phishing/actions/workflows/test.yml)

Đề tài nghiên cứu khoa học sinh viên: tiện ích Chrome cảnh báo người dùng **trước khi nhập mật khẩu hoặc OTP vào trang đăng nhập giả mạo**, tập trung vào ngân hàng, ví điện tử, VNeID và dịch vụ công Việt Nam. Mọi phân tích chạy trên máy người dùng, không gửi dữ liệu duyệt web ra ngoài.

![Cảnh báo trang giả Vietcombank](docs/images/demo/gia-vietcombank.png)

## Cách hoạt động

1. **Trước khi tải trang:** chặn tên miền trong danh sách ChongLuaDao (`declarativeNetRequest`) và tên miền nhái thương hiệu (`vietcornbank.com.vn`, `m0mo.vn`, IDN giống chữ...).
2. **Khi thấy liên kết:** giải link bọc (Google, Facebook, Outlook SafeLinks...) để lấy đích thật, khoanh đỏ và chặn bấm link nguy hiểm.
3. **Khi mở trang:** mô hình học máy (mô hình từ ngữ + cây tăng cường) chấm mọi trang; trang có ô mật khẩu/OTP còn được so thương hiệu tự nhận với tên miền đăng ký và phân tích hành vi (gửi dữ liệu qua Telegram/Discord, mồi nhử ví crypto...). Hai mức cảnh báo: "đáng ngờ" và "nguy hiểm".

## Cài nhanh

1. Mở `chrome://extensions`, bật **Chế độ nhà phát triển**.
2. Bấm **Tải tiện ích đã giải nén**, chọn thư mục [`extension/`](extension/).
3. Chạy trang demo: `npm run demo` rồi mở http://localhost:8080.

Hướng dẫn đầy đủ: [`docs/huong-dan-demo.md`](docs/huong-dan-demo.md).

## Cấu trúc thư mục

```
extension/      Tiện ích Chrome (Manifest V3, không cần build)
  data/         Danh sách ChongLuaDao và mô hình model.json
  vendor/       Thư viện tldts (Public Suffix List)
server/         Máy chủ tùy chọn cho doanh nghiệp (danh sách chặn riêng, tra tuổi tên miền)
demo/           Trang thử nghiệm cho 8 kịch bản
training/       Quy trình trích đặc trưng và huấn luyện mô hình (PhreshPhish)
tests/          Kiểm thử đơn vị (node:test)
  fixtures/     Dữ liệu mẫu cho test
  e2e/          Kiểm thử trong Chrome thật (puppeteer-core)
data/           Bộ dữ liệu URL đã thu thập và làm sạch
scripts/        Script xử lý dữ liệu
docs/           Hướng dẫn, đặc tả đặc trưng hành vi, ảnh chụp demo
  research/     Báo cáo nghiên cứu, phương án, khảo sát đặc trưng
```

## Phát triển

Yêu cầu Node 20 trở lên. Không cần cài thư viện để chạy test:

```
npm test            # kiểm thử đơn vị
npm run demo        # máy chủ trang demo, cổng 8080
npm run server      # máy chủ tùy chọn, cổng 8787
```

Kiểm thử trong Chrome thật cần `npm install` và Chrome for Testing, chép `extension/` sang một đường dẫn chỉ có ký tự ASCII rồi chạy `EXT=<đường dẫn> npm run test:e2e`.

Phát hành: `npm run kiem-tra-phat-hanh` rồi `npm run dong-goi` tạo `dist/nckh-phishing-v<phiên bản>.zip` để tải lên Chrome Web Store; đẩy tag `vX.Y.Z` thì GitHub Actions tạo Release kèm tệp zip đó. Kế hoạch đưa ra thị trường và thông tin điền cửa hàng: [`docs/phat-hanh/`](docs/phat-hanh/ke-hoach-ra-thi-truong.md).

## Tài liệu

- [Tổng hợp các phương pháp đã làm và hiệu quả](docs/tong-hop-phuong-phap.md)
- [Hướng dẫn demo và hạn chế đã biết](docs/huong-dan-demo.md)
- [Đặc tả đặc trưng hành vi và kết quả kiểm chứng](docs/dac-trung-hanh-vi.md)
- [Dữ liệu](data/README.md) · [Huấn luyện](training/README.md) · [Máy chủ](server/README.md)
- Định hướng kỹ thuật: [`docs/research/phuong-an-tom-tat.docx`](docs/research/phuong-an-tom-tat.docx)

## Giấy phép dữ liệu bên thứ ba

- Danh sách ChongLuaDao: BSD-3-Clause, xem [`extension/data/chongluadao-LICENSE.txt`](extension/data/chongluadao-LICENSE.txt).
- PhreshPhish: CC BY 4.0. PhiUSIIL: CC BY 4.0 (UCI).
- tldts: MIT.

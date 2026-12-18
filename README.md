# Phát hiện trang đăng nhập giả mạo (NCKH)

Tiện ích Chrome cảnh báo người dùng **trước khi nhập mật khẩu hoặc OTP vào trang đăng nhập giả mạo**, tập trung vào ngân hàng, ví điện tử, VNeID và dịch vụ công Việt Nam. Toàn bộ phân tích chạy trên máy người dùng.

## Cấu trúc

- `Quân/extension/` – tiện ích Chrome (MV3). Cài: `chrome://extensions` → Chế độ nhà phát triển → Tải tiện ích đã giải nén → chọn thư mục này.
- `Quân/demo/` – trang demo (`node Quân/demo/serve.mjs`, mở http://localhost:8080).
- `Quân/server/` – máy chủ tùy chọn. `Quân/train/` – huấn luyện mô hình.
- `Quân/HUONG-DAN.md` – hướng dẫn xem thành quả.
- `Linh/` – thu thập và làm sạch dữ liệu.
- `Tuấn Anh/` – khảo sát đặc trưng.
- `ResearchInfo/` – phân tích thị trường và định hướng kỹ thuật.
- `sheet theo dõi/` – bảng theo dõi công việc hàng tuần.

## Kiểm thử

```
cd Quân
node --test extension/tests/*.test.mjs server/server.test.mjs
```

## Dữ liệu không đưa lên

`Linh/PhiUSIIL_Phishing_URL_Dataset.csv` (54 MB) không có trong repo, tải từ [UCI](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset) rồi đặt vào `Linh/`.

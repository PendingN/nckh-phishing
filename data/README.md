# Dữ liệu

Quy ước nhãn của nhóm: **0 = phishing, 1 = hợp lệ** (theo PhiUSIIL). Không đảo nhãn.

| File | Nguồn | Ghi chú |
| --- | --- | --- |
| `raw/PhiUSIIL_Phishing_URL_Dataset.csv` | [UCI PhiUSIIL](https://archive.ics.uci.edu/dataset/967/phiusiil+phishing+url+dataset), 235.795 dòng | **Không có trong git** (54 MB). Tải về rồi đặt vào `data/raw/`. |
| `raw/mendeley-dataset-b-2020.csv` | Mendeley "Web page phishing detection" V3, phần B (`dataset_B_05_2020.csv`), 11.430 dòng, 87 đặc trưng | Nhãn chữ `phishing`/`legitimate`. Lỗi đã biết: `login_form` thực chất đánh dấu form gửi ra ngoài/action rỗng, `sfh` luôn bằng 0, `shortening_service` khớp chuỗi con (ví dụ `t.co` trong `microsoft.com`). |
| `processed/phiusiil-url-label.csv` | Sinh từ PhiUSIIL | Cặp `url,label` đã bỏ trùng. |
| `processed/phiusiil-thong-ke.json` | Sinh từ PhiUSIIL | Số dòng theo nhãn, số trùng, số URL mâu thuẫn nhãn (hiện là 0) và SHA-256 của file gốc. |

Tạo lại các file trong `processed/` (PowerShell 7):

```
pwsh ./scripts/thong-ke-phiusiil.ps1 [-InputFile <csv>] [-OutDir <thư mục>]
```

URL được so khớp nguyên văn, phân biệt hoa thường, gồm cả query và fragment. Script cũng ghi `phiusiil-url-mau-thuan.csv` (các URL có cả hai nhãn); file này không được đưa lên git.

Dữ liệu huấn luyện mô hình (PhreshPhish) không lưu trong repo, xem [`training/README.md`](../training/README.md).

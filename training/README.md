# Quy trình huấn luyện mô hình (M4)

Dữ liệu: PhreshPhish (cc-by-4.0), tải từ `https://huggingface.co/datasets/phreshphish/phreshphish/resolve/main/data/<tên>.parquet`.
Đã dùng 7 shard: `train-000, train-025, train-050, test-000, test-005, test-012, test-020` (khoảng 40.000 trang duy nhất sau khi bỏ trùng HTML).

Cần Python 3.10+ (`pip install -r training/requirements.txt`) và Node 20+. Chạy các lệnh dưới đây từ thư mục `training/`:

1. Trích đặc trưng cho từng shard, luôn bằng **đúng** `extension/features.js` để không lệch giữa huấn luyện và lúc chạy thật:
   ```
   mkdir -p rec
   python doc_parquet.py <shard>.parquet | node trich-dac-trung.mjs > rec/<shard>.jsonl
   ```
2. Huấn luyện: `python huan_luyen.py rec out`. Script chọn trang có ô nhạy cảm hoặc mồi nhử ví, tách theo host và thời gian, huấn luyện GBDT (150 cây, độ sâu 3), in chỉ số và ghi `out/model.json`, `out/parity.json`.
3. Cập nhật mô hình: chép `out/model.json` vào `extension/data/`, `out/parity.json` vào `tests/fixtures/`, rồi chạy `npm test` ở thư mục gốc repo.

Các thư mục `rec/`, `out/` và file `.parquet` không được đưa lên git.

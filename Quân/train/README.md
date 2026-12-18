# Quy trình huấn luyện (M4)

Dữ liệu: PhreshPhish (cc-by-4.0), tải từ `https://huggingface.co/datasets/phreshphish/phreshphish/resolve/main/data/<tên>.parquet`.
Đã dùng 7 shard: `train-000, train-025, train-050, test-000, test-005, test-012, test-020` (khoảng 40.000 trang duy nhất sau khi bỏ trùng HTML).

1. `python 1-doc-parquet.py <shard>.parquet | node 2-trich-dac-trung.mjs > rec/<shard>.jsonl`: đọc parquet và trích đặc trưng bằng **đúng** `features.js` của extension.
2. `python huan-luyen.py`: chọn trang có ô nhạy cảm hoặc mồi nhử ví, tách theo host và thời gian, huấn luyện GBDT (150 cây, độ sâu 3), in chỉ số, ghi `model.json` và `parity.json`.
3. Chép `model.json` vào `extension/data/` và `server/data/`, `parity.json` vào `extension/tests/`, rồi chạy `node --test extension/tests/model.test.mjs`.

Các đường dẫn trong script đang trỏ tới `/tmp/phresh` và `/tmp/eval`; sửa lại cho môi trường của bạn. Cần `pyarrow`, `numpy`, `scikit-learn` và Node 20+.

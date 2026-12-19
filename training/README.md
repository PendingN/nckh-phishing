# Quy trình huấn luyện mô hình (M4)

Dữ liệu: PhreshPhish (cc-by-4.0), tải từ `https://huggingface.co/datasets/phreshphish/phreshphish/resolve/main/data/<tên>.parquet`.
v0.10 dùng 23 shard train (`train-000, 003, 005, 008, 010, 013, 015, 018, 020, 023, 025, 028, 030, 033, 035, 038, 040, 043, 045, 048, 050, 053, 055`) và 6 shard test (`test-000, 004, 008, 012, 016, 020`): 181.369 trang train, 23.300 trang test sau khi bỏ trùng HTML và bỏ host trùng train. Xác nhận thêm trên `test-002, 010, 018`. Báo cáo đầy đủ: `docs/bao-cao-nang-cap-v0.10.md`.

Cần Python 3.10+ (`pip install -r training/requirements.txt`, đã thử scikit-learn 1.10) và Node 20+. Chạy các lệnh dưới đây từ thư mục `training/`:

1. Trích đặc trưng cho từng shard, luôn bằng **đúng** `extension/features.js` để không lệch giữa huấn luyện và lúc chạy thật:
   ```
   mkdir -p rec
   python doc_parquet.py <shard>.parquet | node trich-dac-trung.mjs > rec/<shard>.jsonl
   ```
2. Huấn luyện: `python huan_luyen.py rec out --c-tu-ngu 0.3`. Script dùng **mọi trang** (thêm `--chi-trang-co-o` để làm như v0.9), tách test theo host, validation theo thời gian (30% mẫu train mới nhất), huấn luyện mô hình từ ngữ (LR L1 trên túi từ băm 2^18 ô, điểm ngoài-fold) rồi GBDT (300 cây, độ sâu 4, lá ≥ 50 mẫu). Ngưỡng "đáng ngờ" chọn ở FPR validation 0,05%, "nguy hiểm" ở 0,01%. Ghi `out/model.json`, `out/parity.json`, điểm validation/test (`*.npy`).
3. Đo đầu-cuối đúng như extension: `node danh-gia-dau-cuoi.mjs rec --model out/model.json --pho-bien ../extension/data/mien-pho-bien.txt` (thêm `--cu` để mô phỏng v0.9: chỉ chấm trang có ô nhạy cảm; `--xuat <tệp>` để ghi kết quả từng trang; `--loc-url <tệp>` để chỉ chấm các URL trong tệp, dùng khi so nhiều phiên bản trên cùng một tập trang).
   Tùy chọn huấn luyện khác: `--hgb` (HistGradientBoosting, nhanh hơn, đa luồng), `--cay`, `--do-sau`, `--toc-do-hoc`, `--la`, `--bit-tu-ngu`, `--c-tu-ngu`, `--fpr-dang-ngo`. Thử nghiệm v0.11 (không cải thiện) ở `docs/bao-cao-nang-cap-v0.11.md`.
4. Cập nhật mô hình: chép `out/model.json` vào `extension/data/`, 60 mẫu đầu của `out/parity.json` vào `tests/fixtures/parity.json`, rồi chạy `npm test` ở thư mục gốc repo.

Các thư mục `rec/`, `out/` và file `.parquet` không được đưa lên git.

# Máy chủ tùy chọn (M5)

Dành cho doanh nghiệp tự chạy. Extension vẫn hoạt động đầy đủ khi không có máy chủ này.

```
npm run server                              # cổng 8787, không mã truy cập (chỉ để thử)
NCKH_TOKEN=ma-bi-mat npm run server         # bắt buộc header Authorization: Bearer ma-bi-mat
```

| Đường dẫn | Việc |
| --- | --- |
| `GET /api/suc-khoe` | Kiểm tra máy chủ sống |
| `GET /api/danh-sach-chan` | Danh sách ChongLuaDao + `server/data/noi-bo.txt` (danh sách chặn riêng của công ty, mỗi dòng một tên miền) |
| `GET /api/mo-hinh` | `extension/data/model.json` mới nhất; extension tự nhận khi cập nhật định kỳ |
| `POST /api/kiem-tra` `{"mien":"abc.com"}` | Chặn nếu có trong danh sách; tra tuổi tên miền qua RDAP, dưới 7 ngày là `dang-ngo-cao`, dưới 30 ngày là `dang-ngo` |

Máy chủ chỉ nhận tên miền đăng ký, nên chỉ khớp mục danh sách chặn ở mức tên miền đăng ký; kiểm tra theo URL đầy đủ vẫn do extension làm trên máy.

Quyền riêng tư: extension chỉ gửi **tên miền đăng ký** của trang đã ở mức "đáng ngờ", không gửi URL đầy đủ hay nội dung trang, và chỉ khi người dùng bật trong Cài đặt.

Chưa làm: so logo bằng ảnh chụp (kiểu Phishpedia). Máy chủ cần truy cập được `rdap.org`; nếu không, phần tuổi tên miền trả "không tra được" và máy chủ vẫn chạy bình thường. Dockerfile chưa được chạy thử (môi trường làm việc không có Docker).

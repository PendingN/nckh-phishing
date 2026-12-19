# Tối ưu cách cảnh báo theo tâm lý người dùng (v0.10 → v0.11)

Ngày thực hiện: 18/12/2026. Tài liệu ghi cơ sở nghiên cứu, thiết kế, cách đo và kết quả của phần **cảnh báo** (phần **phát hiện** ở [`bao-cao-nang-cap-v0.10.md`](bao-cao-nang-cap-v0.10.md)). Mọi số liệu ở mục 4 tái lập được bằng các lệnh ở mục 8.

## 1. Tóm tắt

Phát hiện đúng chưa đủ: người dùng phải **thấy**, **hiểu**, **tin** và **làm theo** cảnh báo. Nghiên cứu cho thấy cảnh báo thụ động gần như vô dụng (90% người dùng vẫn bị lừa khi chỉ có cảnh báo thụ động, bằng với không có cảnh báo), còn cách thiết kế (không phải câu chữ) có thể đổi tỉ lệ làm theo từ 37% lên 62%. v0.11 thiết kế lại toàn bộ cảnh báo theo 10 nguyên tắc rút ra từ 12 nghiên cứu (mục 2) và số liệu lừa đảo ở Việt Nam.

| Chỉ số (đo trong Chrome thật, 5 kịch bản demo có cảnh báo) | v0.10 | v0.11 |
| --- | --- | --- |
| Kịch bản để lọt ký tự mật khẩu khi người dùng gõ theo thói quen ngay sau khi bấm vào ô | 4/5 (1 ký tự mỗi lần) | **0/5** |
| Gõ vào ô trên trang "đáng ngờ" sau khi cảnh báo hiện | được ngay (thanh cảnh báo không chặn) | **bị khóa tới khi người dùng xác nhận đã kiểm tra địa chỉ** |
| Thuật ngữ kỹ thuật trong phần chính của cảnh báo (script, token, bot, mô hình học máy, điểm %, miền, seed phrase...) | 12 lần / 5 cảnh báo | **0** |
| Thao tác tối thiểu để vượt cảnh báo "nguy hiểm" | 1 cú bấm | 3 cú bấm + **gõ lại đúng tên miền** |
| Thao tác để làm theo cảnh báo (rời trang / sang trang chính thức) | 1 cú bấm | 1 cú bấm (nút chính, được focus sẵn) |
| Cảnh báo có nêu hậu quả cụ thể ("kẻ gian xác nhận được giao dịch chuyển tiền từ tài khoản VPBank") | 0/5 | **5/5** |
| Đặt địa chỉ thật cạnh địa chỉ chính thức của thương hiệu bị giả | 0/5 | **2/2** kịch bản giả thương hiệu |
| Nút "Đến trang [thương hiệu] chính thức" | không có | có khi biết thương hiệu bị giả |
| Trang thật (blog) bị khóa hay cảnh báo nhầm | không | không (gõ đủ 12/12 ký tự) |
| Kiểm thử tự động | 47 test đơn vị | 57 test đơn vị + **27/27** kiểm tra trong Chrome thật |

**Điều chưa chứng minh:** các con số trên đo *thiết kế* (máy đo được), không đo *hành vi người thật*. Hiệu quả thật (tỉ lệ làm theo, tỉ lệ hiểu đúng) cần khảo sát người dùng; mục 6 là đề cương khảo sát, và v0.11 đã có sẵn bộ đếm trên máy để làm việc đó.

## 2. Cơ sở nghiên cứu

### 2.1. Vì sao người dùng bỏ qua cảnh báo

Khung phân tích dùng trong các nghiên cứu dưới đây là mô hình C-HIP (Wogalter): một cảnh báo chỉ có tác dụng khi đi qua đủ chuỗi **chú ý → hiểu → tin → có động cơ → hành động**. Mỗi nghiên cứu cho thấy một mắt xích hay đứt:

| Nghiên cứu | Thiết kế | Kết quả chính | Mắt xích |
| --- | --- | --- | --- |
| Egelman, Cranor, Hong (CHI 2008) | 60 người, thư phishing thật trong phòng thí nghiệm | Bị lừa: cảnh báo chủ động Firefox **0%**, chủ động IE 45%, thụ động IE **90%**, không cảnh báo 90%. Người dùng tin "giao diện trông giống thật" hơn cảnh báo; cảnh báo nghiêm trọng bị nhầm với cảnh báo vặt thường gặp. | chú ý, tin |
| Akhawe, Porter Felt (USENIX Security 2013) | Đo từ xa hàng triệu lần hiện cảnh báo thật | Tỉ lệ bấm vượt cảnh báo phishing: Firefox 9,1%, Chrome 18,0%; SSL: 33% và 70,2%. Nửa số người vượt cảnh báo SSL quyết định trong khoảng 1,5 giây. Thêm 1 cú bấm (nút "Nâng cao") gần như không cản được người đã muốn vượt. | động cơ, mệt mỏi |
| Felt và cộng sự (CHI 2015) | Thực nghiệm trên Chrome, 7.537 câu trả lời khảo sát | Thiết kế "định hướng" (nút an toàn nổi bật, lối vượt chỉ là chữ nhỏ giấu sau "Nâng cao") đưa tỉ lệ làm theo từ **37% lên 62%**; đổi câu chữ một mình chỉ +1 điểm. Khuyến nghị: ngôn ngữ đơn giản, không thuật ngữ, màu đỏ chỉ cho rủi ro cao. | động cơ |
| Harbach và cộng sự (USEC 2013) | Đánh giá văn bản cảnh báo | Thuật ngữ kỹ thuật là yếu tố làm khó hiểu nhất; cảnh báo dễ hiểu nhất có ≤ 1 thuật ngữ và nêu đủ nguyên nhân, rủi ro, việc cần làm. | hiểu |
| Bravo-Lillo và cộng sự (SOUPS 2013) | Hơn 2.000 người, hộp thoại cài phần mềm | "Rào cản thu hút chú ý" như bắt **gõ lại tên** bên phát hành giảm lựa chọn rủi ro tới 50% (phần mềm đáng ngờ: 61% → 32%; quyền đáng ngờ: 51% → 7%). | chú ý |
| Anderson, Vance và cộng sự (CHI 2015; MISQ 2018) | fMRI, theo dõi mắt, thực địa 3 tuần | Não "quen" cảnh báo rất nhanh; cảnh báo **đa hình** (đổi hình thức mỗi lần) giảm quen đáng kể và giữ tỉ lệ làm theo cao sau 3 tuần. | chú ý |
| Jenkins, Anderson, Vance (ISR 2016) | fMRI + thực nghiệm | Cảnh báo chen vào lúc đang làm việc khác bị bỏ qua nhiều: 74% khi đang đóng cửa sổ, 79% khi xem video, **87% khi đang chuyển mã xác nhận**. Thời điểm tốt: lúc chờ tải trang, sau khi xong một thao tác. | chú ý |
| Petelka, Zou, Schaub (CHI 2019) | 701 người, hộp thư mô phỏng | Tỉ lệ bấm link phishing: không cảnh báo 76,7%, banner đầu thư 44%, cảnh báo **đặt ngay ở link** kèm đích thật 30–34%, thêm "buộc chú ý" (chỉ bấm được đích thật trong cảnh báo) **8,7%**. | chú ý, hiểu |
| Lin và cộng sự (CHI 2011) | 22 người dùng ngân hàng | Tô đậm tên miền trên thanh địa chỉ **gần như không giúp** nếu không chỉ cho người dùng nhìn vào đó; đa số không để ý. | chú ý |
| Reeder và cộng sự (CHI 2018) | Lấy mẫu trải nghiệm thật, 6.000+ lượt cài | Lý do vượt cảnh báo hàng đầu: "đã quen trang này" (34–50%). Tỉ lệ làm theo cảnh báo phishing 80–96%. | tin |
| Kumaraguru và cộng sự (2009) | 515 người thật, 28 ngày | Dạy đúng lúc vừa suýt bị lừa ("khoảnh khắc dễ học"): tỉ lệ bấm link phishing ở người đã bấm trước đó giảm từ 54% xuống 27–33%, giữ được sau 28 ngày, không làm người dùng nghi cả thư thật. | hiểu |
| Reeder và cộng sự, Microsoft (NEAT) | Hướng dẫn thiết kế | Cảnh báo phải **Cần thiết**, **Giải thích được** (hậu quả, việc cần làm, bằng chứng), **Hành động được**, **Đã kiểm thử**. | toàn chuỗi |

Ngoài ra mô hình SCAM (Vishwanath và cộng sự) cho thấy người bị lừa chủ yếu thao tác theo **thói quen tự động** (thấy ô thì gõ), không cân nhắc. Vì vậy một cảnh báo chỉ hiện ra mà không chặn thao tác sẽ thua thói quen.

### 2.2. Bối cảnh Việt Nam

- Năm 2024 cứ khoảng **220 người dùng điện thoại thông minh thì 1 người bị lừa**, thiệt hại ước tính **18.900 tỷ đồng**; ba hình thức hàng đầu là mời đầu tư, **giả cơ quan chức năng/ngân hàng** (62%) và báo trúng thưởng (Hiệp hội An ninh mạng quốc gia, 12/2024).
- Năm 2025 tỉ lệ giảm còn khoảng 1/555 (mẫu 60.300 người), nhưng chỉ **32,12%** nạn nhân trình báo; mạo danh công an đứng đầu (NCA, 12/2025).
- Khảo sát của Google với 1.248 người dùng Việt Nam (2/2024): **49% người trên 55 tuổi từng bị lừa**; lý do hàng đầu là **không nhận ra đó là lừa đảo (48%)**; "bỏ qua cảnh báo của trình duyệt" được nêu là một thói quen không an toàn phổ biến. Đây là số liệu tự khai, nên chỉ dùng làm bối cảnh.

Hệ quả cho thiết kế: người dùng mục tiêu gồm nhiều người lớn tuổi, ít quen thuật ngữ, nhận link qua SMS/Zalo/Facebook, và bị đánh vào nỗi sợ ("tài khoản bị khóa", "công an triệu tập"). Câu chữ phải tiếng Việt đời thường, chữ to, và mẹo phải nói đúng các chiêu ở Việt Nam (OTP, mạo danh công an/ngân hàng).

### 2.3. Mười nguyên tắc rút ra

| # | Nguyên tắc | Nguồn |
| --- | --- | --- |
| N1 | Cảnh báo mức cao phải **chủ động, chặn thao tác**, không chỉ hiện chữ | Egelman 2008; SCAM |
| N2 | Hiện ở **thời điểm ít bị chen ngang**: trước khi người dùng bắt đầu nhập, không phải giữa lúc gõ | Jenkins 2016 |
| N3 | Đặt cảnh báo **ngay chỗ hành động** (cạnh ô nhập, cạnh link) | Petelka 2019 |
| N4 | **Thiết kế định hướng**: nút an toàn nổi bật và được focus; lối vượt nhỏ, giấu, có rào cản | Felt 2015; Akhawe 2013 |
| N5 | Rào cản phải **buộc đọc đúng thông tin then chốt** (gõ lại tên miền), vì thêm cú bấm suông không đủ | Bravo-Lillo 2013; Akhawe 2013 |
| N6 | **Chỉ thẳng vào tên miền**, đặt cạnh địa chỉ chính thức; tô đậm một mình không đủ | Lin 2011; Petelka 2019 |
| N7 | Câu chữ: tiêu đề là **việc cần làm**, nêu **hậu quả cụ thể**, ≤ 1 thuật ngữ, chi tiết kỹ thuật giấu đi | Harbach 2013; Felt 2015; NEAT |
| N8 | Phá **niềm tin vào giao diện trang giả** và đưa **lối thoát hữu ích** (đến trang thật) để người dùng vẫn làm xong việc | Egelman 2008; Reeder 2018 |
| N9 | Chống quen: **ít cảnh báo hơn** (nhớ quyết định, hai mức) và **đa hình** về hình thức | Anderson/Vance 2015–2018; Akhawe 2013 |
| N10 | Tận dụng **khoảnh khắc dễ học**: mẹo ngắn đúng chiêu vừa gặp | Kumaraguru 2009 |

## 3. Thiết kế v0.11

### 3.1. Bốn kiểu cảnh báo theo mức chắc chắn

| Kiểu | Khi nào | Hành vi | Nguyên tắc |
| --- | --- | --- | --- |
| **Trang chặn trước khi tải** (`canh-bao.html`) | Danh sách ChongLuaDao, tên miền nhái thương hiệu | Không tải trang; dùng chung hộp thoại "nguy hiểm" | N1, N4–N8 |
| **Hộp thoại nguy hiểm** (trên trang) | Giả thương hiệu sai miền, kit gửi dữ liệu qua Telegram/Discord/IP, mô hình ≥ ngưỡng nguy hiểm | Hiện **ngay khi trang tải xong** (trước đây: khi bấm vào ô). Trang phía sau bị làm mờ và mất màu. Mọi ô nhập ở mọi frame bị khóa. | N1, N2, N4–N8 |
| **Thẻ đáng ngờ cạnh ô nhập** | Mức "đáng ngờ", trang có ô nhập | Hiện khi bấm vào ô, **gắn mũi tên vào đúng ô đó**, hỏi "Đây có đúng là trang ... không?", ô bị khóa tới khi bấm "Đúng trang tôi cần, tiếp tục" | N2, N3, N6 |
| **Thanh đáng ngờ đầu trang** | "Đáng ngờ" do mô hình, trang không có ô nhập | Không chặn; nêu lý do và địa chỉ thật | N9 (giữ chi phí báo nhầm thấp) |
| **Hộp chặn liên kết** | Bấm link nguy hiểm (thư, Zalo web...) | Hiện đích thật đã bóc khỏi link bọc; nút vượt mang đúng tên miền đích ("Vẫn mở watch-video.net") | N3, N5, N6 |

Giữ nguyên hai mức "đáng ngờ"/"nguy hiểm" (màu cam/đỏ cố định theo mức) để báo nhầm của mức thấp chỉ tốn người dùng một cú bấm.

### 3.2. Câu chữ: soạn tự động từ lý do phát hiện (`extension/thong-diep.js`)

Mỗi lý do do bộ phát hiện sinh ra được phân loại (danh sách chặn, giả thương hiệu, tên miền nhái, chữ link khác đích, gửi dữ liệu cho người lạ, mồi nhử ví, hỏi gộp thẻ, mô hình, URL) rồi viết lại thành lời thường. Ví dụ thật lấy từ kịch bản demo:

| v0.10 (nguyên văn) | v0.11 |
| --- | --- |
| **Nguy hiểm: trang này có dấu hiệu giả mạo** / Đừng nhập mật khẩu, OTP hay số thẻ ở đây. / Script chứa token bot Telegram: dữ liệu nhập có thể bị gửi về bot của kẻ lừa đảo. | **Đừng nhập mật khẩu ở trang này** / Có mật khẩu, kẻ gian đăng nhập được tài khoản của bạn và chuyển tiền hoặc đổi mật khẩu. / Thông tin bạn nhập sẽ bị gửi thẳng cho người lạ (qua Telegram, Discord...), không phải cho tổ chức nào. |
| Mô hình học máy đánh giá trang rất giống trang lừa đảo (điểm 100%). Tên trong tiêu đề trang không khớp với tên miền. | Cách trang này được dựng rất giống các trang lừa đảo đã biết. *(điểm số chuyển vào "Chi tiết kỹ thuật")* |
| Trang tự nhận VPBank (tiêu đề) nhưng miền vpbank-neo.localhost không thuộc vpbank.com.vn. | **Đừng nhập mã OTP ở trang này** / Có mã OTP, kẻ gian xác nhận được giao dịch chuyển tiền từ tài khoản VPBank của bạn. / Bạn đang ở **vpbank-neo.localhost** ✗ — VPBank thật **vpbank.com.vn** ✓ |

Quy tắc soạn:
- **Tiêu đề = việc cần làm** và gọi đúng thứ trang đang hỏi: "Đừng nhập mật khẩu hay số thẻ ở trang này", "Kiểm tra địa chỉ trước khi nhập cụm khôi phục ví", "Đã chặn một trang giả mạo Vietcombank".
- **Hậu quả cụ thể** theo loại ô (mật khẩu, OTP, thẻ, CCCD/SĐT, ví) và thương hiệu.
- **Tối đa 2 lý do**, không trùng loại, ưu tiên bằng chứng rõ nhất (danh sách chặn > giả thương hiệu > nhái > ... > mô hình).
- **Địa chỉ tách đôi**: phần đầu in mờ, tên miền đăng ký in đậm cỡ lớn (`vietcombank.com.vn.`**`xac-minh.top`**), đặt cạnh địa chỉ chính thức.
- **Mẹo theo tình huống**: OTP ("Ngân hàng không bao giờ hỏi mã OTP qua đường link, tin nhắn hay cuộc gọi"), tên miền nhái, ví crypto, link, mạo danh cơ quan.
- Không dùng "phishing", "mô hình học máy", "miền đăng ký", "%", "token", "script" ở phần chính (có test đơn vị kiểm tra).

### 3.3. Khóa ô nhập (`content.js`)

Ngay khi có kết luận "đáng ngờ"/"nguy hiểm", service worker báo cho **mọi frame** của tab khóa ô nhập: chặn `beforeinput`, phím tạo ký tự, dán, kéo thả. Lưới an toàn cho **bộ gõ tiếng Việt kiểu IME** (Telex/VNI trên macOS, một số cấu hình Unikey/EVKey): sự kiện composition không hủy được, nên nếu giá trị ô vẫn đổi thì trả lại giá trị cũ. Mỗi lần người dùng cố gõ, cảnh báo đang mở **rung nhẹ** để kéo mắt về. Mở khóa khi người dùng tự chọn tiếp tục/vẫn ở lại/luôn tin tưởng; lựa chọn được nhớ theo tên miền đến hết phiên trình duyệt để không hỏi lại (N9).

Lý do: theo mô hình SCAM, nạn nhân gõ mật khẩu theo thói quen; ở v0.10, ký tự đầu tiên đã lọt vào ô trước khi hộp cảnh báo kịp hiện ở 4/5 kịch bản, và với mức "đáng ngờ" người dùng chỉ cần bấm lại vào ô để gõ tiếp mà không phải quyết định gì.

### 3.4. Lối vượt có rào cản và lối thoát hữu ích

- Nút chính (được focus sẵn): "Đến trang [thương hiệu] chính thức" (chỉ nhận địa chỉ https thuộc `brands.json`) hoặc "Rời khỏi trang này" (quay lại trang trước, thường là thư/tin nhắn chứa link; không có thì mở tab mới).
- Lối vượt nằm trong "Chi tiết kỹ thuật và lựa chọn khác", nút bị khóa tới khi người dùng **gõ lại đúng tên miền** đang bị cảnh báo. Việc gõ buộc người dùng đọc chính phần mà kẻ gian muốn họ bỏ qua (N5, N6). Hai nút: "Vẫn ở lại trang này" (một lần) và "Đây là trang thật, luôn tin tưởng" (báo nhầm, lưu vào danh sách tin tưởng; từ v0.11 miền tin tưởng cũng được miễn luật chặn trước khi tải).
- Mức "đáng ngờ" không có rào cản gõ, chỉ 1 cú bấm, vì đây là mức chấp nhận báo nhầm khoảng 0,1%.

### 3.5. Chống quen

- Ít cảnh báo hơn: mỗi mức chỉ tự hiện 1 lần mỗi trang; quyết định "tiếp tục/ở lại" được nhớ theo tên miền trong phiên.
- Đa hình: hộp thoại nguy hiểm luân phiên 3 biến thể (khung trên, dải tiêu đề màu, viền đứt nét + biểu tượng nháy), có hiệu ứng rung khi xuất hiện; **giữ nguyên** màu theo mức và vị trí nút an toàn để không gây bấm nhầm. Nội dung cũng tự khác nhau theo tên miền, thương hiệu và mẹo.
- Tôn trọng `prefers-reduced-motion`.

### 3.6. Trợ năng và độ tin cậy của giao diện

Chữ 16–21 px, nút cao ≥ 44 px, `role="alertdialog"`, `aria-modal`, nhãn mô tả, bẫy phím Tab trong hộp thoại, focus sẵn vào nút an toàn. Giao diện nằm trong Shadow DOM **đóng** (trang lừa đảo không sửa hay ẩn được bằng CSS/JS thông thường), chữ luôn gán bằng `textContent`. Dòng cuối ghi rõ nguồn cảnh báo và việc phân tích diễn ra ngay trên máy.

### 3.7. Bộ đếm phản ứng trên máy (`extension/thong-ke.js`)

Để đo hiệu quả thật mà không vi phạm nguyên tắc "không gửi dữ liệu duyệt web ra ngoài": tiện ích đếm (kiểu cảnh báo, mức, hành động) và thời gian ra quyết định, **không lưu URL hay tên miền** (có test kiểm tra). Trang Cài đặt hiện bảng tỉ lệ làm theo và cho xuất JSON để người tham gia khảo sát tự gửi.

## 4. Kết quả đo

### 4.1. Cách đo

- `tests/e2e/do-canh-bao-truoc-sau.mjs` chạy **cùng 6 kịch bản demo** với v0.10 (nhánh `main`) và v0.11 trong Chrome for Testing: mở trang, chờ phân tích, **bấm chuột vào ô** rồi **gõ ngay** `MatKhau#2026` (40 ms/ký tự, mô phỏng gõ theo thói quen, không đọc cảnh báo), đếm ký tự lọt vào ô, và đọc chữ của cảnh báo (qua giao thức DevTools vì Shadow DOM đóng). Kết quả thô: `docs/images/canh-bao/do-v0.10.json`, `do-v0.11.json`.
- Thuật ngữ kỹ thuật đếm bằng biểu thức: script, token, bot, webhook, mô hình, học máy, điểm số, %, IP, form, punycode, favicon, seed phrase, miền, debugger, F12, iframe, JavaScript, URL, HTML, ChongLuaDao, trên phần chính (bỏ "Chi tiết").
- `tests/e2e/kiem-tra-canh-bao.mjs`: 27 kiểm tra chức năng (mục 4.3).

### 4.2. Số liệu

| Kịch bản | Ký tự lọt (v0.10 → v0.11) | Thuật ngữ | Số từ phần chính | Nút ở phần chính |
| --- | --- | --- | --- | --- |
| Giả MB Bank, ô mật khẩu trong iframe | 0 → 0 | 1 → 0 | 45 → 92 | 3 → 2 |
| Kit gửi dữ liệu qua Telegram | 1 → 0 | 4 → 0 | 50 → 76 | 3 → 1 |
| Kit chống soi, hỏi số thẻ (mô hình 100%) | 1 → 0 | 5 → 0 | 70 → 96 | 3 → 1 |
| Ô OTP hiện muộn, giả VPBank | 1 → 0 | 1 → 0 | 44 → 83 | 3 → 2 |
| Mồi nhử ví crypto (đáng ngờ) | 1 → 0 | 1 → 0 | 40 → 63 | 3 → 2 |
| Trang đăng nhập blog bình thường | 12 → 12 (không cảnh báo, đúng) | – | – | – |

Đọc kết quả:
- Ở v0.10, khi người dùng gõ theo thói quen, ký tự đầu lọt vào ô trước khi hộp cảnh báo kịp hiện, phần còn lại rơi vào nút đang được focus (với mức "đáng ngờ", người dùng bấm lại vào ô là gõ tiếp được). v0.11 khóa ô ngay từ khi có kết luận nên **không ký tự nào lọt**, kể cả ô nằm trong iframe và chữ đến từ bộ gõ IME.
- Phần chính **dài hơn 1,5–2 lần** vì thêm hậu quả, khối so địa chỉ và mẹo. Đây là đánh đổi có chủ ý (Felt 2015 cũng ghi nhận mâu thuẫn ngắn gọn ↔ cụ thể); vẫn dưới 100 từ và tiêu đề đủ nghĩa nếu chỉ đọc một dòng. Cần khảo sát để biết có nên rút gọn mẹo không.
- Lối vượt "nguy hiểm" biến mất khỏi phần chính (3 nút ngang hàng → 1–2 nút an toàn), đúng mô hình thiết kế định hướng của Chrome đã tăng tỉ lệ làm theo 37% → 62%.

### 4.3. Kiểm thử chức năng trong Chrome thật (27/27 đúng)

Trang chặn: tiêu đề nêu thương hiệu, có nút trang chính thức, nút vượt khóa lúc đầu, gõ sai tên miền vẫn khóa, gõ đúng thì mở, vượt xong vào được trang. Hộp nguy hiểm: tự hiện khi tải, tiêu đề là hành động, so địa chỉ thật với địa chỉ chính thức, không thuật ngữ, ô trong iframe bị khóa, chữ từ IME bị chặn, nút trang chính thức đi đúng miền. Kit Telegram: lý do bằng lời thường, gõ lại tên miền để ở lại thì gõ được và không bị hỏi lại. Đáng ngờ: thẻ hiện khi bấm vào ô, có câu hỏi kiểm tra, chưa xác nhận thì không gõ được, xác nhận xong gõ được. Trang thường: không cảnh báo, gõ bình thường. Liên kết: hộp chặn nêu đích thật, vẫn ở trang thư. Thống kê: có ghi, không chứa địa chỉ.

### 4.4. Ảnh trước/sau

| | v0.10 | v0.11 |
| --- | --- | --- |
| Trang chặn trước khi tải | ![](images/canh-bao/truoc-1-trang-chan.png) | ![](images/canh-bao/sau-1-trang-chan.png) |
| Nguy hiểm trên trang | ![](images/canh-bao/truoc-2-nguy-hiem-tren-trang.png) | ![](images/canh-bao/sau-2-nguy-hiem-tren-trang.png) |
| Đáng ngờ khi bấm vào ô | ![](images/canh-bao/truoc-3-dang-ngo-canh-o-nhap.png) | ![](images/canh-bao/sau-3-dang-ngo-canh-o-nhap.png) |
| Bấm link nguy hiểm | ![](images/canh-bao/truoc-4-chan-lien-ket.png) | ![](images/canh-bao/sau-4-chan-lien-ket.png) |

Lối vượt có rào cản gõ tên miền: `images/canh-bao/sau-2b-go-ten-mien.png`.

### 3.8. Đã cân nhắc và không làm: mức "nhắc nhẹ" ở báo nhầm 1%

Luồng mô hình ghi nhận ở báo nhầm 1% mô hình v0.10 bắt khoảng 88% phishing (so với khoảng 64% ở 0,1%), và gợi ý thêm một mức nhắc nhẹ không chặn (đổi biểu tượng, nhãn trong popup). v0.11 **không đẩy** mức này ra người dùng, vì:
- Chỉ báo thụ động gần như không có tác dụng: cảnh báo thụ động của IE cho kết quả 90% bị lừa, bằng với không cảnh báo (Egelman 2008); người dùng ít nhìn thanh công cụ và thanh địa chỉ (Lin 2011).
- Báo nhầm 1% nghĩa là cứ khoảng 100 trang thật lại có 1 lần nhắc. Người dùng sẽ quen bỏ qua dấu nhắc này, kéo theo cả hai mức cảnh báo thật (mệt mỏi cảnh báo, Akhawe & Felt 2013; Anderson/Vance 2015–2018).
- Vùng điểm này có thể dùng **theo kiểu "kéo"**: chỉ hiện trong popup khi người dùng tự bấm vào biểu tượng để hỏi "trang này có an toàn không?", và ghi vào bộ đếm trên máy để khảo sát xem người dùng có dùng tới không. Việc này cần một ngưỡng riêng chọn trên validation (thuộc phần mô hình), nên để lại khi ngưỡng đó có trong `model.json`.

## 5. Hạn chế

- **Chưa có người dùng thật.** Các hiệu ứng trong mục 2 đo ở người dùng Mỹ/Âu và ở bối cảnh khác (SSL, cài phần mềm, thư); không được dùng như dự báo cho tiện ích này.
- Khóa ô nhập có chi phí trên trang thật bị báo nhầm ở mức "đáng ngờ" (khoảng 0,1% trang hợp lệ theo đánh giá v0.10): thêm 1 cú bấm. Ở mức "nguy hiểm" (khoảng 0,01%), người dùng phải gõ lại tên miền.
- Rào cản gõ tên miền có thể gây bực với người dùng nâng cao (Felt 2015 cũng cảnh báo điều này); đã giới hạn ở mức "nguy hiểm".
- Nút "Đến trang chính thức" dựa vào `brands.json`, danh sách khởi tạo chưa đối chiếu (việc T014). Nếu miền chính chủ sai, nút sẽ dẫn sai.
- Khóa ô dựa trên sự kiện DOM: trang có thể tự ghi giá trị bằng JavaScript (nhưng khi đó chữ không đến từ bàn phím của người dùng); trình quản lý mật khẩu tự điền không bị chặn (vốn chỉ điền đúng miền).
- Đa hình mới ở mức hình thức nhẹ (3 biến thể), chưa đo được tác dụng chống quen.
- Chưa thử trên Zalo web/Gmail thật và trên bộ gõ Unikey/EVKey thật (chỉ mô phỏng IME bằng DevTools).

## 6. Đề cương khảo sát người dùng (để đo hiệu quả thật)

- **Câu hỏi:** v0.11 có làm tăng tỉ lệ làm theo cảnh báo và tỉ lệ hiểu đúng so với v0.10 không, đặc biệt ở người trên 55 tuổi?
- **Thiết kế:** giữa nhóm (v0.10 / v0.11), mỗi nhóm ≥ 30 người (Egelman 2008 dùng 60), chia đều nhóm tuổi < 30, 30–55, > 55. Nhiệm vụ che mục đích thật ("kiểm tra các link trong hộp thư có hoạt động không", như Petelka 2019): 10 thư, 3 thư dẫn tới trang demo giả (giả ngân hàng, OTP, ví), 1 trang thật dễ bị báo nhầm.
- **Chỉ số:** (1) tỉ lệ nhập thông tin vào trang giả; (2) tỉ lệ làm theo từng kiểu cảnh báo và thời gian quyết định (lấy từ "Xuất JSON" ở trang Cài đặt); (3) hiểu đúng: sau nhiệm vụ hỏi "cảnh báo nói trang này nguy hiểm vì sao?", "nếu nhập thì mất gì?"; (4) mức khó chịu khi bị khóa ô (thang 1–5); (5) tỉ lệ vượt cảnh báo trên trang thật bị báo nhầm.
- **Phân tích:** so tỉ lệ bằng kiểm định Fisher, thời gian bằng Mann-Whitney; báo khoảng tin cậy 95%.
- **Đạo đức:** trang demo không gửi dữ liệu đi đâu, có đồng ý tham gia, giải thích sau khảo sát.

## 7. Tóm tắt toàn bộ phương pháp đã làm và hiệu quả

| Lớp | Phương pháp | Hiệu quả đã đo | Nguồn |
| --- | --- | --- | --- |
| Trước khi tải | Danh sách ChongLuaDao (34.352 miền) chặn bằng `declarativeNetRequest` | 100/100 miền mẫu bị chặn trước khi tải; danh sách nguồn có thể không được làm mới | `huong-dan-demo.md` |
| Trước khi tải | Tên miền nhái thương hiệu (đổi ký tự, IDN, ghép tên) | Chỉ bắt khoảng 1–2% miền phishing (đa số không chứa tên thương hiệu) | `huong-dan-demo.md` |
| Khi thấy link | Bóc link bọc (Google, Facebook, SafeLinks...), so chữ hiển thị với đích, khoanh đỏ, chặn khi bấm | Đúng trên trang thư giả lập; chưa thử Gmail/Zalo thật | `huong-dan-demo.md` |
| Trên trang | So thương hiệu tự nhận với miền chính chủ (25 thương hiệu Việt Nam) | Bắt mọi kịch bản demo giả thương hiệu; chưa có dữ liệu trang Việt Nam thật | `detect.js` |
| Trên trang | Luật hành vi (Telegram/Discord, chống soi, hỏi gộp thẻ...) + mô hình từ ngữ xếp chồng GBDT chấm mọi trang | Bắt 63,8% phishing, báo nhầm 0,10% (PhreshPhish, đầu-cuối); v0.9 là 13,6% / 0,41% | `bao-cao-nang-cap-v0.10.md` |
| **Cảnh báo** | 4 kiểu cảnh báo theo mức, khóa ô nhập, câu chữ không thuật ngữ, so địa chỉ, lối thoát hữu ích, rào cản gõ tên miền, đa hình, bộ đếm trên máy | 0/5 kịch bản lọt ký tự (v0.10: 4/5), 0 thuật ngữ (v0.10: 12), 27/27 kiểm tra Chrome; hiệu quả với người thật chưa đo | tài liệu này |

## 8. Tái lập

```
npm install                     # puppeteer-core cho kiểm thử trình duyệt
npm test                        # 57 test đơn vị (thêm tests/thong-diep.test.mjs)
cp -r extension /tmp/ext        # puppeteer cần đường dẫn ASCII
node tests/e2e/kiem-tra-canh-bao.mjs /tmp/ext /tmp/anh          # 27 kiểm tra + ảnh v0.11
node tests/e2e/do-canh-bao-truoc-sau.mjs /tmp/ext > do-v0.11.json
git worktree add /tmp/wt <commit v0.10> && cp -r /tmp/wt/extension /tmp/ext-cu
node tests/e2e/do-canh-bao-truoc-sau.mjs /tmp/ext-cu > do-v0.10.json
node tests/e2e/kiem-tra-canh-bao.mjs /tmp/ext-cu /tmp/anh-cu --chi-chup     # ảnh v0.10
```

## Tài liệu tham khảo

1. Egelman, S., Cranor, L. F., Hong, J. (2008). *You've Been Warned: An Empirical Study of the Effectiveness of Web Browser Phishing Warnings.* CHI 2008. https://kilthub.cmu.edu/articles/journal_contribution/You_ve_Been_Warned_An_Empirical_Study_of_the_Effectiveness_of_Web_Browser_Phishing_Warnings/6626570
2. Akhawe, D., Porter Felt, A. (2013). *Alice in Warningland: A Large-Scale Field Study of Browser Security Warning Effectiveness.* USENIX Security 2013. https://www.usenix.org/conference/usenixsecurity13/technical-sessions/presentation/akhawe
3. Felt, A. P. và cộng sự (2015). *Improving SSL Warnings: Comprehension and Adherence.* CHI 2015. https://research.google/pubs/improving-ssl-warnings-comprehension-and-adherence/
4. Harbach, M., Fahl, S., Yakovleva, P., Smith, M. (2013). *Sorry, I Don't Get It: An Analysis of Warning Message Texts.* USEC 2013. https://www.isc.meiji.ac.jp/~ethicj/USEC13/submissions/usec13_submission_04.pdf
5. Bravo-Lillo, C. và cộng sự (2013). *Your Attention Please: Designing Security-Decision UIs to Make Genuine Risks Harder to Ignore.* SOUPS 2013. https://microsoft.com/en-us/research/wp-content/uploads/2016/02/a6_Bravo-Lillo.pdf
6. Anderson, B. B. và cộng sự (2015). *How Polymorphic Warnings Reduce Habituation in the Brain: Insights from an fMRI Study.* CHI 2015. https://dblp.uni-trier.de/rec/conf/chi/AndersonKJEHV15.html
7. Vance, A., Jenkins, J. L., Anderson, B. B. và cộng sự (2018). *Tuning Out Security Warnings: A Longitudinal Examination of Habituation Through fMRI, Eye Tracking, and Field Experiments.* MIS Quarterly 42(2). https://misq.umn.edu/pub/skin/frontend/default/misq/pdf/V42I2/14124_RA_VanceJenkinsAbstract.pdf
8. Jenkins, J. L., Anderson, B. B., Vance, A. và cộng sự (2016). *More Harm Than Good? How Messages That Interrupt Can Make Us Vulnerable.* Information Systems Research 27(4). https://pubsonline.informs.org/doi/pdf/10.1287/isre.2016.0644 (tóm tắt số liệu: https://news.byu.edu/news/people-disregard-security-warnings-computers-because-they-come-bad-times)
9. Petelka, J., Zou, Y., Schaub, F. (2019). *Put Your Warning Where Your Link Is: Improving and Evaluating Email Phishing Warnings.* CHI 2019. https://jpetelka.github.io/files/chi_2019_phishing.pdf
10. Lin, E., Greenberg, S., Trotter, E., Ma, D., Aycock, J. (2011). *Does Domain Highlighting Help People Identify Phishing Sites?* CHI 2011. https://grouplab.cpsc.ucalgary.ca/grouplab/uploads/Publications/Publications/2011-DomainHighlighting.CHI.pdf
11. Reeder, R. W., Felt, A. P., Consolvo, S. và cộng sự (2018). *An Experience Sampling Study of User Reactions to Browser Warnings in the Field.* CHI 2018. https://blues.cs.berkeley.edu/wp-content/uploads/2018/01/chi18-warnings.pdf
12. Kumaraguru, P. và cộng sự (2009). *School of Phish: A Real-World Evaluation of Anti-Phishing Training.* SOUPS 2009. https://www.heinz.cmu.edu/~acquisti/papers/Acquisti_Real-World_Evaluation_of_Anti-Phishing_Training.pdf
13. Reeder, R. W., Kowalczyk, E. C., Shostack, A. *Helping Engineers Design NEAT Security Warnings.* Microsoft. https://shostack.org/files/papers/ReederEtAl_NEATatMicrosoft.pdf
14. Vishwanath, A. và cộng sự (2016). Mô hình SCAM (Suspicion, Cognition, Automaticity) về khả năng bị phishing. https://www.buffalo.edu/news/releases/2016/03/062.html
15. Hiệp hội An ninh mạng quốc gia (12/2024), qua Tuổi Trẻ: *Người Việt mất 18.900 tỉ đồng vì bị lừa đảo trong năm 2024.* https://tuoitre.vn/nguoi-viet-mat-18-900-ti-dong-vi-bi-lua-dao-trong-nam-2024-20241216095908927.htm
16. Hiệp hội An ninh mạng quốc gia (12/2025), qua VietNamNet: *Chỉ 32,12% nạn nhân bị lừa đảo trực tuyến có báo cơ quan chức năng.* https://vietnamnet.vn/chi-32-12-nan-nhan-bi-lua-dao-truc-tuyen-co-bao-co-quan-chuc-nang-2479618.html
17. Google (2/2024), qua VietnamPlus: *49% người trên 55 tuổi tại Việt Nam từng là nạn nhân lừa đảo trực tuyến.* https://www.vietnamplus.vn/49-nguoi-tren-55-tuoi-tai-viet-nam-tung-la-nan-nhan-lua-dao-truc-tuyen-post926959.vnp

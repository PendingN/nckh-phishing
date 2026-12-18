# Báo cáo nâng cấp khả năng phát hiện trang phishing (v0.9 → v0.10)

Ngày thực hiện: 18/12/2026. Tài liệu ghi lại đầy đủ mốc ban đầu, phương pháp, mọi lần thử (kể cả lần thất bại) và kết quả, để dùng cho báo cáo khoa học. Mọi số liệu đều tái lập được bằng mã trong `training/` (mục 8).

## 1. Tóm tắt

| Chỉ số (tập test PhreshPhish, 9–12/2025, host chưa thấy khi huấn luyện) | v0.9 | v0.10 | Thay đổi |
| --- | --- | --- | --- |
| Tỉ lệ bắt được trang phishing (recall, mức đáng ngờ + nguy hiểm) | 13,55% [12,97–14,16] | **63,76%** [62,91–64,59] | **×4,7** |
| Tỉ lệ báo nhầm trên trang hợp lệ (FPR) | 0,41% [0,30–0,55] (44 trang) | **0,10%** [0,06–0,18] (11 trang) | **÷4** |
| Recall ở mức "nguy hiểm" | 0,06% | **24,1%** (báo nhầm 0,009%, 1 trang) | ×430 |
| Độ chính xác khi phishing chiếm 1/101 số trang | 25% | **86%** | ×3,5 |
| Recall nếu giữ cùng mức báo nhầm của v0.9 (0,41%) | 13,55% | 81,3% (chỉ mô hình) | ×6,0 |
| Xác nhận trên 3 shard test chưa từng dùng (7.641 phishing, 6.175 hợp lệ) | 12,98% / 0,32% | **63,74% / 0,06%** | recall ×4,9, báo nhầm ÷5 |

Khoảng trong ngoặc vuông là khoảng tin cậy 95% (Wilson). Tập test: 12.535 trang phishing, 10.765 trang hợp lệ.

Ba thay đổi tạo ra phần lớn cải thiện:
1. **Chấm mọi trang, không chỉ trang có ô mật khẩu/OTP.** 71% trang phishing trong tập test không có ô nhạy cảm trong HTML, nên v0.9 bỏ qua chúng hoàn toàn.
2. **Mô hình từ ngữ (hồi quy logistic thưa trên túi từ băm) xếp chồng vào GBDT**, cùng 46 đặc trưng mới về "trang tự nhận là ai so với miền của nó" và nền tảng tạo web miễn phí.
3. **Chặn lá cây quá nhỏ trong GBDT** (`min_samples_leaf=50`), sửa lỗi làm trang thật bị chấm 100%.

## 2. Mốc ban đầu (v0.9) và vì sao nó bắt kém

Đường quyết định của v0.9 (extension thật, `detect.js`):
1. Danh sách chặn ChongLuaDao, tên miền nhái (chạy trước khi tải trang).
2. Nếu trang **không có** ô mật khẩu/OTP/thẻ/CCCD-SĐT hay mồi nhử ví crypto → dừng, mức `khong-ap-dung`.
3. So thương hiệu tự nhận với miền chính chủ (25 thương hiệu Việt Nam).
4. Luật hành vi nhóm B/C/D (Telegram, form gửi ra ngoài, chặn F12…).
5. GBDT 150 cây × độ sâu 3, 71 đặc trưng, huấn luyện **chỉ trên trang có ô nhạy cảm** (7 shard), chỉ nâng lên "đáng ngờ" khi có kèm ≥1 tín hiệu hành vi.

Đo đầu-cuối trên tập test cuối: recall 13,55%, báo nhầm 0,41%. Phân tích:
- Chỉ 3.599/12.535 trang phishing (28,7%) có ô nhạy cảm trong HTML. Trên nhóm này v0.9 bắt 47%, nhưng nhóm còn lại (71%) không bao giờ được chấm.
- Luật hành vi mức "vừa" gây nhiều báo nhầm: form gửi sang miền khác, bài viết nói về "seed phrase", trang hỏi thẻ + mật khẩu. Ở lần thử 1 (mục 5), riêng nhóm luật này chiếm 34/46 báo nhầm.
- Luật so thương hiệu bắt 0% vì PhreshPhish không có trang giả thương hiệu Việt Nam (xem mục 7).

## 3. Dữ liệu và giao thức đánh giá

- **Nguồn:** PhreshPhish v1.0.1 (Hugging Face, CC BY 4.0): mỗi mẫu có URL, HTML tải về, ngày, nhãn.
- **Train:** 23 shard train (000, 003, 005, 008, 010, 013, 015, 018, 020, 023, 025, 028, 030, 033, 035, 038, 040, 043, 045, 048, 050, 053, 055), 7/2024–9/2025. Bỏ trùng theo MD5 của HTML: 181.369 trang.
- **Test:** 6 shard test (000, 004, 008, 012, 016, 020), 9–12/2025 (mới hơn toàn bộ train), bỏ các host đã có trong train: 23.300 trang (12.535 phishing, 10.765 hợp lệ).
- **Validation (chọn ngưỡng, chọn cấu hình):** 30% mẫu train mới nhất theo ngày (3–9/2025), bỏ host đã có trong 70% cũ: 31.628 trang, trong đó 17.672 hợp lệ. Mô hình dùng để chọn ngưỡng chỉ được huấn luyện trên 70% cũ.
- **Đo đầu-cuối** (`training/danh-gia-dau-cuoi.mjs`): chạy đúng `detect.js` + `model.js` + `urlScore.js` của extension. Phần thu tín hiệu DOM của `content.js` được mô phỏng trên HTML (`training/mo-phong-trang.mjs`). Một trang tính là "bị cảnh báo" nếu mức là `dang-ngo` hoặc `nguy-hiem`. Không tính danh sách chặn (URL mới, offline).
- **Quy ước:** recall = tỉ lệ trang phishing bị cảnh báo; FPR = tỉ lệ trang hợp lệ bị cảnh báo. Mục tiêu của dự án là FPR 0,1%.
- **"Oracle"** = recall khi chọn ngưỡng ngay trên test. Chỉ dùng để chẩn đoán trần của mô hình, không phải kết quả báo cáo.

## 4. Phương pháp v0.10

### 4.1 Đặc trưng mới (`extension/features.js`, 71 → 117 đặc trưng số)

| Nhóm | Đặc trưng | Ý tưởng |
| --- | --- | --- |
| URL mở rộng (`u_`) | `u_sub_depth`, `u_sub_len`, `u_reg_len`, `u_reg_digits`, `u_reg_entropy`, `u_tld_len`, `u_path_html`, `u_path_kw`, `u_path_random`, `u_fragment`, `u_query_email` | Cấu trúc miền đăng ký (gần đúng, không cần cả PSL), đường dẫn ngẫu nhiên, email nạn nhân trong URL |
| Nền tảng (`u_`) | `u_free_host`, `u_cloud_storage`, `u_form_builder` | Trang trên nền tảng tạo web miễn phí (weebly, vercel.app, pages.dev, firebaseapp…), kho lưu trữ đám mây, công cụ tạo form (Google Forms, Jotform…) |
| Trang tự nhận (`i_`) | `i_title_in_host`, `i_title_empty`, `i_self_link_ratio`, `i_resources`, `i_self_resource_ratio`, `i_top_ext_share`, `i_ext_domains`, `i_top_ext_in_title`, `i_favicon_ext`, `i_favicon_data`, `i_copyright_in_host`, `i_copyright` | Bản tổng quát của "thương hiệu ≠ miền" không cần danh sách thương hiệu: tên trong tiêu đề/bản quyền có nằm trong host không; trang sao chép trỏ link/ảnh hàng loạt về miền thương hiệu bị giả |
| Nội dung (`t_`) | `t_words`, `t_urgency`, `t_login`, `t_challenge`, `t_prize`, `t_doc`, `t_support`, `t_delivery`, `t_privacy_links` | Từ khóa thúc ép, lời mời đăng nhập, captcha, các loại mồi nhử |
| Cấu trúc (`p_`) | `p_email_inputs`, `p_text_inputs`, `p_buttons`, `p_noindex`, `p_canonical`, `p_og_tags`, `p_nav_footer`, `p_css_links`, `p_analytics`, `p_spa_shell`, `p_iframes` | Trang thật thường có nav/footer, canonical, OG, analytics; trang phishing hay có noindex |

Tỉ lệ xuất hiện (2 shard mẫu, 7.619 phishing / 9.171 hợp lệ): `u_free_host` 33,4% / 0,14%; `u_form_builder` 3,6% / 0,05%; `i_top_ext_in_title` 7,4% / 1,5%; `i_title_in_host` 35% / 75%; `p_analytics` 17% / 67%.

### 4.2 Túi từ băm và mô hình từ ngữ

`features.js` sinh tập "từ" có tiền tố theo nguồn: nhãn host (`h:`), đuôi (`tld:`), từ trong đường dẫn (`p:`), tiêu đề (`ti:`), 400 từ đầu của nội dung và cặp từ liền nhau (`w:`, `w2:`), tên/placeholder ô nhập (`in:`), miền đăng ký của tài nguyên ngoài (`r:`). Mỗi từ được băm FNV-1a 32 bit; extension chỉ giữ mã băm, không giữ văn bản. Mô hình lấy phần dư theo 2^18 ô.

Mô hình từ ngữ: hồi quy logistic L1 (C = 0,3), còn **4.538 trọng số khác 0**. Điểm logit của nó (`m_tu_ngu`) được đưa vào GBDT như một đặc trưng (xếp chồng). Để GBDT không học trên điểm đã "thấy" nhãn, `m_tu_ngu` của tập train là điểm ngoài-fold (GroupKFold 5 phần theo host). Trọng số được làm tròn 5 chữ số trước khi tính điểm cho GBDT, đúng như khi ghi ra `model.json`, và JS ép về float32 như scikit-learn, nên điểm JS khớp Python tới 1e-4 (`tests/model.test.mjs`).

### 4.3 GBDT

300 cây, độ sâu 4, learning rate 0,1, subsample 0,8, **min_samples_leaf 50**, 118 đầu vào (117 + `m_tu_ngu`). `model.json` 248 KB. Ngưỡng chọn trên validation: "đáng ngờ" = 0,98633 (FPR validation 0,05%), "nguy hiểm" = 0,99911 (FPR validation 0,01%).

### 4.4 Chính sách quyết định mới (`extension/detect.js`)

1. Danh sách chặn, thương hiệu tự nhận sai miền → như cũ.
2. Trang thuộc cổng thanh toán trong danh sách trắng, hoặc đúng miền chính chủ của thương hiệu → không bao giờ bị mô hình/luật hành vi cảnh báo.
3. Luật hành vi chỉ trên trang có ô nhạy cảm: tín hiệu mạnh (Telegram, Discord, gửi tới IP, mailto) đủ một mình; kết luận "đáng ngờ" từ tín hiệu vừa **chỉ được dùng khi mô hình ≥ 0,5** (mô hình đồng tình).
4. Mô hình chấm **mọi trang**: ≥ ngưỡng nguy hiểm → "nguy hiểm"; ≥ ngưỡng đáng ngờ → "đáng ngờ". Lý do hiển thị cho người dùng sinh từ đặc trưng nổi bật (`lyDoMoHinh`).
5. Miền phổ biến (8.392 miền đăng ký của top 10.000 origin trong Chrome UX Report, `extension/data/mien-pho-bien.txt`) không bị mô hình cảnh báo một mình, trừ dịch vụ cho người dùng tự đăng nội dung (Google Docs/Forms/Sites, SharePoint, Dropbox, nền tảng dựng web…).

Thay đổi ở extension: `content.js` phân tích mọi trang (tối đa 15 lần mỗi trang, cách nhau ≥ 2 giây) và gửi kèm túi từ; `background.js` chấm mô hình trên frame chính, hiện cảnh báo ngay khi mô hình cảnh báo một trang không có ô nhạy cảm (trang thu email, mồi nhử…), và chỉ dùng mô hình từ máy chủ nếu nó cùng bộ đặc trưng.

## 5. Quá trình thử nghiệm (đầy đủ, theo thứ tự)

Lần 1–D dùng 12 shard train + 6 shard test (test 24.672 trang); lần E–G dùng 23 shard train (test 23.300 trang do bỏ thêm host trùng). Mốc v0.9 trên tập 12 shard: 13,53% / 0,413%; trên tập cuối: 13,55% / 0,409%.

| Lần | Thay đổi | Kết quả trên test | Nhận xét |
| --- | --- | --- | --- |
| 0 | v0.9 nguyên bản | đầu-cuối 13,53% / 0,413% | Mốc |
| 1 | GBDT 300×4 trên **mọi trang**, 117 đặc trưng, ngưỡng validation FPR 0,1% | mô hình riêng 48,7% / 0,099%; đầu-cuối 53,1% / **0,380%** | Recall ×3,9 nhưng luật hành vi cũ gây 34 báo nhầm |
| 1b | Luật hành vi "vừa" cần mô hình ≥ 0,5 | đầu-cuối 52,2% / 0,099% | Giữ gần hết recall, bỏ 34 báo nhầm. Ngưỡng 0,5 là mức "mô hình nghiêng về phishing" tự nhiên, không dò trên test |
| 2 | + mô hình từ ngữ xếp chồng (2^16 ô, C = 0,3) | 62,6% / **0,182%** ; oracle@0,1% 53,1% | **Thất bại một phần:** recall tăng nhưng báo nhầm vượt mục tiêu |
| — | Thử danh sách miền phổ biến top 10k/50k/100k trên kết quả lần 2 | báo nhầm 22 → 22/21/21 trang; recall giảm 0,1–0,4 điểm | **Không giúp trên PhreshPhish** vì trang hợp lệ của tập này là web ít phổ biến. Vẫn giữ top 10k cho dùng thật (xem 4.4) |
| A | 2^18 ô, C = 1 | 61,6% / 0,116% ; nguy hiểm 11,7% / 0,017% ; oracle@0,1% 60,4% | Có 2 trang thật bình thường (trang đội bóng đại học, blog chuyển nhà) bị chấm **100%** |
| B | 2^16 ô, C = 1 | 57,9% / 0,173% ; oracle 49,4% | Kém hơn A → giữ 2^18 ô |
| C | 2^18 ô, C = 0,3 | 59,1% / 0,132% ; oracle 55,3% | |
| — | **Chẩn đoán lỗi ở A:** mô hình từ ngữ cho 2 trang đó điểm rất "sạch" (logit −8,8 và −13), nhưng GBDT có một lá chỉ phủ khoảng `m_tu_ngu ∈ (−8,84448; −8,84417]` với giá trị +253 | | Lá sinh ra từ vài trang trùng kit có cùng điểm ngoài-fold; bước Newton trên lá ít mẫu cho giá trị cực trị |
| D | + `min_samples_leaf = 50` (C = 0,3) | ngưỡng validation: 76,2% / 0,264% ; oracle@0,1% **63,8%**, oracle@0,01% **32,0%** | Sửa được lỗi; trần mô hình tăng rõ. Nhưng ngưỡng chọn trên validation cho FPR test gấp ~2,8 lần |
| E | 23 shard train, C = 1 | AUC validation 0,9347 ; 71,8% / 0,204% ; oracle 62,4% | |
| F | 23 shard train, C = 0,3 | AUC validation **0,9374** ; 72,2% / 0,195% ; oracle 67,8% | Chọn F theo AUC validation (không theo test) |
| G | F, ngưỡng "đáng ngờ" ở FPR validation **0,05%** thay vì 0,1% | **đầu-cuối 63,76% / 0,102%** ; nguy hiểm 24,1% / 0,009% | Bản phát hành |

**Lệch validation → test.** Ở các lần 2, A, D, E, F, ngưỡng chọn ở FPR validation 0,1% cho FPR test 0,12–0,26%: dữ liệu test mới hơn (9–12/2025) và trôi theo thời gian. Lần G đặt ngưỡng ở một nửa mục tiêu (0,05%) để bù. **Lưu ý về tính khách quan:** quyết định này đưa ra sau khi đã nhìn kết quả test của các lần trước, nên số của lần G có thể lạc quan nhẹ. Vì vậy có thêm bước xác nhận trên các shard test chưa từng dùng (mục 6.3).

Bảng ngưỡng của bản G (chọn trên validation, đo trên test):

| FPR mục tiêu trên validation | Ngưỡng | Recall validation | Recall test | FPR test |
| --- | --- | --- | --- | --- |
| 0,2% | 0,9403 | 68,8% | 78,8% | 0,33% |
| 0,1% | 0,9713 | 63,3% | 71,4% | 0,20% |
| **0,05% (dùng cho "đáng ngờ")** | **0,9863** | 58,5% | **63,9%** | **0,10%** |
| 0,02% | 0,9977 | 42,9% | 39,6% | 0,009% |
| **0,01% (dùng cho "nguy hiểm")** | **0,9991** | 25,6% | **24,2%** | **0,009%** |

## 6. Kết quả

### 6.1 Đầu-cuối trên tập test (bản G, có danh sách miền phổ biến)

| | Phishing | Recall | Hợp lệ | FPR |
| --- | --- | --- | --- | --- |
| Toàn bộ | 12.535 | 63,76% | 10.765 | 0,102% (11) |
| Trang có ô nhạy cảm | 3.599 | 80,61% | 2.124 | 0,05% (1) |
| Trang không có ô nhạy cảm | 8.936 | 56,97% | 8.641 | 0,12% (10) |

AUC test 0,990; AUC validation theo thời gian 0,938. Đặc trưng quan trọng nhất của GBDT: `m_tu_ngu` (0,88), `u_form_builder` (0,06), `u_query_len`, `p_html_len`, `u_path_depth`, `u_sub_depth`.

### 6.2 Báo nhầm còn lại (11 trang)

`daxatys.blogspot.com`, `hindidubbedmovieswa.blogspot.com/...` (blog phim lậu), `theajack.github.io/disable-devtool/404.html` (thư viện chống mở DevTools), `hah-forecasting.vercel.app`, `client-email-automation.vercel.app` (mức nguy hiểm), `ai-assistant-...a.run.app`, `nippyfile.com`, `watchsports.sbs`, `astroseek.in`, `tube.ac/ga.html` (trang đỗ tên miền Sedo), `catchontv.org/support/`. Phần lớn là trang trên nền tảng miễn phí, trang đỗ tên miền hoặc trang xem phim lậu. Vài trang có thể bị gán nhãn sai trong dữ liệu gốc, nhưng chúng tôi vẫn tính là báo nhầm.

### 6.3 Xác nhận trên shard test chưa từng dùng

Ba shard test-002, test-010, test-018 chỉ được tải và chạy **sau khi** đã chốt bản G (mô hình, ngưỡng, chính sách), không tham gia quyết định nào. Bỏ host trùng train: 7.641 phishing, 6.175 hợp lệ.

| | v0.9 | v0.10 |
| --- | --- | --- |
| Recall (đáng ngờ + nguy hiểm) | 12,98% [12,25–13,75] | **63,74%** [62,65–64,81] |
| FPR | 0,32% [0,21–0,50] (20 trang) | **0,06%** [0,03–0,17] (4 trang) |
| Recall mức nguy hiểm / FPR | 0,07% / 0 | 24,58% / 0 |
| Recall trên trang có ô nhạy cảm | 47,1% | 79,9% |

Kết quả khớp với tập test chính (63,76% / 0,10%), nên lựa chọn ngưỡng ở mục 5 không làm số liệu bị lạc quan đáng kể. 4 báo nhầm: `glucodelete.shop`, `notamiltv.shop` (trang bán hàng/xem phim đáng ngờ), `token.im` (trang thật của ví crypto, vì có nội dung "seed phrase"), `torrage.info`. Trường hợp `token.im` cho thấy cần thêm danh sách miền chính chủ của các ví crypto lớn.

### 6.4 Kiểm tra trong Chrome thật

Đã nạp extension v0.10 vào Chrome (puppeteer, headless) và mở 9 trang demo: trang đăng nhập bình thường không bị cảnh báo; 2 trang giả Vietcombank/MoMo bị chặn trước khi tải như v0.9; `kit-telegram`, `kit-chong-soi`, `otp-hien-muon`, `trong-iframe` ở mức nguy hiểm; `vi-crypto` ở mức đáng ngờ; trang giả lập hộp thư Gmail (`lien-ket`) giờ hiện banner đáng ngờ ngay khi mở (mô hình 0,997).

## 7. Hạn chế và mối đe dọa tính hợp lệ

1. **Chưa có trang phishing Việt Nam.** PhreshPhish chủ yếu là trang tiếng Anh nhắm thương hiệu quốc tế. Mô hình từ ngữ học từ vựng tiếng Anh, nên recall trên trang tiếng Việt có thể thấp hơn nhiều. Luật thương hiệu–miền (25 thương hiệu Việt) vẫn là lớp chính cho Việt Nam nhưng không đo được trên tập này. Cần tự thu tập trang Việt (ChongLuaDao + trang thật của ngân hàng) để đánh giá.
2. **HTML tải về khác DOM sau JS.** Huấn luyện dùng HTML gốc; extension thấy DOM sau khi script chạy (nhiều chữ hơn, nhiều ô nhập hơn). Phân bố đặc trưng có thể lệch.
3. **Trang hợp lệ trên nền tảng miễn phí** (blog, dự án trên vercel.app, github.io) có thể ít trong dữ liệu hợp lệ, trong khi `u_free_host` rất mạnh. Báo nhầm trên các trang này ngoài thực tế có thể cao hơn 0,1%. Lớp miền phổ biến không bảo vệ được chúng (cố ý, vì kẻ lừa đảo dùng chính các nền tảng này).
4. **Trôi theo thời gian:** FPR test gấp ~2 lần validation. Cần huấn luyện lại định kỳ (ví dụ mỗi quý) và theo dõi tỉ lệ báo nhầm do người dùng báo.
5. **Ngưỡng 0,05%** được chọn sau khi đã xem test của các lần trước (mục 5). Mục 6.3 dùng shard mới và cho kết quả tương đương, nên rủi ro này nhỏ.
6. **Nhãn nhiễu:** một số trang "hợp lệ" có dấu hiệu lừa đảo (trang xem phim lậu, trang đỗ tên miền). Chúng tôi không sửa nhãn.
7. **Chi phí chạy:** `phanTich` giờ chạy trên mọi trang (regex trên outerHTML + túi từ). Chưa đo thời gian trên trang lớn trong Chrome thật; đã giới hạn 15 lần mỗi trang và 2 giây giữa hai lần.
8. **Riêng tư:** túi từ chỉ là mã băm và chỉ dùng trên máy; không gửi dữ liệu duyệt web ra ngoài.

## 8. Tái lập

```
pip install -r training/requirements.txt      # pyarrow, numpy, scikit-learn (đã thử 1.10), scipy
# tải shard: https://huggingface.co/datasets/phreshphish/phreshphish/resolve/main/data/<tên>.parquet
cd training
python doc_parquet.py <shard>.parquet | node trich-dac-trung.mjs > rec/<shard>.jsonl     # mỗi shard
python huan_luyen.py rec out --c-tu-ngu 0.3                                               # mặc định: 2^18 ô, 300 cây, độ sâu 4, lá ≥ 50
node danh-gia-dau-cuoi.mjs rec --model out/model.json --pho-bien ../extension/data/mien-pho-bien.txt    # v0.10
node danh-gia-dau-cuoi.mjs rec --detect <bản v0.9>/extension/detect.js --model <bản v0.9>/data/model.json --cu   # mốc v0.9
```

Thời gian trên máy 4 nhân: trích đặc trưng khoảng 5–10 phút mỗi shard, huấn luyện khoảng 15 phút. Danh sách miền phổ biến: `node scripts/tao-mien-pho-bien.mjs current.csv.gz 10000` (CrUX qua github.com/zakird/crux-top-lists).

// Máy chủ trang thử nghiệm: node demo/serve.mjs  (mở http://localhost:8080)
// Mỗi kịch bản dùng một tên miền con *.localhost khác nhau (Chrome tự trỏ về máy bạn), để tiện ích thấy các miền "lạ".
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";

const CONG = Number(process.env.PORT) || 8080;
const KICH_BAN = [
  ["vietcombank.vn-sc.localhost", "gia-vietcombank", "NGUY HIỂM", "Trang tự nhận Vietcombank nhưng miền vn-sc.localhost không phải vietcombank.com.vn. Bấm vào ô mật khẩu để thấy cảnh báo."],
  ["momo-xacthuc.localhost", "gia-momo-otp", "NGUY HIỂM hoặc ĐÁNG NGỜ", "Tự nhận MoMo, hỏi OTP. Cảnh báo khi bấm vào ô OTP."],
  ["qua-tri-an.localhost", "kit-telegram", "NGUY HIỂM", "Không nhắc thương hiệu nào, nhưng script chứa token bot Telegram (dấu hiệu kit lừa đảo, nhóm B)."],
  ["uu-dai-the.localhost", "kit-chong-soi", "NGUY HIỂM", "Hỏi số thẻ + CVV + mật khẩu, chặn chuột phải/F12, có mã tra IP (nhóm C và D); từ v0.10 mô hình chấm 100% nên lên mức nguy hiểm."],
  ["vpbank-neo.localhost", "otp-hien-muon", "NGUY HIỂM sau 3 giây", "Ô OTP hiện muộn: tiện ích vẫn bắt được nhờ MutationObserver."],
  ["cong-mb.localhost", "trong-iframe", "NGUY HIỂM", "Ô mật khẩu nằm trong iframe, trang chính tự nhận MB Bank."],
  ["airdrop-nhan-qua.localhost", "vi-crypto", "ĐÁNG NGỜ", "Mồi nhử ví crypto: kết nối ví và nhập seed phrase (nhóm D)."],
  ["thu-gia-lap.localhost", "lien-ket", "NHÃN + CHẶN khi bấm", "Giả lập thư Gmail/Facebook có link bọc: rê chuột để thấy nhãn và đích thật, bấm vào link nguy hiểm sẽ bị chặn. Cuối trang: bôi đen địa chỉ trong tin nhắn để thấy nút kiểm tra (v0.12). Từ v0.10 trang còn hiện banner đáng ngờ ngay khi mở (giao diện Gmail trên miền lạ)."],
  ["blog.localhost", "dang-nhap-binh-thuong", "KHÔNG cảnh báo", "Trang đăng nhập bình thường, không thương hiệu, không dấu hiệu kit: dùng để kiểm tra không báo nhầm."]
];

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/") {
    const hang = KICH_BAN.map(([host, trang, kq, mota], i) => `<tr><td>${i + 1}</td><td><a href="http://${host}:${CONG}/pages/${trang}.html" target="_blank">${esc(host)}</a></td><td><b>${esc(kq)}</b></td><td>${esc(mota)}</td></tr>`).join("");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(`<!doctype html><meta charset="utf-8"><title>Demo NCKH Phishing</title>
<style>body{font:15px/1.5 system-ui;max-width:980px;margin:30px auto;color:#16363c}td,th{border:1px solid #ccd;padding:6px 8px;vertical-align:top}table{border-collapse:collapse}</style>
<h1>Demo tiện ích NCKH Phishing</h1>
<p>Cài tiện ích (xem HUONG-DAN.md), rồi mở từng kịch bản bên dưới. Trang nguy hiểm hiện cảnh báo ngay khi mở; với trang đáng ngờ, <b>bấm vào ô nhập</b> để thấy cảnh báo, và nhìn biểu tượng tiện ích trên thanh công cụ (dấu "!" hoặc "?"). Bấm biểu tượng để xem lý do chi tiết.</p>
<table><tr><th>#</th><th>Kịch bản (miền)</th><th>Kết quả mong đợi</th><th>Ý nghĩa</th></tr>${hang}</table>`);
  }
  const m = url.pathname.match(/^\/pages\/([\w-]+\.html)$/);
  const tep = m && new URL(`./pages/${m[1]}`, import.meta.url);
  if (tep && existsSync(tep)) { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(readFileSync(tep)); }
  res.writeHead(404); res.end("Không tìm thấy");
}).listen(CONG, () => console.log(`Demo chạy ở http://localhost:${CONG}`));

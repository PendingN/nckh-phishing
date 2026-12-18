// Máy chủ tùy chọn cho doanh nghiệp tự chạy: phát danh sách chặn + mô hình, và kiểm tra sâu tên miền đáng ngờ.
// Chạy: node server/server.mjs   (cổng 8787, đặt NCKH_TOKEN để bắt buộc mã truy cập)
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { taoBoKiemTra, traRdapMacDinh } from "./logic.mjs";

// Danh sách chặn và mô hình dùng chung với extension; data/noi-bo.txt là danh sách chặn riêng của máy chủ.
const THU_MUC_EXT = new URL("../extension/data/", import.meta.url);
const THU_MUC = new URL("./data/", import.meta.url);
const docTep = (url) => (existsSync(url) ? readFileSync(url, "utf8") : "");
const doc = (ten) => docTep(new URL(ten, ten === "noi-bo.txt" ? THU_MUC : THU_MUC_EXT));
const TOKEN = process.env.NCKH_TOKEN || "";

export function taoMayChu({ traRdap = traRdapMacDinh } = {}) {
  const kiemTra = taoBoKiemTra({ vanBanChan: doc("chongluadao-urls.txt"), vanBanNoiBo: doc("noi-bo.txt"), traRdap });

  return http.createServer(async (req, res) => {
    const gui = (ma, noiDung, kieu = "application/json; charset=utf-8") => {
      res.writeHead(ma, { "content-type": kieu, "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type" });
      res.end(typeof noiDung === "string" ? noiDung : JSON.stringify(noiDung));
    };
    if (req.method === "OPTIONS") return gui(204, "");
    const url = new URL(req.url, "http://x");

    if (url.pathname === "/api/suc-khoe") return gui(200, { ok: true });
    if (TOKEN && req.headers.authorization !== `Bearer ${TOKEN}`) return gui(401, { loi: "Thiếu hoặc sai mã truy cập." });

    if (req.method === "GET" && url.pathname === "/api/danh-sach-chan") return gui(200, doc("chongluadao-urls.txt") + "\n" + doc("noi-bo.txt"), "text/plain; charset=utf-8");
    if (req.method === "GET" && url.pathname === "/api/mo-hinh") return gui(200, doc("model.json") || "{}");
    if (req.method === "POST" && url.pathname === "/api/kiem-tra") {
      let thanh = "";
      for await (const c of req) { thanh += c; if (thanh.length > 2048) return gui(413, { loi: "Dữ liệu quá lớn." }); }
      let d; try { d = JSON.parse(thanh); } catch { return gui(400, { loi: "JSON không hợp lệ." }); }
      return gui(200, await kiemTra(d.mien));
    }
    gui(404, { loi: "Không tìm thấy." });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const cong = Number(process.env.PORT) || 8787;
  taoMayChu().listen(cong, () => console.log(`Máy chủ NCKH Phishing chạy ở http://localhost:${cong}${TOKEN ? " (có mã truy cập)" : " (KHÔNG có mã truy cập, chỉ dùng thử)"}`));
}

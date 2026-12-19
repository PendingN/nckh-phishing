// Đánh giá ĐẦU-CUỐI: chạy đúng đường quyết định của extension (detect.js + mô hình) trên tập test PhreshPhish,
// thay vì chỉ đo mô hình trên trang đã lọc. Một trang tính là "bị cảnh báo" khi mức là dang-ngo hoặc nguy-hiem.
//
// Cách dùng (từ thư mục training/):
//   node danh-gia-dau-cuoi.mjs <thư_mục_rec> [--detect ../extension/detect.js] [--model ../extension/data/model.json]
//        [--cu]   mô phỏng v0.9: chỉ phân tích hành vi và chấm mô hình khi trang có ô nhạy cảm
//        [--json] in kết quả dạng JSON
// Tập test: các shard test-*, bỏ trùng HTML, bỏ host đã xuất hiện trong shard train-* (giống huan_luyen.py).
import { readFileSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createReadStream } from "node:fs";

const args = process.argv.slice(2);
const lay = (ten, macDinh) => { const i = args.indexOf(ten); return i >= 0 ? args[i + 1] : macDinh; };
const thuMuc = args[0];
const duongDetect = resolve(lay("--detect", "../extension/detect.js"));
const duongModel = resolve(lay("--model", "../extension/data/model.json"));
const cheDoCu = args.includes("--cu");

const { danhGia } = await import(pathToFileURL(duongDetect).href);
const { diemUrl } = await import(pathToFileURL(resolve(duongDetect, "../urlScore.js")).href);
const { napMoHinh, chamDiem } = await import(pathToFileURL(resolve("../extension/model.js")).href);
const brands = JSON.parse(readFileSync(resolve("../extension/brands.json"), "utf8"));
const cauHinh = { thuongHieu: brands.thuongHieu, congThanhToan: brands.congThanhToan };
const mienChinhChu = cauHinh.thuongHieu.flatMap((h) => h.mien);
// Danh sách miền phổ biến (tùy chọn): --pho-bien ../extension/data/mien-pho-bien.txt
const duongPhoBien = lay("--pho-bien", null);
const mienPhoBien = duongPhoBien ? new Set(readFileSync(resolve(duongPhoBien), "utf8").split("\n").map((x) => x.trim()).filter(Boolean)) : null;
const mh = napMoHinh(JSON.parse(readFileSync(duongModel, "utf8")));
const nguong = { dangNgo: mh.nguong_dang_ngo, nguyHiem: mh.nguong_nguy_hiem ?? null };

// Tách host bằng regex, giống huan_luyen.py, để hai bên loại cùng một tập host.
const host = (u) => ((u || "").match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/(?:[^/?#@]*@)?(\[[^\]]*\]|[^/?#:]*)/)?.[1] ?? "").toLowerCase();
async function* docDong(f) {
  // Không dùng readline: nó tách dòng cả ở ký tự \u2028/\r nằm trong chuỗi JSON.
  let du = "";
  for await (const khoi of createReadStream(f, { encoding: "utf8" })) {
    du += khoi;
    let i;
    while ((i = du.indexOf("\n")) >= 0) { const l = du.slice(0, i); du = du.slice(i + 1); if (l.trim()) yield JSON.parse(l); }
  }
  if (du.trim()) yield JSON.parse(du);
}

const tep = readdirSync(thuMuc).filter((f) => f.endsWith(".jsonl")).sort();
const hostTrain = new Set();
for (const f of tep.filter((f) => f.startsWith("train-"))) for await (const r of docDong(join(thuMuc, f))) hostTrain.add(host(r.url));

const thay = new Set();
// --loc-url <tệp>: chỉ chấm các URL có trong tệp (mỗi dòng một URL), để so hai phiên bản trên cùng một tập trang.
const duongLoc = lay("--loc-url", null);
const locUrl = duongLoc ? new Set(readFileSync(duongLoc, "utf8").split("\n").filter(Boolean)) : null;
const duongXuat = lay("--xuat", null); // ghi kết quả từng trang (JSONL) để phân tích chính sách ngưỡng
const xuat = duongXuat ? [] : null;
const kq = { phish: { n: 0, canhBao: 0, nguyHiem: 0, coO: 0, canhBaoCoO: 0 }, benign: { n: 0, canhBao: 0, nguyHiem: 0, coO: 0, canhBaoCoO: 0 } };
const baoNham = [];
for (const f of tep.filter((f) => f.startsWith("test-"))) {
  for await (const r of docDong(join(thuMuc, f))) {
    if (thay.has(r.sha) || hostTrain.has(host(r.url))) continue;
    if (locUrl && !locUrl.has(r.url)) continue;
    thay.add(r.sha);
    const tt = r.tt;
    const coO = tt.truongNhay.length > 0;
    const coHanhVi = !cheDoCu || coO;
    const tinHieu = { ...tt, hanhVi: coHanhVi ? { tinHieu: r.th, ketLuan: r.kl, dacTrung: r.feats } : null };
    let mauHinh = null;
    if (coHanhVi) mauHinh = { ...chamDiem(mh, r.feats, r.tok), nguong: nguong.dangNgo, nguongNguyHiem: nguong.nguyHiem };
    const d = danhGia({ pageUrl: r.url, tinHieu, cauHinh, biChan: null, mauHinh, diemUrl: diemUrl(r.url, mienChinhChu), mienPhoBien });
    const nhan = r.label === "phish" ? "phish" : "benign";
    if (xuat) {
      const coBan = danhGia({ pageUrl: r.url, tinHieu: { ...tt, hanhVi: null }, cauHinh, biChan: null, mauHinh: null, diemUrl: null }).muc;
      xuat.push(JSON.stringify({ y: nhan === "phish" ? 1 : 0, coO, kl: r.kl, p: mauHinh?.xacSuat ?? null, coBan, muc: d.muc, url: r.url }));
    }
    const o = kq[nhan];
    const cb = d.muc === "dang-ngo" || d.muc === "nguy-hiem";
    o.n++; o.coO += coO; o.canhBao += cb; o.nguyHiem += d.muc === "nguy-hiem"; o.canhBaoCoO += cb && coO;
    if (cb && nhan === "benign") baoNham.push({ url: r.url, muc: d.muc, lyDo: d.lyDo?.[0] });
  }
}
if (xuat) (await import("node:fs")).writeFileSync(duongXuat, xuat.join("\n") + "\n");
const pt = (a, b) => (b ? (100 * a / b) : 0);
const ra = {
  cheDo: (cheDoCu ? "v0.9 (chỉ trang có ô nhạy cảm)" : "mọi trang") + (mienPhoBien ? ` + miễn ${mienPhoBien.size} miền phổ biến` : ""),
  model: duongModel.split("/").slice(-2).join("/"),
  trangPhishing: kq.phish.n, trangHopLe: kq.benign.n,
  recall: pt(kq.phish.canhBao, kq.phish.n), recallNguyHiem: pt(kq.phish.nguyHiem, kq.phish.n),
  fpr: pt(kq.benign.canhBao, kq.benign.n), fprNguyHiem: pt(kq.benign.nguyHiem, kq.benign.n),
  recallTrangCoO: pt(kq.phish.canhBaoCoO, kq.phish.coO), fprTrangCoO: pt(kq.benign.canhBaoCoO, kq.benign.coO),
  soBaoNham: baoNham.length, viDuBaoNham: baoNham.slice(0, 15)
};
if (args.includes("--json")) console.log(JSON.stringify(ra, null, 1));
else {
  console.log(`${ra.cheDo} | ${ra.model} | ${ra.trangPhishing} phishing, ${ra.trangHopLe} hợp lệ`);
  console.log(`  cảnh báo (đáng ngờ+nguy hiểm): recall ${ra.recall.toFixed(2)}%  báo nhầm ${ra.fpr.toFixed(3)}% (${ra.soBaoNham} trang)`);
  console.log(`  riêng mức nguy hiểm:          recall ${ra.recallNguyHiem.toFixed(2)}%  báo nhầm ${ra.fprNguyHiem.toFixed(3)}%`);
  console.log(`  trên trang có ô nhạy cảm:     recall ${ra.recallTrangCoO.toFixed(2)}%  báo nhầm ${ra.fprTrangCoO.toFixed(3)}%`);
  for (const b of ra.viDuBaoNham) console.log("   báo nhầm:", b.muc, b.url, "|", b.lyDo);
}

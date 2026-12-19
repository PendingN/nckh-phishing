// Kiểm tra thư mục extension/ trước khi đóng gói gửi Chrome Web Store.
// Bắt các lỗi làm bản gửi bị từ chối hoặc hỏng khi cài: thiếu tệp, thiếu biểu tượng, mã từ xa, quyền chưa giải trình...
// Chạy: node scripts/kiem-tra-phat-hanh.mjs [thư-mục-extension]   (mã thoát 1 nếu có lỗi)
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, dirname, posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const GOC = join(dirname(fileURLToPath(import.meta.url)), "..");

// Liệt kê mọi tệp (đường dẫn tương đối, dấu /).
export function lietKe(thuMuc) {
  const kq = [];
  (function di(d) {
    for (const ten of readdirSync(d)) {
      const p = join(d, ten);
      if (statSync(p).isDirectory()) di(p); else kq.push(relative(thuMuc, p).split("\\").join("/"));
    }
  })(thuMuc);
  return kq.sort();
}

// Kích thước ảnh PNG đọc từ khối IHDR.
export function coPng(buf) {
  if (buf.length < 24 || buf.toString("latin1", 1, 4) !== "PNG") return null;
  return { rong: buf.readUInt32BE(16), cao: buf.readUInt32BE(20) };
}

// Các tệp mà manifest trỏ tới.
function tepTrongManifest(m) {
  const tep = [];
  if (m.background?.service_worker) tep.push(m.background.service_worker);
  for (const cs of m.content_scripts ?? []) tep.push(...(cs.js ?? []), ...(cs.css ?? []));
  if (m.action?.default_popup) tep.push(m.action.default_popup);
  tep.push(...Object.values(m.action?.default_icon ?? {}), ...Object.values(m.icons ?? {}));
  if (m.options_ui?.page) tep.push(m.options_ui.page);
  for (const w of m.web_accessible_resources ?? []) tep.push(...w.resources);
  return tep;
}

const khopMau = (mau, tep) => new RegExp("^" + mau.split("*").map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*") + "$").test(tep);

export function kiemTra(thuMuc = join(GOC, "extension"), { tepGiaiTrinh = join(GOC, "docs/phat-hanh/thong-tin-cua-hang.md"), tepGoi = join(GOC, "package.json") } = {}) {
  const loi = [], luuY = [];
  const tatCa = lietKe(thuMuc);
  const co = new Set(tatCa);
  let m;
  try { m = JSON.parse(readFileSync(join(thuMuc, "manifest.json"), "utf8")); } catch (e) { return { loi: [`manifest.json không đọc được: ${e.message}`], luuY, tatCa }; }

  // 1. Trường bắt buộc và giới hạn độ dài của cửa hàng.
  if (m.manifest_version !== 3) loi.push("manifest_version phải là 3.");
  if (!m.name || [...m.name].length > 75) loi.push("name phải có và không quá 75 ký tự.");
  if (!m.description) loi.push("Thiếu description (cửa hàng dùng làm mô tả ngắn).");
  else if ([...m.description].length > 132) loi.push(`description dài ${[...m.description].length} ký tự, tối đa 132.`);
  if (!/^\d+(\.\d+){0,3}$/.test(m.version ?? "")) loi.push(`version "${m.version}" sai dạng (1 đến 4 số nguyên cách nhau bằng dấu chấm).`);
  if (existsSync(tepGoi)) {
    const v = JSON.parse(readFileSync(tepGoi, "utf8")).version;
    if (v && v !== m.version) loi.push(`Phiên bản manifest (${m.version}) khác package.json (${v}).`);
  }

  // 2. Biểu tượng: cửa hàng bắt buộc 128×128; Chrome dùng 16 và 48.
  for (const n of ["16", "48", "128"]) {
    const p = m.icons?.[n];
    if (!p) { loi.push(`Thiếu icons["${n}"].`); continue; }
    if (!co.has(p)) continue; // báo ở bước 3
    const kc = coPng(readFileSync(join(thuMuc, p)));
    if (!kc) loi.push(`${p} không phải ảnh PNG.`);
    else if (kc.rong !== +n || kc.cao !== +n) loi.push(`${p} có cỡ ${kc.rong}×${kc.cao}, cần ${n}×${n}.`);
  }

  // 3. Mọi tệp manifest trỏ tới phải tồn tại.
  for (const t of tepTrongManifest(m)) {
    if (t.includes("*") ? !tatCa.some((x) => khopMau(t, x)) : !co.has(t)) loi.push(`manifest trỏ tới "${t}" nhưng không có tệp này.`);
  }

  // 4. Trang HTML: tệp tham chiếu phải có; không script nội tuyến (CSP của MV3 chặn) và không script từ xa.
  for (const t of tatCa.filter((x) => x.endsWith(".html"))) {
    const html = readFileSync(join(thuMuc, t), "utf8");
    for (const [, the, thuocTinh] of html.matchAll(/<(script|link|img)\b[^>]*?\b(?:src|href)="([^"]+)"/gi)) {
      if (/^(https?:)?\/\//i.test(thuocTinh)) {
        if (the.toLowerCase() === "script") loi.push(`${t}: nạp script từ xa ${thuocTinh} (bị cấm trong Manifest V3).`);
        else luuY.push(`${t}: tải tài nguyên từ xa ${thuocTinh}.`);
        continue;
      }
      if (/^(data|chrome|chrome-extension):/i.test(thuocTinh) || thuocTinh.startsWith("#")) continue;
      const dich = posix.normalize(posix.join(posix.dirname(t), thuocTinh.split(/[?#]/)[0]));
      if (!co.has(dich)) loi.push(`${t}: tham chiếu "${thuocTinh}" nhưng không có tệp.`);
    }
    for (const [, noiDung] of html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
      if (noiDung.trim()) loi.push(`${t}: có script nội tuyến (CSP của Manifest V3 sẽ chặn).`);
    }
    if (/\son[a-z]+\s*=\s*"/i.test(html.replace(/<!--[\s\S]*?-->/g, ""))) loi.push(`${t}: có thuộc tính sự kiện nội tuyến (onclick=...), CSP sẽ chặn.`);
  }

  // 5. Không chạy mã lấy từ xa hay sinh mã lúc chạy (chính sách mã từ xa của Chrome Web Store).
  for (const t of tatCa.filter((x) => /\.(m?js)$/.test(x))) {
    const js = readFileSync(join(thuMuc, t), "utf8");
    if (/\beval\s*\(/.test(js)) loi.push(`${t}: dùng eval().`);
    if (/\bnew\s+Function\s*\(/.test(js)) loi.push(`${t}: dùng new Function().`);
    if (/\bimport\s*\(\s*["'`]https?:/.test(js) || /importScripts\s*\(\s*["'`]https?:/.test(js)) loi.push(`${t}: nạp mã từ xa.`);
    if (/sourceMappingURL=/.test(js)) luuY.push(`${t}: còn chú thích sourceMappingURL.`);
  }

  // 6. Tệp rác không được lọt vào gói.
  for (const t of tatCa) {
    if (/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(t) || /\.(map|zip|crx|pem|log)$/i.test(t) || /(^|\/)\./.test(t)) loi.push(`Tệp không nên đóng gói: ${t}`);
    if (t.endsWith(".pem")) loi.push(`${t} là khóa riêng, tuyệt đối không đưa vào gói.`);
  }

  // 7. Mỗi quyền phải có lời giải trình trong tài liệu gửi cửa hàng (người duyệt đọc phần này).
  if (existsSync(tepGiaiTrinh)) {
    const doc = readFileSync(tepGiaiTrinh, "utf8");
    const quyen = [...(m.permissions ?? []), ...((m.host_permissions ?? []).length ? ["host_permissions"] : [])];
    for (const q of quyen) if (!doc.includes(`\`${q}\``)) loi.push(`Quyền "${q}" chưa có giải trình trong ${relative(GOC, tepGiaiTrinh)}.`);
  } else luuY.push("Không tìm thấy tài liệu giải trình quyền.");

  const tongByte = tatCa.reduce((s, t) => s + statSync(join(thuMuc, t)).size, 0);
  if (tongByte > 20 * 1024 * 1024) luuY.push(`Gói nặng ${(tongByte / 1048576).toFixed(1)} MB.`);
  return { loi, luuY, tatCa, tongByte, manifest: m };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { loi, luuY, tatCa, tongByte, manifest } = kiemTra(process.argv[2]);
  for (const l of luuY) console.log("Lưu ý:", l);
  for (const l of loi) console.error("Lỗi:", l);
  console.log(`${manifest?.name ?? "?"} ${manifest?.version ?? ""}: ${tatCa.length} tệp, ${((tongByte ?? 0) / 1024).toFixed(0)} KB, ${loi.length} lỗi.`);
  process.exit(loi.length ? 1 : 0);
}

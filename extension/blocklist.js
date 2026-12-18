// Danh sách chặn ChongLuaDao: mỗi dòng là một miền ("evil.com") hoặc miền kèm đường dẫn ("host.com/duong/dan").
// Nguồn: https://github.com/elliotwutingfeng/ChongLuaDao-Phishing-Blocklist (BSD-3-Clause, tổng hợp từ chongluadao.vn).
import { parse } from "./vendor/tldts.js";

const TUY_CHON = { allowPrivateDomains: true };

export function nap(vanBan) {
  const mien = new Set();
  const duongDan = [];
  let boQua = 0;

  for (const dong of vanBan.split(/\r?\n/)) {
    const muc = dong.trim().toLowerCase().replace(/^https?:\/\//, "");
    if (!muc || muc.startsWith("#")) continue;
    const i = muc.indexOf("/");
    const host = i === -1 ? muc : muc.slice(0, i);
    // Bỏ mục có "miền" là hậu tố công cộng (vd. pages.dev), nếu không sẽ chặn nhầm mọi trang con.
    if (!parse(host, TUY_CHON).domain) { boQua++; continue; }
    if (i === -1 || muc.slice(i).replace(/\/+$/, "") === "") mien.add(host);
    else duongDan.push(muc.replace(/\/+$/, ""));
  }
  return { mien, duongDan, boQua };
}

// Trả về mục khớp hoặc null. Miền trong danh sách chặn luôn kéo theo mọi miền con của nó.
export function tra(ds, urlThuan) {
  let u;
  try { u = new URL(urlThuan); } catch { return null; }
  const host = u.hostname.toLowerCase();
  const nhan = host.split(".");
  for (let i = 0; i < nhan.length - 1; i++) {
    const ung = nhan.slice(i).join(".");
    if (ds.mien.has(ung)) return ung;
  }
  const day = (host + u.pathname).toLowerCase().replace(/\/+$/, "");
  return ds.duongDan.find((p) => day === p || day.startsWith(p + "/")) ?? null;
}

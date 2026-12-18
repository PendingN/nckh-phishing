// Giải các liên kết chuyển hướng (Gmail, Facebook, Outlook...) để biết ĐÍCH THẬT của một liên kết.
// Script thường (không ES module) để dùng trong content script; cũng nạp được trong Node để kiểm thử.
(function (goc) {
  "use strict";

  // host (hoặc hậu tố host) -> điều kiện đường dẫn -> tên tham số chứa đích
  const BOC = [
    { host: /(^|\.)google\.[a-z.]+$/, duong: /^\/url$/, tham: ["q", "url"] },
    { host: /^(l|lm)\.facebook\.com$|^l\.(messenger|instagram)\.com$/, duong: /^\/l\.php$/, tham: ["u"] },
    { host: /\.safelinks\.protection\.outlook\.com$/, duong: /./, tham: ["url"] },
    { host: /(^|\.)youtube\.com$/, duong: /^\/redirect$/, tham: ["q"] },
    { host: /(^|\.)linkedin\.com$/, duong: /^\/safety\/go/, tham: ["url"] },
    { host: /^slack-redir\.net$/, duong: /^\/link$/, tham: ["url"] },
    { host: /(^|\.)zalo\.me$/, duong: /^\/(redirect|link)/, tham: ["url", "u", "link", "target"] },
    { host: /(^|\.)t\.umblr\.com$/, duong: /^\/redirect$/, tham: ["z"] },
    { host: /(^|\.)l\.wl\.co$/, duong: /^\/l$/, tham: ["u"] }
  ];
  // Tham số chung hay chứa URL đích; chỉ coi là "đích phụ" (kiểm tra thêm), không thay thế liên kết ngoài.
  const THAM_SO_CHUNG = ["url", "u", "q", "target", "redirect", "redirect_uri", "redirecturl", "dest", "destination", "link", "goto", "continue", "next", "to", "return", "returnurl"];

  const laWeb = (u) => /^https?:$/.test(u.protocol);
  function thu(s, goc_) { try { const u = new URL(s, goc_); return laWeb(u) ? u : null; } catch { return null; } }

  function urlDefense(u) { // https://urldefense.com/v3/__<url>__;...  (Proofpoint v3)
    const m = u.href.match(/urldefense(?:\.proofpoint)?\.com\/v3\/__(.+?)__;/i);
    return m ? thu(m[1].replace(/\*/g, "%")) : null;
  }

  function boMotLop(u) {
    const du = urlDefense(u); if (du) return du;
    for (const b of BOC) {
      if (b.host.test(u.hostname) && b.duong.test(u.pathname)) {
        for (const t of b.tham) { const v = u.searchParams.get(t); const d = v && thu(v); if (d) return d; }
      }
    }
    return null;
  }

  // Trả về { dich: URL cuối cùng, chuoi: [URL ngoài, ..., dich], phu: [URL phụ trong tham số chung] }
  function giaiLienKet(href, nen) {
    const dau = thu(href, nen);
    if (!dau) return null;
    const chuoi = [dau.href];
    let hien = dau;
    for (let i = 0; i < 4; i++) {
      const tiep = boMotLop(hien);
      if (!tiep || chuoi.includes(tiep.href)) break;
      chuoi.push(tiep.href); hien = tiep;
    }
    const phu = [];
    for (const t of THAM_SO_CHUNG) {
      const v = hien.searchParams.get(t);
      const d = v && /^https?:\/\//i.test(v) ? thu(v) : null;
      if (d && d.hostname !== hien.hostname && !phu.includes(d.href)) phu.push(d.href);
    }
    return { dich: hien.href, chuoi, boc: chuoi.length > 1, phu: phu.slice(0, 3) };
  }

  // Chữ hiển thị trông như một địa chỉ web? Trả về host nếu có.
  function diaChiTrongChu(chu) {
    const m = String(chu || "").trim().match(/^(?:https?:\/\/)?((?:[a-z0-9¡-\uffff-]+\.)+[a-z]{2,})(?::\d+)?(?:[/?#]\S*)?$/i);
    return m ? m[1].toLowerCase() : null;
  }

  goc.NCKHLink = { giaiLienKet, diaChiTrongChu };
})(typeof globalThis !== "undefined" ? globalThis : self);

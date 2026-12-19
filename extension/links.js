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

  // ---- Kiểm tra khi bôi đen: tìm địa chỉ web / tên miền / email trong đoạn chữ người dùng chọn ----
  // Đuôi tệp hay gặp trùng với tên miền quốc gia (README.md, cai-dat.sh): bỏ qua khi chữ không có http:// hay đường dẫn.
  const DUOI_TEP = /\.(md|py|sh|pl|rs|so|ps|cs)$/i;
  const HOST_CHU = /^(?:[a-z0-9\u00a1-\uffff](?:[a-z0-9\u00a1-\uffff_-]*[a-z0-9\u00a1-\uffff])?\.)+(?:[a-z\u00a1-\uffff][a-z0-9\u00a1-\uffff-]*[a-z0-9\u00a1-\uffff]|localhost)$|^\d{1,3}(?:\.\d{1,3}){3}$|^localhost$/i;

  // Chuẩn hóa chữ đã chọn: bỏ ký tự vô hình, gỡ kiểu viết "vô hiệu hóa" (hxxp, [.]) và nối chỗ xuống dòng giữa địa chỉ.
  function chuanHoaVungChon(chu) {
    return String(chu || "").slice(0, 1000)
      .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, "")
      .replace(/\bhxxp(s?)/gi, "http$1")
      .replace(/\s*(?:\[\.\]|\(\.\)|\{\.\}|\[dot\]|\(dot\))\s*/gi, ".")
      .replace(/\[:\]/g, ":")
      .replace(/([.\-/])[ \t]*\r?\n\s*/g, "$1")
      .replace(/\s*\r?\n[ \t]*([.\-/])/g, "$1");
  }

  // Trả về tối đa 3 ứng viên { url, host, chu, kieu: "dia-chi"|"email" }. Chỉ kiểm tra hình thức; tên miền có thật
  // hay không (đuôi có trong danh sách hậu tố công khai) do service worker quyết định bằng tldts.
  function diaChiTrongVungChon(chu) {
    const ra = [];
    const daCo = new Set();
    const manh = chuanHoaVungChon(chu).split(/[\s,;|<>"'“”‘’«»()\[\]{}]+/);
    for (let t of manh) {
      t = t.replace(/^[.:!?*…]+/, "").replace(/[.,:;!?*…]+$/, "");
      if (t.length < 4 || t.length > 2000) continue;
      let kieu = "dia-chi", hoTen = t;
      const coGiaoThuc = /^https?:\/\//i.test(t);
      const email = !coGiaoThuc && t.match(/^[^@\s/]+@([^@\s/:?#]+)$/);
      if (email) { kieu = "email"; hoTen = email[1]; }
      else if (!coGiaoThuc) {
        if (/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[^:/]+:\d/.test(t)) continue; // mailto:, javascript:, C:\...
        if (/^www\./i.test(t) === false && !/[/?#:]/.test(t) && DUOI_TEP.test(t)) continue;
      }
      const u = thu(coGiaoThuc ? hoTen : `http://${hoTen}`);
      if (!u || !u.hostname || !HOST_CHU.test(u.hostname) && !HOST_CHU.test(hoTen.replace(/^https?:\/\//i, "").split(/[/?#:@]/)[0])) continue;
      if (!u.hostname.includes(".") && u.hostname !== "localhost") continue;
      const url = kieu === "email" ? `http://${u.hostname}/` : u.href;
      const k = kieu === "email" ? `@${u.hostname}` : url;
      if (daCo.has(k)) continue;
      daCo.add(k);
      ra.push({ url, host: u.hostname, chu: t.slice(0, 200), kieu });
      if (ra.length >= 3) break;
    }
    return ra;
  }

  goc.NCKHLink = { giaiLienKet, diaChiTrongChu, diaChiTrongVungChon };
})(typeof globalThis !== "undefined" ? globalThis : self);

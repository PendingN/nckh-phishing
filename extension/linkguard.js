// Kiểm tra liên kết khi quét, di chuột và bấm: hiện nhãn cạnh link, chặn khi click vào link nguy hiểm.
// Chạy hoàn toàn trên máy: URL liên kết chỉ được gửi cho service worker của chính tiện ích.
(() => {
  if (window.__nckhLinkGuard || window !== window.top && window.innerWidth < 200) return;
  window.__nckhLinkGuard = true;

  const ketQua = new Map();   // khóa -> kết quả đã có
  const dangHoi = new Map();  // khóa -> Promise
  const choPhep = new Set();  // khóa người dùng đã chọn "vẫn mở"
  const khoa = (a) => `${a.href}\u0000${(a.textContent || "").trim().slice(0, 120)}`;

  const laLienKetNgoai = (a) => {
    if (!(a instanceof HTMLAnchorElement) || !a.href) return false;
    if (!/^https?:$/.test(a.protocol)) return false;
    return a.hostname !== location.hostname; // link nội bộ cùng host: bỏ qua (nhưng vẫn kiểm nếu là link bọc như google.com/url trên google.com)
  };
  const coTheLaLinkBoc = (a) => /\/url$|\/l\.php$|\/redirect$|safelinks|\/safety\/go|slack-redir|urldefense/i.test(a.pathname + a.hostname);
  const canKiem = (a) => laLienKetNgoai(a) || (a instanceof HTMLAnchorElement && /^https?:$/.test(a.protocol) && coTheLaLinkBoc(a));

  function hoi(cacAnchor) {
    const can = cacAnchor.filter((a) => !ketQua.has(khoa(a)) && !dangHoi.has(khoa(a)));
    if (can.length) {
      const dsKhoa = can.map(khoa);
      const p = new Promise((xong) => {
        try {
          chrome.runtime.sendMessage({ loai: "kiem-tra-lien-ket", cacLink: can.map((a) => ({ href: a.href, vanBan: (a.textContent || "").trim().slice(0, 120), nen: location.href })) }, (kq) => {
            if (chrome.runtime.lastError || !Array.isArray(kq)) return xong([]);
            xong(kq);
          });
        } catch { xong([]); }
      });
      can.forEach((a, i) => dangHoi.set(dsKhoa[i], p));
      p.then((kq) => { dsKhoa.forEach((k, i) => { ketQua.set(k, kq[i] ?? { muc: null, lyDo: [] }); dangHoi.delete(k); }); });
    }
    return Promise.all(cacAnchor.map(async (a) => { const k = khoa(a); if (ketQua.has(k)) return ketQua.get(k); await dangHoi.get(k); return ketQua.get(k) ?? { muc: null, lyDo: [] }; }));
  }

  const MAU = { "nguy-hiem": "#b3261e", "dang-ngo": "#b85600", "thong-tin": "#3c4a57" };
  const NHAN = { "nguy-hiem": "Nguy hiểm", "dang-ngo": "Đáng ngờ", "thong-tin": "Lưu ý" };
  const BIEU_TUONG = { "nguy-hiem": "khien-than", "dang-ngo": "tam-giac", "thong-tin": "lien-ket" };
  const CSS_NHAN = `
    *{box-sizing:border-box}
    svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
    .n{font:13px/1.45 "NCKH Be Vietnam Pro","Be Vietnam Pro",system-ui,"Segoe UI",sans-serif;background:#fff;color:#14171c;
      border:1px solid color-mix(in srgb,var(--mau) 28%,#fff);box-shadow:0 16px 40px -14px rgba(0,0,0,.4),0 4px 10px -6px rgba(0,0,0,.2);
      padding:10px 12px;border-radius:14px;width:max-content;max-width:360px;animation:hien .14s ease-out;-webkit-font-smoothing:antialiased}
    .h{display:flex;align-items:center;gap:8px;margin-bottom:4px}
    .i{width:24px;height:24px;border-radius:8px;background:var(--mau);color:#fff;display:flex;align-items:center;justify-content:center}
    .i svg{width:15px;height:15px}
    .p{font-weight:700;font-size:11px;line-height:1;letter-spacing:.07em;text-transform:uppercase;color:var(--mau)}
    .l{color:#3a414c}
    .d{margin-top:6px;padding:6px 8px;border-radius:9px;background:#f4f5f8;font:12.5px/1.4 ui-monospace,"Cascadia Mono",Menlo,Consolas,monospace;overflow-wrap:anywhere}
    .d .mo{color:#8b919c} .d b{color:#000;font-size:13.5px} .d .k{font:600 11px/1 system-ui,sans-serif;color:#5b6472;display:block;margin-bottom:3px}
    @keyframes hien{from{opacity:0;transform:translateY(3px)}}
    @media (prefers-reduced-motion:reduce){.n{animation:none}}
  `;
  const taoEl = (tag, lop, chu) => { const e = document.createElement(tag); if (lop) e.className = lop; if (chu != null) e.textContent = chu; return e; };

  // ---- Nhãn khi di chuột ----
  let nhan = null;
  function xoaNhan() { nhan?.remove(); nhan = null; }
  function hienNhan(a, kq) {
    xoaNhan();
    if (!kq.muc && !kq.boc) return;
    const muc = kq.muc ?? "thong-tin";
    const goc = document.createElement("div");
    goc.id = "nckh-link-nhan";
    goc.style.cssText = "all:initial;position:fixed;z-index:2147483647;pointer-events:none;";
    const bong = goc.attachShadow({ mode: "closed" });
    const ui = globalThis.NCKHGiaoDien;
    ui?.napPhongChu();
    const the = taoEl("div", "n");
    the.style.setProperty("--mau", MAU[muc]);
    const dau = taoEl("div", "h");
    const i = taoEl("span", "i");
    if (ui) i.append(ui.bieuTuong(kq.muc ? BIEU_TUONG[muc] : "lien-ket"));
    dau.append(i, taoEl("span", "p", kq.muc ? NHAN[muc] : "Đích thật của liên kết"));
    the.append(dau);
    const ly = kq.td?.lyDo?.[0] ?? kq.lyDo?.[0] ?? "";
    if (ly) the.append(taoEl("div", "l", ly));
    if (kq.dich) {
      // Tên miền đích in đậm, phần đứng trước in mờ (cùng cách hiển thị với hộp cảnh báo).
      const dc = kq.td?.diaChi;
      const d = taoEl("div", "d");
      d.append(taoEl("span", "k", "Bấm vào sẽ đi tới"));
      if (dc?.mien) { if (dc.truoc) d.append(taoEl("span", "mo", dc.truoc)); d.append(taoEl("b", "", dc.mien)); }
      else d.append(taoEl("b", "", kq.mienDich ?? ""), taoEl("span", "mo", ` · ${kq.dich.slice(0, 80)}`));
      the.append(d);
    }
    bong.append(Object.assign(document.createElement("style"), { textContent: CSS_NHAN }), the);
    document.documentElement.append(goc);
    const r = a.getBoundingClientRect();
    const h = the.offsetHeight || 90;
    goc.style.left = `${Math.max(4, Math.min(r.left, innerWidth - Math.min(the.offsetWidth, 360) - 8))}px`;
    goc.style.top = `${r.bottom + 8 + h > innerHeight - 4 ? Math.max(4, r.top - 8 - h) : r.bottom + 8}px`;
    nhan = goc;
  }

  document.addEventListener("mouseover", async (e) => {
    const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!a || !canKiem(a)) return;
    const [kq] = await hoi([a]);
    if (a.matches(":hover")) hienNhan(a, kq);
  }, true);
  document.addEventListener("mouseout", (e) => { if (e.target instanceof Element && e.target.closest("a[href]")) xoaNhan(); }, true);
  document.addEventListener("scroll", xoaNhan, true);

  // ---- Đánh dấu link nguy hiểm ngay khi hiện trên màn hình (vd. thư Gmail, tin nhắn Zalo web) ----
  function danhDau(a, kq) {
    if (kq.muc !== "nguy-hiem" && kq.muc !== "dang-ngo") return;
    a.style.setProperty("outline", `2px solid ${MAU[kq.muc]}`, "important");
    a.style.setProperty("outline-offset", "2px", "important");
    a.style.setProperty("border-radius", "3px", "important");
    a.dataset.nckhMuc = kq.muc;
  }
  let hen = null;
  function quet() {
    clearTimeout(hen);
    hen = setTimeout(async () => {
      const cacA = Array.from(document.querySelectorAll("a[href]")).filter((a) => {
        if (a.dataset.nckhMuc !== undefined || !canKiem(a)) return false;
        const r = a.getBoundingClientRect();
        return r.bottom > -innerHeight && r.top < innerHeight * 2 && r.width > 0;
      }).slice(0, 150);
      if (!cacA.length) return;
      const kq = await hoi(cacA);
      cacA.forEach((a, i) => { if (a.dataset.nckhMuc === undefined) { a.dataset.nckhMuc = kq[i]?.muc ?? ""; danhDau(a, kq[i] ?? {}); } });
    }, 700);
  }
  quet();
  new MutationObserver(quet).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener("scroll", quet, { passive: true, capture: true });

  // ---- Chặn khi bấm ----
  // Hộp chặn khi bấm link nguy hiểm (giao diện chung trong giao-dien-canh-bao.js). Theo Petelka và cộng sự (2019), cảnh báo
  // hiệu quả nhất khi đặt ngay ở link, hiện đích thật đã bóc khỏi link bọc, và muốn đi tiếp phải bấm đúng tên miền đích.
  function hienChan(a, kq, thucHien) {
    const td = kq.td ?? { tieuDe: "Đừng mở liên kết này", hauQua: "", lyDo: kq.lyDo ?? [], chiTiet: [], meo: "", diaChi: { truoc: "", mien: kq.mienDich ?? a.hostname } };
    const muc = "nguy-hiem";
    const gui = (tin) => { try { chrome.runtime.sendMessage(tin); } catch { /* bỏ qua */ } };
    globalThis.NCKHGiaoDien.hopThoai({
      td, lienKet: true,
      onHanhDong: (hanhDong, ms) => {
        gui({ loai: "thong-ke", beMat: "lien-ket", muc, hanhDong, ms });
        if (hanhDong === "o-lai") { choPhep.add(khoa(a)); thucHien(); }
      }
    });
    gui({ loai: "thong-ke", beMat: "lien-ket", muc, hanhDong: "hien" });
  }
  const moLink = (a, e) => { if (e.ctrlKey || e.metaKey || e.button === 1 || a.target === "_blank") window.open(a.href, "_blank", "noopener,noreferrer"); else location.assign(a.href); };

  async function xuLyBam(e) {
    if (e.button > 1 || e.defaultPrevented && !e.isTrusted) return;
    const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!a || !canKiem(a) || choPhep.has(khoa(a))) return;
    const k = khoa(a);
    const coSan = ketQua.get(k);
    if (coSan && coSan.muc !== "nguy-hiem") return;           // đã biết là an toàn/đáng ngờ: để trình duyệt xử lý bình thường
    e.preventDefault(); e.stopImmediatePropagation();           // chưa biết hoặc nguy hiểm: giữ lại
    const [kq] = await hoi([a]);
    if (kq.muc === "nguy-hiem") hienChan(a, kq, () => moLink(a, e));
    else { choPhep.add(k); moLink(a, e); }
  }
  document.addEventListener("click", xuLyBam, true);
  document.addEventListener("auxclick", xuLyBam, true);
})();

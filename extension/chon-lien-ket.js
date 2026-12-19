// Kiểm tra địa chỉ khi bôi đen (giống nút dịch nhanh của Google Dịch): người dùng chọn một đoạn chữ có địa chỉ web,
// tên miền hoặc email (kể cả kiểu viết "vietcombank[.]vn-sc[.]top"), một nút tròn nhỏ hiện cạnh vùng chọn với màu theo
// kết quả; bấm vào nút để xem thẻ giải thích. Dùng lại bộ kiểm tra liên kết (danh sách ChongLuaDao, tên miền nhái, điểm địa chỉ).
//
// Riêng tư: chỉ đọc chữ được chọn trên trang, KHÔNG đọc chữ đang chọn trong ô nhập/ô soạn thảo (đúng nguyên tắc
// content script không bao giờ đọc giá trị người dùng nhập). Chữ chỉ được gửi cho service worker của chính tiện ích.
(() => {
  if (window.__nckhChonLienKet) return;
  window.__nckhChonLienKet = true;

  const ID = "nckh-kiem-tra-chon";
  const MAU = { "nguy-hiem": "#b3261e", "dang-ngo": "#b85600", "thong-tin": "#3c4a57", "chinh-chu": "#2e7d32", "": "#1a5fb4" };
  const NHAN = { "nguy-hiem": "Nguy hiểm", "dang-ngo": "Đáng ngờ" };
  // Dấu ✓ chỉ dành cho miền chính thức: "chưa thấy dấu hiệu" không có nghĩa là an toàn, nên dùng chữ "i".
  const KY_HIEU = { "nguy-hiem": "!", "dang-ngo": "?", "thong-tin": "i", "chinh-chu": "✓", "": "i" };

  let tat = false;
  try {
    chrome.storage.local.get("tatKiemTraChon", (d) => { tat = !!d?.tatKiemTraChon; });
    chrome.storage.onChanged.addListener((doi, vung) => { if (vung === "local" && doi.tatKiemTraChon) { tat = !!doi.tatKiemTraChon.newValue; if (tat) dong(); } });
  } catch { /* ngữ cảnh tiện ích đã mất (vd. vừa tải lại tiện ích) */ }

  const el = (tag, thuocTinh = {}, ...con) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(thuocTinh)) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of con.flat()) if (c != null && c !== false) e.append(c);
    return e;
  };

  const CSS = `
    :host{all:initial}
    *{box-sizing:border-box}
    .nut{position:absolute;display:flex;align-items:center;gap:6px;height:30px;padding:0 4px;border-radius:16px;cursor:pointer;
      background:#fff;border:2px solid var(--mau);box-shadow:0 2px 10px rgba(0,0,0,.28);font:700 13px/1 system-ui,"Segoe UI",sans-serif;
      color:var(--mau);pointer-events:auto;user-select:none;white-space:nowrap;transition:transform .12s}
    .nut:hover{transform:scale(1.06)} .nut:focus-visible{outline:3px solid #1a73e8;outline-offset:2px}
    .tron{width:20px;height:20px;border-radius:50%;background:var(--mau);color:#fff;display:flex;align-items:center;justify-content:center;font:800 13px/1 system-ui}
    .nut .nhan{padding-right:6px}
    .dang .tron{animation:quay 1s linear infinite;background:conic-gradient(var(--mau) 0 70%,#d6dde6 70%)} .dang .tron b{display:none}
    @keyframes quay{to{transform:rotate(360deg)}}
    .the{position:absolute;width:min(340px,calc(100vw - 16px));background:#fff;color:#1d1d1f;border-radius:12px;
      border-top:6px solid var(--mau);box-shadow:0 10px 32px rgba(0,0,0,.33);padding:12px 14px 10px;pointer-events:auto;
      font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
    .dau{display:flex;align-items:flex-start;gap:8px}
    h2{flex:1;margin:0;font-size:16px;line-height:1.3;color:var(--mau)}
    .x{flex:none;border:none;background:none;font:20px/1 system-ui;color:#666;cursor:pointer;padding:0 2px}
    .dc{margin:8px 0 2px;padding:6px 8px;border-radius:8px;background:#f5f6f8;font:14px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}
    .dc .mo{color:#8a8a8a} .dc b{color:#000;font-size:16px}
    .goi{margin:0 0 6px;font-size:12px;color:#666}
    ul{margin:6px 0;padding-left:18px} li{margin:2px 0}
    .that{margin:8px 0;padding:6px 8px;border-radius:8px;background:#edf7ed;font-size:13px}
    .that b{font-family:ui-monospace,Menlo,Consolas,monospace}
    .meo{margin:8px 0 4px;padding:6px 8px;background:#f1f5fb;border-radius:8px;font-size:13px;color:#1f3b57}
    .khac{margin:8px 0 0;border-top:1px solid #eee;padding-top:6px;font-size:13px}
    .khac div{display:flex;justify-content:space-between;gap:8px} .khac span:first-child{overflow-wrap:anywhere}
    .chan{margin:8px 0 0;font-size:11px;color:#888}
    @media (prefers-reduced-motion:reduce){.nut{transition:none}.dang .tron{animation:none}}
  `;

  let goc = null, bong = null, nut = null, the = null, ketQua = null, vungHienTai = null, lanHoi = 0;

  function dong() { goc?.remove(); goc = bong = nut = the = ketQua = vungHienTai = null; }

  function taoGoc() {
    dong();
    goc = document.createElement("div");
    goc.id = ID;
    // Đặt tuyệt đối theo tọa độ tài liệu để nút cuộn cùng chữ (giống Google Dịch).
    goc.style.cssText = "all:initial;position:absolute;left:0;top:0;width:0;height:0;z-index:2147483647;";
    bong = goc.attachShadow({ mode: "closed" });
    bong.append(el("style", { text: CSS }));
    document.documentElement.append(goc);
  }

  const laTrongGoc = (e) => !!goc && e.composedPath().includes(goc);

  // Vùng chọn có nằm trong ô nhập hay ô soạn thảo không (không đọc chữ ở đó).
  function trongONhap(nut_) {
    const e = nut_ instanceof Element ? nut_ : nut_?.parentElement;
    if (!e) return false;
    if (e.closest("input,textarea,select,[contenteditable=''],[contenteditable='true'],[contenteditable='plaintext-only']")) return true;
    return !!e.isContentEditable;
  }

  function layVungChon() {
    const sel = getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
    const ae = document.activeElement;
    if (ae && (ae instanceof HTMLInputElement || ae instanceof HTMLTextAreaElement || ae.isContentEditable)) return null;
    const range = sel.getRangeAt(0);
    if (trongONhap(range.commonAncestorContainer)) return null;
    const chu = sel.toString();
    if (!chu.trim() || chu.length > 1000) return null;
    const cacUrl = globalThis.NCKHLink?.diaChiTrongVungChon(chu) ?? [];
    // Vùng chọn nằm trong một liên kết: kiểm tra cả đích thật của liên kết (link bọc, chữ khác đích).
    const nutGoc = range.commonAncestorContainer;
    const a = (nutGoc instanceof Element ? nutGoc : nutGoc.parentElement)?.closest("a[href]");
    const lienKet = a && /^https?:$/.test(a.protocol) && (a.hostname !== location.hostname || /\/url$|\/l\.php$|\/redirect$|safelinks|\/safety\/go|urldefense/i.test(a.pathname + a.hostname))
      ? { href: a.href, vanBan: (a.textContent || "").trim().slice(0, 120), nen: location.href } : null;
    if (!cacUrl.length && !lienKet) return null;
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const r = rects[rects.length - 1] ?? range.getBoundingClientRect();
    if (!r || (r.width === 0 && r.height === 0)) return null;
    return { chu, cacUrl, lienKet, r, khoa: `${chu}\u0000${lienKet?.href ?? ""}` };
  }

  function hoi(vung) {
    return new Promise((xong) => {
      try {
        chrome.runtime.sendMessage({ loai: "kiem-tra-chon", cacUrl: vung.cacUrl, lienKet: vung.lienKet }, (kq) => {
          if (chrome.runtime.lastError || !Array.isArray(kq)) return xong([]);
          xong(kq);
        });
      } catch { xong([]); }
    });
  }

  function datViTriNut(r) {
    const trai = Math.min(r.right + 4, innerWidth - 40) + scrollX;
    const tren = Math.min(r.bottom + 4, innerHeight - 34) + scrollY;
    nut.style.left = `${Math.max(scrollX + 4, trai)}px`;
    nut.style.top = `${tren}px`;
  }

  function veNut(muc, dang) {
    const m = muc ?? "";
    nut.style.setProperty("--mau", MAU[m] ?? MAU[""]);
    nut.className = `nut${dang ? " dang" : ""}`;
    const nhan = NHAN[m];
    nut.replaceChildren(...[el("span", { class: "tron" }, el("b", { text: KY_HIEU[m] ?? "i" })), nhan ? el("span", { class: "nhan", text: nhan }) : null].filter(Boolean));
    const moTa = dang ? "Đang kiểm tra địa chỉ" : `Kiểm tra địa chỉ: ${nhan ?? (m === "chinh-chu" ? "địa chỉ chính thức" : m === "thong-tin" ? "lưu ý" : "chưa thấy dấu hiệu lừa đảo")}. Bấm để xem chi tiết.`;
    nut.setAttribute("aria-label", moTa);
    nut.title = moTa;
  }

  async function hienNut(vung) {
    taoGoc();
    vungHienTai = vung;
    nut = el("div", { class: "nut", role: "button", tabindex: "0" });
    bong.append(nut);
    veNut(null, true);
    datViTriNut(vung.r);
    nut.addEventListener("mousedown", (e) => { e.preventDefault(); e.stopPropagation(); }); // giữ nguyên vùng chọn khi bấm nút
    nut.addEventListener("click", (e) => { e.stopPropagation(); if (ketQua) the ? dongThe() : moThe(); });
    nut.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); nut.click(); } });
    const lan = ++lanHoi;
    const kq = await hoi(vung);
    if (lan !== lanHoi || !nut) return;
    if (!kq.length) return dong(); // không có tên miền thật nào (vd. "features.js")
    ketQua = kq;
    veNut(kq[0].muc, false);
  }

  function dongThe() { the?.remove(); the = null; }

  function tieuDe(k) {
    switch (k.muc) {
      case "nguy-hiem": return k.kieu === "email" ? "Nguy hiểm: thư từ địa chỉ này là giả mạo" : "Nguy hiểm: đừng mở địa chỉ này";
      case "dang-ngo": return k.kieu === "email" ? "Địa chỉ email này đáng ngờ" : "Địa chỉ này đáng ngờ";
      case "thong-tin": return "Lưu ý: link rút gọn";
      case "chinh-chu": return `Địa chỉ chính thức của ${k.chinhChu}`;
      default: return "Chưa thấy dấu hiệu lừa đảo";
    }
  }

  function diaChi(dc) {
    return el("div", { class: "dc" }, dc?.truoc ? el("span", { class: "mo", text: dc.truoc }) : null, el("b", { text: dc?.mien ?? "" }));
  }

  function moThe() {
    if (!ketQua?.length || !bong) return;
    dongThe();
    const k = ketQua[0];
    const td = k.td;
    const mau = MAU[k.muc ?? ""] ?? MAU[""];
    const lyDo = td?.lyDo?.length ? td.lyDo : k.lyDo;
    const goiY = k.kieu === "email" ? "Tên miền gửi thư (phần sau @). Chữ in đậm cho biết thư thật sự của ai."
      : k.kieu === "lien-ket" ? "Liên kết bạn chọn thật sự đi tới. Chữ in đậm cho biết trang thuộc về ai."
      : "Chữ in đậm là phần cho biết trang thật sự thuộc về ai.";
    let ghiChu = null;
    if (!k.muc) ghiChu = el("p", { class: "meo", text: "Tiện ích mới chỉ xem địa chỉ, chưa mở trang. Nếu địa chỉ đến từ tin nhắn hay cuộc gọi lạ, vẫn đừng nhập mật khẩu hay mã OTP." });
    else if (k.muc === "chinh-chu") ghiChu = el("p", { class: "meo", text: "Tên miền khớp danh sách địa chỉ chính thức của tiện ích. Vẫn nên tự gõ địa chỉ hoặc mở ứng dụng chính thức thay vì bấm link trong tin nhắn." });
    else if (td?.meo) ghiChu = el("p", { class: "meo", text: td.meo });
    const that = td?.chinhChu ? el("div", { class: "that" }, `Trang thật của ${td.chinhChu.ten}: `, el("b", { text: td.chinhChu.mien })) : null;
    const khac = ketQua.length > 1 ? el("div", { class: "khac" }, el("div", {}, el("span", { text: "Địa chỉ khác trong đoạn đã chọn:" })),
      ketQua.slice(1).map((x) => el("div", {}, el("span", { text: x.host }), el("b", { style: `color:${MAU[x.muc ?? ""]}`, text: NHAN[x.muc] ?? (x.muc === "chinh-chu" ? "Chính thức" : x.muc === "thong-tin" ? "Lưu ý" : "Chưa thấy dấu hiệu") })))) : null;
    the = el("div", { class: "the", role: "dialog", "aria-label": tieuDe(k), style: `--mau:${mau}` },
      el("div", { class: "dau" }, el("h2", { text: tieuDe(k) }), el("button", { class: "x", type: "button", "aria-label": "Đóng", text: "×" })),
      diaChi(k.diaChi),
      el("p", { class: "goi", text: goiY }),
      lyDo?.length && k.muc !== "chinh-chu" ? el("ul", {}, lyDo.slice(0, 3).map((t) => el("li", { text: t }))) : null,
      that, ghiChu, khac,
      el("p", { class: "chan", text: "Tiện ích chống lừa đảo NCKH · kiểm tra ngay trên máy, không gửi địa chỉ đi đâu." }));
    the.querySelector(".x").addEventListener("click", (e) => { e.stopPropagation(); dong(); });
    the.addEventListener("mousedown", (e) => e.stopPropagation());
    bong.append(the);
    // Đặt thẻ ngay dưới nút; thiếu chỗ thì lật lên trên.
    const nr = nut.getBoundingClientRect();
    const rong = Math.min(340, innerWidth - 16);
    const trai = Math.max(8, Math.min(nr.left, innerWidth - rong - 8));
    const cao = the.offsetHeight;
    const tren = nr.bottom + 6 + cao > innerHeight && nr.top - 6 - cao > 0 ? nr.top - 6 - cao : nr.bottom + 6;
    the.style.left = `${trai + scrollX}px`;
    the.style.top = `${tren + scrollY}px`;
  }

  let hen = null;
  function kiemSauKhiChon(e) {
    if (tat || (e && laTrongGoc(e))) return;
    clearTimeout(hen);
    hen = setTimeout(() => {
      const vung = layVungChon();
      if (!vung) { if (!the) dong(); return; }
      if (vungHienTai?.khoa === vung.khoa && nut) { vungHienTai.r = vung.r; datViTriNut(vung.r); return; }
      hienNut(vung);
    }, 30);
  }

  document.addEventListener("mouseup", (e) => { if (e.button === 0) kiemSauKhiChon(e); }, true);
  document.addEventListener("keyup", (e) => { if (e.shiftKey || e.key === "Shift" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a")) kiemSauKhiChon(e); }, true);
  document.addEventListener("mousedown", (e) => { if (goc && !laTrongGoc(e)) dong(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && goc) dong(); }, true);
  // Vùng chọn bị bỏ (bấm ra ngoài, gõ phím) mà thẻ chưa mở: ẩn nút.
  document.addEventListener("selectionchange", () => { if (goc && !the && getSelection()?.isCollapsed) dong(); });
  addEventListener("resize", () => { if (goc) dong(); });
})();

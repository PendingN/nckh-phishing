// Giao diện cảnh báo hiển thị NGAY TRÊN TRANG (content script, chạy trước content.js và linkguard.js).
// Mọi thành phần nằm trong Shadow DOM đóng để trang không sửa/ẩn được, và chữ luôn gán bằng textContent.
//
// Bốn kiểu, theo mức độ chắc chắn (thiết kế và cơ sở nghiên cứu: docs/thiet-ke-canh-bao.md):
// - "hop-thoai" (nguy hiểm): hộp chặn giữa màn hình, làm mờ và mất màu trang phía sau (giảm niềm tin vào giao diện
//   trang giả, Egelman 2008); nút an toàn nổi bật, lối "vẫn ở lại" giấu trong "Chi tiết" và phải gõ lại tên miền
//   (rào cản có chủ đích, Bravo-Lillo 2013; thiết kế định hướng, Felt 2015).
// - "o-nhap" (đáng ngờ, có ô nhập): thẻ cảnh báo gắn ngay cạnh ô đang nhập (Petelka 2019: đặt cảnh báo ở chỗ hành động),
//   ô bị khóa tới khi người dùng xác nhận đã kiểm tra địa chỉ.
// - "thanh-tren" (đáng ngờ, trang không có ô nhập): thẻ mảnh nổi ở đầu trang, không chặn.
// - "lien-ket" (link nguy hiểm): hộp chặn với đích thật của link; muốn mở phải bấm đúng nút mang tên miền đích.
//
// Hệ thiết kế (v0.13, dùng chung với popup, trang chặn, trang Cài đặt và nút bôi đen):
// - Màu chỉ mang nghĩa: đỏ = nguy hiểm, cam = đáng ngờ, xanh lá = địa chỉ chính thức, xanh dương = thông tin.
// - Một biểu tượng khiên cho mọi bề mặt để người dùng nhận ra cảnh báo là của tiện ích, không phải của trang.
// - Chữ Be Vietnam Pro (thiết kế cho tiếng Việt, nạp từ chính tiện ích khi cảnh báo hiện, không tải từ mạng);
//   địa chỉ dùng chữ đơn cách để phân biệt 0/o, rn/m.
(() => {
  if (globalThis.NCKHGiaoDien) return;

  const MAU = { "nguy-hiem": "#b3261e", "dang-ngo": "#b85600" };
  const NEN_NHAT = { "nguy-hiem": "#fdecea", "dang-ngo": "#fff3e0" };

  // ---- Phông chữ: nạp một lần, chỉ khi có giao diện hiện ra (trang bình thường không tốn gì) ----
  const DAI_KY_TU = {
    vietnamese: "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB",
    "latin-ext": "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    latin: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"
  };
  let huaPhongChu = null;
  function napPhongChu() {
    if (huaPhongChu) return huaPhongChu;
    // Nạp bằng dữ liệu nhị phân (không qua url()) nên không bị chính sách bảo mật nội dung của trang chặn.
    huaPhongChu = Promise.all([400, 600, 700].flatMap((w) => Object.entries(DAI_KY_TU).map(async ([bo, dai]) => {
      try {
        const r = await fetch(chrome.runtime.getURL(`fonts/be-vietnam-pro-${w}-${bo}.woff2`));
        const f = new FontFace("NCKH Be Vietnam Pro", await r.arrayBuffer(), { weight: String(w), unicodeRange: dai });
        document.fonts.add(await f.load());
      } catch { /* dùng chữ hệ thống */ }
    })));
    return huaPhongChu;
  }

  function el(tag, thuocTinh = {}, ...con) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(thuocTinh)) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of con.flat()) if (c != null && c !== false) e.append(c);
    return e;
  }

  // Biểu tượng nét (24×24, cùng phong cách Feather/Lucide, giấy phép MIT), vẽ bằng SVG tĩnh: không dùng innerHTML.
  // Popup và trang Cài đặt cũng dùng bộ này qua NCKHGiaoDien.bieuTuong.
  const HINH = {
    "khien": ["M12 2.8 4.5 5.6v5.9c0 4.7 3.2 8.6 7.5 9.9 4.3-1.3 7.5-5.2 7.5-9.9V5.6z"],
    "khien-than": ["M12 2.8 4.5 5.6v5.9c0 4.7 3.2 8.6 7.5 9.9 4.3-1.3 7.5-5.2 7.5-9.9V5.6z", "M12 8v4.6", "M12 16.2h.01"],
    "khien-dung": ["M12 2.8 4.5 5.6v5.9c0 4.7 3.2 8.6 7.5 9.9 4.3-1.3 7.5-5.2 7.5-9.9V5.6z", "m8.6 12.1 2.3 2.3 4.6-4.8"],
    "tam-giac": ["M10.3 4 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4a2 2 0 0 0-3.4 0z", "M12 9.2v4.3", "M12 17h.01"],
    "thong-tin": ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 11v5", "M12 7.8h.01"],
    "bong-den": ["M9.5 18h5", "M10.5 21h3", "M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"],
    "mui-ten": ["M5 12h14", "m13 6 6 6-6 6"],
    "quay-lai": ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 0 11H11"],
    "dung": ["M20 6 9 17l-5-5"],
    "sai": ["M18 6 6 18", "M6 6l12 12"],
    "khoa": ["M7 11V8a5 5 0 0 1 10 0v3", "M5.5 11h13v9.5h-13z"],
    "banh-rang": ["M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"],
    "lien-ket": ["M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1", "M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"]
  };
  function bieuTuong(ten, lop = "") {
    const NS = "http://www.w3.org/2000/svg";
    const s = document.createElementNS(NS, "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.setAttribute("focusable", "false");
    if (lop) s.setAttribute("class", lop);
    for (const d of HINH[ten] ?? []) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }
    return s;
  }

  // Địa chỉ với tên miền đăng ký in đậm, phần đứng trước in mờ (tô đậm tên miền, Lin 2011).
  function diaChi(dc, lop = "") {
    return el("span", { class: `dc ${lop}` }, dc?.truoc ? el("span", { class: "mo", text: dc.truoc }) : null, el("b", { text: dc?.mien ?? "" }));
  }

  // Dòng ký tên ở cuối mọi cảnh báo: người dùng biết cảnh báo đến từ tiện ích, không phải từ trang.
  function kyTen(chu) {
    return el("p", { class: "nguon" }, bieuTuong("khien", "nho-khien"), el("span", { text: chu }));
  }

  const CSS = `
    :host{all:initial}
    *{box-sizing:border-box}
    svg{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
    .hop,.the,.thanh{
      --chu:"NCKH Be Vietnam Pro","Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
      --don:ui-monospace,"Cascadia Mono","SF Mono",Menlo,Consolas,monospace;
      --muc:#14171c;--phu:#5b6472;--vien:#e7e9ee;--nen2:#f6f7f9;--xanh:#2e7d32;--xanh-nhat:#e8f4ea;
      font:16px/1.55 var(--chu);color:var(--muc);background:#fff;--mau:#b3261e;--nhat:#fdecea;
      -webkit-font-smoothing:antialiased}
    .nen{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;
      background:rgba(18,18,22,.58);-webkit-backdrop-filter:blur(8px) grayscale(1);backdrop-filter:blur(8px) grayscale(1);
      animation:hien .18s ease-out}
    .hop{position:relative;width:min(520px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:22px;padding:0 0 14px;
      box-shadow:0 1px 0 rgba(255,255,255,.6) inset,0 30px 80px -20px rgba(0,0,0,.55),0 10px 24px -12px rgba(0,0,0,.35);
      animation:noi .22s cubic-bezier(.2,.9,.3,1.2)}
    .dau{position:relative;padding:20px 24px 14px;background:linear-gradient(180deg,var(--nhat),#fff);border-radius:22px 22px 0 0}
    .dau .hang{display:flex;align-items:center;gap:10px;margin-bottom:10px}
    .bt{width:44px;height:44px;border-radius:14px;background:var(--mau);color:#fff;display:flex;align-items:center;justify-content:center;
      box-shadow:0 6px 16px -6px var(--mau)}
    .bt svg{width:26px;height:26px}
    .nhan{display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:999px;background:#fff;color:var(--mau);
      border:1px solid color-mix(in srgb,var(--mau) 35%,transparent);font:700 12px/1 var(--chu);letter-spacing:.08em;text-transform:uppercase}
    h2{margin:0;font:700 22px/1.3 var(--chu);letter-spacing:-.01em;color:var(--muc);text-wrap:balance}
    .hq{margin:6px 0 0;font-size:15.5px;color:#3a414c}
    .than{padding:2px 24px 0}
    .ss{border:1px solid var(--vien);border-radius:14px;overflow:hidden;margin:12px 0}
    .ss .d{display:grid;grid-template-columns:30px 1fr;gap:12px;align-items:center;padding:11px 14px}
    .ss .d+.d{border-top:1px solid var(--vien)}
    .ss .sai{background:color-mix(in srgb,var(--nhat) 70%,#fff)} .ss .dung{background:var(--xanh-nhat)}
    .ss .n{display:block;font-size:12.5px;color:var(--phu);margin-bottom:1px}
    .kq{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff}
    .kq svg{width:16px;height:16px;stroke-width:3}
    .sai .kq{background:var(--mau)} .dung .kq{background:var(--xanh)}
    .dc{font:15px/1.4 var(--don);overflow-wrap:anywhere}
    .dc .mo{color:#8b919c} .dc b{color:#000;font-size:17px;font-weight:700}
    .dc.to b{font-size:19px}
    ul.ly{margin:4px 0 4px;padding:0;list-style:none} ul.ly li{position:relative;margin:6px 0;padding-left:20px;font-size:15px}
    ul.ly li::before{content:"";position:absolute;left:4px;top:.62em;width:7px;height:7px;border-radius:50%;background:var(--mau)}
    .nut{display:grid;grid-template-columns:1fr;gap:8px;margin:14px 0 10px}
    button{font:600 15px/1.2 var(--chu);padding:12px 18px;border-radius:12px;cursor:pointer;border:1px solid transparent;
      display:inline-flex;align-items:center;justify-content:center;gap:8px;transition:transform .08s,box-shadow .15s,background .15s}
    button:active:not(:disabled){transform:translateY(1px)}
    button:focus-visible{outline:3px solid #1a73e8;outline-offset:2px}
    button svg{width:18px;height:18px}
    .chinh{background:var(--mau);color:#fff;min-height:48px;box-shadow:0 8px 20px -10px var(--mau)}
    .chinh:hover{background:color-mix(in srgb,var(--mau) 88%,#000)}
    .phu{background:#fff;color:var(--muc);border-color:#cfd3da;min-height:48px}
    .phu:hover{background:var(--nen2)}
    .meo{display:flex;gap:10px;margin:6px 0 4px;padding:11px 13px;background:#f1f5fb;border-radius:12px;font-size:14px;line-height:1.5;color:#1f3b57}
    .meo svg{width:20px;height:20px;color:#1a5fb4;margin-top:1px}
    details{margin-top:8px;font-size:14px;color:#333;border-top:1px solid var(--vien);padding-top:6px}
    summary{cursor:pointer;color:var(--phu);padding:6px 0;list-style:none;display:flex;align-items:center;gap:6px;font-weight:500}
    summary::-webkit-details-marker{display:none}
    summary::before{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);transition:transform .15s;margin:0 4px 0 2px}
    details[open] summary::before{transform:rotate(45deg)}
    details ul{font-size:13px;color:var(--phu);padding-left:20px;margin:4px 0 10px}
    details p{margin:8px 0}
    .go{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0}
    input{font:15px var(--don);padding:10px 12px;border:1px solid #b9bec7;border-radius:10px;min-width:200px;flex:1;color:var(--muc);background:#fff}
    input:focus{outline:3px solid rgba(26,115,232,.35);border-color:#1a73e8}
    .nho{font:500 13px/1.3 var(--chu);padding:9px 12px;background:#fff;color:#3a414c;border-color:#c4c9d1;border-radius:10px}
    .nho:disabled{opacity:.45;cursor:not-allowed}
    .nguon{display:flex;align-items:center;gap:6px;margin:12px 0 0;font-size:12px;color:#8b919c}
    .nho-khien{width:14px;height:14px;color:#8b919c}
    /* trang chặn (canh-bao.html): nền do trang tự vẽ, không làm mờ */
    .nen.tren-trang-chan{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none;padding-top:72px;align-items:flex-start;overflow:auto}
    .tren-trang-chan .hop{max-height:none;overflow:visible;margin-bottom:24px}
    /* thẻ cạnh ô nhập (đáng ngờ) */
    .the{position:fixed;width:min(390px,calc(100vw - 16px));border-radius:18px;padding:16px 18px 10px;border:1px solid color-mix(in srgb,var(--mau) 30%,#fff);
      box-shadow:0 24px 60px -18px rgba(0,0,0,.45),0 6px 16px -8px rgba(0,0,0,.25);pointer-events:auto;animation:noi .2s cubic-bezier(.2,.9,.3,1.2)}
    .the::before{content:"";position:absolute;left:0;top:14px;bottom:14px;width:4px;border-radius:0 4px 4px 0;background:var(--mau)}
    .the .hang{display:flex;align-items:center;gap:8px;margin-bottom:6px}
    .the .bt{width:30px;height:30px;border-radius:10px} .the .bt svg{width:18px;height:18px}
    .the h2{font-size:17px;line-height:1.35;text-wrap:pretty}
    .the .dc{display:block;margin:10px 0 8px;padding:9px 12px;border-radius:12px;background:var(--nen2);border:1px solid var(--vien)}
    .the .mui{position:absolute;left:24px;width:14px;height:14px;background:#fff;transform:rotate(45deg);border:1px solid color-mix(in srgb,var(--mau) 30%,#fff)}
    .the .mui.tren{top:-8px;border-right:none;border-bottom:none} .the .mui.duoi{bottom:-8px;border-left:none;border-top:none}
    .the .ch{margin:6px 0;font-size:14.5px;color:#3a414c}
    .the .ch b{font-family:var(--don);color:var(--xanh)}
    .the .nut{margin:12px 0 4px;gap:6px}
    .the button{min-height:42px;padding:10px 14px;font-size:14.5px}
    .the details{margin-top:6px}
    /* thẻ nổi đầu trang (đáng ngờ, không có ô nhập) */
    .thanh{position:fixed;top:12px;left:50%;transform:translateX(-50%);width:min(860px,calc(100vw - 24px));display:flex;flex-wrap:wrap;gap:10px 14px;
      align-items:center;padding:12px 14px 12px 16px;border-radius:16px;border:1px solid color-mix(in srgb,var(--mau) 28%,#fff);
      background:#fff;box-shadow:0 18px 44px -16px rgba(0,0,0,.4),0 4px 12px -6px rgba(0,0,0,.2);pointer-events:auto;animation:truot .25s ease-out}
    .thanh .bt{width:36px;height:36px;border-radius:12px} .thanh .bt svg{width:20px;height:20px}
    .thanh .nd{flex:1 1 320px;font-size:14.5px;line-height:1.45;color:#3a414c}
    .thanh b.td{display:block;color:var(--muc);font-size:15.5px;font-weight:700}
    .thanh .dc{background:var(--nen2);padding:1px 6px;border-radius:6px} .thanh .dc b{font-size:15px}
    .thanh .cac-nut{display:flex;gap:8px}
    .thanh button{padding:9px 14px;min-height:40px;font-size:14px}
    /* biến thể hình thức (cảnh báo đa hình, Anderson/Vance 2015-2018): đổi phần đầu, biểu tượng, hiệu ứng; giữ màu theo mức và vị trí nút */
    .bt1 .dau{background:var(--mau);color:#fff}
    .bt1 h2,.bt1 .hq{color:#fff} .bt1 .hq{opacity:.92}
    .bt1 .bt{background:#fff;color:var(--mau);box-shadow:none} .bt1 .nhan{background:rgba(255,255,255,.16);color:#fff;border-color:rgba(255,255,255,.4)}
    .bt2 .dau{background:#17191e;color:#fff;border-bottom:4px solid var(--mau)}
    .bt2 h2,.bt2 .hq{color:#fff} .bt2 .hq{opacity:.85}
    .bt2 .nhan{background:var(--mau);color:#fff;border-color:var(--mau)}
    .bt2 .bt{animation:nhip 1.2s ease-in-out 3}
    .rung{animation:rung .45s ease-in-out 1}
    @keyframes rung{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
    .thanh.rung{animation:rung-giua .45s ease-in-out 1}
    @keyframes rung-giua{0%,100%{transform:translateX(-50%)}25%{transform:translateX(calc(-50% - 8px))}50%{transform:translateX(calc(-50% + 8px))}75%{transform:translateX(calc(-50% - 4px))}}
    @keyframes nhip{50%{transform:scale(1.15)}}
    @keyframes hien{from{opacity:0}}
    @keyframes noi{from{opacity:0;transform:translateY(8px) scale(.98)}}
    @keyframes truot{from{opacity:0;transform:translate(-50%,-10px)}}
    @media (prefers-reduced-motion:reduce){.rung,.thanh.rung,.bt2 .bt,.nen,.hop,.the,.thanh{animation:none}}
  `;

  function taoGoc(id) {
    document.getElementById(id)?.remove();
    const goc = document.createElement("div");
    goc.id = id;
    goc.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
    const bong = goc.attachShadow({ mode: "closed" });
    bong.append(el("style", { text: CSS }));
    napPhongChu();
    return { goc, bong };
  }

  function danhSach(cac, lop) { return cac?.length ? el("ul", { class: lop }, cac.map((t) => el("li", { text: t }))) : null; }

  // Phần "Chi tiết": lý do kỹ thuật + lối vượt có rào cản (gõ lại tên miền).
  function phanChiTiet(td, { mienGo, nhanVuot, coTinTuong, onVuot, onTinTuong }) {
    const o = el("input", { type: "text", autocomplete: "off", spellcheck: "false", "aria-label": "Gõ lại tên miền để tiếp tục", placeholder: mienGo });
    const vuot = el("button", { class: "nho", type: "button", "data-hd": "o-lai", disabled: true, text: nhanVuot });
    const tin = coTinTuong ? el("button", { class: "nho", type: "button", "data-hd": "tin-tuong", disabled: true, text: "Đây là trang thật, luôn tin tưởng" }) : null;
    const kiem = () => { const ok = globalThis.NCKHGiaoDien.khopTenMien(o.value, mienGo); vuot.disabled = !ok; if (tin) tin.disabled = !ok; };
    o.addEventListener("input", kiem);
    o.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter" && !vuot.disabled) vuot.click(); });
    vuot.addEventListener("click", () => onVuot?.());
    tin?.addEventListener("click", () => onTinTuong?.());
    const chiTiet = el("details", {},
      el("summary", { text: "Chi tiết kỹ thuật và lựa chọn khác" }),
      danhSach(td.chiTiet),
      el("p", {}, "Chỉ tiếp tục nếu bạn chắc chắn đây là trang thật. Gõ lại tên miền ", el("b", { text: mienGo }), " để mở khóa:"),
      el("div", { class: "go" }, o),
      el("div", { class: "go" }, vuot, tin));
    return chiTiet;
  }

  function khoiSoSanh(td, nhanDangO = "Bạn đang ở") {
    const ss = el("div", { class: "ss" },
      el("div", { class: "d sai" }, el("span", { class: "kq", "aria-label": "không đúng" }, bieuTuong("sai")),
        el("div", {}, el("span", { class: "n", text: nhanDangO }), diaChi(td.diaChi))));
    if (td.chinhChu) {
      ss.append(el("div", { class: "d dung" }, el("span", { class: "kq", "aria-label": "chính thức" }, bieuTuong("dung")),
        el("div", {}, el("span", { class: "n", text: `${td.chinhChu.ten} thật` }), diaChi({ truoc: "", mien: td.chinhChu.mien }))));
    }
    return ss;
  }

  // Bẫy phím Tab trong hộp thoại để người dùng bàn phím không lọt ra trang phía sau.
  function bayTab(bong, hop) {
    hop.addEventListener("keydown", (e) => {
      if (e.key !== "Tab") return;
      const ds = [...hop.querySelectorAll("button:not([disabled]),input,summary")].filter((x) => x.offsetParent !== null);
      if (!ds.length) return;
      const dau = ds[0], cuoi = ds[ds.length - 1];
      if (e.shiftKey && bong.activeElement === dau) { e.preventDefault(); cuoi.focus(); }
      else if (!e.shiftKey && bong.activeElement === cuoi) { e.preventDefault(); dau.focus(); }
    });
  }

  function nutVoiBieuTuong(thuocTinh, chu, ten) {
    return el("button", thuocTinh, el("span", { text: chu }), ten ? bieuTuong(ten) : null);
  }

  // ---- Hộp thoại nguy hiểm (trên trang) và hộp chặn link ----
  function hopThoai({ td, bienThe = 0, mienGo, lienKet = false, nhanDiaChi = null, nhanVuot = "Vẫn ở lại trang này", trangChan = false, onHanhDong }) {
    const { goc, bong } = taoGoc(lienKet ? "nckh-link-chan" : "nckh-phishing-canh-bao");
    goc.style.pointerEvents = "auto";
    const nen = el("div", { class: trangChan ? "nen tren-trang-chan" : "nen", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "t", "aria-describedby": "hq" });
    const hop = el("div", { class: "hop" });
    hop.style.setProperty("--mau", MAU["nguy-hiem"]); hop.style.setProperty("--nhat", NEN_NHAT["nguy-hiem"]);
    const vo = el("div", { class: `bt${bienThe % 3}` }, nen);
    const batDau = performance.now();
    const bao = (hd) => onHanhDong?.(hd, Math.round(performance.now() - batDau));

    hop.append(el("div", { class: "dau" },
      el("div", { class: "hang" }, el("div", { class: "bt" }, bieuTuong(lienKet ? "lien-ket" : "khien-than")), el("span", { class: "nhan", text: "Nguy hiểm" })),
      el("h2", { id: "t", text: td.tieuDe }),
      td.hauQua ? el("p", { class: "hq", id: "hq", text: td.hauQua }) : null));
    const than = el("div", { class: "than" });
    than.append(khoiSoSanh(td, nhanDiaChi ?? (lienKet ? "Link thật đi tới" : "Bạn đang ở")));
    than.append(danhSach(td.lyDo, "ly"));

    const nut = el("div", { class: "nut" });
    let nutDau;
    if (lienKet) {
      nutDau = nutVoiBieuTuong({ class: "chinh", type: "button", "data-hd": "roi-di" }, "Không mở liên kết", null);
      nutDau.addEventListener("click", () => { bao("roi-di"); goc.remove(); });
      const van = el("button", { class: "phu", type: "button", "data-hd": "o-lai", text: `Vẫn mở ${td.diaChi.mien}` });
      van.addEventListener("click", () => { bao("o-lai"); goc.remove(); });
      nut.append(nutDau, van);
    } else if (td.chinhChu) {
      nutDau = nutVoiBieuTuong({ class: "chinh", type: "button", "data-hd": "trang-chinh-thuc" }, `Đến trang ${td.chinhChu.ten} chính thức`, "mui-ten");
      nutDau.addEventListener("click", () => bao("trang-chinh-thuc"));
      const roi = el("button", { class: "phu", type: "button", "data-hd": "roi-di", text: "Rời khỏi trang này" });
      roi.addEventListener("click", () => bao("roi-di"));
      nut.append(nutDau, roi);
    } else {
      nutDau = nutVoiBieuTuong({ class: "chinh", type: "button", "data-hd": "roi-di" }, "Rời khỏi trang này", "quay-lai");
      nutDau.addEventListener("click", () => bao("roi-di"));
      nut.append(nutDau);
    }
    than.append(nut);
    if (td.meo) than.append(el("p", { class: "meo" }, bieuTuong("bong-den"), el("span", {}, el("b", { text: "Mẹo: " }), td.meo)));
    if (!lienKet) {
      than.append(phanChiTiet(td, {
        mienGo, nhanVuot, coTinTuong: true,
        onVuot: () => { bao("o-lai"); goc.remove(); },
        onTinTuong: () => { bao("tin-tuong"); goc.remove(); }
      }));
    } else if (td.chiTiet?.length) {
      than.append(el("details", {}, el("summary", { text: "Chi tiết kỹ thuật" }), danhSach(td.chiTiet)));
    }
    than.append(kyTen("Cảnh báo của tiện ích NCKH Phishing. Trang được phân tích ngay trên máy bạn, không gửi đi đâu."));
    hop.append(than);
    nen.append(hop);
    bong.append(vo);
    bayTab(bong, hop);
    // Chặn phím tắt của trang phía sau khi hộp đang mở (vd. trang tự bắt Enter để gửi form).
    nen.addEventListener("keydown", (e) => e.stopPropagation());
    document.documentElement.append(goc);
    nutDau.focus();
    if (bienThe % 3 !== 0) { hop.classList.add("rung"); setTimeout(() => hop.classList.remove("rung"), 500); }
    return { goc, rung: () => { hop.classList.remove("rung"); void hop.offsetWidth; hop.classList.add("rung"); nutDau.focus(); }, dong: () => goc.remove() };
  }

  // ---- Thẻ cảnh báo cạnh ô nhập (đáng ngờ) ----
  function theONhap({ td, neo, mienGo, onHanhDong }) {
    const { goc, bong } = taoGoc("nckh-phishing-canh-bao");
    const the = el("div", { class: "the", role: "alertdialog", "aria-modal": "false", "aria-labelledby": "t", "aria-describedby": "ch" });
    the.style.setProperty("--mau", MAU["dang-ngo"]); the.style.setProperty("--nhat", NEN_NHAT["dang-ngo"]);
    const batDau = performance.now();
    const bao = (hd) => onHanhDong?.(hd, Math.round(performance.now() - batDau));
    const mui = el("div", { class: "mui tren" });
    the.append(mui,
      el("div", { class: "hang" }, el("div", { class: "bt" }, bieuTuong("tam-giac")), el("span", { class: "nhan", text: "Đáng ngờ" })),
      el("h2", { id: "t", text: td.tieuDe }));
    the.append(diaChi(td.diaChi, "to"));
    the.append(el("p", { class: "ch", id: "ch", text: td.cauHoi }));
    the.append(danhSach(td.lyDo, "ly"));
    if (td.chinhChu) the.append(el("p", { class: "ch" }, `Trang ${td.chinhChu.ten} thật ở `, el("b", { text: td.chinhChu.mien }), "."));
    const roi = nutVoiBieuTuong({ class: "chinh", type: "button", "data-hd": td.chinhChu ? "trang-chinh-thuc" : "roi-di" },
      td.chinhChu ? `Đến trang ${td.chinhChu.ten} chính thức` : "Rời khỏi trang", td.chinhChu ? "mui-ten" : null);
    roi.addEventListener("click", () => bao(td.chinhChu ? "trang-chinh-thuc" : "roi-di"));
    const tiep = el("button", { class: "phu", type: "button", "data-hd": "tiep-tuc", text: "Đúng trang tôi cần, tiếp tục" });
    tiep.addEventListener("click", () => { bao("tiep-tuc"); goc.remove(); });
    the.append(el("div", { class: "nut" }, roi, tiep));
    the.append(el("details", {}, el("summary", { text: "Chi tiết kỹ thuật" }), danhSach(td.chiTiet),
      (() => { const b = el("button", { class: "nho", type: "button", "data-hd": "tin-tuong", text: `Luôn tin tưởng ${mienGo}` }); b.addEventListener("click", () => { bao("tin-tuong"); goc.remove(); }); return b; })()));
    bong.append(the);
    document.documentElement.append(goc);

    function datViTri() {
      if (!goc.isConnected) return;
      const r = neo && neo.isConnected ? neo.getBoundingClientRect() : null;
      const w = the.offsetWidth, h = the.offsetHeight;
      if (!r || (r.width === 0 && r.height === 0)) {
        Object.assign(the.style, { left: `${Math.max(8, (innerWidth - w) / 2)}px`, top: "12px" }); mui.style.display = "none"; return;
      }
      const duoi = r.bottom + 12 + h <= innerHeight || r.top - 12 - h < 0;
      const left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
      the.style.left = `${left}px`;
      the.style.top = `${duoi ? Math.min(r.bottom + 12, innerHeight - h - 4) : r.top - 12 - h}px`;
      mui.className = `mui ${duoi ? "tren" : "duoi"}`;
      mui.style.display = ""; mui.style.left = `${Math.min(Math.max(14, r.left - left + 16), w - 30)}px`;
    }
    datViTri();
    napPhongChu().then(datViTri); // chiều cao thẻ đổi nhẹ khi phông chữ nạp xong
    const capNhat = () => { if (!goc.isConnected) { removeEventListener("scroll", capNhat, true); removeEventListener("resize", capNhat); return; } datViTri(); };
    addEventListener("scroll", capNhat, { capture: true, passive: true });
    addEventListener("resize", capNhat);
    return { goc, rung: () => { the.classList.remove("rung"); void the.offsetWidth; the.classList.add("rung"); }, dong: () => goc.remove() };
  }

  // ---- Thẻ nổi đầu trang (đáng ngờ, trang không có ô nhập) ----
  function thanhTren({ td, onHanhDong }) {
    const { goc, bong } = taoGoc("nckh-phishing-canh-bao");
    const thanh = el("div", { class: "thanh", role: "alert" });
    thanh.style.setProperty("--mau", MAU["dang-ngo"]); thanh.style.setProperty("--nhat", NEN_NHAT["dang-ngo"]);
    const batDau = performance.now();
    const bao = (hd) => onHanhDong?.(hd, Math.round(performance.now() - batDau));
    thanh.append(el("div", { class: "bt" }, bieuTuong("tam-giac")));
    thanh.append(el("div", { class: "nd" }, el("b", { class: "td", text: td.tieuDe }), td.lyDo[0] ?? "", " Địa chỉ thật: ", diaChi(td.diaChi)));
    const roi = el("button", { class: "chinh", type: "button", "data-hd": "roi-di", text: "Rời khỏi trang" });
    roi.addEventListener("click", () => bao("roi-di"));
    const dong = el("button", { class: "phu", type: "button", "data-hd": "bo-qua", text: "Đã hiểu" });
    dong.addEventListener("click", () => { bao("bo-qua"); goc.remove(); });
    thanh.append(el("div", { class: "cac-nut" }, roi, dong));
    bong.append(thanh);
    document.documentElement.append(goc);
    return { goc, rung: () => { thanh.classList.remove("rung"); void thanh.offsetWidth; thanh.classList.add("rung"); }, dong: () => goc.remove() };
  }

  function khopTenMien(nhap, mien) {
    const chuan = (s) => String(s ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").replace(/\.$/, "");
    return !!mien && chuan(nhap) === chuan(mien);
  }

  globalThis.NCKHGiaoDien = { hopThoai, theONhap, thanhTren, khopTenMien, napPhongChu, bieuTuong };
})();

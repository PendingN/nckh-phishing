// Giao diện cảnh báo hiển thị NGAY TRÊN TRANG (content script, chạy trước content.js và linkguard.js).
// Mọi thành phần nằm trong Shadow DOM đóng để trang không sửa/ẩn được, và chữ luôn gán bằng textContent.
//
// Bốn kiểu, theo mức độ chắc chắn (thiết kế và cơ sở nghiên cứu: docs/thiet-ke-canh-bao.md):
// - "hop-thoai" (nguy hiểm): hộp chặn giữa màn hình, làm mờ và mất màu trang phía sau (giảm niềm tin vào giao diện
//   trang giả, Egelman 2008); nút an toàn nổi bật, lối "vẫn ở lại" giấu trong "Chi tiết" và phải gõ lại tên miền
//   (rào cản có chủ đích, Bravo-Lillo 2013; thiết kế định hướng, Felt 2015).
// - "o-nhap" (đáng ngờ, có ô nhập): thẻ cảnh báo gắn ngay cạnh ô đang nhập (Petelka 2019: đặt cảnh báo ở chỗ hành động),
//   ô bị khóa tới khi người dùng xác nhận đã kiểm tra địa chỉ.
// - "thanh-tren" (đáng ngờ, trang không có ô nhập): thanh mảnh ở đầu trang, không chặn.
// - "lien-ket" (link nguy hiểm): hộp chặn với đích thật của link; muốn mở phải bấm đúng nút mang tên miền đích.
(() => {
  if (globalThis.NCKHGiaoDien) return;

  const MAU = { "nguy-hiem": "#b3261e", "dang-ngo": "#b85600" };
  const NEN_NHAT = { "nguy-hiem": "#fdecea", "dang-ngo": "#fff3e0" };

  function el(tag, thuocTinh = {}, ...con) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(thuocTinh)) {
      if (v == null || v === false) continue;
      if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v);
    }
    for (const c of con.flat()) if (c != null && c !== false) e.append(c);
    return e;
  }

  // Địa chỉ với tên miền đăng ký in đậm, phần đứng trước in mờ (tô đậm tên miền, Lin 2011).
  function diaChi(dc, lop = "") {
    return el("span", { class: `dc ${lop}` }, dc?.truoc ? el("span", { class: "mo", text: dc.truoc }) : null, el("b", { text: dc?.mien ?? "" }));
  }

  const CSS = `
    :host{all:initial}
    *{box-sizing:border-box}
    .hop,.the,.thanh{font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1d1d1f;background:#fff;
      --mau:#b3261e;--nhat:#fdecea}
    .nen{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:16px;
      background:rgba(20,20,20,.55);-webkit-backdrop-filter:blur(7px) grayscale(1);backdrop-filter:blur(7px) grayscale(1)}
    .hop{width:min(540px,100%);max-height:calc(100vh - 32px);overflow:auto;border-radius:14px;padding:22px 24px 16px;
      box-shadow:0 18px 50px rgba(0,0,0,.45);border-top:8px solid var(--mau)}
    .dau{display:flex;gap:12px;align-items:flex-start}
    .bt{flex:none;width:40px;height:40px;border-radius:50%;background:var(--mau);color:#fff;display:flex;align-items:center;
      justify-content:center;font:700 24px/1 system-ui}
    h2{margin:2px 0 4px;font-size:21px;line-height:1.3;color:var(--mau)}
    .hq{margin:0 0 12px;font-size:16px}
    .ss{border:1px solid #e0e0e0;border-radius:10px;overflow:hidden;margin:10px 0}
    .ss .d{display:grid;grid-template-columns:118px 1fr 26px;gap:8px;align-items:center;padding:8px 12px}
    .ss .d+.d{border-top:1px solid #eee}
    .ss .sai{background:var(--nhat)} .ss .dung{background:#edf7ed}
    .ss .n{font-size:13px;color:#555}
    .dc{font:15px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;overflow-wrap:anywhere}
    .dc .mo{color:#8a8a8a} .dc b{color:#000;font-size:17px}
    .dc.to b{font-size:19px}
    .kq{font:700 18px/1 system-ui;text-align:center} .sai .kq{color:var(--mau)} .dung .kq{color:#2e7d32}
    ul{margin:8px 0 12px;padding-left:20px} li{margin:2px 0}
    .nut{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 8px}
    button{font:600 15px/1.2 system-ui,sans-serif;padding:11px 16px;border-radius:8px;cursor:pointer;border:1px solid var(--mau)}
    button:focus-visible{outline:3px solid #1a73e8;outline-offset:2px}
    .chinh{background:var(--mau);color:#fff;flex:1 1 auto;min-height:44px}
    .phu{background:#fff;color:var(--mau);min-height:44px}
    .meo{margin:10px 0 6px;padding:8px 10px;background:#f1f5fb;border-radius:8px;font-size:14px;color:#1f3b57}
    details{margin-top:8px;font-size:14px;color:#333} summary{cursor:pointer;color:#555;padding:4px 0}
    details ul{font-size:13px;color:#555}
    .go{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0}
    input{font:15px ui-monospace,monospace;padding:8px;border:1px solid #999;border-radius:6px;min-width:200px;flex:1}
    .nho{font:13px/1.3 system-ui;padding:8px 10px;background:#fff;color:#444;border-color:#999}
    .nho:disabled{opacity:.45;cursor:not-allowed}
    .nguon{margin:10px 0 0;font-size:12px;color:#777}
    /* thẻ cạnh ô nhập (đáng ngờ) */
    .the{position:fixed;width:min(380px,calc(100vw - 16px));border-radius:12px;padding:14px 16px 10px;border:2px solid var(--mau);
      box-shadow:0 10px 30px rgba(0,0,0,.35);pointer-events:auto}
    .the h2{font-size:17px}
    .the .mui{position:absolute;left:24px;width:14px;height:14px;background:#fff;transform:rotate(45deg);border:2px solid var(--mau)}
    .the .mui.tren{top:-9px;border-right:none;border-bottom:none} .the .mui.duoi{bottom:-9px;border-left:none;border-top:none}
    .the .ch{margin:6px 0;font-size:15px}
    /* thanh đầu trang (đáng ngờ, không có ô nhập) */
    .thanh{position:fixed;top:0;left:0;right:0;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:10px 16px;
      border-bottom:4px solid var(--mau);background:var(--nhat);box-shadow:0 4px 16px rgba(0,0,0,.25);pointer-events:auto}
    .thanh .nd{flex:1 1 320px} .thanh b.td{color:var(--mau)} .thanh button{padding:8px 12px;min-height:38px}
    /* biến thể hình thức (cảnh báo đa hình, Anderson/Vance 2015-2018): đổi khung, biểu tượng, hiệu ứng; giữ màu theo mức và vị trí nút */
    .bt1 .hop{border-top:none}
    .bt1 .dau{background:var(--mau);margin:-22px -24px 14px;padding:16px 24px;border-radius:14px 14px 0 0}
    .bt1 h2{color:#fff} .bt1 .bt{background:#fff;color:var(--mau)}
    .bt2 .hop{border:3px dashed var(--mau);border-top-width:8px;border-top-style:solid}
    .bt2 .bt{animation:nhip 1.2s ease-in-out 3}
    .rung{animation:rung .45s ease-in-out 1}
    @keyframes rung{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
    @keyframes nhip{50%{transform:scale(1.18)}}
    @media (prefers-reduced-motion:reduce){.rung,.bt2 .bt{animation:none}}
  `;

  function taoGoc(id) {
    document.getElementById(id)?.remove();
    const goc = document.createElement("div");
    goc.id = id;
    goc.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
    const bong = goc.attachShadow({ mode: "closed" });
    bong.append(el("style", { text: CSS }));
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
      el("div", { class: "d sai" }, el("span", { class: "n", text: nhanDangO }), diaChi(td.diaChi), el("span", { class: "kq", text: "✗", "aria-label": "không đúng" })));
    if (td.chinhChu) {
      ss.append(el("div", { class: "d dung" }, el("span", { class: "n", text: `${td.chinhChu.ten} thật` }), diaChi({ truoc: "", mien: td.chinhChu.mien }), el("span", { class: "kq", text: "✓", "aria-label": "chính thức" })));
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

  // ---- Hộp thoại nguy hiểm (trên trang) và hộp chặn link ----
  function hopThoai({ td, bienThe = 0, mienGo, lienKet = false, nhanDiaChi = null, nhanVuot = "Vẫn ở lại trang này", onHanhDong }) {
    const { goc, bong } = taoGoc(lienKet ? "nckh-link-chan" : "nckh-phishing-canh-bao");
    goc.style.pointerEvents = "auto";
    const nen = el("div", { class: "nen", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "t", "aria-describedby": "hq" });
    const hop = el("div", { class: "hop" });
    hop.style.setProperty("--mau", MAU["nguy-hiem"]); hop.style.setProperty("--nhat", NEN_NHAT["nguy-hiem"]);
    const vo = el("div", { class: `bt${bienThe % 3}` }, nen);
    const batDau = performance.now();
    const bao = (hd) => onHanhDong?.(hd, Math.round(performance.now() - batDau));

    hop.append(el("div", { class: "dau" }, el("div", { class: "bt", "aria-hidden": "true", text: "!" }), el("h2", { id: "t", text: td.tieuDe })));
    hop.append(el("p", { class: "hq", id: "hq", text: td.hauQua }));
    hop.append(khoiSoSanh(td, nhanDiaChi ?? (lienKet ? "Link thật đi tới" : "Bạn đang ở")));
    hop.append(danhSach(td.lyDo));

    const nut = el("div", { class: "nut" });
    let nutDau;
    if (lienKet) {
      nutDau = el("button", { class: "chinh", type: "button", "data-hd": "roi-di", text: "Không mở liên kết" });
      nutDau.addEventListener("click", () => { bao("roi-di"); goc.remove(); });
      const van = el("button", { class: "phu", type: "button", "data-hd": "o-lai", text: `Vẫn mở ${td.diaChi.mien}` });
      van.addEventListener("click", () => { bao("o-lai"); goc.remove(); });
      nut.append(nutDau, van);
    } else if (td.chinhChu) {
      nutDau = el("button", { class: "chinh", type: "button", "data-hd": "trang-chinh-thuc", text: `Đến trang ${td.chinhChu.ten} chính thức` });
      nutDau.addEventListener("click", () => bao("trang-chinh-thuc"));
      const roi = el("button", { class: "phu", type: "button", "data-hd": "roi-di", text: "Rời khỏi trang này" });
      roi.addEventListener("click", () => bao("roi-di"));
      nut.append(nutDau, roi);
    } else {
      nutDau = el("button", { class: "chinh", type: "button", "data-hd": "roi-di", text: "Rời khỏi trang này" });
      nutDau.addEventListener("click", () => bao("roi-di"));
      nut.append(nutDau);
    }
    hop.append(nut);
    hop.append(el("p", { class: "meo" }, el("b", { text: "Mẹo: " }), td.meo));
    if (!lienKet) {
      hop.append(phanChiTiet(td, {
        mienGo, nhanVuot, coTinTuong: true,
        onVuot: () => { bao("o-lai"); goc.remove(); },
        onTinTuong: () => { bao("tin-tuong"); goc.remove(); }
      }));
    } else if (td.chiTiet?.length) {
      hop.append(el("details", {}, el("summary", { text: "Chi tiết kỹ thuật" }), danhSach(td.chiTiet)));
    }
    hop.append(el("p", { class: "nguon", text: "Cảnh báo của tiện ích NCKH Phishing. Trang được phân tích ngay trên máy bạn, không gửi đi đâu." }));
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
    the.append(mui, el("h2", { id: "t", text: `⚠ ${td.tieuDe}` }));
    the.append(diaChi(td.diaChi, "to"));
    the.append(el("p", { class: "ch", id: "ch", text: td.cauHoi }));
    the.append(danhSach(td.lyDo));
    if (td.chinhChu) the.append(el("p", { class: "ch" }, `Trang ${td.chinhChu.ten} thật ở `, el("b", { text: td.chinhChu.mien }), "."));
    const roi = el("button", { class: "chinh", type: "button", "data-hd": td.chinhChu ? "trang-chinh-thuc" : "roi-di", text: td.chinhChu ? `Đến trang ${td.chinhChu.ten} chính thức` : "Rời khỏi trang" });
    roi.addEventListener("click", () => bao(td.chinhChu ? "trang-chinh-thuc" : "roi-di"));
    const tiep = el("button", { class: "phu", type: "button", "data-hd": "tiep-tuc", text: "Đúng trang tôi cần, tiếp tục" });
    tiep.addEventListener("click", () => { bao("tiep-tuc"); goc.remove(); });
    the.append(el("div", { class: "nut" }, roi, tiep));
    the.append(el("details", {}, el("summary", { text: "Chi tiết kỹ thuật" }), danhSach(td.chiTiet),
      (() => { const b = el("button", { class: "nho", type: "button", "data-hd": "tin-tuong", text: `Luôn tin tưởng ${mienGo}` }); b.addEventListener("click", () => { bao("tin-tuong"); goc.remove(); }); return b; })()));
    bong.append(the);
    document.documentElement.append(goc);

    function datViTri() {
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
    const capNhat = () => { if (!goc.isConnected) { removeEventListener("scroll", capNhat, true); removeEventListener("resize", capNhat); return; } datViTri(); };
    addEventListener("scroll", capNhat, { capture: true, passive: true });
    addEventListener("resize", capNhat);
    return { goc, rung: () => { the.classList.remove("rung"); void the.offsetWidth; the.classList.add("rung"); }, dong: () => goc.remove() };
  }

  // ---- Thanh đầu trang (đáng ngờ, trang không có ô nhập) ----
  function thanhTren({ td, onHanhDong }) {
    const { goc, bong } = taoGoc("nckh-phishing-canh-bao");
    const thanh = el("div", { class: "thanh", role: "alert" });
    thanh.style.setProperty("--mau", MAU["dang-ngo"]); thanh.style.setProperty("--nhat", NEN_NHAT["dang-ngo"]);
    const batDau = performance.now();
    const bao = (hd) => onHanhDong?.(hd, Math.round(performance.now() - batDau));
    thanh.append(el("div", { class: "nd" }, el("b", { class: "td", text: `⚠ ${td.tieuDe}: ` }), td.lyDo[0] ?? "", " Địa chỉ thật: ", diaChi(td.diaChi)));
    const roi = el("button", { class: "chinh", type: "button", "data-hd": "roi-di", text: "Rời khỏi trang" });
    roi.addEventListener("click", () => bao("roi-di"));
    const dong = el("button", { class: "phu", type: "button", "data-hd": "bo-qua", text: "Đã hiểu" });
    dong.addEventListener("click", () => { bao("bo-qua"); goc.remove(); });
    thanh.append(roi, dong);
    bong.append(thanh);
    document.documentElement.append(goc);
    return { goc, rung: () => { thanh.classList.remove("rung"); void thanh.offsetWidth; thanh.classList.add("rung"); }, dong: () => goc.remove() };
  }

  function khopTenMien(nhap, mien) {
    const chuan = (s) => String(s ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").replace(/\.$/, "");
    return !!mien && chuan(nhap) === chuan(mien);
  }

  globalThis.NCKHGiaoDien = { hopThoai, theONhap, thanhTren, khopTenMien };
})();

// Content script: chạy ở mọi frame, chỉ thu tín hiệu từ DOM rồi gửi cho service worker.
// Không đọc giá trị người dùng nhập (nguyên tắc G5).
(() => {
  if (window.__nckhPhishingLoaded) return;
  window.__nckhPhishingLoaded = true;

  const LOAI_O_NHAY = [
    ["mat-khau", (i) => i.type === "password"],
    ["otp", (i) => /one-time-code/i.test(i.autocomplete) || /\botp\b|ma.?xac.?thuc|xac.?thuc.?giao.?dich/i.test(chuoiNhanDang(i))],
    ["the", (i) => /^cc-/i.test(i.autocomplete) || /card.?number|so.?the|cvv|cvc|ngay.?het.?han/i.test(chuoiNhanDang(i))],
    ["cccd-sdt", (i) => /cccd|cmnd|can.?cuoc|so.?dinh.?danh|so.?dien.?thoai|phone|\bsdt\b/i.test(chuoiNhanDang(i))]
  ];

  function boDau(s) {
    return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d");
  }

  function chuoiNhanDang(i) {
    return boDau([i.name, i.id, i.placeholder, i.getAttribute("aria-label")].join(" "));
  }

  function mienCuaUrl(u) {
    try { return new URL(u, document.baseURI).hostname; } catch { return null; }
  }

  let viCrypto = false;
  let lanPhanTichCuoi = 0;
  let hanhViCu = null;
  let soLanPhanTich = 0;

  function thuThap() {
    const truongNhay = new Set();
    for (const i of document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit])")) {
      for (const [ten, kiemTra] of LOAI_O_NHAY) if (kiemTra(i)) truongNhay.add(ten);
    }

    // Mồi nhử ví crypto (nhập cụm khôi phục, kết nối ví) cũng được coi là nội dung nhạy cảm.
    viCrypto = /seed phrase|recovery phrase|connect (your )?wallet|walletconnect|private key/i.test((document.body?.innerText ?? "").slice(0, 6000));
    if (viCrypto) truongNhay.add("vi-crypto");

    const logo = Array.from(document.querySelectorAll("img"), (img) => {
      const src = img.currentSrc || img.src || "";
      const tenTep = src.split("?")[0].split("/").pop() || "";
      return { alt: img.alt || "", tenTep: decodeURIComponent(tenTep).replace(/[-_.]/g, " "), mienAnh: mienCuaUrl(src) };
    }).slice(0, 40);

    const favicon = document.querySelector('link[rel~="icon" i]')?.href;
    const hanhDong = Array.from(document.forms, (f) => f.getAttribute("action")).filter(Boolean)
      .map(mienCuaUrl).filter(Boolean);

    // Phân tích trang (đặc trưng cho mô hình + tín hiệu hành vi B, C, D). Từ v0.10 chạy trên MỌI trang, vì phần lớn trang
    // phishing không có ô mật khẩu/OTP trong HTML. Giới hạn: không quá 1 lần mỗi 2 giây và tối đa 15 lần mỗi trang.
    let hanhVi = null;
    if (globalThis.NCKHFeatures) {
      if ((Date.now() - lanPhanTichCuoi > 2000 && soLanPhanTich < 15) || !hanhViCu) {
        try {
          const kq = globalThis.NCKHFeatures.phanTich(document.documentElement.outerHTML, location.href);
          hanhViCu = { tinHieu: kq.tinHieu, ketLuan: kq.ketLuan, diemDen: kq.diemDenGuiDuLieu, dacTrung: kq.dacTrung, token: kq.token };
          lanPhanTichCuoi = Date.now();
          soLanPhanTich++;
        } catch (loi) { console.warn("NCKH: phân tích trang lỗi", loi); }
      }
      hanhVi = hanhViCu;
    }

    return {
      hanhVi,
      truongNhay: [...truongNhay],
      title: document.title,
      siteName: document.querySelector('meta[property="og:site_name" i]')?.content || "",
      headings: Array.from(document.querySelectorAll("h1,h2"), (h) => h.textContent.trim()).slice(0, 8),
      logo,
      mienFavicon: favicon ? mienCuaUrl(favicon) : null,
      mienFormDich: [...new Set(hanhDong)],
      laFrameCon: window !== window.top
    };
  }

  let hen = null;
  let daGui = "";
  function lenLich() {
    clearTimeout(hen);
    hen = setTimeout(() => {
      const tinHieu = thuThap();
      const dauVan = JSON.stringify(tinHieu);
      if (dauVan === daGui) return;
      daGui = dauVan;
      try {
        chrome.runtime.sendMessage({ loai: "tin-hieu", tinHieu, url: location.href });
      } catch { /* extension vừa được nạp lại */ }
    }, 600);
  }

  // ---- M2: cảnh báo khi người dùng focus vào ô nhạy cảm ----
  // Mọi ô nhập chữ đều báo focus về service worker; service worker chỉ hiện cảnh báo nếu trang đã bị đánh giá
  // đáng ngờ/nguy hiểm (trang thu email/SĐT cũng nguy hiểm dù không có ô mật khẩu).
  function laONhay(el) {
    if (el instanceof HTMLTextAreaElement) return true;
    return el instanceof HTMLInputElement && !/^(hidden|checkbox|radio|submit|button|reset|image|file|range|color)$/i.test(el.type);
  }
  const guiNen = (tin, traLoi) => {
    try { chrome.runtime.sendMessage(tin, (kq) => { void chrome.runtime.lastError; traLoi?.(kq); }); } catch { /* extension vừa được nạp lại */ }
  };

  // ---- Khóa ô nhập trên trang bị cảnh báo ----
  // Trang đáng ngờ/nguy hiểm: không cho gõ, dán hay kéo thả chữ vào ô nhập cho tới khi người dùng xem cảnh báo và tự chọn
  // tiếp tục. Mục đích: cảnh báo đến TRƯỚC khi mật khẩu rời khỏi bàn phím, kể cả khi người dùng gõ theo thói quen mà không
  // nhìn màn hình (mô hình SCAM của Vishwanath: phần lớn nạn nhân thao tác theo thói quen tự động).
  let mucKhoa = null;
  let lanBaoGo = 0;
  function chanNhap(e) {
    if (!mucKhoa || !laONhay(e.target)) return;
    if (e.type === "keydown" && (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey)) return; // chỉ chặn phím tạo ký tự
    e.preventDefault();
    e.stopImmediatePropagation();
    if (Date.now() - lanBaoGo > 700) {
      lanBaoGo = Date.now();
      guiNen({ loai: "focus", thuGo: true });
    }
  }
  for (const loai of ["beforeinput", "keydown", "paste", "drop"]) document.addEventListener(loai, chanNhap, true);

  // Bộ gõ tiếng Việt kiểu IME (Telex/VNI trên macOS, một số cấu hình Unikey/EVKey) chèn chữ bằng "composition": sự kiện
  // beforeinput của composition không hủy được và keydown chỉ báo phím "Process". Lưới an toàn: khi ô đang khóa mà giá trị
  // vẫn đổi, trả lại giá trị cũ.
  const giaTri = new WeakMap();
  document.addEventListener("input", (e) => {
    const o = e.target;
    if (!laONhay(o)) return;
    if (!mucKhoa) { giaTri.set(o, o.value); return; }
    if (o.value !== (giaTri.get(o) ?? "")) {
      o.value = giaTri.get(o) ?? "";
      e.stopImmediatePropagation();
      chanNhap({ type: "input", target: o, preventDefault() {}, stopImmediatePropagation() {} });
    }
  }, true);

  let oCuoi = null;
  document.addEventListener("focusin", (e) => {
    if (!laONhay(e.target)) return;
    if (!giaTri.has(e.target)) giaTri.set(e.target, e.target.value);
    if (window === window.top) oCuoi = e.target;
    guiNen({ loai: "focus" }, (kq) => { if (kq && "khoa" in kq) mucKhoa = kq.khoa; });
  }, true);

  // ---- Hiển thị cảnh báo (chỉ ở frame chính; giao diện trong giao-dien-canh-bao.js) ----
  let dangHien = null;               // { muc, kieu, ui }
  const daQuyetDinh = new Set();     // mức người dùng đã tự quyết trên trang này
  const THU_TU = { "dang-ngo": 1, "nguy-hiem": 2 };

  function xuLyHanhDong(muc, beMat, td, mien) {
    return (hanhDong, ms) => {
      guiNen({ loai: "thong-ke", beMat, muc, hanhDong, ms });
      if (hanhDong === "roi-di") guiNen({ loai: "roi-trang" });
      else if (hanhDong === "trang-chinh-thuc" && td.chinhChu) guiNen({ loai: "roi-trang", den: td.chinhChu.url });
      else if (hanhDong === "tin-tuong") { daQuyetDinh.add(muc); dangHien = null; guiNen({ loai: "tin-tuong", mien }); }
      else if (hanhDong === "o-lai" || hanhDong === "tiep-tuc" || hanhDong === "bo-qua") { daQuyetDinh.add(muc); dangHien = null; guiNen({ loai: "xac-nhan", muc, mien }); }
    };
  }

  function hienCanhBao({ muc, mien, td, bienThe, coONhap }) {
    if (window !== window.top || !td || !globalThis.NCKHGiaoDien || daQuyetDinh.has(muc)) return;
    const ui = globalThis.NCKHGiaoDien;
    if (dangHien?.ui.goc.isConnected) {
      if (THU_TU[dangHien.muc] >= THU_TU[muc]) { dangHien.ui.rung(); return; }
      dangHien.ui.dong();
    }
    let kieu, giaoDien;
    if (muc === "nguy-hiem") {
      kieu = "hop-thoai";
      giaoDien = ui.hopThoai({ td, bienThe, mienGo: mien, onHanhDong: xuLyHanhDong(muc, kieu, td, mien) });
    } else if (coONhap) {
      kieu = "o-nhap";
      const neo = oCuoi && oCuoi.isConnected ? oCuoi : null;
      giaoDien = ui.theONhap({ td, neo, mienGo: mien, onHanhDong: xuLyHanhDong(muc, kieu, td, mien) });
    } else {
      kieu = "thanh-tren";
      giaoDien = ui.thanhTren({ td, onHanhDong: xuLyHanhDong(muc, kieu, td, mien) });
    }
    dangHien = { muc, kieu, ui: giaoDien };
    guiNen({ loai: "thong-ke", beMat: kieu, muc, hanhDong: "hien" });
  }

  try {
    chrome.runtime.onMessage.addListener((tin) => {
      if (tin?.loai === "canh-bao") hienCanhBao(tin);
      else if (tin?.loai === "khoa") mucKhoa = tin.muc ?? null;
    });
  } catch { /* bỏ qua */ }

  lenLich();
  new MutationObserver(lenLich).observe(document.documentElement, { childList: true, subtree: true });
})();

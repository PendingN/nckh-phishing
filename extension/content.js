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

  document.addEventListener("focusin", (e) => {
    if (!laONhay(e.target)) return;
    try { chrome.runtime.sendMessage({ loai: "focus" }); } catch { /* extension vừa được nạp lại */ }
  }, true);

  let daHienMuc = null;
  function hienCanhBao({ muc, lyDo, mien }) {
    if (window !== window.top || daHienMuc === muc || document.getElementById("nckh-phishing-canh-bao")) return;
    daHienMuc = muc;
    const nguyHiem = muc === "nguy-hiem";

    const goc = document.createElement("div");
    goc.id = "nckh-phishing-canh-bao";
    goc.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;";
    const bong = goc.attachShadow({ mode: "closed" });
    const mau = nguyHiem ? "#b71c1c" : "#e65100";

    bong.innerHTML = `
      <style>
        .nen{position:fixed;inset:0;background:${nguyHiem ? "rgba(0,0,0,.55)" : "transparent"};pointer-events:${nguyHiem ? "auto" : "none"};
             display:flex;justify-content:center;align-items:${nguyHiem ? "center" : "flex-start"};font:15px/1.5 system-ui,sans-serif}
        .hop{pointer-events:auto;background:#fff;color:#222;border-top:6px solid ${mau};border-radius:8px;max-width:460px;margin:${nguyHiem ? "0" : "12px"};
             padding:18px 20px;box-shadow:0 8px 30px rgba(0,0,0,.35)}
        h2{margin:0 0 8px;font-size:18px;color:${mau}}
        ul{margin:8px 0 14px;padding-left:20px}
        button{font:inherit;padding:8px 14px;border-radius:6px;border:1px solid ${mau};cursor:pointer;margin-right:8px}
        .chinh{background:${mau};color:#fff}.phu{background:#fff;color:${mau}}
        .nho{display:block;margin-top:10px;font-size:13px;color:#555;background:none;border:none;padding:0;text-decoration:underline}
      </style>
      <div class="nen" role="alertdialog" aria-modal="${nguyHiem}" aria-labelledby="t">
        <div class="hop">
          <h2 id="t"></h2><p id="mota"></p><ul id="ds"></ul>
          <button class="chinh" id="roi"></button><button class="phu" id="dong"></button>
          <button class="nho" id="tin"></button>
        </div>
      </div>`;
    bong.getElementById("t").textContent = nguyHiem ? "Nguy hiểm: trang này có dấu hiệu giả mạo" : "Trang này đáng ngờ";
    bong.getElementById("mota").textContent = nguyHiem
      ? "Đừng nhập mật khẩu, OTP hay số thẻ ở đây."
      : "Hãy kiểm tra kỹ địa chỉ trang trước khi nhập thông tin quan trọng.";
    for (const dong of lyDo.slice(0, 3)) {
      const li = document.createElement("li");
      li.textContent = dong;
      bong.getElementById("ds").append(li);
    }
    bong.getElementById("roi").textContent = "Rời khỏi trang";
    bong.getElementById("dong").textContent = nguyHiem ? "Tôi hiểu rủi ro, ở lại" : "Đã hiểu";
    bong.getElementById("tin").textContent = `Luôn tin tưởng ${mien}`;

    bong.getElementById("roi").onclick = () => {
      goc.remove();
      if (history.length > 1) history.back(); else location.replace("about:blank");
    };
    bong.getElementById("dong").onclick = () => goc.remove();
    bong.getElementById("tin").onclick = () => {
      try { chrome.runtime.sendMessage({ loai: "tin-tuong", mien }); } catch { /* bỏ qua */ }
      goc.remove();
    };
    document.documentElement.append(goc);
    bong.getElementById("roi").focus();
  }

  try {
    chrome.runtime.onMessage.addListener((tin) => { if (tin?.loai === "canh-bao") hienCanhBao(tin); });
  } catch { /* bỏ qua */ }

  lenLich();
  new MutationObserver(lenLich).observe(document.documentElement, { childList: true, subtree: true });
})();

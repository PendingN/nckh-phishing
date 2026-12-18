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

  const MAU = { "nguy-hiem": "#b71c1c", "dang-ngo": "#e65100", "thong-tin": "#37474f" };
  const NHAN = { "nguy-hiem": "NGUY HIỂM", "dang-ngo": "ĐÁNG NGỜ", "thong-tin": "LƯU Ý" };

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
    bong.innerHTML = `<style>.n{font:13px/1.4 system-ui,sans-serif;background:#fff;color:#222;border-left:5px solid ${MAU[muc]};box-shadow:0 4px 16px rgba(0,0,0,.3);padding:8px 10px;border-radius:6px;max-width:360px}b{color:${MAU[muc]}}.d{color:#555;overflow-wrap:anywhere}</style><div class="n"><b id="m"></b><div id="l"></div><div class="d" id="d"></div></div>`;
    bong.getElementById("m").textContent = kq.muc ? `${NHAN[muc]}` : "Đích thật của liên kết";
    bong.getElementById("l").textContent = kq.lyDo?.[0] ?? "";
    if (kq.dich) bong.getElementById("d").textContent = `Đi tới: ${kq.mienDich ?? ""} · ${kq.dich.slice(0, 90)}`;
    const r = a.getBoundingClientRect();
    goc.style.left = `${Math.max(4, Math.min(r.left, innerWidth - 380))}px`;
    goc.style.top = `${r.bottom + 6 > innerHeight - 90 ? Math.max(4, r.top - 90) : r.bottom + 6}px`;
    document.documentElement.append(goc);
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
    a.style.setProperty("outline-offset", "1px", "important");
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
  function hienChan(a, kq, thucHien) {
    const goc = document.createElement("div");
    goc.id = "nckh-link-chan";
    goc.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;";
    const bong = goc.attachShadow({ mode: "closed" });
    bong.innerHTML = `<style>.nen{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:15px/1.5 system-ui,sans-serif}.h{background:#fff;color:#222;border-top:6px solid #b71c1c;border-radius:8px;max-width:480px;padding:18px 20px;box-shadow:0 8px 30px rgba(0,0,0,.35)}h2{margin:0 0 8px;font-size:18px;color:#b71c1c}ul{margin:8px 0 12px;padding-left:20px}.d{background:#f4f4f4;padding:6px 8px;border-radius:4px;overflow-wrap:anywhere;font-size:13px;margin:6px 0}button{font:inherit;padding:8px 14px;border-radius:6px;border:1px solid #b71c1c;cursor:pointer;margin-right:8px}.c{background:#b71c1c;color:#fff}.p{background:#fff;color:#b71c1c}</style>
      <div class="nen" role="alertdialog" aria-modal="true" aria-labelledby="t"><div class="h"><h2 id="t">Liên kết này nguy hiểm</h2><div>Đích thật của liên kết:</div><div class="d" id="d"></div><ul id="ds"></ul><button class="c" id="khong">Không mở</button><button class="p" id="van">Vẫn mở trong tab mới</button></div></div>`;
    bong.getElementById("d").textContent = kq.dich ?? a.href;
    for (const ly of (kq.lyDo ?? []).slice(0, 3)) { const li = document.createElement("li"); li.textContent = ly; bong.getElementById("ds").append(li); }
    bong.getElementById("khong").onclick = () => goc.remove();
    bong.getElementById("van").onclick = () => { choPhep.add(khoa(a)); goc.remove(); thucHien(); };
    document.documentElement.append(goc);
    bong.getElementById("khong").focus();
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

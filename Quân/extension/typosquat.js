// Phát hiện tên miền nhái thương hiệu (typosquat/homoglyph) chỉ từ tên miền, nên dùng được TRƯỚC KHI tải trang.
// Không dùng mạng. Danh sách thương hiệu lấy từ brands.json (thuongHieu + thuongHieuToanCau).
import { parse } from "./vendor/tldts.js";

const OPTS = { allowPrivateDomains: true };
const TU_NGU_DANG_NHAP = /login|signin|logon|verify|xacminh|xacthuc|xacnhan|otp|secure|update|capnhat|account|taikhoan|dangnhap|ebanking|banking|online|support|hotro|wallet|vi-?dien-?tu|confirm|service|center|portal|helpdesk|khoa|unlock|recover|payment|thanhtoan|uudai|khuyenmai|quatang|nhanqua|bonus|gift/;
const DUOI_RUI_RO = /^(top|xyz|icu|click|cfd|sbs|shop|live|site|online|vip|cc|tk|ml|ga|cf|gq|buzz|rest|work|link|info|biz|cyou|monster|fun|store|website|pw|ws)$/;

// ---- punycode (RFC 3492) để giải mã tên miền IDN như xn--vitcombank-...
function giaiMaPunycode(s) {
  const base = 36, tMin = 1, tMax = 26, skew = 38, damp = 700;
  let n = 128, i = 0, bias = 72; const out = [];
  let b = s.lastIndexOf("-"); if (b < 0) b = 0;
  for (let j = 0; j < b; j++) out.push(s.charCodeAt(j));
  const thich = (delta, num, first) => { let k = 0; delta = first ? Math.floor(delta / damp) : delta >> 1; delta += Math.floor(delta / num); for (; delta > ((base - tMin) * tMax) >> 1; k += base) delta = Math.floor(delta / (base - tMin)); return Math.floor(k + ((base - tMin + 1) * delta) / (delta + skew)); };
  for (let idx = b > 0 ? b + 1 : 0; idx < s.length;) {
    const oldi = i;
    for (let w = 1, k = base; ; k += base) {
      if (idx >= s.length) return s;
      const c = s.charCodeAt(idx++); const dg = c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base;
      if (dg >= base) return s;
      i += dg * w; const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
      if (dg < t) break; w *= base - t;
    }
    const len = out.length + 1; bias = thich(i - oldi, len, oldi === 0);
    n += Math.floor(i / len); i %= len; out.splice(i++, 0, n);
  }
  return String.fromCodePoint(...out);
}
export function giaiMaIdn(host) {
  return host.split(".").map((n) => (n.startsWith("xn--") ? giaiMaPunycode(n.slice(4)) : n)).join(".");
}

// ---- chuẩn hóa ký tự dễ nhầm
const DONG_DANG = { а: "a", е: "e", о: "o", р: "p", с: "c", х: "x", у: "y", і: "i", ј: "j", ѕ: "s", ԁ: "d", ӏ: "l", ο: "o", ν: "v", ρ: "p", τ: "t", ı: "i", ɡ: "g", ⅼ: "l", ｏ: "o" };
export function chuanHoaNhan(nhan) {
  let s = nhan.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  s = [...s].map((c) => DONG_DANG[c] ?? c).join("");
  return s;
}
function chuanHoaChuSo(s) { // 0→o, 1→l, 5→s, 3→e, rn→m, vv→w, cl→d
  return s.replace(/0/g, "o").replace(/1/g, "l").replace(/5/g, "s").replace(/3/g, "e").replace(/rn/g, "m").replace(/vv/g, "w").replace(/cl/g, "d");
}

function khoangCach(a, b, max) { // Damerau-Levenshtein có cắt ngưỡng
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

export function taoBoPhatHien(cauHinh) {
  const ds = [...cauHinh.thuongHieu.map((h) => ({ ...h, vn: true })), ...(cauHinh.thuongHieuToanCau ?? [])]
    .map((h) => ({ ten: h.ten, nhan: (h.nhan ?? []).filter(Boolean), mien: h.mien, boQuaDuoiKhac: !!h.boQuaDuoiKhac, vn: !!h.vn }));
  const chinhChu = new Set(ds.flatMap((h) => h.mien));

  // Trả về { muc: "nguy-hiem"|"dang-ngo"|null, lyDo: [..], thuongHieu }
  return function phatHien(hostname) {
    const host = giaiMaIdn(String(hostname).toLowerCase().replace(/\.$/, ""));
    const p = parse(hostname, OPTS);
    if (!p.domain || p.isIp) return { muc: null, lyDo: [] };
    if (chinhChu.has(p.domain) || ds.some((h) => h.mien.some((m) => p.domain === m))) return { muc: null, lyDo: [], chinhChu: true };

    const pu = parse(host, OPTS);
    const nhanChinh = chuanHoaNhan(pu.domainWithoutSuffix ?? "");          // nhãn đăng ký, vd "vietcombank-xacthuc"
    const phanPhu = chuanHoaNhan(pu.subdomain ?? "");
    const duoi = (p.publicSuffix ?? "").split(".").pop();
    const coDuoiRuiRo = DUOI_RUI_RO.test(duoi);
    const tuNguDangNhap = TU_NGU_DANG_NHAP.test((nhanChinh + " " + phanPhu).replace(/[.-]/g, "")) || TU_NGU_DANG_NHAP.test(nhanChinh + " " + phanPhu);
    const tachTu = (s) => s.split(/[^a-z0-9]+/).filter(Boolean);
    const tuChinh = tachTu(nhanChinh), tuPhu = tachTu(phanPhu);
    const idn = host !== String(hostname).toLowerCase();

    let tot = null;
    const them = (muc, ten, ly) => { if (!tot || (muc === "nguy-hiem" && tot.muc !== "nguy-hiem")) tot = { muc, lyDo: [ly], thuongHieu: ten }; };

    for (const h of ds) {
      for (const nhan of h.nhan) {
        const n = chuanHoaNhan(nhan);
        const dai = n.length;
        const mienDep = h.mien[0];

        // 1) Nhãn đăng ký trùng tên thương hiệu nhưng khác đuôi/miền (vietcombank.top, bidv.xyz)
        if (nhanChinh === n && dai >= 5 && !h.boQuaDuoiKhac) { them("nguy-hiem", h.ten, `Tên miền ${p.domain} mượn tên ${h.ten} nhưng chính chủ là ${mienDep}.`); continue; }
        // 2) Giống tên thương hiệu sau khi đổi ký tự dễ nhầm (m0mo, paypa1, vietcornbank, Cyrillic)
        const qd = chuanHoaChuSo(nhanChinh), nq = chuanHoaChuSo(n);
        if (dai >= 4 && qd === nq && nhanChinh !== n) { them("nguy-hiem", h.ten, `Tên miền ${p.domain} giống ${mienDep} khi đổi các ký tự dễ nhầm (0/o, 1/l, rn/m).`); continue; }
        if (dai >= 4 && idn && nhanChinh === n) { them("nguy-hiem", h.ten, `Tên miền quốc tế hóa ${p.domain} trông giống ${mienDep}.`); continue; }
        // 3) Sai 1 ký tự (hoặc 2 với nhãn dài): vietcombnak, vietcomback
        if (dai >= 7 && nhanChinh !== n && khoangCach(nhanChinh, n, dai >= 11 ? 2 : 1) <= (dai >= 11 ? 2 : 1)) { them("nguy-hiem", h.ten, `Tên miền ${p.domain} chỉ khác ${mienDep} vài ký tự.`); continue; }
        // 4) Tên thương hiệu nằm như một từ riêng trong nhãn hoặc tên miền phụ (vietcombank-xacthuc.com, vietcombank.vn-sc.top)
        const nhungTrongPhu = tuPhu.includes(n) || tuPhu.some((t) => chuanHoaChuSo(t) === nq && dai >= 4);
        const nhungTrongNhan = tuChinh.includes(n) && tuChinh.length > 1;
        if ((nhungTrongPhu || nhungTrongNhan) && dai >= 4) {
          // Thương hiệu nước ngoài hay trùng từ thông thường (Star-Telegram, trang tải phần mềm): cần thêm từ khóa đăng nhập hoặc đuôi rủi ro mới chặn.
          const manh = h.vn ? (nhungTrongPhu || tuNguDangNhap || coDuoiRuiRo || dai >= 7) : (tuNguDangNhap || coDuoiRuiRo);
          them(manh ? "nguy-hiem" : "dang-ngo", h.ten, nhungTrongPhu ? `${h.ten} nằm trong tên miền phụ của ${p.domain}, không phải miền chính chủ (${mienDep}).` : `Tên miền ${p.domain} ghép tên ${h.ten} vào tên khác, chính chủ là ${mienDep}.`);
          continue;
        }
        // 5) Tên thương hiệu dài nằm lẫn trong nhãn (myvietcombank123)
        if (dai >= 7 && nhanChinh.includes(n)) them(tuNguDangNhap || coDuoiRuiRo ? "nguy-hiem" : "dang-ngo", h.ten, `Tên miền ${p.domain} chứa "${nhan}" nhưng chính chủ là ${mienDep}.`);
      }
    }
    return tot ?? { muc: null, lyDo: [] };
  };
}

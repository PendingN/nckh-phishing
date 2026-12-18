// Thống kê phản ứng của người dùng với cảnh báo, chỉ lưu TRÊN MÁY (chrome.storage.local "thongKe").
// Không lưu URL hay tên miền: chỉ đếm (bề mặt cảnh báo, mức, hành động) và thời gian ra quyết định.
// Dùng cho khảo sát thực địa kiểu Akhawe & Felt (2013): tỉ lệ làm theo cảnh báo = (rời đi + sang trang chính thức) / số lần hiện.
//
// Bề mặt: "trang-chan" (chặn trước khi tải), "hop-thoai" (hộp nguy hiểm trên trang), "o-nhap" (thẻ đáng ngờ cạnh ô nhập),
//         "thanh-tren" (thanh đáng ngờ khi trang không có ô nhập), "lien-ket" (hộp chặn khi bấm link).
// Hành động: "hien", "roi-di", "trang-chinh-thuc", "o-lai", "tiep-tuc", "tin-tuong", "thu-go" (gõ khi ô đang khóa), "bo-qua" (đóng thanh).

export const BE_MAT = ["trang-chan", "hop-thoai", "o-nhap", "thanh-tren", "lien-ket"];
export const HANH_DONG = ["hien", "roi-di", "trang-chinh-thuc", "o-lai", "tiep-tuc", "tin-tuong", "thu-go", "bo-qua"];
const AN_TOAN = new Set(["roi-di", "trang-chinh-thuc"]);
const VUOT = new Set(["o-lai", "tiep-tuc", "tin-tuong", "bo-qua"]);
const TOI_DA_MAU_THOI_GIAN = 300;

export function thongKeRong(bayGio = Date.now()) {
  return { phienBan: 1, batDau: bayGio, dem: {}, thoiGian: {} };
}

export function capNhatThongKe(tk, { beMat, muc, hanhDong, ms } = {}) {
  if (!BE_MAT.includes(beMat) || !HANH_DONG.includes(hanhDong)) return tk;
  const t = tk?.phienBan === 1 ? tk : thongKeRong();
  const khoa = `${beMat}|${muc === "nguy-hiem" ? "nguy-hiem" : "dang-ngo"}|${hanhDong}`;
  t.dem[khoa] = (t.dem[khoa] ?? 0) + 1;
  if (Number.isFinite(ms) && ms >= 0 && hanhDong !== "hien" && hanhDong !== "thu-go") {
    const ds = (t.thoiGian[khoa] ??= []);
    ds.push(Math.round(Math.min(ms, 600000)));
    if (ds.length > TOI_DA_MAU_THOI_GIAN) ds.splice(0, ds.length - TOI_DA_MAU_THOI_GIAN);
  }
  return t;
}

function trungVi(ds) {
  if (!ds.length) return null;
  const s = [...ds].sort((a, b) => a - b);
  const g = s.length >> 1;
  return s.length % 2 ? s[g] : Math.round((s[g - 1] + s[g]) / 2);
}

// Tóm tắt theo (bề mặt, mức): số lần hiện, làm theo, vượt qua, tỉ lệ làm theo trong các lần đã quyết định, thời gian trung vị.
export function tomTatThongKe(tk) {
  const nhom = new Map();
  for (const [khoa, n] of Object.entries(tk?.dem ?? {})) {
    const [beMat, muc, hanhDong] = khoa.split("|");
    const k = `${beMat}|${muc}`;
    const g = nhom.get(k) ?? { beMat, muc, hien: 0, lamTheo: 0, vuotQua: 0, thuGo: 0, msLamTheo: [], msVuot: [] };
    if (hanhDong === "hien") g.hien += n;
    else if (AN_TOAN.has(hanhDong)) { g.lamTheo += n; g.msLamTheo.push(...(tk.thoiGian?.[khoa] ?? [])); }
    else if (VUOT.has(hanhDong)) { g.vuotQua += n; g.msVuot.push(...(tk.thoiGian?.[khoa] ?? [])); }
    else if (hanhDong === "thu-go") g.thuGo += n;
    nhom.set(k, g);
  }
  return [...nhom.values()].map((g) => {
    const quyetDinh = g.lamTheo + g.vuotQua;
    return {
      beMat: g.beMat, muc: g.muc, hien: g.hien, lamTheo: g.lamTheo, vuotQua: g.vuotQua, thuGo: g.thuGo,
      tiLeLamTheo: quyetDinh ? g.lamTheo / quyetDinh : null,
      trungViMsLamTheo: trungVi(g.msLamTheo), trungViMsVuot: trungVi(g.msVuot)
    };
  }).sort((a, b) => BE_MAT.indexOf(a.beMat) - BE_MAT.indexOf(b.beMat) || a.muc.localeCompare(b.muc));
}

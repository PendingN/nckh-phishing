// Logic quyết định thuần (không phụ thuộc Chrome API) để chạy được cả trong extension lẫn test Node.
import { parse } from "./vendor/tldts.js";

const TUY_CHON_MIEN = { allowPrivateDomains: true };

export function boDau(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();
}

export function mienDangKy(hostOrUrl) {
  try {
    const host = hostOrUrl.includes("/") ? new URL(hostOrUrl).hostname : hostOrUrl;
    // Miền thử nghiệm cục bộ (dùng cho trang demo): "a.b.localhost" coi như miền đăng ký "b.localhost".
    if (host === "localhost") return "localhost";
    if (host.endsWith(".localhost")) return host.split(".").slice(-2).join(".");
    return parse(host, TUY_CHON_MIEN).domain || null;
  } catch {
    return null;
  }
}

function chuaTuKhoa(vanBan, tuKhoa) {
  // Khớp theo ranh giới từ để "momo" không dính vào "momotaro".
  const mau = new RegExp(`(^|[^a-z0-9])${tuKhoa.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`);
  return mau.test(vanBan);
}

// Trả về { ten, mien, manh: "manh"|"vua" , nguon } cho từng thương hiệu được trang tự nhận.
export function timThuongHieu(tinHieu, thuongHieu) {
  const ketQua = [];

  const nhomManh = [
    ["tiêu đề", tinHieu.title],
    ["tên site", tinHieu.siteName],
    ["logo", (tinHieu.logo ?? []).map((l) => `${l.alt ?? ""} ${l.tenTep ?? ""}`).join(" | ")]
  ];
  const nhomVua = [["đề mục", (tinHieu.headings ?? []).join(" | ")]];

  for (const hieu of thuongHieu) {
    let manh = null;
    for (const [nguon, van] of nhomManh) {
      const s = boDau(van);
      if (hieu.tuKhoa.some((k) => chuaTuKhoa(s, k))) { manh = { manh: "manh", nguon }; break; }
    }
    // Logo/favicon tải từ miền chính chủ của thương hiệu cũng là dấu hiệu mạnh.
    if (!manh) {
      const hostAnh = [...(tinHieu.logo ?? []).map((l) => l.mienAnh), tinHieu.mienFavicon].filter(Boolean);
      if (hostAnh.some((m) => hieu.mien.includes(m))) manh = { manh: "manh", nguon: "logo tải từ miền chính chủ" };
    }
    if (!manh) {
      const s = boDau((tinHieu.headings ?? []).join(" | "));
      if (hieu.tuKhoa.some((k) => chuaTuKhoa(s, k))) manh = { manh: "vua", nguon: "đề mục" };
    }
    if (manh) ketQua.push({ ten: hieu.ten, mien: hieu.mien, ...manh });
  }
  return ketQua;
}

export const MUC = { KHONG_AP_DUNG: "khong-ap-dung", AN_TOAN: "an-toan", DANG_NGO: "dang-ngo", NGUY_HIEM: "nguy-hiem" };

// biChan: mục khớp trong danh sách chặn (hoặc null). diemUrl: 0..1 từ urlScore.js.
export const NGUONG_URL_DANG_NGO = 0.5;

function danhGiaThuongHieu({ pageUrl, tinHieu, cauHinh, biChan = null, diemUrl = null }) {
  const lyDo = [];
  if (biChan) {
    return { muc: MUC.NGUY_HIEM, lyDo: [`Địa chỉ nằm trong danh sách lừa đảo ChongLuaDao (${biChan}).`] };
  }
  if (!tinHieu.truongNhay?.length) {
    return { muc: MUC.KHONG_AP_DUNG, lyDo: ["Trang không có ô mật khẩu, OTP, thẻ hoặc CCCD/SĐT."] };
  }

  const mienTrang = mienDangKy(pageUrl);
  if (!mienTrang) return { muc: MUC.AN_TOAN, lyDo: ["Không xác định được miền đăng ký (IP hoặc nội bộ)."] };

  if (cauHinh.congThanhToan.includes(mienTrang)) {
    return { muc: MUC.AN_TOAN, lyDo: [`${mienTrang} là cổng thanh toán trong danh sách trắng.`] };
  }

  const khop = timThuongHieu(tinHieu, cauHinh.thuongHieu);
  const sai = khop.filter((h) => !h.mien.includes(mienTrang));

  if (!khop.length) {
    if (diemUrl && diemUrl.diem >= NGUONG_URL_DANG_NGO) return { muc: MUC.DANG_NGO, lyDo: diemUrl.lyDo };
    return { muc: MUC.AN_TOAN, lyDo: ["Trang không tự nhận thương hiệu nào trong danh sách."] };
  }
  if (!sai.length) return { muc: MUC.AN_TOAN, lyDo: ["Thương hiệu tự nhận khớp miền chính chủ."], chinhChu: true };

  const manh = sai.filter((h) => h.manh === "manh");
  for (const h of sai) lyDo.push(`Trang tự nhận ${h.ten} (${h.nguon}) nhưng miền ${mienTrang} không thuộc ${h.mien.join(", ")}.`);

  return { muc: manh.length ? MUC.NGUY_HIEM : MUC.DANG_NGO, lyDo, thuongHieu: sai.map((h) => h.ten) };
}

const THU_TU_MUC = [MUC.KHONG_AP_DUNG, MUC.AN_TOAN, MUC.DANG_NGO, MUC.NGUY_HIEM];

// Gộp kết quả so thương hiệu với phân tích hành vi (nhóm B, C, D) lấy từ features.js.
// Hành vi chỉ NÂNG mức cảnh báo, không bao giờ hạ; cổng thanh toán trong danh sách trắng và trang bị chặn đã được xử lý trước.
export function danhGia(tham) {
  const kq = danhGiaThuongHieu(tham);
  const hv = tham.tinHieu.hanhVi;
  if (!hv || kq.muc === MUC.KHONG_AP_DUNG || kq.muc === MUC.NGUY_HIEM) return kq;
  if (kq.lyDo.length === 1 && /danh sách trắng/.test(kq.lyDo[0])) return kq;
  // Mô hình học máy chỉ được nâng lên "đáng ngờ", và không bao giờ áp lên trang đã khớp miền chính chủ.
  const mh = tham.mauHinh;
  // Phải có thêm ít nhất 1 tín hiệu hành vi mức vừa/mạnh: mô hình một mình dễ báo nhầm ở trang đơn giản chưa từng thấy khi huấn luyện
  // (trên 1.500 trang hợp lệ của tập test, "mô hình ≥0,95 và ≥1 tín hiệu" cho 0 báo nhầm, recall 48%).
  const coTinHieuPhu = hv.tinHieu.some((t) => t.manh !== "yeu");
  if (mh && coTinHieuPhu && !kq.chinhChu && mh.xacSuat >= mh.nguong && kq.muc !== MUC.DANG_NGO && hv.ketLuan !== "nguy-hiem") {
    return { ...kq, muc: MUC.DANG_NGO, lyDo: [`Mô hình học máy đánh giá trang giống trang lừa đảo (điểm ${Math.round(mh.xacSuat * 100)}%).`, ...hv.tinHieu.filter((t) => t.manh !== "yeu").map((t) => t.moTa)], diemMoHinh: mh.xacSuat };
  }

  const mucHv = hv.ketLuan === "nguy-hiem" ? MUC.NGUY_HIEM : hv.ketLuan === "dang-ngo" ? MUC.DANG_NGO : null;
  if (!mucHv || THU_TU_MUC.indexOf(mucHv) <= THU_TU_MUC.indexOf(kq.muc)) {
    return kq;
  }
  const lyDoHv = hv.tinHieu.filter((t) => t.manh !== "yeu").map((t) => t.moTa);
  const daCoKhopThuongHieu = kq.muc === MUC.DANG_NGO;
  return { ...kq, muc: mucHv, lyDo: [...(daCoKhopThuongHieu ? kq.lyDo : []), ...lyDoHv], nguonHanhVi: hv.tinHieu.map((t) => t.ma) };
}

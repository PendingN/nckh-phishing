// Logic thuần của máy chủ tùy chọn, tách khỏi HTTP để dễ kiểm thử.
import { nap, tra } from "../extension/blocklist.js";
import { mienDangKy } from "../extension/detect.js";

export function taoBoKiemTra({ vanBanChan, vanBanNoiBo = "", traRdap }) {
  const dsChung = nap(vanBanChan);
  const dsNoiBo = nap(vanBanNoiBo);
  const boNho = new Map(); // mien -> { tuoiNgay, luc }

  async function tuoiTenMien(mien) {
    const cu = boNho.get(mien);
    if (cu && Date.now() - cu.luc < 24 * 3600e3) return cu.tuoiNgay;
    let tuoiNgay = null;
    try {
      const ngayDangKy = await traRdap(mien); // Date hoặc null
      if (ngayDangKy) tuoiNgay = Math.floor((Date.now() - ngayDangKy.getTime()) / 86400e3);
    } catch { /* không tra được thì bỏ qua, không làm hỏng kết quả */ }
    boNho.set(mien, { tuoiNgay, luc: Date.now() });
    return tuoiNgay;
  }

  // Chỉ nhận tên miền đăng ký, không nhận URL đầy đủ hay nội dung trang (giữ riêng tư).
  return async function kiemTra(mienGui) {
    const mien = mienDangKy(String(mienGui ?? "").toLowerCase());
    if (!mien) return { muc: "khong-ro", lyDo: ["Tên miền không hợp lệ."] };

    const lyDo = [];
    const trongNoiBo = tra(dsNoiBo, `https://${mien}/`);
    const trongChung = tra(dsChung, `https://${mien}/`);
    if (trongNoiBo) return { muc: "nguy-hiem", lyDo: [`${mien} nằm trong danh sách chặn nội bộ của doanh nghiệp.`], tuoiNgay: null };
    if (trongChung) return { muc: "nguy-hiem", lyDo: [`${mien} nằm trong danh sách ChongLuaDao.`], tuoiNgay: null };

    const tuoiNgay = await tuoiTenMien(mien);
    if (tuoiNgay !== null && tuoiNgay < 30) {
      lyDo.push(`Tên miền ${mien} mới đăng ký ${tuoiNgay} ngày trước.`);
      return { muc: tuoiNgay < 7 ? "dang-ngo-cao" : "dang-ngo", lyDo, tuoiNgay };
    }
    return { muc: "khong-ro", lyDo: tuoiNgay === null ? ["Không tra được tuổi tên miền."] : [], tuoiNgay };
  };
}

export async function traRdapMacDinh(mien) {
  const r = await fetch(`https://rdap.org/domain/${encodeURIComponent(mien)}`, { signal: AbortSignal.timeout(4000), headers: { accept: "application/rdap+json" } });
  if (!r.ok) return null;
  const d = await r.json();
  const dk = (d.events ?? []).find((e) => e.eventAction === "registration");
  return dk ? new Date(dk.eventDate) : null;
}

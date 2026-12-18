// Điểm URL rẻ, dựa trên luật, trả về 0..1. Chỉ là bước tạm thời: M4 sẽ thay bằng mô hình LR/GBDT.
import { parse } from "./vendor/tldts.js";
import { boDau } from "./detect.js";

const TLD_RUI_RO = new Set(["top", "xyz", "icu", "click", "cfd", "sbs", "shop", "live", "site", "online", "vip", "cc", "tk", "ml", "ga", "cf", "gq"]);
const TU_KHOA = ["login", "signin", "verify", "xacminh", "xacthuc", "otp", "secure", "update", "capnhat", "account", "taikhoan", "ebanking", "banking"];

export function diemUrl(urlThuan, tenMienChinhChu = []) {
  let u;
  try { u = new URL(urlThuan); } catch { return { diem: 0, lyDo: [] }; }
  const p = parse(u.hostname, { allowPrivateDomains: true });
  const lyDo = [];
  let diem = 0;
  const them = (g, s) => { diem += g; lyDo.push(s); };

  if (p.isIp) them(0.35, "Địa chỉ dùng IP thay cho tên miền.");
  if (u.username || u.password || urlThuan.includes("@")) them(0.25, "URL chứa ký tự @ hoặc thông tin đăng nhập.");
  if (u.hostname.includes("xn--")) them(0.2, "Tên miền dùng punycode.");
  if (p.publicSuffix && TLD_RUI_RO.has(p.publicSuffix.split(".").pop())) them(0.2, `Đuôi .${p.publicSuffix} thường bị lạm dụng.`);
  if (p.subdomain && p.subdomain.split(".").length >= 3) them(0.15, "Nhiều lớp tên miền phụ.");
  if ((p.domain ?? "").split("-").length >= 3) them(0.15, "Tên miền có nhiều dấu gạch ngang.");

  const khongDau = boDau(u.hostname + u.pathname).replace(/[^a-z0-9]/g, "");
  const nhieuTuKhoa = TU_KHOA.filter((k) => khongDau.includes(k)).length;
  if (nhieuTuKhoa >= 2) them(0.15, "URL chứa nhiều từ khóa đăng nhập/xác minh.");
  else if (nhieuTuKhoa === 1) them(0.05, "URL chứa từ khóa đăng nhập/xác minh.");

  // Tên miền chính chủ xuất hiện trong phần tên miền phụ hoặc đường dẫn nhưng không phải miền đăng ký.
  const dang = new Set(tenMienChinhChu.map((m) => m.split(".")[0]));
  const phanGia = boDau((p.subdomain ?? "") + "." + u.pathname);
  for (const ten of dang) {
    if (ten.length >= 4 && phanGia.includes(ten) && !(p.domain ?? "").includes(ten)) { them(0.3, `Chứa "${ten}" ngoài miền đăng ký.`); break; }
  }
  if (urlThuan.length > 100) them(0.05, "URL dài.");

  return { diem: Math.min(1, diem), lyDo };
}

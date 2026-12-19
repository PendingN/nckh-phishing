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

// Host có phải một tên miền thật để kiểm tra không (dùng cho chữ người dùng bôi đen): đuôi phải nằm trong danh sách
// hậu tố công khai (Public Suffix List), để "features.js" hay "node.js" không bị coi là địa chỉ web. Số IP và *.localhost
// (trang demo) cũng được nhận.
export function laTenMienCongKhai(host) {
  const h = String(host ?? "").toLowerCase().replace(/\.$/, "");
  if (!h || h.length > 253) return false;
  if (h === "localhost" || h.endsWith(".localhost")) return true;
  try {
    const p = parse(h, TUY_CHON_MIEN);
    if (p.isIp) return true;
    return !!p.domain && (p.isIcann === true || p.isPrivate === true);
  } catch {
    return false;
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

// Điểm mô hình tối thiểu để luật hành vi mức "vừa" được phép nâng lên "đáng ngờ" (mô hình nghiêng về phishing).
export const NGUONG_MO_HINH_HO_TRO = 0.5;

const THU_TU_MUC = [MUC.KHONG_AP_DUNG, MUC.AN_TOAN, MUC.DANG_NGO, MUC.NGUY_HIEM];

// Trang thuộc cổng thanh toán trong danh sách trắng, hoặc tự nhận thương hiệu và đúng là miền chính chủ:
// không bao giờ cảnh báo bằng mô hình hay hành vi (báo nhầm trên trang ngân hàng thật là rủi ro lớn nhất).
function laTrangDuocTin({ pageUrl, tinHieu, cauHinh }) {
  const mienTrang = mienDangKy(pageUrl);
  if (!mienTrang) return true;
  if (cauHinh.congThanhToan.includes(mienTrang)) return true;
  if (cauHinh.thuongHieu.some((h) => h.mien.includes(mienTrang))) return true;
  const khop = timThuongHieu(tinHieu, cauHinh.thuongHieu);
  return khop.length > 0 && khop.every((h) => h.mien.includes(mienTrang));
}

// Miền phổ biến (Chrome UX Report, top origin toàn cầu): mô hình học máy KHÔNG được cảnh báo một mình trên các miền này,
// vì báo nhầm của mô hình tập trung ở website thật ít gặp trong dữ liệu huấn luyện. Danh sách chặn, so thương hiệu và
// tín hiệu hành vi mạnh vẫn áp dụng bình thường.
// Ngoại lệ: dịch vụ cho người dùng tự đăng nội dung/biểu mẫu (Google Docs/Forms/Sites, SharePoint, Dropbox, nền tảng dựng web...)
// bị kẻ lừa đảo lạm dụng nhiều, nên không bao giờ được miễn dù miền rất phổ biến.
const NOI_DUNG_NGUOI_DUNG = /(^|\.)(docs\.google\.com|sites\.google\.com|forms\.gle|drive\.google\.com|storage\.googleapis\.com|firebasestorage\.googleapis\.com|script\.google\.com|sharepoint\.com|onedrive\.live\.com|1drv\.ms|forms\.office\.com|dropbox\.com|dropboxusercontent\.com|box\.com|notion\.so|notion\.site|canva\.com|canva\.site|wixsite\.com|weebly\.com|webflow\.io|blogspot\.com|wordpress\.com|github\.io|gitbook\.io|jotform\.com|typeform\.com|surveymonkey\.com|zoho\.com|zfrmz\.com|amazonaws\.com|windows\.net|cloudfront\.net|web\.app|firebaseapp\.com|pages\.dev|workers\.dev|vercel\.app|netlify\.app|glitch\.me|r2\.dev|ipfs\.io|dweb\.link|translate\.goog|telegra\.ph|linktr\.ee|bit\.ly|t\.co|tinyurl\.com)$/i;

export function laMienPhoBien(pageUrl, tapPhoBien) {
  if (!tapPhoBien?.size) return false;
  let host;
  try { host = new URL(pageUrl).hostname.toLowerCase(); } catch { return false; }
  if (NOI_DUNG_NGUOI_DUNG.test(host)) return false;
  const mien = mienDangKy(host);
  return !!mien && tapPhoBien.has(mien);
}

// Lý do dễ hiểu cho cảnh báo của mô hình, lấy từ các đặc trưng nổi bật của trang (tối đa 3 dòng).
export function lyDoMoHinh(dt = {}) {
  const ds = [];
  if (dt.d_wallet_lure >= 1) ds.push("Trang yêu cầu kết nối ví hoặc nhập cụm khôi phục (seed phrase).");
  if (dt.i_top_ext_in_title) ds.push("Tiêu đề trang mang tên một thương hiệu khác, và phần lớn liên kết/ảnh trỏ về miền của thương hiệu đó (dấu hiệu trang sao chép).");
  if (dt.u_free_host) ds.push("Trang đặt trên nền tảng tạo web miễn phí, ai cũng tạo được địa chỉ kiểu này.");
  if (dt.u_cloud_storage) ds.push("Trang là một tệp HTML đặt trên kho lưu trữ đám mây, không phải website của tổ chức.");
  if (dt.u_form_builder) ds.push("Trang là biểu mẫu dựng bằng công cụ tạo form, không phải trang đăng nhập thật.");
  if (dt.u_query_email) ds.push("Địa chỉ trang chứa sẵn email của người nhận (kiểu link gửi riêng cho nạn nhân).");
  if (!dt.i_title_empty && !dt.i_title_in_host && !dt.i_top_ext_in_title) ds.push("Tên trong tiêu đề trang không khớp với tên miền.");
  if (dt.i_favicon_ext) ds.push("Biểu tượng trang (favicon) được lấy từ miền khác.");
  if (dt.t_urgency >= 1) ds.push("Nội dung thúc ép người dùng (tài khoản bị khóa, cần xác minh gấp...).");
  if (dt.b_form_external || dt.b_script_hosts >= 2) ds.push("Dữ liệu trong form được gửi sang tên miền khác.");
  if (dt.c_obf_ident >= 20 || dt.c_eval + dt.c_decode >= 5) ds.push("Mã JavaScript bị làm rối.");
  if (dt.u_tld_risky) ds.push("Tên miền dùng đuôi thường bị lạm dụng.");
  return ds.slice(0, 3);
}

// Gộp kết quả so thương hiệu với phân tích hành vi (nhóm B, C, D) và mô hình học máy.
// Hành vi và mô hình chỉ NÂNG mức cảnh báo, không bao giờ hạ; trang bị chặn, cổng thanh toán trong danh sách trắng
// và trang đúng miền chính chủ đã được xử lý trước.
//
// v0.10: mô hình chấm MỌI trang (không chỉ trang có ô nhạy cảm), vì 85% trang phishing trong PhreshPhish không có ô
// mật khẩu/OTP/thẻ trong HTML (trang thu email, trang trung gian, mồi nhử ví, form dựng bằng JS...).
// Hai ngưỡng chọn trên validation theo thời gian: "đáng ngờ" ở FPR 0,1%, "nguy hiểm" ở FPR 0,01%.
export function danhGia(tham) {
  const kq = danhGiaThuongHieu(tham);
  if (kq.muc === MUC.NGUY_HIEM || kq.chinhChu) return kq;
  if (laTrangDuocTin(tham)) return kq;
  let ketQua = kq;

  // 1. Luật hành vi (nhóm B, C, D): chỉ áp cho trang có ô nhạy cảm. Tín hiệu mạnh (Telegram, Discord, gửi tới IP...)
  // đủ một mình; kết luận "đáng ngờ" từ tín hiệu vừa thì phải được mô hình đồng tình (điểm >= NGUONG_MO_HINH_HO_TRO),
  // vì trên PhreshPhish riêng luật này gây 0,28% báo nhầm (form gửi sang miền khác, bài viết nói về seed phrase...).
  const hv = tham.tinHieu.hanhVi;
  const mh = tham.mauHinh;
  if (hv && kq.muc !== MUC.KHONG_AP_DUNG) {
    const moHinhDongTinh = !mh || mh.xacSuat >= NGUONG_MO_HINH_HO_TRO;
    const mucHv = hv.ketLuan === "nguy-hiem" ? MUC.NGUY_HIEM : hv.ketLuan === "dang-ngo" && moHinhDongTinh ? MUC.DANG_NGO : null;
    if (mucHv && THU_TU_MUC.indexOf(mucHv) > THU_TU_MUC.indexOf(ketQua.muc)) {
      const lyDoHv = hv.tinHieu.filter((t) => t.manh !== "yeu").map((t) => t.moTa);
      const daCoKhopThuongHieu = ketQua.muc === MUC.DANG_NGO;
      ketQua = { ...ketQua, muc: mucHv, lyDo: [...(daCoKhopThuongHieu ? ketQua.lyDo : []), ...lyDoHv], nguonHanhVi: hv.tinHieu.map((t) => t.ma) };
    }
  }

  // 2. Mô hình học máy trên mọi trang.
  if (mh && mh.nguong != null && mh.xacSuat >= mh.nguong && !laMienPhoBien(tham.pageUrl, tham.mienPhoBien)) {
    const mucMh = mh.nguongNguyHiem != null && mh.xacSuat >= mh.nguongNguyHiem ? MUC.NGUY_HIEM : MUC.DANG_NGO;
    if (THU_TU_MUC.indexOf(mucMh) > THU_TU_MUC.indexOf(ketQua.muc)) {
      const lyDo = [`Mô hình học máy đánh giá trang rất giống trang lừa đảo (điểm ${Math.round(mh.xacSuat * 100)}%).`, ...lyDoMoHinh(hv?.dacTrung)];
      const giuLyDoCu = ketQua.muc === MUC.DANG_NGO ? ketQua.lyDo : [];
      ketQua = { ...ketQua, muc: mucMh, lyDo: [...lyDo, ...giuLyDoCu], diemMoHinh: mh.xacSuat };
    }
  }
  return ketQua;
}

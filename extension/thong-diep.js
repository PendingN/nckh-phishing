// Soạn nội dung cảnh báo cho người dùng (logic thuần, không gọi Chrome API: dùng được trong service worker,
// trang chặn canh-bao.html và test Node).
//
// Cơ sở thiết kế (chi tiết ở docs/thiet-ke-canh-bao.md):
// - Tiêu đề bắt đầu bằng việc cần làm ("Đừng nhập mật khẩu..."), nêu HẬU QUẢ cụ thể thay vì thuật ngữ
//   (Harbach và cộng sự 2013; Felt và cộng sự 2015; NEAT của Microsoft).
// - Lý do viết bằng lời thường, tối đa 2 dòng; lý do kỹ thuật (điểm mô hình, tên luật) để trong "Chi tiết".
// - Tách và làm nổi bật tên miền đăng ký, đặt cạnh địa chỉ chính thức của thương hiệu bị giả
//   (Lin và cộng sự 2011: tô đậm tên miền chỉ có tác dụng khi được chỉ thẳng cho người dùng xem).
// - Đưa ra lối thoát an toàn có ích: "Đến trang chính thức của X" (người dùng thường vượt cảnh báo vì muốn làm xong việc).
// - Mẹo ngắn đúng lúc bị lừa ("khoảnh khắc dễ học", Kumaraguru và cộng sự 2007/2009).
import { parse } from "./vendor/tldts.js";

const TUY_CHON = { allowPrivateDomains: true };

// Phân loại lý do (chuỗi lý do do chính tiện ích sinh ra trong detect.js, typosquat.js, urlScore.js, features.js, background.js).
const LOAI_LY_DO = [
  ["ds-chan", /ChongLuaDao/i],
  ["thuong-hieu", /^Trang tự nhận .+ nhưng miền/],
  ["nhai", /mượn tên|khi đổi các ký tự dễ nhầm|quốc tế hóa|chỉ khác .+ vài ký tự|nằm trong tên miền phụ|ghép tên|nhưng chính chủ là/],
  ["chu-khac-dich", /^Chữ hiển thị là /],
  ["gui-du-lieu", /Telegram|Discord|IP trần|mailto/i],
  ["vi-crypto", /seed phrase|cụm khôi phục|kết nối ví/i],
  ["hoi-the", /số thẻ\/CVV|loại thông tin nhạy cảm/i],
  ["mo-hinh", /Mô hình học máy/],
  ["rut-gon", /Link rút gọn/],
  ["url", /IP thay cho tên miền|ký tự @|punycode|thường bị lạm dụng|lớp tên miền phụ|gạch ngang|từ khóa đăng nhập|ngoài miền đăng ký|URL dài/]
];

export function phanLoaiLyDo(ly) {
  for (const [loai, mau] of LOAI_LY_DO) if (mau.test(ly)) return loai;
  return "khac";
}

// Thứ tự ưu tiên khi chọn lý do chính để hiển thị (bằng chứng rõ nhất trước).
const UU_TIEN = ["ds-chan", "thuong-hieu", "nhai", "chu-khac-dich", "gui-du-lieu", "vi-crypto", "hoi-the", "mo-hinh", "url", "rut-gon", "khac"];

// Tách host thành phần đầu (mờ) và tên miền đăng ký (đậm): "vietcombank.com.vn.xac-minh.top" -> ["vietcombank.com.vn.", "xac-minh.top"].
export function tachDiaChi(urlHoacHost) {
  let host = String(urlHoacHost ?? "");
  try { if (host.includes("/")) host = new URL(host).hostname; } catch { /* giữ nguyên */ }
  host = host.toLowerCase().replace(/\.$/, "");
  let mien = null;
  if (host === "localhost" || host.endsWith(".localhost")) mien = host.split(".").slice(-2).join(".");
  else { try { mien = parse(host, TUY_CHON).domain || null; } catch { mien = null; } }
  if (!mien || !host.endsWith(mien)) return { host, truoc: "", mien: host };
  return { host, truoc: host.slice(0, host.length - mien.length), mien };
}

function timThuongHieu(ten, cauHinh) {
  if (!ten || !cauHinh) return null;
  const ds = [...(cauHinh.thuongHieu ?? []), ...(cauHinh.thuongHieuToanCau ?? [])];
  return ds.find((h) => h.ten === ten) ?? null;
}

// Lấy tên thương hiệu bị giả: ưu tiên trường có cấu trúc, nếu không thì đọc từ câu lý do.
function tenThuongHieu({ thuongHieu, lyDo = [] }, cauHinh) {
  const ten = Array.isArray(thuongHieu) ? thuongHieu[0] : thuongHieu;
  if (ten) return ten;
  const ds = [...(cauHinh?.thuongHieu ?? []), ...(cauHinh?.thuongHieuToanCau ?? [])];
  for (const ly of lyDo) {
    const m = ly.match(/^Trang tự nhận (.+?) \(/) || ly.match(/mượn tên (.+?) nhưng/) || ly.match(/^(.+?) nằm trong tên miền phụ/) || ly.match(/ghép tên (.+?) vào/);
    if (m && ds.some((h) => h.ten === m[1])) return m[1];
  }
  return null;
}

const TEN_O = {
  "mat-khau": "mật khẩu",
  otp: "mã OTP",
  the: "số thẻ",
  "cccd-sdt": "số CCCD hay số điện thoại",
  "vi-crypto": "cụm khôi phục ví"
};
const THU_TU_O = ["vi-crypto", "otp", "the", "mat-khau", "cccd-sdt"];

function oChinh(truongNhay = []) {
  return THU_TU_O.find((o) => truongNhay.includes(o)) ?? null;
}

function hauQua(o, thuongHieu) {
  const tk = thuongHieu ? `tài khoản ${thuongHieu}` : "tài khoản";
  switch (o) {
    case "vi-crypto": return "Ai có cụm khôi phục là lấy được toàn bộ tài sản trong ví, và không thể đòi lại.";
    case "otp": return `Có mã OTP, kẻ gian xác nhận được giao dịch chuyển tiền từ ${tk} của bạn.`;
    case "the": return "Số thẻ và mã CVV đủ để kẻ gian thanh toán bằng thẻ của bạn.";
    case "mat-khau": return `Có mật khẩu, kẻ gian đăng nhập được ${tk} của bạn và chuyển tiền hoặc đổi mật khẩu.`;
    case "cccd-sdt": return "Số CCCD và số điện thoại có thể bị dùng để mở tài khoản, vay tiền hoặc lừa người thân của bạn.";
    default: return "Mật khẩu, mã OTP hay số thẻ nhập ở đây có thể rơi vào tay kẻ gian.";
  }
}

function lyDoDeHieu(loai, lyGoc, { thuongHieu, diaChi }) {
  const th = thuongHieu ?? "một tổ chức khác";
  switch (loai) {
    case "ds-chan": return "Địa chỉ này đã bị cộng đồng báo cáo là lừa đảo (danh sách ChongLuaDao).";
    case "thuong-hieu": return `Trang dùng tên và giao diện của ${th}, nhưng địa chỉ ${diaChi.mien} không thuộc ${th}.`;
    case "nhai": return `Địa chỉ ${diaChi.mien} được viết na ná trang của ${th} để đánh lừa mắt người đọc.`;
    case "chu-khac-dich": {
      const m = lyGoc.match(/^Chữ hiển thị là (\S+) nhưng liên kết thật đi tới (\S+?)\.?$/);
      return m ? `Chữ trên liên kết ghi ${m[1]}, nhưng bấm vào sẽ đi tới ${m[2]}.` : lyGoc;
    }
    case "gui-du-lieu": return "Thông tin bạn nhập sẽ bị gửi thẳng cho người lạ (qua Telegram, Discord...), không phải cho tổ chức nào.";
    case "vi-crypto": return "Trang đòi kết nối ví hoặc nhập cụm khôi phục ví. Ví thật không bao giờ yêu cầu điều này trên trang web.";
    case "hoi-the": return "Trang hỏi cùng lúc nhiều thông tin nhạy cảm (số thẻ, CVV, OTP, CCCD). Tổ chức thật không hỏi gộp như vậy.";
    case "mo-hinh": return "Cách trang này được dựng rất giống các trang lừa đảo đã biết.";
    case "rut-gon": return "Đây là link rút gọn, chưa biết nó thật sự dẫn tới đâu.";
    case "url": return "Địa chỉ trang có dạng hay gặp ở trang lừa đảo (đuôi tên miền lạ, dùng số IP, nhiều từ \"xác minh\"...).";
    default: return lyGoc;
  }
}

// Mẹo theo đúng tình huống: người dùng học tốt nhất ngay lúc suýt bị lừa.
const MEO = {
  "thuong-hieu": "Muốn vào ngân hàng hay ví điện tử, hãy mở ứng dụng chính thức hoặc tự gõ địa chỉ, đừng bấm link trong tin nhắn.",
  nhai: "Kẻ gian hay đổi một chữ trong tên miền (0 thay o, rn thay m) hoặc gắn tên ngân hàng vào trước một tên miền lạ. Hãy đọc phần chữ đậm trong địa chỉ.",
  "ds-chan": "Nếu bạn nhận link này qua SMS, Zalo hay Facebook, hãy báo cho người gửi và xóa tin nhắn.",
  otp: "Ngân hàng không bao giờ hỏi mã OTP qua đường link, tin nhắn hay cuộc gọi. Ai hỏi OTP đều là lừa đảo.",
  "vi-crypto": "Cụm khôi phục ví (seed phrase) chỉ nhập trong ứng dụng ví của bạn, không bao giờ nhập trên trang web.",
  "gui-du-lieu": "Trang lừa đảo thường gửi dữ liệu về nhóm Telegram của kẻ gian ngay khi bạn bấm \"Tiếp tục\".",
  "chu-khac-dich": "Trước khi bấm, hãy rê chuột lên link để xem nó thật sự dẫn tới đâu.",
  "mo-hinh": "Thấy lời hối thúc kiểu \"tài khoản sẽ bị khóa trong 24 giờ\"? Hãy dừng lại và gọi số tổng đài in trên thẻ của bạn.",
  chung: "Công an, ngân hàng hay cơ quan thuế không bao giờ yêu cầu bạn nhập mật khẩu, OTP hay cài ứng dụng qua đường link."
};

function chonMeo(loai, o) {
  if (o === "otp" && MEO.otp) return MEO.otp;
  if (o === "vi-crypto") return MEO["vi-crypto"];
  return MEO[loai] ?? MEO.chung;
}

/**
 * Soạn cảnh báo.
 * @param {object} kq    kết quả đánh giá: { muc, lyDo, thuongHieu?, diemMoHinh?, dich?, mienDich? }
 * @param {object} ngu   ngữ cảnh: { url, truongNhay?, nguon: "trang"|"truoc-khi-tai"|"lien-ket", cauHinh? }
 */
export function soanThongDiep(kq, { url, truongNhay = [], nguon = "trang", cauHinh = null } = {}) {
  const muc = kq?.muc ?? null;
  const lyDo = (kq?.lyDo ?? []).filter(Boolean);
  const diaChi = tachDiaChi(nguon === "lien-ket" && kq?.dich ? kq.dich : url);
  const th = tenThuongHieu(kq ?? {}, cauHinh);
  const hieu = timThuongHieu(th, cauHinh);
  const laVN = !!cauHinh?.thuongHieu?.some((h) => h.ten === th);

  const phanLoai = lyDo.map((ly) => ({ ly, loai: phanLoaiLyDo(ly) }))
    .sort((a, b) => UU_TIEN.indexOf(a.loai) - UU_TIEN.indexOf(b.loai));
  const loaiChinh = phanLoai[0]?.loai ?? "khac";

  // Lý do dễ hiểu: tối đa 2, không trùng loại.
  const daCo = new Set();
  const lyDoNgan = [];
  for (const { ly, loai } of phanLoai) {
    if (daCo.has(loai) && loai !== "khac") continue;
    daCo.add(loai);
    lyDoNgan.push(lyDoDeHieu(loai, ly, { thuongHieu: th, diaChi }));
    if (lyDoNgan.length >= 2) break;
  }
  if (!lyDoNgan.length) lyDoNgan.push(muc === "nguy-hiem" ? "Trang có dấu hiệu lừa đảo rõ ràng." : "Trang có một số dấu hiệu đáng ngờ.");

  const o = oChinh(truongNhay) ?? (loaiChinh === "vi-crypto" ? "vi-crypto" : null);
  // Gọi tên tối đa 2 loại thông tin trang đang hỏi ("mật khẩu hay mã OTP"), theo thứ tự quen thuộc với người dùng.
  const cacO = ["mat-khau", "otp", "the", "cccd-sdt", "vi-crypto"].filter((x) => truongNhay.includes(x) || x === o);
  const tenO = cacO.length ? cacO.slice(0, 2).map((x) => TEN_O[x]).join(" hay ") : null;

  let tieuDe;
  if (nguon === "truoc-khi-tai") {
    tieuDe = th ? `Đã chặn một trang giả mạo ${th}` : "Đã chặn một trang lừa đảo";
  } else if (nguon === "lien-ket") {
    tieuDe = muc === "nguy-hiem" ? "Đừng mở liên kết này" : "Liên kết này đáng ngờ";
  } else if (muc === "nguy-hiem") {
    tieuDe = tenO ? `Đừng nhập ${tenO} ở trang này` : "Trang này có thể là trang lừa đảo";
  } else {
    tieuDe = tenO ? `Kiểm tra địa chỉ trước khi nhập ${tenO}` : "Trang này có điểm đáng ngờ";
  }

  const chinhChu = hieu?.mien?.length ? { ten: hieu.ten, mien: hieu.mien[0], url: `https://${hieu.mien[0]}/`, vietNam: laVN } : null;
  // Không gợi ý "trang chính thức" nếu chính trang đang xem là miền chính chủ (vd. đúng miền, chỉ bị nghi do nội dung).
  const goiYChinhChu = chinhChu && !hieu.mien.includes(diaChi.mien) ? chinhChu : null;

  const chiTiet = [...lyDo];
  if (kq?.diemMoHinh != null && !lyDo.some((l) => /Mô hình học máy/.test(l))) chiTiet.push(`Điểm mô hình học máy: ${Math.round(kq.diemMoHinh * 100)}%.`);

  return {
    muc,
    nguon,
    tieuDe,
    hauQua: nguon === "lien-ket" ? "Trang đích có thể giả mạo để lấy mật khẩu, mã OTP hoặc tiền của bạn." : hauQua(o, laVN ? th : null),
    cauHoi: muc === "nguy-hiem" ? null : `Đây có đúng là trang ${th ?? "bạn định vào"} không? Hãy đọc kỹ phần chữ đậm trong địa chỉ.`,
    lyDo: lyDoNgan,
    chiTiet,
    loai: loaiChinh,
    diaChi,
    chinhChu: goiYChinhChu,
    meo: chonMeo(loaiChinh, o)
  };
}

// So khớp tên miền người dùng gõ để mở khóa "vẫn ở lại" (rào cản có chủ đích: buộc đọc đúng tên miền).
export function khopTenMien(nhap, mien) {
  const chuan = (s) => String(s ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").replace(/\.$/, "");
  return !!mien && chuan(nhap) === chuan(mien);
}

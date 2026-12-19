// Chạy: node --test tests/thong-diep.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { soanThongDiep, tachDiaChi, phanLoaiLyDo, khopTenMien } from "../extension/thong-diep.js";
import { capNhatThongKe, tomTatThongKe, thongKeRong } from "../extension/thong-ke.js";

const d = JSON.parse(readFileSync(new URL("../extension/brands.json", import.meta.url), "utf8"));
const cauHinh = { thuongHieu: d.thuongHieu, thuongHieuToanCau: d.thuongHieuToanCau, congThanhToan: d.congThanhToan };

// Từ kỹ thuật không được xuất hiện ở phần chính của cảnh báo (Harbach 2013: thuật ngữ là nguyên nhân lớn nhất gây khó hiểu).
const THUAT_NGU = /phishing|học máy|miền đăng ký|punycode|typosquat|token|webhook|DNR|URL|%/i;
const phanChinh = (td) => [td.tieuDe, td.hauQua, td.cauHoi ?? "", ...td.lyDo].join(" | ");

test("tách tên miền đăng ký để tô đậm", () => {
  assert.deepEqual(tachDiaChi("https://vietcombank.com.vn.xac-minh.top/login"), { host: "vietcombank.com.vn.xac-minh.top", truoc: "vietcombank.com.vn.", mien: "xac-minh.top" });
  assert.deepEqual(tachDiaChi("ebank.vietcombank.com.vn"), { host: "ebank.vietcombank.com.vn", truoc: "ebank.", mien: "vietcombank.com.vn" });
  assert.equal(tachDiaChi("http://abc.pages.dev/").mien, "abc.pages.dev");
  assert.equal(tachDiaChi("http://10.0.0.1/").mien, "10.0.0.1");
});

test("giả thương hiệu: tiêu đề hành động, hậu quả cụ thể, gợi ý trang chính thức", () => {
  const td = soanThongDiep({ muc: "nguy-hiem", lyDo: ["Trang tự nhận Vietcombank (tiêu đề) nhưng miền vn-sc.top không thuộc vietcombank.com.vn, vietcombank.vn."], thuongHieu: ["Vietcombank"] },
    { url: "https://vietcombank.vn-sc.top/", truongNhay: ["mat-khau"], cauHinh });
  assert.equal(td.tieuDe, "Đừng nhập mật khẩu ở trang này");
  assert.match(td.hauQua, /tài khoản Vietcombank/);
  assert.equal(td.chinhChu.url, "https://vietcombank.com.vn/");
  assert.equal(td.diaChi.mien, "vn-sc.top");
  assert.equal(td.loai, "thuong-hieu");
  assert.doesNotMatch(phanChinh(td), THUAT_NGU);
});

test("mật khẩu và OTP cùng lúc: gọi tên cả hai, mẹo về OTP", () => {
  const td = soanThongDiep({ muc: "nguy-hiem", lyDo: ["Địa chỉ nằm trong danh sách lừa đảo ChongLuaDao (x.top)."] }, { url: "https://x.top/", truongNhay: ["otp", "mat-khau"], cauHinh });
  assert.equal(td.tieuDe, "Đừng nhập mật khẩu hay mã OTP ở trang này");
  assert.match(td.meo, /OTP/);
  assert.equal(td.chinhChu, null);
});

test("mô hình học máy: lý do bằng lời thường, điểm số chỉ nằm trong chi tiết", () => {
  const td = soanThongDiep({ muc: "dang-ngo", lyDo: ["Mô hình học máy đánh giá trang rất giống trang lừa đảo (điểm 99%).", "Trang đặt trên nền tảng tạo web miễn phí, ai cũng tạo được địa chỉ kiểu này."], diemMoHinh: 0.99 },
    { url: "https://abc.vercel.app/", truongNhay: [], cauHinh });
  assert.equal(td.tieuDe, "Trang này có điểm đáng ngờ");
  assert.match(td.cauHoi, /chữ đậm/);
  assert.doesNotMatch(phanChinh(td), THUAT_NGU);
  assert.ok(td.chiTiet.some((l) => /99%/.test(l)));
});

test("tên miền nhái và trang chặn trước khi tải", () => {
  const td = soanThongDiep({ muc: "nguy-hiem", lyDo: ["Tên miền vietcornbank.com.vn giống vietcombank.com.vn khi đổi các ký tự dễ nhầm (0/o, 1/l, rn/m)."], thuongHieu: "Vietcombank" },
    { url: "http://vietcornbank.com.vn/", nguon: "truoc-khi-tai", cauHinh });
  assert.equal(td.tieuDe, "Đã chặn một trang giả mạo Vietcombank");
  assert.equal(td.loai, "nhai");
  assert.match(td.lyDo[0], /na ná/);
  assert.equal(td.chinhChu.mien, "vietcombank.com.vn");
});

test("trang đúng miền chính chủ thì không gợi ý 'đến trang chính thức'", () => {
  const td = soanThongDiep({ muc: "dang-ngo", lyDo: ["x"], thuongHieu: "MoMo" }, { url: "https://momo.vn/", cauHinh });
  assert.equal(td.chinhChu, null);
});

test("liên kết: chữ hiển thị khác đích", () => {
  const td = soanThongDiep({ muc: "nguy-hiem", lyDo: ["Chữ hiển thị là vietcombank.com.vn nhưng liên kết thật đi tới evil.top."], dich: "https://evil.top/a" }, { url: "https://mail.google.com/", nguon: "lien-ket", cauHinh });
  assert.equal(td.tieuDe, "Đừng mở liên kết này");
  assert.equal(td.diaChi.mien, "evil.top");
  assert.match(td.lyDo[0], /ghi vietcombank\.com\.vn, nhưng bấm vào sẽ đi tới evil\.top/);
});

test("phân loại mọi lý do do tiện ích sinh ra", () => {
  assert.equal(phanLoaiLyDo("Script chứa token bot Telegram: dữ liệu nhập có thể bị gửi về bot của kẻ lừa đảo."), "gui-du-lieu");
  assert.equal(phanLoaiLyDo("Trang yêu cầu kết nối ví hoặc nhập cụm khôi phục (seed phrase)."), "vi-crypto");
  assert.equal(phanLoaiLyDo("vietcombank nằm trong tên miền phụ của vn-sc.top, không phải miền chính chủ (vietcombank.com.vn)."), "nhai");
  assert.equal(phanLoaiLyDo("Đuôi .top thường bị lạm dụng."), "url");
});

test("rào cản gõ lại tên miền", () => {
  assert.ok(khopTenMien(" VN-SC.top ", "vn-sc.top"));
  assert.ok(khopTenMien("https://www.vn-sc.top/", "vn-sc.top"));
  assert.ok(!khopTenMien("vietcombank.com.vn", "vn-sc.top"));
  assert.ok(!khopTenMien("", ""));
});

test("thống kê: đếm, tỉ lệ làm theo, trung vị thời gian", () => {
  let tk = thongKeRong(0);
  for (const sk of [
    { beMat: "hop-thoai", muc: "nguy-hiem", hanhDong: "hien" }, { beMat: "hop-thoai", muc: "nguy-hiem", hanhDong: "hien" },
    { beMat: "hop-thoai", muc: "nguy-hiem", hanhDong: "hien" }, { beMat: "hop-thoai", muc: "nguy-hiem", hanhDong: "roi-di", ms: 2000 },
    { beMat: "hop-thoai", muc: "nguy-hiem", hanhDong: "trang-chinh-thuc", ms: 4000 }, { beMat: "hop-thoai", muc: "nguy-hiem", hanhDong: "o-lai", ms: 9000 },
    { beMat: "khong-ton-tai", muc: "nguy-hiem", hanhDong: "hien" }
  ]) tk = capNhatThongKe(tk, sk);
  const [g] = tomTatThongKe(tk);
  assert.deepEqual({ hien: g.hien, lamTheo: g.lamTheo, vuotQua: g.vuotQua }, { hien: 3, lamTheo: 2, vuotQua: 1 });
  assert.equal(Math.round(g.tiLeLamTheo * 100), 67);
  assert.equal(g.trungViMsLamTheo, 3000);
  assert.equal(JSON.stringify(tk).includes("http"), false);
});

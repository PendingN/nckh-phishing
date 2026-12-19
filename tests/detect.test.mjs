// Chạy: node --test tests/detect.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { danhGia, MUC, laTenMienCongKhai } from "../extension/detect.js";

const d = JSON.parse(readFileSync(new URL("../extension/brands.json", import.meta.url), "utf8"));
const cauHinh = { thuongHieu: d.thuongHieu, congThanhToan: d.congThanhToan };
const base = { headings: [], logo: [], mienFavicon: null, mienFormDich: [], siteName: "" };
const chay = (pageUrl, tinHieu) => danhGia({ pageUrl, cauHinh, tinHieu: { ...base, ...tinHieu } }).muc;

test("không có ô nhạy cảm thì không áp dụng", () => {
  assert.equal(chay("https://evil.top/", { truongNhay: [], title: "Vietcombank" }), MUC.KHONG_AP_DUNG);
});
test("giả Vietcombank trên miền lạ -> nguy hiểm", () => {
  assert.equal(chay("https://vietcombank.vn-sc.top/login", { truongNhay: ["mat-khau"], title: "Đăng nhập VCB Digibank" }), MUC.NGUY_HIEM);
});
test("trang Vietcombank thật (subdomain) -> an toàn", () => {
  assert.equal(chay("https://vcbdigibank.vietcombank.com.vn/login", { truongNhay: ["mat-khau"], title: "Đăng nhập VCB Digibank" }), MUC.AN_TOAN);
});
test("logo tải từ miền chính chủ nhưng trang là miền lạ -> nguy hiểm", () => {
  assert.equal(chay("https://xyz.pages.dev/", { truongNhay: ["otp"], title: "Xác thực", logo: [{ alt: "", tenTep: "a", mienAnh: "momo.vn" }] }), MUC.NGUY_HIEM);
});
test("cổng thanh toán hiện tên ngân hàng -> an toàn", () => {
  assert.equal(chay("https://sandbox.vnpayment.vn/pay", { truongNhay: ["the"], title: "Thanh toán", logo: [{ alt: "Vietcombank", tenTep: "", mienAnh: null }] }), MUC.AN_TOAN);
});
test("chỉ nhắc thương hiệu trong đề mục -> đáng ngờ, không phải nguy hiểm", () => {
  assert.equal(chay("https://shop.example.vn/", { truongNhay: ["the"], title: "Cửa hàng", headings: ["Thanh toán bằng MoMo"] }), MUC.DANG_NGO);
});
test("trang không liên quan thương hiệu -> an toàn", () => {
  assert.equal(chay("https://blog.example.com/login", { truongNhay: ["mat-khau"], title: "Blog của tôi" }), MUC.AN_TOAN);
});
test("không khớp nhầm 'momo' trong từ khác", () => {
  assert.equal(chay("https://a.example.com/", { truongNhay: ["mat-khau"], title: "Momotaro Shop" }), MUC.AN_TOAN);
});

test("tên miền thật để kiểm tra khi bôi đen: đuôi phải có trong danh sách hậu tố công khai", () => {
  for (const h of ["vietcombank.com.vn", "vn-sc.top", "foo.pages.dev", "192.168.1.1", "vietcombank.vn-sc.localhost", "xn--vitcombank-n7a.com"]) assert.ok(laTenMienCongKhai(h), h);
  for (const h of ["features.js", "node.js", "e.g", "vn", "", "a..b"]) assert.ok(!laTenMienCongKhai(h), h);
});

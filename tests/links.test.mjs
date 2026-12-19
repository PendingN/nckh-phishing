// Chạy: node --test tests/links.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
await import("../extension/links.js");
import { taoBoPhatHien } from "../extension/typosquat.js";

const L = globalThis.NCKHLink;
const d = JSON.parse(readFileSync(new URL("../extension/brands.json", import.meta.url), "utf8"));
const phatHien = taoBoPhatHien({ thuongHieu: d.thuongHieu, thuongHieuToanCau: d.thuongHieuToanCau });

test("Gmail/Google: google.com/url?q=... lộ đích thật", () => {
  const g = L.giaiLienKet("https://www.google.com/url?q=https%3A%2F%2Fvietcombank.vn-sc.top%2Flogin&sa=D", "https://mail.google.com/");
  assert.equal(g.dich, "https://vietcombank.vn-sc.top/login");
  assert.ok(g.boc);
});
test("Facebook/Messenger: l.facebook.com/l.php?u=...", () => {
  assert.equal(L.giaiLienKet("https://l.facebook.com/l.php?u=https%3A%2F%2Fevil.top%2Fa&h=AT0", "https://www.facebook.com/").dich, "https://evil.top/a");
  assert.equal(L.giaiLienKet("https://lm.facebook.com/l.php?u=http%3A%2F%2Fx.example%2F", "https://x.com/").dich, "http://x.example/");
});
test("Outlook SafeLinks và Proofpoint urldefense", () => {
  assert.equal(L.giaiLienKet("https://apc01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fevil.top%2Fz&data=x", "https://a/").dich, "https://evil.top/z");
  assert.equal(L.giaiLienKet("https://urldefense.com/v3/__https://evil.top/p?a=1__;!!abc$", "https://a/").dich, "https://evil.top/p?a=1");
});
test("liên kết bọc nhiều lớp và tham số chuyển hướng chung", () => {
  const trong = "https://l.facebook.com/l.php?u=" + encodeURIComponent("https://www.google.com/url?q=" + encodeURIComponent("https://evil.top/"));
  assert.equal(L.giaiLienKet(trong, "https://a/").dich, "https://evil.top/");
  const g = L.giaiLienKet("https://dang-nhap.example/?redirect=https://evil.top/x", "https://a/");
  assert.deepEqual(g.phu, ["https://evil.top/x"]);
});
test("không phải web thì bỏ qua", () => {
  for (const h of ["javascript:alert(1)", "mailto:a@b.c", "tel:123"]) assert.equal(L.giaiLienKet(h, "https://a.example/"), null);
});
test("chữ hiển thị trông như địa chỉ", () => {
  assert.equal(L.diaChiTrongChu("https://www.vietcombank.com.vn/dang-nhap"), "www.vietcombank.com.vn");
  assert.equal(L.diaChiTrongChu("vietcombank.com.vn"), "vietcombank.com.vn");
  assert.equal(L.diaChiTrongChu("Bấm vào đây để xác minh"), null);
});

const muc = (h) => phatHien(h).muc;
test("typosquat: các kiểu nhái thương hiệu bị bắt", () => {
  for (const h of ["vietcombank.vn-sc.top", "vietcombank-xacthuc.com", "vietcombank.top", "vietcornbank.com.vn", "vietcombnak.com", "m0mo.vn", "paypa1.com", "faceb00k.com", "shopee-vn.top", "zalo-nhanqua.xyz", "hotro-vneid.top", "xn--vietcmbank-x1c.com"]) assert.equal(muc(h), "nguy-hiem", h);
});
test("typosquat: miền chính chủ và miền thường không bị báo", () => {
  for (const h of ["vietcombank.com.vn", "vcbdigibank.vietcombank.com.vn", "www.facebook.com", "m.facebook.com", "google.de", "amazon.de", "www.google.com.vn", "maple.com", "blog.example.com", "vib.vn", "zalo.me", "chat.zalo.me", "shopee.vn", "banhang.shopee.vn", "mail.google.com", "accounts.google.com"]) assert.equal(muc(h), null, h);
});
test("typosquat: tên thương hiệu ghép lỏng thì chỉ đáng ngờ", () => {
  assert.equal(muc("apple-tree.com"), "dang-ngo");
});

// ---- Kiểm tra khi bôi đen (chon-lien-ket.js) ----
const chon = (s) => L.diaChiTrongVungChon(s);
test("bôi đen: tìm tên miền trần, kể cả khi bị xuống dòng ở dấu gạch", () => {
  assert.deepEqual(chon("vietcombank.vn-sc.localhost").map((x) => x.host), ["vietcombank.vn-sc.localhost"]);
  assert.deepEqual(chon("vietcombank.vn-\nsc.localhost").map((x) => x.host), ["vietcombank.vn-sc.localhost"]);
  assert.deepEqual(chon("Truy cập vpbank.vn-sc.top/login, để mở khóa.").map((x) => x.url), ["http://vpbank.vn-sc.top/login"]);
});
test("bôi đen: địa chỉ đầy đủ, kiểu viết vô hiệu hóa và ký tự @ đánh lừa", () => {
  assert.equal(chon("Vào https://vpbank.vn-sc.top/a?b=1 ngay!")[0].url, "https://vpbank.vn-sc.top/a?b=1");
  assert.equal(chon("hxxps://vietcombank[.]vn-sc[.]top/x")[0].host, "vietcombank.vn-sc.top");
  assert.equal(chon("http://vietcombank.com.vn@evil.top/")[0].host, "evil.top");
});
test("bôi đen: email lấy tên miền gửi thư, tối đa 3 địa chỉ, không trùng", () => {
  const e = chon("Liên hệ cskh@vietc0mbank.com");
  assert.equal(e[0].kieu, "email"); assert.equal(e[0].host, "vietc0mbank.com");
  assert.equal(chon("a.com b.com c.com d.com a.com").length, 3);
  assert.equal(chon("momo.vn momo.vn").length, 1);
});
test("bôi đen: chữ thường, số, đường dẫn tệp không bị coi là địa chỉ", () => {
  for (const s of ["Bấm vào đây để xác minh", "1.5 triệu đồng", "e.g. abc", "C:\\Users\\a.txt", "xem README.md", "mailto:a", "v1.2.3"]) assert.deepEqual(chon(s), [], s);
});

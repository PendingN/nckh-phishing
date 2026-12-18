// Chạy: node --test tests/blocklist.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nap, tra } from "../extension/blocklist.js";
import { diemUrl } from "../extension/urlScore.js";
import { danhGia, MUC } from "../extension/detect.js";

const ds = nap("evil-bank.top\nsites.google.com/view/lua-dao\nhttps://pages.dev\nbad.example.com/\n");

test("miền trong danh sách và miền con đều bị chặn", () => {
  assert.equal(tra(ds, "https://evil-bank.top/login"), "evil-bank.top");
  assert.equal(tra(ds, "https://a.b.evil-bank.top/"), "evil-bank.top");
});
test("chỉ chặn đúng đường dẫn, không chặn cả host chung", () => {
  assert.ok(tra(ds, "https://sites.google.com/view/lua-dao/trang1"));
  assert.equal(tra(ds, "https://sites.google.com/view/trang-that"), null);
});
test("hậu tố công cộng bị bỏ qua", () => {
  assert.equal(ds.boQua, 1);
  assert.equal(tra(ds, "https://abc.pages.dev/"), null);
});
test("miền không liên quan không bị chặn", () => {
  assert.equal(tra(ds, "https://notevil-bank.top/"), null);
  assert.equal(tra(ds, "not a url"), null);
});
test("bản đóng gói nạp được và không chặn miền thật", () => {
  const that = nap(readFileSync(new URL("../extension/data/chongluadao-urls.txt", import.meta.url), "utf8"));
  assert.ok(that.mien.size > 10000);
  for (const u of ["https://www.vietcombank.com.vn/", "https://www.google.com/", "https://momo.vn/", "https://vneid.gov.vn/", "https://github.com/"]) {
    assert.equal(tra(that, u), null, u);
  }
});
test("điểm URL: IP + @ cao, trang thường thấp", () => {
  assert.ok(diemUrl("http://1.2.3.4/login@x", ["vietcombank.com.vn"]).diem >= 0.5);
  assert.ok(diemUrl("https://vietcombank.vn-sc.top/login", ["vietcombank.com.vn"]).diem >= 0.5);
  assert.ok(diemUrl("https://www.vietcombank.com.vn/", ["vietcombank.com.vn"]).diem < 0.2);
});
test("bị chặn thì nguy hiểm kể cả khi không có ô nhạy cảm", () => {
  const r = danhGia({ pageUrl: "https://x.top/", tinHieu: { truongNhay: [] }, cauHinh: { thuongHieu: [], congThanhToan: [] }, biChan: "x.top" });
  assert.equal(r.muc, MUC.NGUY_HIEM);
});

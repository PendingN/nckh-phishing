// Chạy: node --test tests/server.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { taoMayChu } from "../server/server.mjs";

async function khoiDong(traRdap) {
  const s = taoMayChu({ traRdap });
  await new Promise((r) => s.listen(0, r));
  const goc = `http://127.0.0.1:${s.address().port}`;
  return { s, hoi: (p, o) => fetch(goc + p, o), dong: () => s.close() };
}
const post = (d) => ({ method: "POST", body: JSON.stringify(d) });

test("sức khỏe và danh sách chặn", async () => {
  const { hoi, dong } = await khoiDong(async () => null);
  assert.deepEqual(await (await hoi("/api/suc-khoe")).json(), { ok: true });
  assert.ok((await (await hoi("/api/danh-sach-chan")).text()).split("\n").length > 10000);
  dong();
});
test("tên miền mới đăng ký 3 ngày -> đáng ngờ cao", async () => {
  const { hoi, dong } = await khoiDong(async () => new Date(Date.now() - 3 * 86400e3));
  const r = await (await hoi("/api/kiem-tra", post({ mien: "moi-tinh.example.com" }))).json();
  assert.equal(r.muc, "dang-ngo-cao"); assert.equal(r.tuoiNgay, 3);
  dong();
});
test("tên miền lâu năm -> không rõ; lỗi RDAP không làm hỏng", async () => {
  let h = await khoiDong(async () => new Date("2010-01-01"));
  assert.equal((await (await h.hoi("/api/kiem-tra", post({ mien: "cu.example.com" }))).json()).muc, "khong-ro");
  h.dong();
  h = await khoiDong(async () => { throw new Error("mạng"); });
  const r = await (await h.hoi("/api/kiem-tra", post({ mien: "x.example.org" }))).json();
  assert.equal(r.muc, "khong-ro"); assert.equal(r.tuoiNgay, null);
  h.dong();
});
test("dữ liệu sai bị từ chối", async () => {
  const { hoi, dong } = await khoiDong(async () => null);
  assert.equal((await hoi("/api/kiem-tra", { method: "POST", body: "{hỏng" })).status, 400);
  assert.equal((await hoi("/api/kiem-tra", { method: "POST", body: "x".repeat(5000) })).status, 413);
  assert.equal((await hoi("/api/khong-co")).status, 404);
  dong();
});

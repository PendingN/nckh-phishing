// Kiểm tra gói phát hành: thư mục extension/ phải qua được scripts/kiem-tra-phat-hanh.mjs,
// và trình tạo zip viết bằng Node phải cho ra tệp zip đúng chuẩn.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, cpSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { kiemTra } from "../scripts/kiem-tra-phat-hanh.mjs";
import { taoZip, crc32 } from "../scripts/dong-goi.mjs";

const EXT = fileURLToPath(new URL("../extension/", import.meta.url));

test("thư mục extension/ không có lỗi phát hành", () => {
  const { loi } = kiemTra(EXT);
  assert.deepEqual(loi, []);
});

test("bắt được script nội tuyến, eval, tệp thiếu và quyền chưa giải trình", () => {
  const d = mkdtempSync(join(tmpdir(), "nckh-ph-"));
  try {
    cpSync(EXT, d, { recursive: true });
    const m = JSON.parse(readFileSync(join(d, "manifest.json"), "utf8"));
    m.permissions.push("cookies");
    m.content_scripts[0].js.push("khong-co.js");
    writeFileSync(join(d, "manifest.json"), JSON.stringify(m));
    writeFileSync(join(d, "xau.html"), "<script>alert(1)</script>");
    writeFileSync(join(d, "xau.js"), "eval('1')");
    mkdirSync(join(d, "sub"));
    writeFileSync(join(d, "sub", ".DS_Store"), "");
    const { loi } = kiemTra(d);
    for (const mau of [/cookies/, /khong-co\.js/, /xau\.html.*nội tuyến/, /xau\.js.*eval/, /\.DS_Store/]) assert.ok(loi.some((l) => mau.test(l)), `thiếu lỗi khớp ${mau}`);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test("crc32 khớp giá trị chuẩn", () => {
  assert.equal(crc32(Buffer.from("123456789")), 0xcbf43926);
});

test("zip đọc lại được đúng nội dung", () => {
  const tep = [{ ten: "a.txt", du_lieu: Buffer.from("xin chào ".repeat(50)) }, { ten: "thư mục/b.bin", du_lieu: Buffer.from([1, 2, 3]) }];
  const z = taoZip(tep);
  // Đọc thư mục trung tâm rồi giải nén từng mục.
  const cuoi = z.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.equal(z.readUInt16LE(cuoi + 10), 2);
  let p = z.readUInt32LE(cuoi + 16);
  for (const t of tep) {
    assert.equal(z.readUInt32LE(p), 0x02014b50);
    const kieu = z.readUInt16LE(p + 10), nen = z.readUInt32LE(p + 20), dai = z.readUInt16LE(p + 28), off = z.readUInt32LE(p + 42);
    assert.equal(z.toString("utf8", p + 46, p + 46 + dai), t.ten);
    const batDau = off + 30 + z.readUInt16LE(off + 26);
    const du = z.subarray(batDau, batDau + nen);
    assert.deepEqual(kieu === 8 ? inflateRawSync(du) : du, t.du_lieu);
    p += 46 + dai;
  }
});

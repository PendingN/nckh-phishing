// Đóng gói thư mục extension/ thành tệp zip để tải lên Chrome Web Store (hoặc Edge Add-ons).
// Chạy kiểm tra phát hành trước; có lỗi thì dừng. Viết zip bằng zlib có sẵn của Node để chạy được cả trên Windows.
// Chạy: npm run dong-goi   → dist/nckh-phishing-v<phiên bản>.zip
import { readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { deflateRawSync } from "node:zlib";
import { fileURLToPath, pathToFileURL } from "node:url";
import { kiemTra } from "./kiem-tra-phat-hanh.mjs";

const GOC = join(dirname(fileURLToPath(import.meta.url)), "..");

const BANG_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = BANG_CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Giờ DOS cố định để cùng mã nguồn luôn cho cùng tệp zip (dễ đối chiếu bản đã gửi).
const GIO_DOS = 0, NGAY_DOS = ((2026 - 1980) << 9) | (1 << 5) | 1;

// tep: [{ ten, du_lieu: Buffer }] → Buffer của tệp zip.
export function taoZip(tep) {
  const phan = [], muc = [];
  let viTri = 0;
  for (const { ten, du_lieu } of tep) {
    const tenB = Buffer.from(ten, "utf8");
    const nen = deflateRawSync(du_lieu, { level: 9 });
    const dung = nen.length < du_lieu.length ? nen : du_lieu;
    const kieu = dung === nen ? 8 : 0;
    const crc = crc32(du_lieu);
    const dau = Buffer.alloc(30);
    dau.writeUInt32LE(0x04034b50, 0); dau.writeUInt16LE(20, 4); dau.writeUInt16LE(0x0800, 6); dau.writeUInt16LE(kieu, 8);
    dau.writeUInt16LE(GIO_DOS, 10); dau.writeUInt16LE(NGAY_DOS, 12); dau.writeUInt32LE(crc, 14);
    dau.writeUInt32LE(dung.length, 18); dau.writeUInt32LE(du_lieu.length, 22); dau.writeUInt16LE(tenB.length, 26);
    phan.push(dau, tenB, dung);
    const tt = Buffer.alloc(46);
    tt.writeUInt32LE(0x02014b50, 0); tt.writeUInt16LE(20, 4); tt.writeUInt16LE(20, 6); tt.writeUInt16LE(0x0800, 8); tt.writeUInt16LE(kieu, 10);
    tt.writeUInt16LE(GIO_DOS, 12); tt.writeUInt16LE(NGAY_DOS, 14); tt.writeUInt32LE(crc, 16);
    tt.writeUInt32LE(dung.length, 20); tt.writeUInt32LE(du_lieu.length, 24); tt.writeUInt16LE(tenB.length, 28);
    tt.writeUInt32LE(viTri, 42);
    muc.push(Buffer.concat([tt, tenB]));
    viTri += dau.length + tenB.length + dung.length;
  }
  const thuMuc = Buffer.concat(muc);
  const cuoi = Buffer.alloc(22);
  cuoi.writeUInt32LE(0x06054b50, 0); cuoi.writeUInt16LE(tep.length, 8); cuoi.writeUInt16LE(tep.length, 10);
  cuoi.writeUInt32LE(thuMuc.length, 12); cuoi.writeUInt32LE(viTri, 16);
  return Buffer.concat([...phan, thuMuc, cuoi]);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const thuMuc = join(GOC, "extension");
  const { loi, luuY, tatCa, manifest } = kiemTra(thuMuc);
  for (const l of luuY) console.log("Lưu ý:", l);
  if (loi.length) { for (const l of loi) console.error("Lỗi:", l); console.error("Dừng đóng gói vì còn lỗi."); process.exit(1); }
  const zip = taoZip(tatCa.map((ten) => ({ ten, du_lieu: readFileSync(join(thuMuc, ten)) })));
  mkdirSync(join(GOC, "dist"), { recursive: true });
  const dich = join(GOC, "dist", `nckh-phishing-v${manifest.version}.zip`);
  writeFileSync(dich, zip);
  console.log(`Đã tạo ${dich} (${tatCa.length} tệp, ${(statSync(dich).size / 1024).toFixed(0)} KB).`);
}

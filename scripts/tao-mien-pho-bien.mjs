// Tạo extension/data/mien-pho-bien.txt: miền đăng ký của các origin phổ biến nhất trong Chrome UX Report (CrUX).
// Nguồn: https://github.com/zakird/crux-top-lists (dữ liệu CrUX của Google, CC BY 4.0), tệp data/global/current.csv.gz.
// Cách dùng: node scripts/tao-mien-pho-bien.mjs <current.csv.gz> [hạng tối đa, mặc định 10000]
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { parse } from "../extension/vendor/tldts.js";

const [tep, hang = "10000"] = process.argv.slice(2);
if (!tep) { console.error("Thiếu đường dẫn current.csv.gz"); process.exit(1); }
const dong = gunzipSync(readFileSync(tep)).toString().trim().split("\n").slice(1).map((l) => l.split(","));
const mien = new Set();
for (const [origin, rank] of dong) {
  if (+rank > +hang) continue;
  try {
    const d = parse(new URL(origin).hostname, { allowPrivateDomains: true }).domain;
    if (d) mien.add(d);
  } catch { /* bỏ qua origin lỗi */ }
}
const dau = [
  `# Miền đăng ký của ${hang} origin phổ biến nhất (Chrome UX Report qua github.com/zakird/crux-top-lists, CC BY 4.0).`,
  `# Tạo bằng scripts/tao-mien-pho-bien.mjs ngày ${new Date().toISOString().slice(0, 10)}. Mô hình học máy không cảnh báo một mình trên các miền này.`
];
writeFileSync(new URL("../extension/data/mien-pho-bien.txt", import.meta.url), [...dau, ...[...mien].sort()].join("\n") + "\n");
console.log(`${mien.size} miền`);

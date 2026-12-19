// Tạo ảnh cho trang Chrome Web Store: 5 ảnh 1280×800 có chú thích và ô quảng cáo nhỏ 440×280.
// Nguồn là ảnh chụp thô của tests/e2e/chup-giao-dien.mjs (1000×720, SCALE=2), không phải ảnh ghép trước/sau trong docs/.
// Cần `npm install` (puppeteer-core) và Chrome.
// Chạy: node tests/e2e/chup-giao-dien.mjs /tmp/ext /tmp/pp/giao-dien && node scripts/tao-anh-cua-hang.mjs /tmp/pp/giao-dien
import puppeteer from "puppeteer-core";
import { readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const GOC = join(dirname(fileURLToPath(import.meta.url)), "..");
const RA = join(GOC, "docs/phat-hanh/anh-cua-hang");
mkdirSync(RA, { recursive: true });

const NGUON = process.argv[2] || "/tmp/pp/giao-dien";
const anh = (t) => `data:image/png;base64,${readFileSync(t.startsWith("/") || /^[A-Za-z]:/.test(t) ? t : join(GOC, t)).toString("base64")}`;
const phong = (w) => `data:font/woff2;base64,${readFileSync(join(GOC, `extension/fonts/be-vietnam-pro-${w}-vietnamese.woff2`)).toString("base64")}`;
const phongLatin = (w) => `data:font/woff2;base64,${readFileSync(join(GOC, `extension/fonts/be-vietnam-pro-${w}-latin.woff2`)).toString("base64")}`;
const CSS_PHONG = [500, 700].map((w) => `@font-face{font-family:B;font-weight:${w};src:url(${phongLatin(w)})}@font-face{font-family:B;font-weight:${w};src:url(${phong(w)});unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB}`).join("");

const MAN = [
  { tep: "1-trang-chan.png", nguon: "1-trang-chan.png", tieuDe: "Chặn trang lừa đảo trước khi nó kịp mở", phu: "Địa chỉ trong danh sách lừa đảo hoặc nhái tên ngân hàng bị chặn ngay từ đầu." },
  { tep: "2-nguy-hiem.png", nguon: "2-nguy-hiem-tren-trang.png", tieuDe: "Khóa ô mật khẩu trên trang giả", phu: "Trang tự xưng là ngân hàng nhưng sai địa chỉ: bạn không gõ được gì cho tới khi chọn." },
  { tep: "3-dang-ngo.png", nguon: "3-dang-ngo-canh-o-nhap.png", tieuDe: "Nhắc khéo khi trang chỉ đáng ngờ", phu: "Mức cam không chặn bạn, chỉ nhắc kiểm tra lại địa chỉ trước khi nhập." },
  { tep: "4-chan-lien-ket.png", nguon: "6-chan-lien-ket.png", tieuDe: "Biết link dẫn tới đâu trước khi bấm", phu: "Kể cả link bị bọc qua Facebook, Google hay Outlook." },
  { tep: "5-boi-den.png", nguon: "8b-boi-den-the.png", tieuDe: "Bôi đen một địa chỉ để kiểm tra", phu: "Tiện cho tin nhắn Zalo, email hay bài đăng chứa link lạ." }
];

const khung = (than, w, h) => `<!doctype html><meta charset=utf-8><style>${CSS_PHONG}*{box-sizing:border-box;margin:0}
html,body{width:${w}px;height:${h}px;overflow:hidden}body{font-family:B,sans-serif;color:#14171c;background:linear-gradient(160deg,#eef1f6,#dfe4ec)}</style>${than}`;

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true });
const trang = await browser.newPage();

for (const m of MAN) {
  await trang.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await trang.setContent(khung(`
    <div style="padding:40px 64px 0;text-align:center">
      <div style="display:flex;justify-content:center;align-items:center;gap:12px;font-weight:500;color:#5b6472;font-size:20px"><img src="${anh("extension/icons/128.png")}" style="width:40px;margin:-6px">NCKH Phishing</div>
      <h1 style="font-size:42px;font-weight:700;letter-spacing:-.02em;margin-top:12px;line-height:1.15">${m.tieuDe}</h1>
      <p style="font-size:21px;color:#5b6472;margin-top:8px">${m.phu}</p>
    </div>
    <img src="${anh(join(NGUON, m.nguon))}" style="position:absolute;left:240px;bottom:0;width:800px;border-radius:18px 18px 0 0;box-shadow:0 20px 60px -20px rgba(20,23,28,.45)">`, 1280, 800), { waitUntil: "load" });
  await trang.screenshot({ path: join(RA, m.tep) });
}

await trang.setViewport({ width: 440, height: 280, deviceScaleFactor: 1 });
await trang.setContent(khung(`
  <div style="height:100%;display:flex;flex-direction:column;justify-content:center;padding:0 36px;background:linear-gradient(150deg,#2b3a4d,#14171c);color:#fff">
    <img src="${anh("extension/icons/128.png")}" style="width:84px;margin:-14px 0 0 -14px">
    <div style="font-size:30px;font-weight:700;letter-spacing:-.02em;margin-top:6px">NCKH Phishing</div>
    <div style="font-size:17px;opacity:.82;margin-top:6px;line-height:1.4">Cảnh báo trước khi bạn nhập mật khẩu, OTP vào trang giả ngân hàng</div>
  </div>`, 440, 280), { waitUntil: "load" });
await trang.screenshot({ path: join(RA, "o-quang-cao-nho.png") });
await browser.close();
copyFileSync(join(GOC, "extension/icons/128.png"), join(RA, "bieu-tuong-128.png"));
console.log("Đã tạo ảnh trong", RA);

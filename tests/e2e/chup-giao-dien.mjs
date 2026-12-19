// Chụp mọi bề mặt giao diện của tiện ích trong Chrome thật để so trước/sau khi đổi giao diện.
// Chạy: node tests/e2e/chup-giao-dien.mjs <thư-mục-extension-ASCII> <thư-mục-ảnh>
// Popup được mở như một trang thường (chrome-extension://.../popup.html) cỡ 380 px, chrome.tabs.query được trỏ về tab cần xem.
import puppeteer from "puppeteer-core"; import { spawn } from "node:child_process"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const [EXT = "/tmp/ext", OUT = "/tmp/pp/giao-dien"] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const srv = spawn("node", [fileURLToPath(new URL("../../demo/serve.mjs", import.meta.url))], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true, ignoreDefaultArgs: ["--disable-extensions"], enableExtensions: [EXT],
  args: ["--no-sandbox", "--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost"] });
const warm = await browser.newPage(); await warm.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html");
const sw = await browser.waitForTarget((t) => t.type() === "service_worker", { timeout: 20000 });
const extId = new URL(sw.url()).host;
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
await ngu(5000);
const SCALE = Number(process.env.SCALE) || 2;
const DEMO = "http://{h}.localhost:8080/pages/{p}.html";
const url = (h, p) => DEMO.replace("{h}", h).replace("{p}", p);

async function trang(u, cho = 2500, w = 1000, h = 720) {
  const p = await browser.newPage(); await p.setViewport({ width: w, height: h, deviceScaleFactor: SCALE });
  try { await p.goto(u, { waitUntil: "load", timeout: 8000 }); } catch { /* trang bị chặn và chuyển hướng */ }
  await ngu(cho); return p;
}
const chup = (p, ten) => p.screenshot({ path: `${OUT}/${ten}.png` }).then(() => console.log("đã chụp", ten));

// Tìm phần tử trong Shadow DOM đóng qua CDP rồi bấm vào giữa nó.
async function bamBong(p, idGoc, sel) {
  const c = await p.createCDPSession();
  const { root } = await c.send("DOM.getDocument", { depth: -1, pierce: true });
  const tim = (n) => { if (n.attributes) { const i = n.attributes.indexOf("id"); if (i >= 0 && n.attributes[i + 1] === idGoc) return n; } for (const con of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) { const r = tim(con); if (r) return r; } return null; };
  const h = tim(root); if (!h?.shadowRoots?.[0]) return false;
  const { nodeId } = await c.send("DOM.querySelector", { nodeId: h.shadowRoots[0].nodeId, selector: sel }); if (!nodeId) return false;
  const { model } = await c.send("DOM.getBoxModel", { nodeId }); const q = model.content;
  await p.mouse.click((q[0] + q[4]) / 2, (q[1] + q[5]) / 2); return true;
}

async function popup(tenAnh, tabTrang, cao = 600) {
  await tabTrang.bringToFront();
  const tabs = await tabTrang.evaluate(() => 0).then(() => null).catch(() => null);
  void tabs;
  const p = await browser.newPage(); await p.setViewport({ width: 380, height: cao, deviceScaleFactor: SCALE });
  const dichUrl = tabTrang.url();
  // Trỏ chrome.tabs.query về tab trang cần xem (popup thật lấy tab đang mở trong cửa sổ).
  await p.evaluateOnNewDocument((dich) => {
    const goc = chrome.tabs.query.bind(chrome.tabs);
    chrome.tabs.query = async () => { const ds = await goc({}); return ds.filter((t) => t.url === dich).slice(-1); };
  }, dichUrl);
  await p.goto(`chrome-extension://${extId}/popup.html`, { waitUntil: "load" }); await ngu(900);
  // Cắt theo chiều cao nội dung như popup thật.
  const h = await p.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
  await p.setViewport({ width: 380, height: Math.min(Math.max(h, 120), 760), deviceScaleFactor: SCALE }); await ngu(200);
  await chup(p, tenAnh); await p.close();
}

// 1. Trang chặn trước khi tải
let p = await trang(url("vietcombank.vn-sc", "gia-vietcombank"), 2500);
await chup(p, "1-trang-chan"); await p.close();

// 2. Hộp thoại nguy hiểm trên trang (kit Telegram)
p = await trang(url("qua-tri-an", "kit-telegram"), 3000);
await chup(p, "2-nguy-hiem-tren-trang");
await popup("7a-popup-nguy-hiem", p);
await p.close();

// 3. Thẻ đáng ngờ cạnh ô nhập (ví crypto)
p = await trang(url("airdrop-nhan-qua", "vi-crypto"), 2500);
await p.click("input[name=seed]").catch(() => {}); await ngu(1200);
await chup(p, "3-dang-ngo-canh-o-nhap");
await popup("7b-popup-dang-ngo", p);
await p.close();

// 4. Thanh đầu trang + chặn liên kết + nút bôi đen (trang thư giả lập)
p = await trang(url("thu-gia-lap", "lien-ket"), 3000);
await chup(p, "4-thanh-dau-trang");
await p.hover("#l2 a"); await ngu(700);
await chup(p, "5-nhan-khi-re-chuot");
await p.click("#l1 a"); await ngu(1200);
await chup(p, "6-chan-lien-ket");
await p.close();

p = await trang(url("thu-gia-lap", "lien-ket"), 3000);
await bamBong(p, "nckh-phishing-canh-bao", '[data-hd="bo-qua"]'); await ngu(300);
const r = await p.$eval("#c1 span", (e) => { e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2, w: b.width }; });
await p.mouse.move(r.x + 1, r.y); await p.mouse.down(); await p.mouse.move(r.x + r.w - 1, r.y, { steps: 8 }); await p.mouse.up(); await ngu(800);
await chup(p, "8a-boi-den-nut");
await bamBong(p, "nckh-kiem-tra-chon", ".nut"); await ngu(400);
await chup(p, "8b-boi-den-the");
await p.close();

// Popup: trang bình thường, trang chính thức (giả lập bằng tin tưởng thì không có), trang không phải web
p = await trang(url("blog", "dang-nhap-binh-thuong"), 2500);
await popup("7c-popup-an-toan", p);
await p.close();
p = await trang("http://localhost:8080/", 1500);
await popup("7d-popup-khong-hoi-mat-khau", p);
await p.close();

// 9. Trang cài đặt
p = await browser.newPage(); await p.setViewport({ width: 1000, height: 900, deviceScaleFactor: SCALE });
await p.goto(`chrome-extension://${extId}/options.html`, { waitUntil: "load" }); await ngu(600);
await p.screenshot({ path: `${OUT}/9-cai-dat.png`, fullPage: true }); console.log("đã chụp 9-cai-dat");
await p.close();

await browser.close(); srv.kill();

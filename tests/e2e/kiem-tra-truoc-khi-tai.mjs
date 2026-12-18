// Cần puppeteer-core + Chrome for Testing; EXT là bản sao extension ở đường dẫn ASCII (/tmp/ext). Đặt biến môi trường EXT, CHROME nếu khác mặc định. Xem docs/huong-dan-demo.md.
import puppeteer from "puppeteer-core"; import { spawn } from "node:child_process"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const EXT = process.env.EXT || "/tmp/ext"; const OUT = process.argv[2] || "/tmp/pp/shots2"; fs.mkdirSync(OUT, { recursive: true });
const srv = spawn("node", [fileURLToPath(new URL("../../demo/serve.mjs", import.meta.url))], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true, ignoreDefaultArgs: ["--disable-extensions"], enableExtensions: [EXT],
  args: ["--no-sandbox", "--window-size=1000,700", "--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost"] });
const warm = await browser.newPage(); await warm.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html");
const worker = await (await browser.waitForTarget((t) => t.type() === "service_worker", { timeout: 20000 })).worker();
await new Promise((r) => setTimeout(r, 6000));
console.log("luật DNR:", JSON.stringify(await worker.evaluate(async () => ({ n: (await chrome.declarativeNetRequest.getDynamicRules()).length, ...(await chrome.storage.local.get("dnrSoMien")) }))));
const isCB = (p) => p.url().includes("canh-bao.html");
async function thu(url, cho = 1200) { const p = await browser.newPage(); await p.setViewport({ width: 900, height: 600 }); try { await p.goto(url, { waitUntil: "load", timeout: 8000 }); } catch {} await new Promise((r) => setTimeout(r, cho)); return p; }

// 1) mẫu ngẫu nhiên các tên miền trong danh sách ChongLuaDao
const hosts = fs.readFileSync(new URL("../../extension/data/chongluadao-urls.txt", import.meta.url), "utf8").split("\n").filter((l) => l && !l.includes("/")).sort(() => Math.random() - 0.5).slice(0, 120);
let chan = 0; const sai = [];
for (const h of hosts) { const p = await thu(`http://${h}:8080/pages/gia-vietcombank.html`, 500); if (isCB(p)) chan++; else sai.push(h); await p.close(); }
console.log(`DS ChongLuaDao: chặn trước khi tải ${chan}/${hosts.length}`, sai.slice(0, 5));
// 2) điều hướng cụ thể
const ca = [["http://0.watch-video.net:8080/pages/gia-vietcombank.html", true, "ds-chan"], ["http://vietcornbank.com.vn:8080/pages/dang-nhap-binh-thuong.html", true, "nhai"], ["http://vietcombank.vn-sc.top:8080/pages/dang-nhap-binh-thuong.html", true, "nhai-phu"],
  ["http://www.vietcombank.com.vn:8080/pages/dang-nhap-binh-thuong.html", false, "that"], ["http://example.com:8080/pages/dang-nhap-binh-thuong.html", false, "thuong"]];
for (const [u, mong, ten] of ca) { const p = await thu(u); const ok = isCB(p) === mong; console.log((ok ? "ĐÚNG " : "SAI  ") + ten.padEnd(10), isCB(p) ? "→ trang cảnh báo" : "→ vào trang", u.slice(0, 70)); if (isCB(p)) await p.screenshot({ path: `${OUT}/canh-bao-${ten}.png` }); await p.close(); }
// 3) vẫn truy cập
{ const p = await thu("http://0.watch-video.net:8080/pages/dang-nhap-binh-thuong.html"); await p.click("#van-vao"); await new Promise((r) => setTimeout(r, 1500)); console.log("vẫn truy cập →", isCB(p) ? "SAI vẫn ở cảnh báo" : "ĐÚNG đã vào " + p.url().slice(0, 60)); await p.close(); }
// 4) kiểm tra liên kết
{ const p = await thu("http://thu-gia-lap.localhost:8080/pages/lien-ket.html", 2500);
  const mau = await p.evaluate(() => [...document.querySelectorAll("li a")].map((a) => a.dataset.nckhMuc ?? "(chưa)"));
  console.log("đánh dấu link:", JSON.stringify(mau), "| mong đợi [nguy-hiem, nguy-hiem, nguy-hiem, '', '', '']");
  await p.hover("#l1 a"); await new Promise((r) => setTimeout(r, 800)); console.log("nhãn khi hover:", await p.evaluate(() => !!document.getElementById("nckh-link-nhan"))); await p.screenshot({ path: `${OUT}/link-hover.png` });
  await p.mouse.move(5, 5); await p.click("#l1 a"); await new Promise((r) => setTimeout(r, 800));
  console.log("bấm link nguy hiểm → hộp chặn:", await p.evaluate(() => !!document.getElementById("nckh-link-chan")), "| vẫn ở trang thư:", p.url().includes("lien-ket")); await p.screenshot({ path: `${OUT}/link-chan.png` });
  await p.evaluate(() => document.getElementById("nckh-link-chan")?.remove());
  await p.click("#l3 a"); await new Promise((r) => setTimeout(r, 800)); console.log("bấm link chữ≠đích → hộp chặn:", await p.evaluate(() => !!document.getElementById("nckh-link-chan")));
  await p.evaluate(() => document.getElementById("nckh-link-chan")?.remove());
  await p.hover("#l6 a"); await new Promise((r) => setTimeout(r, 700)); console.log("link rút gọn nhãn:", await p.evaluate(() => !!document.getElementById("nckh-link-nhan"))); await p.screenshot({ path: `${OUT}/link-rutgon.png` });
  await p.close(); }
await browser.close(); srv.kill();

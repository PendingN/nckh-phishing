// Kiểm tra tự động trong Chrome thật: cần `npm i puppeteer-core`, Chrome for Testing, và đặt biến môi trường EXT là bản sao thư mục extension ở đường dẫn chỉ có ký tự ASCII (mặc định /tmp/ext).
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import fs from "node:fs"; import { fileURLToPath } from "node:url";
const EXT = process.env.EXT || "/tmp/ext";
const OUT = process.argv[2] || "/tmp/pp/shots"; fs.mkdirSync(OUT, { recursive: true });
const srv = spawn("node", [fileURLToPath(new URL("../../demo/serve.mjs", import.meta.url))], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true, ignoreDefaultArgs: ["--disable-extensions"], enableExtensions: [EXT],
  args: ["--no-sandbox", "--window-size=1000,700", "--host-resolver-rules=MAP *.localhost 127.0.0.1"]
});
const warm = await browser.newPage(); await warm.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html"); const sw = await browser.waitForTarget((t) => t.type() === "service_worker", { timeout: 15000 });
const worker = await sw.worker();
const kich = [
  ["vietcombank.vn-sc.localhost", "gia-vietcombank", "input[type=password]"],
  ["momo-xacthuc.localhost", "gia-momo-otp", "input[name=otp]"],
  ["qua-tri-an.localhost", "kit-telegram", "input[type=password]"],
  ["uu-dai-the.localhost", "kit-chong-soi", "input[name=card_number]"],
  ["vpbank-neo.localhost", "otp-hien-muon", "input[name=otp]", 5000],
  ["cong-mb.localhost", "trong-iframe", "iframe"],
  ["airdrop-nhan-qua.localhost", "vi-crypto", "input[name=seed]"],
  ["blog.localhost", "dang-nhap-binh-thuong", "input[type=password]"]
];
for (const [host, trang, sel, cho = 1500] of kich) {
  const page = await browser.newPage(); await page.setViewport({ width: 900, height: 600 });
  await page.goto(`http://${host}:8080/pages/${trang}.html`, { waitUntil: "load" });
  await new Promise((r) => setTimeout(r, cho));
  try {
    if (sel === "iframe") { const f = page.frames().find((x) => x !== page.mainFrame()); await f.focus("input"); }
    else await page.focus(sel);
  } catch (e) { console.log("không focus được", e.message); }
  await new Promise((r) => setTimeout(r, 1200));
  const rec = await worker.evaluate(async () => { const all = await chrome.storage.session.get(null); return Object.values(all).at(-1) ?? null; });
  const overlay = await page.evaluate(() => !!document.getElementById("nckh-phishing-canh-bao"));
  console.log(trang.padEnd(24), "mức:", (rec?.muc ?? "—").padEnd(14), "overlay:", overlay, "|", (rec?.lyDo?.[0] ?? "").slice(0, 90));
  await page.screenshot({ path: `${OUT}/${trang}.png` });
  await worker.evaluate(() => chrome.storage.session.clear());
  await page.close();
}
await browser.close(); srv.kill();

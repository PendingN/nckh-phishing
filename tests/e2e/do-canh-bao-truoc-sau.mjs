// Đo "gõ theo thói quen": người dùng bấm vào ô rồi gõ mật khẩu ngay (40 ms/ký tự, không nhìn màn hình).
// Đếm số ký tự lọt vào ô và ghi lại chữ của cảnh báo hiện ra, để so bản cũ với bản mới.
// Chạy: node tests/e2e/do-canh-bao-truoc-sau.mjs <thư-mục-extension-ASCII>  (in JSON ra stdout)
import puppeteer from "puppeteer-core"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
const EXT = process.argv[2] || "/tmp/ext";
const srv = spawn("node", [fileURLToPath(new URL("../../demo/serve.mjs", import.meta.url))], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true, ignoreDefaultArgs: ["--disable-extensions"], enableExtensions: [EXT],
  args: ["--no-sandbox", "--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost"] });
const warm = await browser.newPage(); await warm.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html");
await browser.waitForTarget((t) => t.type() === "service_worker", { timeout: 20000 }); await new Promise((r) => setTimeout(r, 6000));
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
const MAT_KHAU = "MatKhau#2026";
const KICH_BAN = [
  ["gia-mb-iframe", "http://cong-mb.localhost:8080/pages/trong-iframe.html", "input[type=password]", true],
  ["kit-telegram", "http://qua-tri-an.localhost:8080/pages/kit-telegram.html", "input[type=password]", false],
  ["kit-chong-soi", "http://uu-dai-the.localhost:8080/pages/kit-chong-soi.html", "input", false],
  ["otp-hien-muon", "http://vpbank-neo.localhost:8080/pages/otp-hien-muon.html", "input", false],
  ["vi-crypto", "http://airdrop-nhan-qua.localhost:8080/pages/vi-crypto.html", "input[name=seed]", false],
  ["blog-that", "http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html", "input[type=password]", false]
];
async function chuCanhBao(p) {
  const c = await p.createCDPSession();
  const { root } = await c.send("DOM.getDocument", { depth: -1, pierce: true });
  const tim = (n) => { if (n.attributes) { const i = n.attributes.indexOf("id"); if (i >= 0 && /^nckh-(phishing-canh-bao|link-chan)$/.test(n.attributes[i + 1])) return n; } for (const con of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) { const r = tim(con); if (r) return r; } return null; };
  const h = tim(root); if (!h?.shadowRoots?.[0]) return null;
  const { outerHTML } = await c.send("DOM.getOuterHTML", { nodeId: h.shadowRoots[0].nodeId });
  // Phần chính = trước khối "Chi tiết" (details) và trước dòng ghi nguồn.
  const chinh = outerHTML.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<details[\s\S]*?<\/details>/g, "").replace(/<p class="nguon"[\s\S]*?<\/p>/g, "");
  const nut = [...outerHTML.replace(/<details[\s\S]*?<\/details>/g, "").matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  return { chu: chinh.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), nut };
}
const ketQua = [];
for (const [ten, url, sel, trongIframe] of KICH_BAN) {
  const p = await browser.newPage(); await p.setViewport({ width: 1000, height: 720 });
  try { await p.goto(url, { waitUntil: "load", timeout: 8000 }); } catch { /* */ }
  await ngu(ten === "otp-hien-muon" ? 4500 : 2500);
  const chan = p.url().includes("canh-bao.html");
  let lot = null, canhBao = null;
  if (!chan) {
    const f = trongIframe ? p.frames().find((x) => x !== p.mainFrame()) : p.mainFrame();
    // Người dùng bấm vào ô (chuột thật) rồi gõ ngay.
    const o = await f.$(sel);
    if (o) {
      await f.evaluate((s) => document.querySelector(s).scrollIntoView(), sel);
      await o.click().catch(async () => { await f.focus(sel); });
      await p.keyboard.type(MAT_KHAU, { delay: 40 }); await ngu(600);
      lot = (await f.$eval(sel, (i) => i.value)).length;
    }
  }
  canhBao = await chuCanhBao(p).catch(() => null);
  ketQua.push({ ten, chanTruocKhiTai: chan, kyTuLotVaoO: lot, tongKyTu: MAT_KHAU.length, canhBao });
  await p.close();
}
console.log(JSON.stringify({ extension: EXT, ketQua }, null, 1));
await browser.close(); srv.kill();

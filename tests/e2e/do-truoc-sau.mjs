// Cần puppeteer-core + Chrome for Testing; EXT là bản sao extension ở đường dẫn ASCII (/tmp/ext). Đặt biến môi trường EXT, CHROME nếu khác mặc định. Xem docs/huong-dan-demo.md.
import puppeteer from "puppeteer-core"; import { spawn } from "node:child_process"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const EXT = process.argv[2] || process.env.EXT || "/tmp/ext"; const N = Number(process.argv[3] || 120);
const srv = spawn("node", [fileURLToPath(new URL("../../demo/serve.mjs", import.meta.url))], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true, ignoreDefaultArgs: ["--disable-extensions"], enableExtensions: [EXT], args: ["--no-sandbox", "--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost"] });
const warm = await browser.newPage(); await warm.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html"); await browser.waitForTarget((t) => t.type() === "service_worker", { timeout: 20000 }); await new Promise((r) => setTimeout(r, 5000));
const hosts = fs.readFileSync(new URL("../../extension/data/chongluadao-urls.txt", import.meta.url), "utf8").split("\n").filter((l) => l && !l.includes("/") && /^[\x00-\x7f]+$/.test(l)).sort(() => Math.random() - 0.5).slice(0, N);
// Trang thử là trang đăng nhập KHÔNG nhắc thương hiệu nào, để chỉ phép thử danh sách chặn (cách phishing thật không nêu tên thương hiệu cũng bị chặn)
const duong = "/pages/dang-nhap-binh-thuong.html";
let truocTai = 0, khiFocus = 0;
for (const h of hosts) {
  const p = await browser.newPage(); try { await p.goto(`http://${h}:8080${duong}`, { waitUntil: "load", timeout: 8000 }); } catch {}
  await new Promise((r) => setTimeout(r, 700));
  const cb = p.url().includes("canh-bao.html");
  const hienNgay = cb || (await p.evaluate(() => !!document.getElementById("nckh-phishing-canh-bao")).catch(() => false));
  if (hienNgay) truocTai++;
  else { await p.focus("input[type=password]").catch(() => {}); await new Promise((r) => setTimeout(r, 700)); if (await p.evaluate(() => !!document.getElementById("nckh-phishing-canh-bao")).catch(() => false)) khiFocus++; }
  await p.close();
}
console.log(JSON.stringify({ extension: EXT, mau: hosts.length, canhBaoTruocKhiTuongTac: truocTai, canhBaoChiSauKhiBamVaoOMatKhau: khiFocus, khongCanhBaoGi: hosts.length - truocTai - khiFocus }));
await browser.close(); srv.kill();

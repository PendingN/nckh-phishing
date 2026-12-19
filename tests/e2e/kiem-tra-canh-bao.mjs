// Kiểm tra giao diện cảnh báo v0.11 trong Chrome thật (puppeteer-core + Chrome for Testing).
// Chạy: node tests/e2e/kiem-tra-canh-bao.mjs [thư-mục-extension-ASCII] [thư-mục-ảnh] [--chi-chup]
//   --chi-chup: chỉ chụp ảnh các kịch bản (dùng để chụp bản cũ làm ảnh "trước"), không kiểm tra.
// Hộp cảnh báo nằm trong Shadow DOM ĐÓNG, nên dùng giao thức DevTools (DOM.getDocument pierce) để đọc và bấm.
import puppeteer from "puppeteer-core"; import { spawn } from "node:child_process"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const [EXT = process.env.EXT || "/tmp/ext", OUT = "/tmp/pp/canh-bao"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const CHI_CHUP = process.argv.includes("--chi-chup");
fs.mkdirSync(OUT, { recursive: true });
const srv = spawn("node", [fileURLToPath(new URL("../../demo/serve.mjs", import.meta.url))], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true, ignoreDefaultArgs: ["--disable-extensions"], enableExtensions: [EXT],
  args: ["--no-sandbox", "--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost"] });
const warm = await browser.newPage(); await warm.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html");
const worker = await (await browser.waitForTarget((t) => t.type() === "service_worker", { timeout: 20000 })).worker();
await new Promise((r) => setTimeout(r, 6000));
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let dung = 0, sai = 0;
const kiem = (ten, ok, them = "") => { if (CHI_CHUP) return; ok ? dung++ : sai++; console.log(`${ok ? "ĐÚNG" : "SAI "}  ${ten}${them ? "  " + them : ""}`); };

async function mo(url, cho = 1500) {
  const p = await browser.newPage(); await p.setViewport({ width: 1000, height: 720, deviceScaleFactor: 1 });
  try { await p.goto(url, { waitUntil: "load", timeout: 8000 }); } catch { /* trang bị chuyển hướng */ }
  await ngu(cho); return p;
}
// ---- đọc Shadow DOM đóng qua CDP ----
async function gocBong(p, idGoc) {
  const c = await p.createCDPSession();
  const { root } = await c.send("DOM.getDocument", { depth: -1, pierce: true });
  const tim = (n) => { if (n.attributes) { const i = n.attributes.indexOf("id"); if (i >= 0 && n.attributes[i + 1] === idGoc) return n; } for (const con of [...(n.children ?? []), ...(n.shadowRoots ?? []), ...(n.contentDocument ? [n.contentDocument] : [])]) { const r = tim(con); if (r) return r; } return null; };
  const host = tim(root);
  return host?.shadowRoots?.[0] ? { c, bong: host.shadowRoots[0].nodeId } : null;
}
async function chuTrong(p, idGoc) {
  const g = await gocBong(p, idGoc); if (!g) return null;
  const { outerHTML } = await g.c.send("DOM.getOuterHTML", { nodeId: g.bong });
  return outerHTML.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
async function phanTu(p, idGoc, sel) {
  const g = await gocBong(p, idGoc); if (!g) return null;
  const { nodeId } = await g.c.send("DOM.querySelector", { nodeId: g.bong, selector: sel });
  if (!nodeId) return null;
  const { attributes } = await g.c.send("DOM.getAttributes", { nodeId });
  return { c: g.c, nodeId, attr: Object.fromEntries(attributes.reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), [])) };
}
async function bam(p, idGoc, sel) {
  const e = await phanTu(p, idGoc, sel); if (!e) return false;
  await e.c.send("DOM.scrollIntoViewIfNeeded", { nodeId: e.nodeId }).catch(() => {});
  const { model } = await e.c.send("DOM.getBoxModel", { nodeId: e.nodeId });
  const q = model.content; await p.mouse.click((q[0] + q[4]) / 2, (q[1] + q[5]) / 2); return true;
}
const coGoc = (p, id) => p.evaluate((i) => !!document.getElementById(i), id).catch(() => false);
const ID = "nckh-phishing-canh-bao";

// 1) Chặn trước khi tải: tên miền nhái
{
  const p = await mo("http://vietcornbank.com.vn:8080/pages/dang-nhap-binh-thuong.html");
  await p.screenshot({ path: `${OUT}/1-trang-chan.png` });
  if (!CHI_CHUP) {
    const chu = await chuTrong(p, ID);
    kiem("trang chặn: tiêu đề nêu thương hiệu", /Đã chặn một trang giả mạo Vietcombank/.test(chu ?? ""), chu?.slice(0, 80));
    kiem("trang chặn: có nút đến trang chính thức", !!(await phanTu(p, ID, '[data-hd="trang-chinh-thuc"]')));
    kiem("trang chặn: nút vượt bị khóa lúc đầu", (await phanTu(p, ID, 'button[data-hd="o-lai"]'))?.attr.disabled !== undefined);
    await bam(p, ID, "summary"); await ngu(200);
    await bam(p, ID, "input"); await p.keyboard.type("vietcombank.com.vn"); await ngu(100);
    kiem("trang chặn: gõ sai tên miền vẫn khóa", (await phanTu(p, ID, 'button[data-hd="o-lai"]'))?.attr.disabled !== undefined);
    await p.screenshot({ path: `${OUT}/1b-trang-chan-chi-tiet.png` });
    await bam(p, ID, "input"); await p.keyboard.down("Control"); await p.keyboard.press("a"); await p.keyboard.up("Control"); await p.keyboard.type("vietcornbank.com.vn"); await ngu(100);
    kiem("trang chặn: gõ đúng tên miền thì mở khóa", (await phanTu(p, ID, 'button[data-hd="o-lai"]'))?.attr.disabled === undefined);
    await bam(p, ID, 'button[data-hd="o-lai"]'); await ngu(1500);
    kiem("trang chặn: vượt qua thì vào được trang", !p.url().includes("canh-bao.html"), p.url().slice(0, 60));
  }
  await p.close();
}

// 2) Nguy hiểm trên trang: tự nhận MB Bank ở trang chính, ô mật khẩu nằm trong iframe
{
  const p = await mo("http://cong-mb.localhost:8080/pages/trong-iframe.html", 2500);
  const f = () => p.frames().find((x) => x !== p.mainFrame());
  if (CHI_CHUP) { await f().focus("input[type=password]"); await ngu(1000); }
  await p.screenshot({ path: `${OUT}/2-nguy-hiem-tren-trang.png` });
  if (!CHI_CHUP) {
    kiem("nguy hiểm: hộp thoại tự hiện khi trang tải xong (chưa bấm vào ô)", await coGoc(p, ID));
    const chu = await chuTrong(p, ID) ?? "";
    kiem("nguy hiểm: tiêu đề là hành động", /Đừng nhập mật khẩu ở trang này/.test(chu), chu.slice(0, 60));
    kiem("nguy hiểm: so địa chỉ thật với địa chỉ chính thức", /cong-mb\.localhost/.test(chu) && /mbbank\.com\.vn/.test(chu));
    kiem("nguy hiểm: không dùng thuật ngữ ở phần chính", !/phishing|học máy|miền đăng ký/i.test(chu.split("Chi tiết kỹ thuật")[0]));
    // Thử gõ mật khẩu (trong iframe) khi hộp đang mở: ô bị khóa.
    await f().focus("input[type=password]"); await p.keyboard.type("matkhau123"); await ngu(300);
    kiem("nguy hiểm: ô mật khẩu trong iframe bị khóa, gõ không vào", (await f().$eval("input[type=password]", (i) => i.value)) === "");
    // Bộ gõ kiểu IME (gõ tiếng Việt Telex trên macOS...): mô phỏng bằng Input.imeSetComposition + Input.insertText của DevTools.
    { const c = await p.createCDPSession(); await f().focus("input[type=password]");
      await c.send("Input.imeSetComposition", { text: "Vieejt", selectionStart: 6, selectionEnd: 6 }); await c.send("Input.insertText", { text: "Việt" }); await ngu(300); }
    kiem("nguy hiểm: chữ từ bộ gõ IME cũng bị chặn", (await f().$eval("input[type=password]", (i) => i.value)) === "");
    await bam(p, ID, '[data-hd="trang-chinh-thuc"]'); await ngu(1000);
    kiem("nguy hiểm: nút trang chính thức dẫn tới mbbank.com.vn", /mbbank\.com\.vn/.test(p.url()) || /chrome-error/.test(p.url()), p.url().slice(0, 60));
  }
  await p.close();
}

// 3) Nguy hiểm (kit gửi dữ liệu qua Telegram), người dùng vẫn ở lại: phải gõ lại tên miền, sau đó gõ được
if (!CHI_CHUP) {
  const p = await mo("http://qua-tri-an.localhost:8080/pages/kit-telegram.html", 2500);
  kiem("kit Telegram: hộp thoại nguy hiểm hiện khi tải", await coGoc(p, ID));
  const chu = await chuTrong(p, ID) ?? "";
  kiem("kit Telegram: lý do nói bằng lời thường", /gửi thẳng cho người lạ/.test(chu), chu.slice(0, 80));
  await bam(p, ID, "summary"); await ngu(200); await bam(p, ID, "input"); await p.keyboard.type("qua-tri-an.localhost"); await ngu(100);
  await p.screenshot({ path: `${OUT}/2b-nguy-hiem-go-ten-mien.png` });
  await bam(p, ID, 'button[data-hd="o-lai"]'); await ngu(800);
  await p.focus("input[type=password]"); await p.keyboard.type("abc"); await ngu(200);
  kiem("kit Telegram: sau khi tự chọn ở lại thì gõ được", (await p.$eval("input[type=password]", (i) => i.value)) === "abc");
  kiem("kit Telegram: không hiện lại hộp thoại sau khi đã chọn", !(await coGoc(p, ID)));
  await p.close();
}

// 4) Đáng ngờ có ô nhập: thẻ cạnh ô, ô bị khóa tới khi xác nhận
{
  const p = await mo("http://airdrop-nhan-qua.localhost:8080/pages/vi-crypto.html", 2500);
  await p.focus("input[name=seed]"); await ngu(1000);
  await p.screenshot({ path: `${OUT}/3-dang-ngo-canh-o-nhap.png` });
  if (!CHI_CHUP) {
    const chu = await chuTrong(p, ID) ?? "";
    kiem("đáng ngờ: thẻ cảnh báo hiện khi bấm vào ô", chu.length > 0, chu.slice(0, 70));
    kiem("đáng ngờ: hỏi người dùng kiểm tra địa chỉ", /Đây có đúng là trang/.test(chu));
    await p.keyboard.type("abandon"); await ngu(200);
    kiem("đáng ngờ: chưa xác nhận thì không gõ được", (await p.$eval("input[name=seed]", (i) => i.value)) === "");
    await bam(p, ID, '[data-hd="tiep-tuc"]'); await ngu(600);
    await p.focus("input[name=seed]"); await p.keyboard.type("abc"); await ngu(200);
    kiem("đáng ngờ: bấm 'tiếp tục' thì gõ được", (await p.$eval("input[name=seed]", (i) => i.value)) === "abc");
  }
  await p.close();
}

// 5) Trang bình thường: không cảnh báo, gõ bình thường
if (!CHI_CHUP) {
  const p = await mo("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html", 2000);
  await p.focus("input[type=password]"); await p.keyboard.type("abc"); await ngu(800);
  kiem("trang bình thường: không cảnh báo", !(await coGoc(p, ID)));
  kiem("trang bình thường: gõ bình thường", (await p.$eval("input[type=password]", (i) => i.value)) === "abc");
  await p.close();
}

// 6) Liên kết nguy hiểm
{
  const p = await mo("http://thu-gia-lap.localhost:8080/pages/lien-ket.html", 2500);
  await p.evaluate(() => document.getElementById("nckh-phishing-canh-bao")?.remove());
  await p.mouse.move(5, 5); await p.click("#l1 a"); await ngu(1000);
  await p.screenshot({ path: `${OUT}/4-chan-lien-ket.png` });
  if (!CHI_CHUP) {
    const chu = await chuTrong(p, "nckh-link-chan") ?? "";
    kiem("liên kết: hộp chặn hiện, nêu đích thật", /Đừng mở liên kết này/.test(chu) && /Vẫn mở/.test(chu), chu.slice(0, 80));
    kiem("liên kết: vẫn ở trang thư", p.url().includes("lien-ket"));
  }
  await p.close();
}

// 7) Thống kê trên máy
if (!CHI_CHUP) {
  const { thongKe } = await worker.evaluate(() => chrome.storage.local.get("thongKe"));
  const dem = thongKe?.dem ?? {};
  console.log("thống kê:", JSON.stringify(dem));
  kiem("thống kê: có ghi lần hiện và lựa chọn", Object.keys(dem).some((k) => k.endsWith("|hien")) && Object.keys(dem).some((k) => /trang-chinh-thuc|o-lai|tiep-tuc/.test(k)));
  kiem("thống kê: không lưu địa chỉ trang", !/localhost|vietcombank|http/.test(JSON.stringify(thongKe)));
  console.log(`\n${dung} đúng, ${sai} sai`);
}
await browser.close(); srv.kill();
process.exitCode = sai ? 1 : 0;

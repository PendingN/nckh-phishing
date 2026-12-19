// Kiểm tra nút "kiểm tra khi bôi đen" (chon-lien-ket.js) trong Chrome thật (puppeteer-core + Chrome for Testing).
// Chạy: node tests/e2e/kiem-tra-chon.mjs [thư-mục-extension-ASCII] [thư-mục-ảnh]
// Bôi đen bằng chuột thật (kéo từ đầu tới cuối chữ), đọc nút và thẻ trong Shadow DOM đóng qua CDP (DOM.getDocument pierce).
import puppeteer from "puppeteer-core"; import { spawn } from "node:child_process"; import fs from "node:fs"; import { fileURLToPath } from "node:url";
const [EXT = process.env.EXT || "/tmp/ext", OUT = "/tmp/pp/chon"] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const srv = spawn("node", [fileURLToPath(new URL("../../demo/serve.mjs", import.meta.url))], { stdio: "ignore" }); await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", pipe: true, ignoreDefaultArgs: ["--disable-extensions"], enableExtensions: [EXT],
  args: ["--no-sandbox", "--host-resolver-rules=MAP * 127.0.0.1, EXCLUDE localhost"] });
const warm = await browser.newPage(); await warm.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html");
await browser.waitForTarget((t) => t.type() === "service_worker", { timeout: 20000 });
await new Promise((r) => setTimeout(r, 4000));
const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
let dung = 0, sai = 0;
const kiem = (ten, ok, them = "") => { ok ? dung++ : sai++; console.log(`${ok ? "ĐÚNG" : "SAI "}  ${ten}${them ? "  " + them : ""}`); };
const ID = "nckh-kiem-tra-chon";

async function gocBong(p) {
  const c = await p.createCDPSession();
  const { root } = await c.send("DOM.getDocument", { depth: -1, pierce: true });
  const tim = (n) => { if (n.attributes) { const i = n.attributes.indexOf("id"); if (i >= 0 && n.attributes[i + 1] === ID) return n; } for (const con of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) { const r = tim(con); if (r) return r; } return null; };
  const host = tim(root);
  return host?.shadowRoots?.[0] ? { c, bong: host.shadowRoots[0].nodeId } : null;
}
async function chu(p, sel) {
  const g = await gocBong(p); if (!g) return null;
  const { nodeId } = await g.c.send("DOM.querySelector", { nodeId: g.bong, selector: sel }); if (!nodeId) return null;
  const { outerHTML } = await g.c.send("DOM.getOuterHTML", { nodeId });
  return outerHTML.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
async function thuocTinh(p, sel, ten) {
  const g = await gocBong(p); if (!g) return null;
  const { nodeId } = await g.c.send("DOM.querySelector", { nodeId: g.bong, selector: sel }); if (!nodeId) return null;
  const { attributes } = await g.c.send("DOM.getAttributes", { nodeId });
  const i = attributes.indexOf(ten); return i >= 0 ? attributes[i + 1] : null;
}
async function bam(p, sel) {
  const g = await gocBong(p); if (!g) return false;
  const { nodeId } = await g.c.send("DOM.querySelector", { nodeId: g.bong, selector: sel }); if (!nodeId) return false;
  const { model } = await g.c.send("DOM.getBoxModel", { nodeId });
  const q = model.content; await p.mouse.click((q[0] + q[4]) / 2, (q[1] + q[5]) / 2); return true;
}
// Kéo chuột từ đầu tới cuối chữ của phần tử (bôi đen thật như người dùng).
async function boiDen(p, selector) {
  // Kéo chuột trên một liên kết sẽ thành kéo-thả link, nên với liên kết thì chọn bằng Range rồi thả chuột như người dùng.
  if (await p.$eval(selector, (e) => !!e.closest("a"))) {
    const r = await p.$eval(selector, (e) => { e.scrollIntoView({ block: "center" }); const rg = document.createRange(); rg.selectNodeContents(e); getSelection().removeAllRanges(); getSelection().addRange(rg); const b = e.getBoundingClientRect(); return { x: b.right - 2, y: b.top + b.height / 2 }; });
    await p.evaluate(({ x, y }) => document.elementFromPoint(x, y).dispatchEvent(new MouseEvent("mouseup", { bubbles: true, button: 0, clientX: x, clientY: y })), r);
    await ngu(600); return;
  }
  const r = await p.$eval(selector, (e) => { e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return { x: b.left, y: b.top + b.height / 2, w: b.width }; });
  await p.mouse.move(r.x + 1, r.y); await p.mouse.down(); await p.mouse.move(r.x + r.w - 1, r.y, { steps: 8 }); await p.mouse.up();
  await ngu(600);
}

const p = await browser.newPage(); await p.setViewport({ width: 1000, height: 760, deviceScaleFactor: 1 });
await p.goto("http://thu-gia-lap.localhost:8080/pages/lien-ket.html", { waitUntil: "load" }); await ngu(1500);
// Trang thử nghiệm có thanh "đáng ngờ" ở đầu trang (mô hình): đóng nó nếu có để không che chữ.
const CA = [
  ["#c1 span", "nguy-hiem", /Nguy hiểm: đừng mở/, /vn-sc\.localhost/],
  ["#c2 span", "nguy-hiem", /Nguy hiểm/, /vietc0mbank\.com/],
  ["#c3 span", "nguy-hiem", /thư từ địa chỉ này là giả mạo/, /phần sau @/],
  ["#c4 span", "nguy-hiem", /Nguy hiểm/, /vn-sc\.top/],
  ["#c5 span", "chinh-chu", /Địa chỉ chính thức của Vietcombank/, /vietcombank\.com\.vn/],
  ["#c6 span", "", /Chưa thấy dấu hiệu lừa đảo/, /chưa mở trang/],
  ["#l1 a", "nguy-hiem", /Nguy hiểm/, /watch-video\.net/]
];
const MAU = { "nguy-hiem": "#b3261e", "dang-ngo": "#b85600", "chinh-chu": "#2e7d32", "": "#1a5fb4" };
let i = 0;
for (const [sel, muc, mauTieuDe, mauNoiDung] of CA) {
  i++;
  await boiDen(p, sel);
  const style = await thuocTinh(p, ".nut", "style");
  kiem(`${sel}: nút hiện cạnh vùng chọn, màu ${muc || "trung tính"}`, !!style && style.includes(MAU[muc]), style ?? "không có nút");
  await bam(p, ".nut"); await ngu(300);
  const noiDung = await chu(p, ".the");
  kiem(`${sel}: thẻ chi tiết đúng tiêu đề`, mauTieuDe.test(noiDung ?? ""), (noiDung ?? "").slice(0, 110));
  kiem(`${sel}: thẻ có nội dung mong đợi`, mauNoiDung.test(noiDung ?? ""));
  const thuatNgu = (noiDung ?? "").match(/phishing|học máy|miền đăng ký|punycode|typosquat|token|\bURL\b/i);
  kiem(`${sel}: thẻ không có thuật ngữ`, !thuatNgu, thuatNgu?.[0] ?? "");
  if (i === 1 || i === 3 || i === 5) await p.screenshot({ path: `${OUT}/chon-${i}.png` });
  await p.keyboard.press("Escape"); await ngu(150);
  kiem(`${sel}: Esc đóng`, !(await gocBong(p)));
}
// Chữ không phải địa chỉ: không hiện nút
await boiDen(p, "h2");
kiem("bôi đen chữ thường: không hiện nút", !(await gocBong(p)));
// Bấm ra ngoài thì nút biến mất
await boiDen(p, "#c2 span"); await p.mouse.click(5, 700); await ngu(200);
kiem("bấm ra ngoài: nút biến mất", !(await gocBong(p)));
// Trang chỉ mục demo: bôi đen chữ của liên kết "vietcombank.vn-sc.localhost" như ảnh người dùng gửi
await p.goto("http://localhost:8080/", { waitUntil: "load" }); await ngu(800);
await boiDen(p, "tr:nth-child(2) td:nth-child(2) a");
const st = await thuocTinh(p, ".nut", "style");
kiem("trang chỉ mục: bôi đen chữ liên kết vietcombank.vn-sc.localhost -> nguy hiểm", !!st && st.includes(MAU["nguy-hiem"]), st ?? "không có nút");
await p.screenshot({ path: `${OUT}/chon-chi-muc-nut.png` }); // chụp cả khung: chụp cắt vùng (clip) làm đổi kích thước khung nhìn và nút tự đóng
await bam(p, ".nut"); await ngu(300);
kiem("trang chỉ mục: bấm nút mở thẻ nguy hiểm", /Nguy hiểm: đừng mở/.test((await chu(p, ".the")) ?? ""));
await p.screenshot({ path: `${OUT}/chon-chi-muc-the.png` });
// Ô nhập: không đọc chữ trong ô
await p.goto("http://blog.localhost:8080/pages/dang-nhap-binh-thuong.html", { waitUntil: "load" }); await ngu(800);
const o = await p.$("input:not([type=password])");
if (o) {
  await o.click(); await p.keyboard.type("vietc0mbank.com"); await p.keyboard.down("Shift"); for (let k = 0; k < 15; k++) await p.keyboard.press("ArrowLeft"); await p.keyboard.up("Shift"); await ngu(500);
  kiem("chữ chọn trong ô nhập: không đọc, không hiện nút", !(await gocBong(p)));
}
await browser.close(); srv.kill();
console.log(`\n${dung} đúng, ${sai} sai`);
process.exitCode = sai ? 1 : 0;

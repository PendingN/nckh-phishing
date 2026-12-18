import readline from "node:readline"; import crypto from "node:crypto";
// Dùng đúng features.js của extension để đặc trưng huấn luyện khớp với lúc chạy thật.
await import("../extension/features.js");
import { tinHieuTuHtml } from "./mo-phong-trang.mjs";
const F = globalThis.NCKHFeatures;
const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
const KW_DEAD = /suspended|account has been (suspended|disabled|deactivated)|404|not found|forbidden|access denied|domain (is )?(for sale|parked)|parked|coming soon|under construction|default web site|welcome to nginx|apache2|index of \/|it works!?|site can.?t be reached|this page isn.?t working|expired|has been removed|deceptive site|this domain/i;
const KW_CHALL = /just a moment|checking your browser|verify you are human|are you a robot|captcha|turnstile|recaptcha|hcaptcha|cloudflare/i;
const KW_WALLET = /seed phrase|recovery phrase|secret phrase|connect (your )?wallet|metamask|trust wallet|ledger|trezor|walletconnect|private key|airdrop/i;
const KW_PRIZE = /congratulations|you (have )?won|winner|claim (your )?(prize|reward|gift)|free gift|lucky|reward/i;
const KW_SUPPORT = /call (us )?(now|immediately)|toll.?free|customer support|helpline|tech(nical)? support|virus (was )?detected|your (computer|device|pc) (is|has been)/i;
const KW_DOC = /docusign|shared (a )?(file|document)|view document|onedrive|sharepoint|dropbox|wetransfer|invoice|purchase order|remittance|secure message/i;
const KW_LOGIN = /sign.?in|log.?in|password|đăng nhập|mật khẩu|email address|username/i;
for await (const line of rl) {
  let r; try { r = JSON.parse(line); } catch { continue; }
  const html = r.html || ""; const url = r.url;
  const p = F.phanTich(html, url);
  const scripts = (html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || []).join("\n");
  const text = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[^>]+>/gi, " ").replace(/&nbsp;/g," ").replace(/\s+/g, " ").trim();
  const types = {}; for (const m of html.matchAll(/<input\b[^>]*?type\s*=\s*["']?(\w+)/gi)) types[m[1].toLowerCase()] = (types[m[1].toLowerCase()] || 0) + 1;
  const noType = (html.match(/<input\b(?![^>]*\btype\s*=)[^>]*>/gi) || []).length; if (noType) types.text = (types.text || 0) + noType;
  const hrefs = [...html.matchAll(/<a\b[^>]*?href\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => m[1]);
  const iframeSrc = [...html.matchAll(/<iframe\b[^>]*?src\s*=\s*["']?([^"'\s>]+)/gi)].map((m) => m[1]);
  const rec = {
    url, label: r.label, date: r.date, target: r.target, lang: r.lang,
    sha: crypto.createHash("md5").update(html).digest("hex").slice(0, 12),
    htmlLen: html.length, textLen: text.length, title: (html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim().slice(0, 120) || "",
    text: text.slice(0, 400),
    types, nButtons: (html.match(/<button\b/gi) || []).length, nSelect: (html.match(/<select\b/gi) || []).length, nTextarea: (html.match(/<textarea\b/gi) || []).length,
    nAnchors: hrefs.length, nIframeSrc: iframeSrc.length, iframeSrc: iframeSrc.slice(0, 2),
    nScriptsInline: (html.match(/<script\b(?![^>]*\bsrc=)[^>]*>/gi) || []).length,
    jsRedirect: /(?:window\.|document\.|top\.|self\.)?location(?:\.href)?\s*=[^=]|location\.(?:replace|assign)\s*\(/.test(scripts),
    metaRefresh: /<meta\b[^>]*http-equiv\s*=\s*["']?refresh/i.test(html),
    download: /\.(apk|exe|msi|zip|rar|dmg|scr|jar)\b["'\s?>]/i.test(html) || /download/i.test(text.slice(0, 600)),
    contactLinks: (html.match(/href\s*=\s*["']?(tel:|https?:\/\/(wa\.me|api\.whatsapp\.com|t\.me|m\.me|zalo\.me))/gi) || []).length,
    dead: KW_DEAD.test(text.slice(0, 1500)), chall: KW_CHALL.test(text.slice(0, 1500) + html.slice(0, 3000)), wallet: KW_WALLET.test(text), prize: KW_PRIZE.test(text.slice(0, 1500)),
    support: KW_SUPPORT.test(text.slice(0, 2000)), doc: KW_DOC.test(text.slice(0, 1500)), loginWords: KW_LOGIN.test(text.slice(0, 2500)),
    spa: /<div\b[^>]*id\s*=\s*["'](root|app|__next|__nuxt)["']/i.test(html) && text.length < 400,
    sig: p.tinHieu.map((t) => `${t.ma}|${t.manh}`), kl: p.ketLuan, feats: p.dacTrung, tok: p.token,
    th: p.tinHieu.map(({ ma, manh, motMinh, moTa }) => ({ ma, manh, motMinh, moTa })), tt: tinHieuTuHtml(html, url)
  };
  process.stdout.write(JSON.stringify(rec) + "\n");
}

// Phân tích HÀNH VI của trang (nhóm B, C, D) + đặc trưng URL/cấu trúc, dùng cho cả extension lẫn huấn luyện.
// Đầu vào là CHUỖI HTML (outerHTML) và URL, chỉ dùng regex, không cần DOM, nên kết quả lúc huấn luyện
// (Node/Python gọi qua Node) và lúc chạy trong extension giống hệt nhau.
// Không đọc giá trị người dùng nhập: chỉ đọc thuộc tính type/name/id/placeholder/autocomplete.
//
// Nhóm đặc trưng (tiền tố tên):
//   u_  URL            b_  nơi dữ liệu bị gửi tới      c_  dấu vết bộ công cụ lừa đảo (kit)
//   d_  loại thông tin bị hỏi                         p_  cấu trúc trang chung
// Nhóm A (thương hiệu tự nhận) nằm ở detect.js vì cần danh sách miền chính chủ.
(function (goc) {
  "use strict";

  const TLD_RUI_RO = /\.(top|xyz|icu|click|cfd|sbs|shop|live|site|online|vip|cc|tk|ml|ga|cf|gq|buzz|rest)$/;
  const TU_KHOA_URL = /login|signin|verify|xacminh|xacthuc|otp|secure|update|capnhat|account|taikhoan|banking|wallet|confirm/;

  // Dịch vụ nhận dữ liệu form/webhook thường bị kit lạm dụng (không phải của chính trang).
  const DICH_VU_NHAN = /formspree\.io|web3forms\.com|getform\.io|formsubmit\.co|emailjs\.com|script\.google\.com\/macros|hooks\.slack\.com|webhook\.site|pipedream\.net|requestbin|ngrok(-free)?\.(io|app|dev)|trycloudflare\.com|workers\.dev|formbold\.com|smtpjs\.com|api\.sendgrid\.com|api\.mailgun\.net|firebaseio\.com|herokuapp\.com/i;
  // Dịch vụ tra IP/định vị nạn nhân: kit dùng để gắn IP vào dữ liệu đánh cắp.
  const DICH_VU_TRA_IP = /ipapi\.co|ip-api\.com|ipinfo\.io|ipify\.org|geoplugin\.net|ipwho\.is|ipgeolocation\.io|freegeoip|api\.db-ip\.com|checkip\.amazonaws\.com/i;

  const dem = (s, mau) => (s.match(mau) || []).length;
  const log1 = (x) => Math.log1p(Math.max(0, x));
  const tyLe = (a, b) => (b > 0 ? a / b : 0);
  const boDau = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

  function hostCua(u, nen) {
    try { return new URL(u, nen).hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
  }
  const laNgoai = (u, host) => /^(https?:)?\/\//i.test(u) && hostCua(u, "https://" + host) !== host;
  const laIp = (h) => !!h && (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":"));

  // ---------- URL ----------
  function trichUrl(url) {
    let u = null;
    try { u = new URL(url); } catch { /* giữ null */ }
    const host = u ? u.hostname.toLowerCase() : "";
    const duong = u ? u.pathname : "";
    return {
      u_len: log1(url.length),
      u_host_len: log1(host.length),
      u_host_dots: host ? host.split(".").length - 1 : 0,
      u_host_hyphens: dem(host, /-/g),
      u_host_digit_ratio: tyLe(dem(host, /\d/g), host.length),
      u_host_is_ip: laIp(host) ? 1 : 0,
      u_has_at: url.includes("@") ? 1 : 0,
      u_punycode: host.includes("xn--") ? 1 : 0,
      u_https: u && u.protocol === "https:" ? 1 : 0,
      u_path_depth: dem(duong, /\//g),
      u_query_len: log1(u ? u.search.length : 0),
      u_tld_risky: TLD_RUI_RO.test(host) ? 1 : 0,
      u_keywords: TU_KHOA_URL.test((host + duong).toLowerCase()) ? 1 : 0,
      u_root_only: u && (duong === "/" || duong === "") && !u.search ? 1 : 0
    };
  }

  // ---------- Phân tích HTML ----------
  function phanTichHtml(html, url) {
    const h = html.length > 2_000_000 ? html.slice(0, 2_000_000) : html;
    const host = hostCua(url) || "";
    const thanThe = (ten) => h.match(new RegExp(`<${ten}\\b[^>]*>`, "gi")) || [];
    const attr = (tag, ten) => (tag.match(new RegExp(`${ten}\\s*=\\s*["']?([^"'\\s>]*)`, "i")) || [])[1] || "";

    const inputs = thanThe("input");
    const nhanInput = inputs.map((t) => boDau([attr(t, "name"), attr(t, "id"), attr(t, "placeholder"), attr(t, "aria-label"), attr(t, "autocomplete")].join(" ")));
    const kieuInput = inputs.map((t) => attr(t, "type").toLowerCase());
    const demNhan = (re) => nhanInput.filter((s) => re.test(s)).length;

    const forms = thanThe("form");
    const dich = forms.map((f) => attr(f, "action"));
    const scripts = h.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || [];
    const tagScript = thanThe("script");
    const noiDungScript = scripts.map((s) => s.replace(/^<script\b[^>]*>|<\/script>$/gi, "")).join("\n");

    // Điểm đến của lệnh gửi dữ liệu trong script (fetch, axios, $.ajax, sendBeacon, XHR.open, WebSocket)
    const diemDen = [];
    const reGui = /(?:fetch|axios(?:\.(?:post|get|put))?|\$\.(?:ajax|post|get)|sendBeacon|\.open|new\s+WebSocket)\s*\(\s*(?:["'](?:GET|POST|PUT)["']\s*,\s*)?["'`]((?:https?:|wss?:)?\/\/[^"'`\s]+)["'`]/gi;
    for (let m; (m = reGui.exec(noiDungScript)); ) diemDen.push(m[1]);
    const hostDen = [...new Set(diemDen.map((d) => hostCua(d, "https://" + host)).filter(Boolean))].filter((x) => x !== host);

    const vanBan = h.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<[^>]+>/gi, " ").replace(/\s+/g, " ");

    // ----- Nhóm B: nơi gửi dữ liệu -----
    const B = {
      b_telegram: /api\.telegram\.org\/bot\d+:/i.test(h) || /\bbot\d{8,10}:[\w-]{30,}/.test(h) ? 1 : 0,
      b_discord_webhook: /discord(app)?\.com\/api\/webhooks\/\d+\//i.test(h) ? 1 : 0,
      b_service_webhook: DICH_VU_NHAN.test(noiDungScript) || dich.some((a) => DICH_VU_NHAN.test(a)) ? 1 : 0,
      b_ip_lookup: DICH_VU_TRA_IP.test(noiDungScript) ? 1 : 0,
      b_form_external: dich.filter((a) => laNgoai(a, host)).length,
      b_form_empty: dich.filter((a) => a === "" || a === "#" || /^javascript:/i.test(a)).length,
      b_form_mailto: dich.filter((a) => /^mailto:/i.test(a)).length,
      b_form_script_file: dich.filter((a) => /\b(send|post|mail|submit|login|log|next|verify|result|save)\w*\.(php|asp|aspx|jsp)\b/i.test(a)).length,
      b_script_hosts: hostDen.length,
      b_script_ip_endpoint: hostDen.some(laIp) ? 1 : 0,
      b_script_service: hostDen.some((x) => DICH_VU_NHAN.test(x)) ? 1 : 0
    };

    // ----- Nhóm C: dấu vết kit -----
    const iframes = thanThe("iframe");
    const liens = thanThe("a");
    const hrefs = liens.map((t) => attr(t, "href"));
    const C = {
      c_eval: dem(noiDungScript, /\beval\s*\(/g),
      c_decode: dem(noiDungScript, /\batob\s*\(|fromCharCode|unescape\s*\(|decodeURIComponent\s*\(\s*escape/g),
      c_obf_ident: dem(noiDungScript, /\b_0x[a-f0-9]{4,6}\b/g),
      c_hex_escape: log1(dem(noiDungScript, /\\x[0-9a-f]{2}/gi)),
      c_doc_write_decode: /document\.write\s*\(\s*(unescape|atob|decodeURIComponent)/i.test(noiDungScript) ? 1 : 0,
      c_block_contextmenu: /oncontextmenu\s*=\s*["']?\s*(return\s+false|event\.preventDefault)|addEventListener\(\s*["']contextmenu["']/i.test(h) ? 1 : 0,
      c_block_devtools: /keyCode\s*={2,3}\s*123|\.key\s*={2,3}\s*["']F12["']|ctrlKey[^;]{0,60}(85|73|["']u["']|["']i["'])|devtools/i.test(noiDungScript) ? 1 : 0,
      c_debugger: dem(noiDungScript, /\bdebugger\b/g),
      c_antibot: /navigator\.webdriver|headless|phantomjs|\/\(?(bot|crawl|spider|slurp)/i.test(noiDungScript) ? 1 : 0,
      c_iframe_hidden: iframes.filter((t) => /(width|height)\s*=\s*["']?0\b|display\s*:\s*none|visibility\s*:\s*hidden/i.test(t)).length,
      c_iframe_inline_src: iframes.filter((t) => /srcdoc\s*=|src\s*=\s*["']?(blob:|data:)/i.test(t)).length,
      c_saved_from_url: /<!--\s*saved from url=/i.test(h) ? 1 : 0,
      c_base_external: thanThe("base").some((t) => laNgoai(attr(t, "href"), host)) ? 1 : 0,
      c_dead_link_ratio: tyLe(hrefs.filter((x) => x === "" || x === "#" || /^javascript:/i.test(x)).length, liens.length),
      c_js_redirect: /(?:window\.|document\.|top\.|self\.)?location(?:\.href)?\s*=[^=]|location\.(?:replace|assign)\s*\(/.test(noiDungScript) ? 1 : 0,
      c_meta_refresh: /<meta\b[^>]*http-equiv\s*=\s*["']?refresh/i.test(h) ? 1 : 0,
      // Trình duyệt giả trong trang (Browser-in-the-Browser): khung có thanh địa chỉ và ổ khóa vẽ bằng HTML.
      c_bitb: /<(div|section)\b[^>]*class\s*=\s*["'][^"']*(browser|chrome|address-?bar|url-?bar|window-?frame)[^"']*["'][^>]*>[\s\S]{0,400}?https?:\/\/[a-z0-9.-]+/i.test(h) ? 1 : 0
    };

    // ----- Nhóm D: loại thông tin bị hỏi -----
    const D = {
      d_password: kieuInput.filter((k) => k === "password").length,
      d_otp: demNhan(/one-time-code|\botp\b|ma xac thuc|xac thuc giao dich|smart ?otp/),
      d_card: demNhan(/cc-number|card.?number|so the|ma the|\bpan\b/),
      d_cvv: demNhan(/\bcvv\b|\bcvc\b|cc-csc|ngay het han|cc-exp|expir/),
      d_id: demNhan(/cccd|cmnd|can cuoc|so dinh danh/),
      d_phone: demNhan(/so dien thoai|\bphone\b|\bsdt\b|\btel\b|mobile/),
      d_pin: demNhan(/\bpin\b|ma pin/),
      d_account_no: demNhan(/so tai khoan|\bstk\b|account.?number/),
      d_dob: demNhan(/ngay sinh|\bdob\b|birth/)
    };
    const loai = ["d_password", "d_otp", "d_card", "d_cvv", "d_id", "d_pin", "d_account_no", "d_dob"].filter((k) => D[k] > 0);
    // Mồi nhử ví crypto: nhập cụm khôi phục / kết nối ví. Trang thật của ví cũng có, nên chỉ có ý nghĩa khi miền không phải của ví.
    D.d_wallet_lure = dem(vanBan.slice(0, 6000), /seed phrase|recovery phrase|secret (recovery )?phrase|connect (your )?wallet|walletconnect|import (your )?wallet|validate (your )?wallet|private key/gi);
    D.d_kinds = loai.length + (D.d_phone > 0 ? 1 : 0);
    // Trang đăng nhập thật chỉ hỏi tên + mật khẩu; hỏi gộp thẻ + OTP/PIN/CCCD là bất thường.
    D.d_combo_financial = (D.d_card > 0 || D.d_cvv > 0) && (D.d_otp > 0 || D.d_pin > 0 || D.d_id > 0 || D.d_password > 0) ? 1 : 0;
    D.d_combo_otp_password = D.d_password > 0 && D.d_otp > 0 ? 1 : 0;

    // ----- Cấu trúc chung -----
    const imgs = thanThe("img");
    const tieuDe = (h.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
    const P = {
      p_html_len: log1(h.length),
      p_text_len: log1(vanBan.length),
      p_title_len: log1(tieuDe.length),
      p_forms: forms.length,
      p_inputs: inputs.length,
      p_hidden_inputs: kieuInput.filter((k) => k === "hidden").length,
      p_scripts: tagScript.length,
      p_script_external_ratio: tyLe(tagScript.filter((t) => /src\s*=/i.test(t) && laNgoai(attr(t, "src"), host)).length, tagScript.length),
      p_script_inline_len: log1(noiDungScript.length),
      p_links: liens.length,
      p_external_link_ratio: tyLe(hrefs.filter((x) => laNgoai(x, host)).length, liens.length),
      p_imgs: imgs.length,
      p_external_img_ratio: tyLe(imgs.filter((t) => laNgoai(attr(t, "src"), host)).length, imgs.length),
      p_has_favicon: /<link\b[^>]*rel\s*=\s*["'][^"']*icon/i.test(h) ? 1 : 0,
      p_data_uri: dem(h, /data:[a-z]+\/[a-z0-9.+-]+;base64,/gi),
      p_lang_vi: /<html\b[^>]*lang\s*=\s*["']?vi/i.test(h) ? 1 : 0
    };

    return { B, C, D, P, hostDen, diemDen };
  }

  // Quy tắc diễn giải: mỗi tín hiệu có mức "manh" (gần như chỉ có ở trang lừa đảo) hoặc "vua"/"yeu".
  // Mức được hiệu chỉnh bằng tỉ lệ xuất hiện trên PhreshPhish (xem features.md).
  function taoTinHieu(ph) {
    const { B, C, D } = ph;
    const t = [];
    const them = (ma, nhom, manh, moTa, bangChung, motMinh) => t.push({ ma, nhom, manh, moTa, bangChung: bangChung ?? null, motMinh: !!motMinh });

    if (B.b_telegram) them("B_TELEGRAM", "B", "manh", "Script chứa token bot Telegram: dữ liệu nhập có thể bị gửi về bot của kẻ lừa đảo.");
    if (B.b_discord_webhook) them("B_DISCORD", "B", "manh", "Script chứa webhook Discord để nhận dữ liệu.");
    if (B.b_service_webhook || B.b_script_service) them("B_DICH_VU_NHAN", "B", "vua", "Dữ liệu gửi tới dịch vụ nhận form/webhook của bên thứ ba.", ph.hostDen.slice(0, 3));
    if (B.b_script_ip_endpoint) them("B_GUI_TOI_IP", "B", "manh", "Script gửi dữ liệu tới địa chỉ IP trần.", ph.hostDen.filter(laIp).slice(0, 3));
    if (B.b_form_external) them("B_FORM_NGOAI", "B", "vua", "Form gửi dữ liệu sang tên miền khác với trang.");
    if (B.b_form_mailto) them("B_FORM_MAILTO", "B", "manh", "Form gửi dữ liệu qua mailto:.");
    if (B.b_ip_lookup) them("B_TRA_IP", "B", "vua", "Script tra IP/vị trí của người truy cập.");

    if (C.c_saved_from_url) them("C_SAO_CHEP_TRANG", "C", "vua", "Trang là bản sao lưu từ trang khác (còn dấu 'saved from url').");
    if (C.c_doc_write_decode) them("C_GHI_TRANG_MA_HOA", "C", "vua", "Trang tự ghi nội dung đã giải mã bằng document.write(unescape/atob).");
    if (C.c_obf_ident >= 20 || C.c_eval + C.c_decode >= 5) them("C_LAM_ROI_MA", "C", "yeu", "Mã JavaScript bị làm rối.");
    if (C.c_block_contextmenu || C.c_block_devtools || C.c_debugger >= 3) them("C_CHAN_PHAN_TICH", "C", "vua", "Trang chặn chuột phải/phím F12/dùng debugger để chống soi mã.");
        if (C.c_iframe_inline_src) them("C_IFRAME_NOI_BO", "C", "yeu", "Iframe nạp nội dung từ srcdoc/blob/data.");
    if (C.c_bitb) them("C_TRINH_DUYET_GIA", "C", "yeu", "Có khung giống cửa sổ trình duyệt với thanh địa chỉ vẽ bằng HTML (Browser-in-the-Browser).");
    if (C.c_dead_link_ratio >= 0.6) them("C_NHIEU_LINK_CHET", "C", "yeu", "Phần lớn liên kết trỏ về # hoặc rỗng.");
    if (C.c_antibot) them("C_NE_BOT", "C", "yeu", "Script kiểm tra webdriver/bot (né công cụ quét).");

    if (D.d_wallet_lure >= 2) them("D_MOI_NHU_VI_CRYPTO", "D", "vua", "Trang yêu cầu kết nối ví hoặc nhập cụm khôi phục (seed phrase).", null, true);
    if (D.d_combo_financial) them("D_HOI_GOP_THE", "D", "vua", "Trang hỏi gộp số thẻ/CVV cùng OTP, PIN, CCCD hoặc mật khẩu.");
    else if (D.d_combo_otp_password) them("D_MAT_KHAU_VA_OTP", "D", "yeu", "Trang hỏi cả mật khẩu lẫn OTP cùng lúc.");
    if (D.d_kinds >= 4) them("D_NHIEU_LOAI_THONG_TIN", "D", "vua", `Trang hỏi ${D.d_kinds} loại thông tin nhạy cảm cùng lúc.`);
    return t;
  }

  // Kết luận từ tín hiệu: "nguy-hiem" nếu có tín hiệu mạnh, "dang-ngo" nếu từ 2 tín hiệu vừa trở lên (hoặc 1 vừa + 2 yếu).
  function ketLuan(tinHieu) {
    const dem_ = (m) => tinHieu.filter((x) => x.manh === m).length;
    if (dem_("manh") >= 1) return "nguy-hiem";
    // Tín hiệu "đủ một mình": rất hiếm ở trang hợp lệ (mồi nhử ví crypto: 10% trang phishing, 0,06% trang hợp lệ).
    if (tinHieu.some((x) => x.motMinh)) return "dang-ngo";
    if (dem_("vua") >= 2 || (dem_("vua") === 1 && dem_("yeu") >= 2)) return "dang-ngo";
    return "khong-ro";
  }

  function phanTich(html, url) {
    const ph = phanTichHtml(String(html || ""), url);
    const dacTrung = Object.assign({}, trichUrl(url), ph.B, ph.C, ph.D, ph.P);
    const tinHieu = taoTinHieu(ph);
    return { dacTrung, tinHieu, ketLuan: ketLuan(tinHieu), diemDenGuiDuLieu: ph.hostDen };
  }

  const extract = (html, url) => phanTich(html, url).dacTrung;
  const TEN = Object.keys(extract("", "https://a.com/"));
  const vector = (html, url) => { const f = extract(html, url); return TEN.map((k) => f[k]); };

  goc.NCKHFeatures = { phanTich, extract, vector, names: TEN };
})(typeof globalThis !== "undefined" ? globalThis : self);

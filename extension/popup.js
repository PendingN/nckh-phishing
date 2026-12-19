// Popup: trả lời ngay một câu "trang này có đáng tin không?", rồi mới tới chi tiết.
// Thứ tự thông tin (v0.13): kết luận bằng lời thường → địa chỉ có tên miền in đậm → tối đa 2 lý do → việc nên làm →
// mẹo. Số liệu kỹ thuật (đặc trưng địa chỉ, quét biểu mẫu) gom vào "Chi tiết kỹ thuật", đóng sẵn.
// Màu giữ đúng nghĩa như cảnh báo trên trang: đỏ nguy hiểm, cam đáng ngờ, xanh lá chỉ cho địa chỉ chính thức,
// còn "chưa thấy dấu hiệu" dùng xanh dương và chữ "i" (không phải dấu ✓, vì chưa thấy không có nghĩa là an toàn).
import { parse } from "./vendor/tldts.js";
import { soanThongDiep, tachDiaChi } from "./thong-diep.js";

const domainOptions = { allowPrivateDomains: true };
const $ = (id) => document.getElementById(id);
const bieuTuong = (ten, lop = "bt") => globalThis.NCKHGiaoDien.bieuTuong(ten, lop);

const urlOutput = $("url");
const featureList = $("features");
const scanButton = $("scan-form");
const scanResult = $("scan-result");

function el(tag, thuocTinh = {}, ...con) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(thuocTinh)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v; else if (k === "text") e.textContent = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const c of con.flat()) if (c != null && c !== false) e.append(c);
  return e;
}

function isWebUrl(raw) {
  return typeof raw === "string" &&
    (raw.startsWith("https://") || raw.startsWith("http://"));
}

function getFeatures(raw) {
  const url = new URL(raw);
  const host = url.hostname;
  const parts = parse(host, domainOptions);

  return {
    "Hostname": host,
    "Miền đăng ký": parts.domain ?? "Không có miền đăng ký",
    "Tên miền phụ": parts.subdomain || "Không có",
    "Độ dài URL": Array.from(raw).length,
    "Độ dài hostname": host.length,
    "Số dấu chấm trong hostname": host.split(".").length - 1,
    "Hostname là địa chỉ IP": parts.isIp ? "Có" : "Không"
  };
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true
  });

  return tab;
}

const docJson = (tep) => fetch(chrome.runtime.getURL(tep)).then((r) => r.json());

// Thương hiệu có miền chính thức chứa host này (khớp đúng miền hoặc miền con của nó).
function thuongHieuChinhChu(host, cauHinh) {
  const ds = [...(cauHinh?.thuongHieu ?? []), ...(cauHinh?.thuongHieuToanCau ?? [])];
  return ds.find((h) => (h.mien ?? []).some((m) => host === m || host.endsWith(`.${m}`))) ?? null;
}

function diaChi(dc) {
  return el("span", { class: "dc" }, dc?.truoc ? el("span", { class: "mo", text: dc.truoc }) : null, el("b", { text: dc?.mien ?? "" }));
}

// ---- Vẽ thẻ kết luận ----
const HUY_HIEU = { "nguy-hiem": "khien-than", "dang-ngo": "tam-giac", "chinh-chu": "khien-dung", "tin-tuong": "khien-dung", "thong-tin": "thong-tin", cho: "khien", ngoai: "khien" };

function veKetLuan({ muc, nhan, tieuDe, phuDe, dongDiaChi = [], lyDo = [], hanhDong = [], ghiChu = null, meo = null }) {
  const the = $("ket-luan");
  the.dataset.muc = muc;
  $("huy-hieu").replaceChildren(bieuTuong(HUY_HIEU[muc] ?? "khien"));
  $("nhan").textContent = nhan;
  $("tieu-de").textContent = tieuDe;
  $("phu-de").textContent = phuDe ?? "";
  $("phu-de").hidden = !phuDe;

  const o = $("o-dia-chi");
  o.replaceChildren(...dongDiaChi.map(({ lop, dauHieu, nhan: n, dc }) =>
    el("div", { class: lop }, el("span", { class: "dau-hieu", "aria-hidden": "true" }, bieuTuong(dauHieu)), el("div", {}, el("span", { class: "n", text: n }), diaChi(dc)))));
  o.hidden = !dongDiaChi.length;

  $("ly-do").replaceChildren(...lyDo.map((t) => el("li", { text: t })));
  $("ly-do").hidden = !lyDo.length;

  $("hanh-dong").replaceChildren(...hanhDong.map(({ chu, lop, icon, bam }) => {
    const b = el("button", { class: `nut ${lop}`, type: "button" }, el("span", { text: chu }), icon ? bieuTuong(icon) : null);
    b.addEventListener("click", bam);
    return b;
  }));

  $("ghi-chu").replaceChildren(...(ghiChu ? [].concat(ghiChu) : []));
  $("ghi-chu").hidden = !ghiChu;

  const m = $("meo");
  if (meo) m.replaceChildren(bieuTuong("bong-den"), el("span", {}, el("b", { text: "Mẹo: " }), meo));
  m.hidden = !meo;
}

const dongTab = () => window.close();
async function roiTrang(tab) {
  try { await chrome.tabs.goBack(tab.id); } catch { await chrome.tabs.update(tab.id, { url: "chrome://newtab/" }); }
  dongTab();
}

async function showVerdict(tab) {
  const url = tab.url;
  const host = new URL(url).hostname;
  const mien = parse(host, domainOptions).domain ?? host;
  const dc = tachDiaChi(url);
  const khoa = `tab:${tab.id}`;
  const [phien, { tinTuong = [] }, cauHinh] = await Promise.all([
    chrome.storage.session.get([khoa, `pre:${tab.id}`, "xacNhan"]),
    chrome.storage.local.get("tinTuong"),
    docJson("brands.json").catch(() => null)
  ]);
  const rec = phien[khoa] ?? (phien[`pre:${tab.id}`]?.url === url ? phien[`pre:${tab.id}`] : null);
  const dangO = { lop: "", dauHieu: "thong-tin", nhan: "Bạn đang ở", dc };

  // Chi tiết kỹ thuật: lý do gốc của bộ phát hiện.
  const goc = $("ly-do-goc");
  goc.replaceChildren(...(rec?.lyDo ?? []).map((t) => el("li", { text: t })),
    ...(rec?.diemMoHinh != null ? [el("li", { text: `Điểm mô hình học máy: ${Math.round(rec.diemMoHinh * 100)}%.` })] : []));
  goc.hidden = !goc.children.length;

  if (tinTuong.includes(mien)) {
    return veKetLuan({
      muc: "tin-tuong", nhan: "Bạn tin tưởng", tieuDe: "Bạn đã đánh dấu tin tưởng trang này",
      phuDe: `Tiện ích sẽ không cảnh báo ở ${mien}. Nếu lỡ bấm nhầm, hãy bỏ tin tưởng.`,
      dongDiaChi: [dangO],
      hanhDong: [{ chu: "Bỏ tin tưởng trang này", lop: "nut-phu", bam: async () => {
        await chrome.storage.local.set({ tinTuong: tinTuong.filter((m) => m !== mien) });
        await chrome.tabs.reload(tab.id); dongTab();
      } }]
    });
  }

  if (rec && (rec.muc === "nguy-hiem" || rec.muc === "dang-ngo")) {
    const td = soanThongDiep(rec, { url, truongNhay: rec.truongNhay ?? [], nguon: "trang", cauHinh });
    const nguy = rec.muc === "nguy-hiem";
    const dong = [{ lop: "sai", dauHieu: "sai", nhan: "Bạn đang ở", dc: td.diaChi }];
    if (td.chinhChu) dong.push({ lop: "dung", dauHieu: "dung", nhan: `${td.chinhChu.ten} thật`, dc: { truoc: "", mien: td.chinhChu.mien } });
    const hanhDong = [];
    if (td.chinhChu) hanhDong.push({ chu: `Đến trang ${td.chinhChu.ten} chính thức`, lop: "nut-chinh", icon: "mui-ten", bam: async () => { await chrome.tabs.update(tab.id, { url: td.chinhChu.url }); dongTab(); } });
    hanhDong.push({ chu: "Rời khỏi trang này", lop: td.chinhChu ? "nut-phu" : "nut-chinh", icon: td.chinhChu ? null : "quay-lai", bam: () => roiTrang(tab) });
    const daChon = phien.xacNhan?.[mien];
    return veKetLuan({
      muc: rec.muc, nhan: nguy ? "Nguy hiểm" : "Đáng ngờ", tieuDe: td.tieuDe,
      phuDe: nguy ? td.hauQua : td.cauHoi,
      dongDiaChi: dong, lyDo: td.lyDo, hanhDong,
      ghiChu: daChon ? "Bạn đã chọn tiếp tục ở trang này trong lần duyệt web này." : null,
      meo: td.meo
    });
  }

  const hieu = thuongHieuChinhChu(host, cauHinh);
  if (hieu) {
    return veKetLuan({
      muc: "chinh-chu", nhan: "Chính thức", tieuDe: `Trang chính thức của ${hieu.ten}`,
      phuDe: "Địa chỉ khớp danh sách địa chỉ chính thức của tiện ích.",
      dongDiaChi: [{ ...dangO, lop: "dung", dauHieu: "dung" }],
      meo: "Dù đúng trang thật, đừng bao giờ đọc mã OTP cho người khác qua điện thoại hay tin nhắn."
    });
  }

  if (!rec) {
    return veKetLuan({
      muc: "cho", nhan: "Chưa có kết quả", tieuDe: "Tiện ích chưa kịp xem trang này",
      phuDe: "Trang có thể mở trước khi tiện ích được cài hoặc vừa được cập nhật. Tải lại trang để kiểm tra.",
      dongDiaChi: [dangO],
      hanhDong: [{ chu: "Tải lại trang", lop: "nut-phu", bam: async () => { await chrome.tabs.reload(tab.id); dongTab(); } }]
    });
  }

  const hoiNhay = rec.muc === "an-toan";
  return veKetLuan({
    muc: "thong-tin", nhan: "Chưa thấy dấu hiệu", tieuDe: "Chưa thấy dấu hiệu lừa đảo",
    phuDe: hoiNhay
      ? "Trang có hỏi thông tin đăng nhập. Hãy chắc chắn phần chữ đậm dưới đây đúng là nơi bạn muốn vào."
      : "Trang này không hỏi mật khẩu, mã OTP hay số thẻ.",
    dongDiaChi: [dangO],
    meo: hoiNhay ? "Muốn vào ngân hàng hay ví điện tử, hãy mở ứng dụng chính thức hoặc tự gõ địa chỉ, đừng bấm link trong tin nhắn." : null
  });
}

async function showTab() {
  try {
    const tab = await getActiveTab();

    if (!isWebUrl(tab?.url)) {
      urlOutput.textContent = tab?.url || "Không đọc được địa chỉ.";
      scanButton.disabled = true;
      veKetLuan({ muc: "ngoai", nhan: "Không áp dụng", tieuDe: "Trang này không cần kiểm tra", phuDe: "Tiện ích chỉ kiểm tra các trang web. Hãy mở một trang web rồi bấm lại vào biểu tượng." });
      return;
    }

    urlOutput.textContent = tab.url;
    featureList.replaceChildren();

    for (const [label, value] of Object.entries(getFeatures(tab.url))) {
      featureList.append(el("dt", { text: label }), el("dd", { text: String(value) }));
    }
    await showVerdict(tab);
  } catch (error) {
    veKetLuan({ muc: "cho", nhan: "Lỗi", tieuDe: "Chưa đọc được trang hiện tại", phuDe: "Hãy tải lại trang rồi mở lại tiện ích." });
    console.error(error);
  }
}

// Hàm này chạy trong trang web khi người dùng bấm nút kiểm tra.
function inspectLoginFields() {
  const inputs = document.querySelectorAll(
    'input[type="password" i], input[autocomplete~="one-time-code" i]'
  );

  return Array.from(inputs, (input) => {
    const form = input.form;
    const action = form?.getAttribute("action")?.trim();

    const result = {
      field: input.type === "password" ? "Mật khẩu" : "OTP",
      pageHost: location.hostname,
      hasForm: Boolean(form),
      hasAction: Boolean(action),
      protocol: null,
      targetHost: null
    };

    if (action) {
      try {
        // Chuyển cả đường dẫn tương đối như "/login" thành URL đầy đủ.
        const target = new URL(action, document.baseURI);
        result.protocol = target.protocol;
        result.targetHost = target.hostname;
      } catch {
        // Popup sẽ báo khi không phân tích được địa chỉ đích.
      }
    }

    return result;
  });
}

function explainField(item) {
  const label = `Ô ${item.field}`;

  if (!item.hasForm) {
    return `${label} nằm ngoài biểu mẫu HTML.`;
  }

  if (!item.hasAction) {
    return `${label}: form không khai báo đích gửi riêng.`;
  }

  if (!item.protocol) {
    return `${label}: không đọc được địa chỉ đích.`;
  }

  if (item.protocol !== "http:" && item.protocol !== "https:") {
    return `${label}: action dùng ${item.protocol}, chưa xác định được miền nhận.`;
  }

  let relation;

  if (item.pageHost === item.targetHost) {
    relation = "cùng hostname với trang";
  } else {
    const pageDomain = parse(item.pageHost, domainOptions).domain;
    const targetDomain = parse(item.targetHost, domainOptions).domain;

    if (!pageDomain || !targetDomain) {
      relation = "khác hostname, chưa so được miền đăng ký";
    } else if (pageDomain === targetDomain) {
      relation = "cùng miền đăng ký với trang";
    } else {
      relation = "khác miền đăng ký với trang";
    }
  }

  return `${label}: form khai báo gửi đến ${item.targetHost} (${relation}).`;
}

async function scanForms() {
  scanButton.disabled = true;
  scanResult.textContent = "Đang kiểm tra…";

  try {
    const tab = await getActiveTab();

    if (tab?.id == null || !isWebUrl(tab.url)) {
      scanResult.textContent = "Hãy mở một trang HTTP hoặc HTTPS để kiểm tra.";
      return;
    }

    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: inspectLoginFields
    });

    const fields = frame?.result;

    if (!Array.isArray(fields)) {
      scanResult.textContent = "Chưa đọc được biểu mẫu. Hãy thử quét lại.";
      return;
    }

    scanResult.textContent = fields.length
      ? fields.map(explainField).join("\n")
      : "Chưa thấy ô mật khẩu hoặc OTP trong trang chính.";
  } catch (error) {
    scanResult.textContent = "Không đọc được trang này. Hãy thử tải lại trang rồi mở lại tiện ích.";
    console.error(error);
  } finally {
    scanButton.disabled = false;
  }
}

// ---- Khung cố định: logo, nút Cài đặt, công tắc bôi đen, phiên bản ----
$("logo").append(bieuTuong("khien"));
$("mo-cai-dat").append(bieuTuong("banh-rang"));
$("mo-cai-dat").addEventListener("click", () => { chrome.runtime.openOptionsPage(); dongTab(); });
$("phu-ten").title = `Phiên bản ${chrome.runtime.getManifest().version}`;
const congTac = $("kiem-tra-chon");
chrome.storage.local.get("tatKiemTraChon").then(({ tatKiemTraChon }) => { congTac.checked = !tatKiemTraChon; });
congTac.addEventListener("change", () => chrome.storage.local.set({ tatKiemTraChon: !congTac.checked }));

scanButton.addEventListener("click", scanForms);
showTab();

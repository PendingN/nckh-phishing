import { parse } from "./vendor/tldts.js";

const domainOptions = { allowPrivateDomains: true };

const urlOutput = document.querySelector("#url");
const featureList = document.querySelector("#features");
const scanButton = document.querySelector("#scan-form");
const scanResult = document.querySelector("#scan-result");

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

const TEN_MUC = {
  "khong-ap-dung": "Trang không hỏi mật khẩu, OTP, số thẻ hay CCCD/SĐT.",
  "an-toan": "Chưa thấy dấu hiệu giả mạo.",
  "dang-ngo": "ĐÁNG NGỜ: hãy kiểm tra kỹ địa chỉ trước khi nhập thông tin.",
  "nguy-hiem": "NGUY HIỂM: đừng nhập mật khẩu, OTP hay số thẻ ở trang này."
};

async function showVerdict(tab) {
  const out = document.querySelector("#verdict");
  const key = `tab:${tab.id}`;
  const rec = (await chrome.storage.session.get(key))[key];

  if (!rec) {
    out.textContent = "Chưa có kết quả phân tích (tải lại trang nếu vừa cài tiện ích).";
    return;
  }
  out.textContent = [TEN_MUC[rec.muc], ...rec.lyDo].join("\n");
  out.style.whiteSpace = "pre-line";
}

async function showTab() {
  try {
    const tab = await getActiveTab();

    if (!isWebUrl(tab?.url)) {
      urlOutput.textContent = "Hãy mở một trang HTTP hoặc HTTPS để kiểm tra.";
      scanButton.disabled = true;
      return;
    }

    urlOutput.textContent = tab.url;
    await showVerdict(tab);
    featureList.replaceChildren();

    for (const [label, value] of Object.entries(getFeatures(tab.url))) {
      const term = document.createElement("dt");
      const detail = document.createElement("dd");

      term.textContent = label;
      detail.textContent = String(value);
      featureList.append(term, detail);
    }
  } catch (error) {
    urlOutput.textContent = "Chưa đọc được URL của tab hiện tại.";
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

scanButton.addEventListener("click", scanForms);
showTab();
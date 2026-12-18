const $ = (id) => document.getElementById(id);
const dich = new URLSearchParams(location.search).get("u") || "";

function hopLe(u) { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } }

$("dia-chi").textContent = hopLe(dich) ? dich : "(không đọc được địa chỉ)";

chrome.runtime.sendMessage({ loai: "giai-thich", url: dich }, (kq) => {
  const ds = $("ly-do");
  const lyDo = chrome.runtime.lastError || !kq?.lyDo?.length ? ["Địa chỉ nằm trong danh sách lừa đảo hoặc giả mạo thương hiệu."] : kq.lyDo;
  for (const ly of lyDo.slice(0, 4)) ds.append(Object.assign(document.createElement("li"), { textContent: ly }));
});

$("quay-lai").onclick = () => {
  if (history.length > 1) history.back();
  else location.replace("about:blank");
};

$("van-vao").onclick = () => {
  if (!hopLe(dich)) return;
  chrome.runtime.sendMessage({ loai: "cho-phep-tam", url: dich }, () => location.replace(dich));
};

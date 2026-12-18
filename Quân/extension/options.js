const $ = (id) => document.getElementById(id);
const chuanHoa = (u) => u.trim().replace(/\/+$/, "");

async function nap() {
  const { maychu = {}, tinTuong = [] } = await chrome.storage.local.get(["maychu", "tinTuong"]);
  $("bat").checked = !!maychu.bat;
  $("url").value = maychu.url ?? "";
  $("token").value = maychu.token ?? "";

  const ds = $("tin-tuong");
  ds.replaceChildren();
  if (!tinTuong.length) ds.append(Object.assign(document.createElement("li"), { textContent: "Chưa có." }));
  for (const mien of tinTuong) {
    const li = document.createElement("li");
    const nut = Object.assign(document.createElement("button"), { textContent: "Bỏ", type: "button" });
    nut.onclick = async () => {
      await chrome.storage.local.set({ tinTuong: tinTuong.filter((m) => m !== mien) });
      nap();
    };
    li.append(`${mien} `, nut);
    ds.append(li);
  }
}

$("luu").onclick = async () => {
  const url = chuanHoa($("url").value);
  const bat = $("bat").checked;
  if (bat) {
    let goc;
    try { goc = new URL(url); } catch { $("kq").textContent = "Địa chỉ máy chủ không hợp lệ."; return; }
    // Xin quyền truy cập đúng máy chủ này, không xin quyền rộng.
    const ok = await chrome.permissions.request({ origins: [`${goc.origin}/*`] });
    if (!ok) { $("kq").textContent = "Cần cấp quyền truy cập tới máy chủ để bật."; return; }
  }
  await chrome.storage.local.set({ maychu: { bat, url, token: $("token").value } });
  $("kq").textContent = "Đã lưu.";
};

$("thu").onclick = async () => {
  try {
    const r = await fetch(`${chuanHoa($("url").value)}/api/suc-khoe`);
    $("kq").textContent = r.ok ? "Kết nối được." : `Máy chủ trả mã ${r.status}.`;
  } catch { $("kq").textContent = "Không kết nối được (kiểm tra địa chỉ, và đã bấm Lưu để cấp quyền chưa)."; }
};

nap();

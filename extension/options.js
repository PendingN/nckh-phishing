import { tomTatThongKe } from "./thong-ke.js";

const $ = (id) => document.getElementById(id);
// Biểu tượng dùng chung với cảnh báo (giao-dien-canh-bao.js).
for (const o of document.querySelectorAll("[data-bt]")) o.append(globalThis.NCKHGiaoDien.bieuTuong(o.dataset.bt, "bt"));
const chuanHoa = (u) => u.trim().replace(/\/+$/, "");

async function nap() {
  const { maychu = {}, tinTuong = [], tatKiemTraChon = false } = await chrome.storage.local.get(["maychu", "tinTuong", "tatKiemTraChon"]);
  $("kiem-tra-chon").checked = !tatKiemTraChon;
  $("bat").checked = !!maychu.bat;
  $("url").value = maychu.url ?? "";
  $("token").value = maychu.token ?? "";

  const ds = $("tin-tuong");
  ds.replaceChildren();
  if (!tinTuong.length) ds.append(Object.assign(document.createElement("li"), { textContent: "Chưa có trang nào." }));
  for (const mien of tinTuong) {
    const li = document.createElement("li");
    const nut = Object.assign(document.createElement("button"), { textContent: "Bỏ", type: "button", title: `Bỏ tin tưởng ${mien}` });
    nut.onclick = async () => {
      await chrome.storage.local.set({ tinTuong: tinTuong.filter((m) => m !== mien) });
      nap();
    };
    li.append(mien, nut);
    ds.append(li);
  }
}

$("kiem-tra-chon").onchange = () => chrome.storage.local.set({ tatKiemTraChon: !$("kiem-tra-chon").checked });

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

const TEN_BE_MAT = { "trang-chan": "Trang chặn trước khi tải", "hop-thoai": "Hộp thoại nguy hiểm", "o-nhap": "Thẻ cạnh ô nhập", "thanh-tren": "Thanh đầu trang", "lien-ket": "Chặn khi bấm link" };
const giay = (ms) => (ms == null ? "–" : `${(ms / 1000).toFixed(1)} giây`);

async function napThongKe() {
  const { thongKe } = await chrome.storage.local.get("thongKe");
  const bang = $("thong-ke");
  bang.replaceChildren();
  const dong = (o, cot) => { const tr = document.createElement("tr"); for (const c of cot) tr.append(Object.assign(document.createElement(o), { textContent: c })); bang.append(tr); };
  dong("th", ["Kiểu cảnh báo", "Mức", "Hiện", "Làm theo", "Vượt qua", "Tỉ lệ làm theo", "Trung vị thời gian (làm theo / vượt)"]);
  const ds = tomTatThongKe(thongKe);
  if (!ds.length) return dong("td", ["Chưa có cảnh báo nào.", "", "", "", "", "", ""]);
  for (const g of ds) {
    dong("td", [TEN_BE_MAT[g.beMat] ?? g.beMat, g.muc === "nguy-hiem" ? "Nguy hiểm" : "Đáng ngờ", g.hien, g.lamTheo, g.vuotQua,
      g.tiLeLamTheo == null ? "–" : `${Math.round(g.tiLeLamTheo * 100)}%`, `${giay(g.trungViMsLamTheo)} / ${giay(g.trungViMsVuot)}`]);
  }
}

$("xuat").onclick = async () => {
  const { thongKe } = await chrome.storage.local.get("thongKe");
  const tep = new Blob([JSON.stringify({ phienBanTienIch: chrome.runtime.getManifest().version, thongKe: thongKe ?? null, tomTat: tomTatThongKe(thongKe) }, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(tep), download: "nckh-thong-ke-canh-bao.json" });
  a.click();
  URL.revokeObjectURL(a.href);
};
$("xoa-tk").onclick = async () => { await chrome.storage.local.remove("thongKe"); napThongKe(); };

nap();
napThongKe();

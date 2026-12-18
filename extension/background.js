import { danhGia, MUC, mienDangKy } from "./detect.js";
import { nap, tra } from "./blocklist.js";
import { diemUrl } from "./urlScore.js";
import { napMoHinh, chamDiem } from "./model.js";
import "./links.js";
import { taoBoPhatHien } from "./typosquat.js";

const NGUON_DS = "https://raw.githubusercontent.com/elliotwutingfeng/ChongLuaDao-Phishing-Blocklist/main/urls.txt";

// Ưu tiên bản đã cập nhật trong storage, nếu chưa có thì dùng bản đóng gói kèm tiện ích.
let phatHienPromise;
function layPhatHienNhai() {
  phatHienPromise ??= layCauHinh().then((c) => taoBoPhatHien(c));
  return phatHienPromise;
}

const RUT_GON = /^(bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly|ow\.ly|rb\.gy|s\.id|shorturl\.at|tiny\.cc|rebrand\.ly|bom\.so|t\.ly|lnk\.bio|linktr\.ee|forms\.gle|short\.io|qr\.io|v\.gd|shope\.ee|shp\.ee)$/i;
const MUC_SO = { "nguy-hiem": 3, "dang-ngo": 2, "thong-tin": 1 };

// Đánh giá MỘT URL đích (không cần nội dung trang): danh sách chặn, tên miền nhái, điểm URL.
async function danhGiaUrlDich(url) {
  const [ds, phatHien, cauHinh] = [await layDanhSachChan(), await layPhatHienNhai(), await layCauHinh()];
  const host = new URL(url).hostname;
  const biChan = tra(ds, url);
  if (biChan) return { muc: "nguy-hiem", lyDo: [`Địa chỉ nằm trong danh sách lừa đảo ChongLuaDao (${biChan}).`] };
  const nhai = phatHien(host);
  if (nhai.muc) return { muc: nhai.muc, lyDo: nhai.lyDo, thuongHieu: nhai.thuongHieu };
  const diem = diemUrl(url, cauHinh.thuongHieu.flatMap((h) => h.mien));
  if (diem.diem >= 0.6) return { muc: "dang-ngo", lyDo: diem.lyDo.slice(0, 3) };
  if (RUT_GON.test(host)) return { muc: "thong-tin", lyDo: ["Link rút gọn: chưa biết trang đích thật."], rutGon: true };
  return { muc: null, lyDo: [] };
}

// Đánh giá một liên kết trong trang: giải chuyển hướng, kiểm đích thật, và so chữ hiển thị với đích.
export async function danhGiaLienKet({ href, vanBan, nen }) {
  const g = globalThis.NCKHLink.giaiLienKet(href, nen);
  if (!g) return { muc: null, lyDo: [] };
  const cacUrl = [g.dich, ...g.phu];
  let tot = { muc: null, lyDo: [] };
  for (const u of cacUrl) {
    const r = await danhGiaUrlDich(u);
    if ((MUC_SO[r.muc] ?? 0) > (MUC_SO[tot.muc] ?? 0)) tot = r;
  }
  // Chữ hiển thị là một địa chỉ khác với đích thật?
  const hostChu = globalThis.NCKHLink.diaChiTrongChu(vanBan);
  if (hostChu) {
    const mienChu = mienDangKy(hostChu), mienDich = mienDangKy(new URL(g.dich).hostname);
    if (mienChu && mienDich && mienChu !== mienDich) {
      const cauHinh = await layCauHinh();
      const laThuongHieu = [...cauHinh.thuongHieu, ...(cauHinh.thuongHieuToanCau ?? [])].some((h) => h.mien.includes(mienChu));
      const ly = `Chữ hiển thị là ${hostChu} nhưng liên kết thật đi tới ${mienDich}.`;
      if (laThuongHieu && (MUC_SO[tot.muc] ?? 0) < 3) tot = { muc: "nguy-hiem", lyDo: [ly, ...tot.lyDo] };
      else if ((MUC_SO[tot.muc] ?? 0) < 2) tot = { muc: "dang-ngo", lyDo: [ly, ...tot.lyDo] };
      else tot.lyDo = [ly, ...tot.lyDo];
    }
  }
  return { ...tot, dich: g.dich, boc: g.boc, mienDich: mienDangKy(new URL(g.dich).hostname) };
}

let moHinhPromise;
function layMoHinh() {
  moHinhPromise ??= (async () => {
    const { moHinh } = await chrome.storage.local.get("moHinh"); // bản cập nhật từ máy chủ (nếu có)
    const kemTheo = await (await fetch(chrome.runtime.getURL("data/model.json"))).json();
    // Chỉ dùng bản từ máy chủ nếu nó dùng đúng bộ đặc trưng của features.js hiện tại (tránh mô hình cũ sau khi nâng cấp).
    const hopLe = moHinh?.ten_dac_trung?.join() === kemTheo.ten_dac_trung.join();
    return napMoHinh(hopLe ? moHinh : kemTheo);
  })();
  return moHinhPromise;
}

// Miền phổ biến (Chrome UX Report): mô hình không cảnh báo một mình trên các miền này (xem laMienPhoBien trong detect.js).
let phoBienPromise;
function layMienPhoBien() {
  phoBienPromise ??= fetch(chrome.runtime.getURL("data/mien-pho-bien.txt"))
    .then((r) => r.text())
    .then((t) => new Set(t.split("\n").map((x) => x.trim()).filter((x) => x && !x.startsWith("#"))))
    .catch(() => new Set());
  return phoBienPromise;
}

let dsPromise;
function layDanhSachChan() {
  dsPromise ??= (async () => {
    const { dsChan } = await chrome.storage.local.get("dsChan");
    const vanBan = dsChan ?? (await (await fetch(chrome.runtime.getURL("data/chongluadao-urls.txt"))).text());
    const ds = nap(vanBan);
    dongBoQuyTac(ds).catch((e) => console.warn("NCKH: đồng bộ quy tắc chặn lỗi", e));
    return ds;
  })();
  return dsPromise;
}

// ---- Chặn TRƯỚC KHI tải trang: declarativeNetRequest chuyển hướng tab sang trang cảnh báo ----
const KICH_THUOC_NHOM = 2500;
async function dongBoQuyTac(ds) {
  // requestDomains chỉ nhận ASCII: đổi tên miền IDN sang punycode, bỏ mục không hợp lệ.
  const mien = [...new Set([...ds.mien].map((h) => { try { return new URL(`http://${h}/`).hostname; } catch { return null; } }).filter((h) => h && /^[\x00-\x7f]+$/.test(h) && !h.includes(":")))].sort();
  const dau = `${mien.length}:${mien[0]}:${mien[mien.length - 1]}:${mien[Math.floor(mien.length / 2)]}`;
  const { dnrDau } = await chrome.storage.local.get("dnrDau");
  const hienCo = await chrome.declarativeNetRequest.getDynamicRules();
  if (dnrDau === dau && hienCo.some((r) => r.id <= 1000)) return; // đã đồng bộ cho đúng danh sách này
  const base = `chrome-extension://${chrome.runtime.id}/canh-bao.html?u=`;
  const quyTac = [];
  for (let i = 0; i * KICH_THUOC_NHOM < mien.length; i++) {
    quyTac.push({
      id: i + 1, priority: 1,
      action: { type: "redirect", redirect: { regexSubstitution: `${base}\\0` } },
      condition: { regexFilter: "^https?://.*", requestDomains: mien.slice(i * KICH_THUOC_NHOM, (i + 1) * KICH_THUOC_NHOM), resourceTypes: ["main_frame"] }
    });
  }
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: hienCo.filter((r) => r.id <= 1000).map((r) => r.id), addRules: quyTac });
  await chrome.storage.local.set({ dnrDau: dau, dnrSoMien: mien.length });
}

const urlCanhBao = (url) => `${chrome.runtime.getURL("canh-bao.html")}?u=${encodeURIComponent(url)}`;

// Người dùng chọn "vẫn truy cập": cho phép miền đó trong phiên trình duyệt hiện tại (cả luật DNR lẫn kiểm tra điều hướng).
async function choPhepTam(url) {
  const host = new URL(url).hostname;
  const { choPhep = [] } = await chrome.storage.session.get("choPhep");
  if (!choPhep.includes(host)) await chrome.storage.session.set({ choPhep: [...choPhep, host] });
  const id = 100000 + (choPhep.length % 5000);
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: [id],
    addRules: [{ id, priority: 10, action: { type: "allow" }, condition: { requestDomains: [host], resourceTypes: ["main_frame"] } }]
  });
}

async function cauHinhMayChu() {
  const { maychu } = await chrome.storage.local.get("maychu");
  return maychu?.bat && maychu.url ? maychu : null;
}

// Hỏi máy chủ tùy chọn về tên miền đáng ngờ. Chỉ gửi tên miền đăng ký; lỗi mạng thì bỏ qua.
async function hoiMayChu(mien) {
  const mc = await cauHinhMayChu();
  if (!mc) return null;
  try {
    const r = await fetch(`${mc.url}/api/kiem-tra`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(mc.token ? { authorization: `Bearer ${mc.token}` } : {}) },
      body: JSON.stringify({ mien }),
      signal: AbortSignal.timeout(3000)
    });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

async function capNhatDanhSach() {
  const mc = await cauHinhMayChu();
  const r = await fetch(mc ? `${mc.url}/api/danh-sach-chan` : NGUON_DS, {
    cache: "no-cache",
    headers: mc?.token ? { authorization: `Bearer ${mc.token}` } : {}
  });
  if (!r.ok) throw new Error(`Tải danh sách chặn lỗi ${r.status}`);
  const vanBan = await r.text();
  // Chỉ nhận nếu đủ lớn, tránh ghi đè bằng tệp rỗng hoặc trang lỗi.
  if (nap(vanBan).mien.size < 1000) throw new Error("Danh sách tải về quá nhỏ, bỏ qua.");
  await chrome.storage.local.set({ dsChan: vanBan, dsChanLuc: Date.now() });
  dsPromise = undefined;

  // Máy chủ doanh nghiệp (nếu bật) cũng có thể phát bản mô hình mới hơn.
  if (mc) {
    try {
      const rm = await fetch(`${mc.url}/api/mo-hinh`, { headers: mc.token ? { authorization: `Bearer ${mc.token}` } : {} });
      const mh = rm.ok ? await rm.json() : null;
      if (mh?.cay?.length && mh.ten_dac_trung?.length) { await chrome.storage.local.set({ moHinh: mh }); moHinhPromise = undefined; }
    } catch { /* giữ mô hình hiện có */ }
  }
}

chrome.runtime.onInstalled.addListener(() => { chrome.alarms.create("cap-nhat-ds", { periodInMinutes: 360 }); layDanhSachChan(); });
chrome.runtime.onStartup.addListener(() => layDanhSachChan());
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "cap-nhat-ds") capNhatDanhSach().catch(console.warn); });

let cauHinhPromise;
function layCauHinh() {
  cauHinhPromise ??= fetch(chrome.runtime.getURL("brands.json"))
    .then((r) => r.json())
    .then((d) => ({ thuongHieu: d.thuongHieu, thuongHieuToanCau: d.thuongHieuToanCau ?? [], congThanhToan: d.congThanhToan }));
  return cauHinhPromise;
}

async function dsTinTuong() {
  return (await chrome.storage.local.get("tinTuong")).tinTuong ?? [];
}

// Khi người dùng focus vào ô nhạy cảm (ở bất kỳ frame nào), gửi cảnh báo tới frame chính của tab.
async function xuLyFocus(tabId, urlTab) {
  const khoa = `tab:${tabId}`;
  const rec = (await chrome.storage.session.get(khoa))[khoa];
  if (!rec || (rec.muc !== MUC.NGUY_HIEM && rec.muc !== MUC.DANG_NGO)) return;
  const mien = mienDangKy(urlTab);
  if (!mien || (await dsTinTuong()).includes(mien)) return;
  await chrome.tabs.sendMessage(tabId, { loai: "canh-bao", muc: rec.muc, lyDo: rec.lyDo, mien }, { frameId: 0 });
}

// Gộp tín hiệu của mọi frame trong tab: thương hiệu tự nhận lấy từ frame chính, ô nhạy cảm lấy từ mọi frame
// (ô mật khẩu thường nằm trong iframe), hành vi lấy từ frame có nhiều tín hiệu nhất.
let hangDoi = Promise.resolve();
const MUC_HANH_VI = { "nguy-hiem": 2, "dang-ngo": 1, "khong-ro": 0 };
function gopFrame(cacFrame) {
  const ds = Object.values(cacFrame);
  const chinh = cacFrame[0] ?? ds[0];
  const hanhVi = ds.map((f) => f.hanhVi).filter(Boolean)
    .sort((a, b) => (MUC_HANH_VI[b.ketLuan] - MUC_HANH_VI[a.ketLuan]) || (b.tinHieu.length - a.tinHieu.length))[0] ?? null;
  // Mô hình chấm trên frame chính (giống dữ liệu huấn luyện: trang cấp cao nhất), tránh iframe quảng cáo gây báo nhầm.
  const dacTrungChinh = chinh?.hanhVi?.dacTrung ?? null;
  const gop = hanhVi && dacTrungChinh ? { ...hanhVi, dacTrung: dacTrungChinh, token: chinh.hanhVi.token ?? [] } : hanhVi;
  return { ...chinh, truongNhay: [...new Set(ds.flatMap((f) => f.truongNhay ?? []))], hanhVi: gop };
}

chrome.runtime.onMessage.addListener((tin, nguoiGui, guiLai) => {
  if (nguoiGui.tab?.id == null) return;
  if (tin?.loai === "kiem-tra-lien-ket") {
    (async () => {
      const kq = [];
      for (const l of tin.cacLink.slice(0, 200)) { try { kq.push(await danhGiaLienKet(l)); } catch { kq.push({ muc: null, lyDo: [] }); } }
      return kq;
    })().then(guiLai, () => guiLai([]));
    return true; // trả lời bất đồng bộ
  }
  if (tin?.loai === "giai-thich") {
    danhGiaUrlDich(tin.url).then(guiLai, () => guiLai(null));
    return true;
  }
  if (tin?.loai === "cho-phep-tam") {
    choPhepTam(tin.url).then(() => guiLai(true), () => guiLai(false));
    return true;
  }
  if (tin?.loai === "focus") {
    xuLyFocus(nguoiGui.tab.id, nguoiGui.tab.url).catch(console.error);
    return;
  }
  if (tin?.loai === "tin-tuong" && typeof tin.mien === "string") {
    dsTinTuong().then((ds) => chrome.storage.local.set({ tinTuong: [...new Set([...ds, tin.mien])] })).catch(console.error);
    return;
  }
  if (tin?.loai !== "tin-hieu") return;
  const tabId = nguoiGui.tab.id;
  const urlTab = nguoiGui.tab.url;

  // Xử lý lần lượt từng thông điệp: các frame gửi gần như cùng lúc, nếu song song sẽ ghi đè nhau.
  hangDoi = hangDoi.then(async () => {
    const khoaFrame = `frames:${tabId}`;
    const luu = (await chrome.storage.session.get(khoaFrame))[khoaFrame];
    const cacFrame = luu && luu.url === urlTab ? luu.frames : {};
    cacFrame[nguoiGui.frameId ?? 0] = tin.tinHieu;
    await chrome.storage.session.set({ [khoaFrame]: { url: urlTab, frames: cacFrame } });
    const tinHieu = gopFrame(cacFrame);

    const cauHinh = await layCauHinh();
    if ((await dsTinTuong()).includes(mienDangKy(urlTab))) {
      await chrome.action.setBadgeText({ tabId, text: "" });
      return;
    }
    const ds = await layDanhSachChan();
    const biChan = tra(ds, urlTab);
    const mienChinhChu = cauHinh.thuongHieu.flatMap((h) => h.mien);
    let mauHinh = null;
    if (tinHieu.hanhVi?.dacTrung) {
      const mh = await layMoHinh();
      mauHinh = { ...chamDiem(mh, tinHieu.hanhVi.dacTrung, tinHieu.hanhVi.token ?? []), nguong: mh.nguong_dang_ngo, nguongNguyHiem: mh.nguong_nguy_hiem ?? null };
    }
    const ketQua = danhGia({ pageUrl: urlTab, tinHieu, cauHinh, biChan, mauHinh, diemUrl: diemUrl(urlTab, mienChinhChu), mienPhoBien: await layMienPhoBien() });

    // Kiểm tra sâu tùy chọn: chỉ với trang đã ở mức "đáng ngờ", tên miền mới đăng ký thì nâng lên "nguy hiểm".
    if (ketQua.muc === MUC.DANG_NGO) {
      const sau = await hoiMayChu(mienDangKy(urlTab));
      if (sau && (sau.muc === "dang-ngo-cao" || sau.muc === "nguy-hiem")) {
        ketQua.muc = MUC.NGUY_HIEM;
        ketQua.lyDo = [...sau.lyDo, ...ketQua.lyDo];
      } else if (sau?.lyDo?.length && sau.muc !== "khong-ro") {
        ketQua.lyDo = [...sau.lyDo, ...ketQua.lyDo];
      }
    }

    // Kết quả chấm điểm URL trước khi tải (nếu cao hơn) không bị hạ bởi phân tích nội dung trang.
    const pre = (await chrome.storage.session.get(`pre:${tabId}`))[`pre:${tabId}`];
    if (pre && pre.url === urlTab && pre.muc === MUC.DANG_NGO && (ketQua.muc === MUC.AN_TOAN || ketQua.muc === MUC.KHONG_AP_DUNG)) {
      ketQua.muc = MUC.DANG_NGO; ketQua.lyDo = [...pre.lyDo, ...ketQua.lyDo.filter((l) => !/không|chưa/i.test(l))];
    }
    const truoc = (await chrome.storage.session.get(`tab:${tabId}`))[`tab:${tabId}`];
    await chrome.storage.session.set({ [`tab:${tabId}`]: { ...ketQua, url: urlTab, luc: Date.now() } });
    // Trang không có ô mật khẩu/OTP (trang thu email, mồi nhử ví, trang trung gian...) mà mô hình đánh giá nguy hiểm/đáng ngờ:
    // hiện cảnh báo ngay, không chờ người dùng bấm vào ô nhập. Chỉ hiện 1 lần cho mỗi mức trên mỗi trang.
    const canhBao = ketQua.muc === MUC.NGUY_HIEM || ketQua.muc === MUC.DANG_NGO;
    if (canhBao && ketQua.diemMoHinh != null && !tinHieu.truongNhay.length && !(truoc?.url === urlTab && truoc.muc === ketQua.muc)) {
      xuLyFocus(tabId, urlTab).catch(() => { /* tab đã đóng */ });
    }
    await chrome.action.setBadgeText({ tabId, text: ketQua.muc === MUC.NGUY_HIEM ? "!" : ketQua.muc === MUC.DANG_NGO ? "?" : "" });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: ketQua.muc === MUC.NGUY_HIEM ? "#c62828" : "#ef6c00" });
  }).catch(console.error);
});

// ---- Chấm điểm URL ngay khi bắt đầu điều hướng (trước khi trang tải) ----
chrome.webNavigation.onBeforeNavigate.addListener((d) => {
  if (d.frameId !== 0 || !/^https?:/i.test(d.url)) return;
  (async () => {
    const host = new URL(d.url).hostname;
    const { choPhep = [] } = await chrome.storage.session.get("choPhep");
    if (choPhep.includes(host) || (await dsTinTuong()).includes(mienDangKy(host))) return;
    const r = await danhGiaUrlDich(d.url);
    if (r.muc === "nguy-hiem") {
      await chrome.tabs.update(d.tabId, { url: urlCanhBao(d.url) });
    } else if (r.muc === "dang-ngo") {
      await chrome.storage.session.set({ [`pre:${d.tabId}`]: { url: d.url, ...r } });
      await chrome.action.setBadgeText({ tabId: d.tabId, text: "?" });
      await chrome.action.setBadgeBackgroundColor({ tabId: d.tabId, color: "#ef6c00" });
    }
  })().catch(console.error);
});

chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove([`tab:${tabId}`, `frames:${tabId}`]));
chrome.tabs.onUpdated.addListener((tabId, thongTin) => {
  if (thongTin.status === "loading") chrome.storage.session.remove([`tab:${tabId}`, `frames:${tabId}`, `pre:${tabId}`]);
});

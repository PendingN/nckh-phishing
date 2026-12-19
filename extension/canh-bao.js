// Trang chặn TRƯỚC KHI tải (DNR hoặc onBeforeNavigate chuyển tab về đây). Dùng chung giao diện hộp thoại với cảnh báo trên trang
// (giao-dien-canh-bao.js) để người dùng luôn gặp một kiểu cảnh báo nhất quán cho mức "nguy hiểm".
const dich = new URLSearchParams(location.search).get("u") || "";
function hopLe(u) { try { return /^https?:$/.test(new URL(u).protocol); } catch { return false; } }
const gui = (tin) => new Promise((xong) => chrome.runtime.sendMessage(tin, (kq) => { void chrome.runtime.lastError; xong(kq); }));

function duPhong() {
  // Không soạn được lời cảnh báo (service worker lỗi): vẫn chặn, chỉ cho quay lại.
  const p = document.createElement("div");
  p.id = "du-phong";
  p.textContent = "Trang này đã bị chặn vì có dấu hiệu lừa đảo. Hãy đóng tab này.";
  document.body.append(p);
}

(async () => {
  if (!hopLe(dich)) return duPhong();
  const kq = await gui({ loai: "thong-diep-truoc-khi-tai", url: dich });
  if (!kq?.td || !globalThis.NCKHGiaoDien) return duPhong();
  const { td, bienThe } = kq;
  document.getElementById("logo")?.append(globalThis.NCKHGiaoDien.bieuTuong("khien", "bt"));
  document.title = td.tieuDe;
  const muc = td.muc === "dang-ngo" ? "dang-ngo" : "nguy-hiem";
  const ghi = (hanhDong, ms) => gui({ loai: "thong-ke", beMat: "trang-chan", muc, hanhDong, ms });
  globalThis.NCKHGiaoDien.hopThoai({
    td, bienThe, mienGo: td.diaChi.mien, nhanDiaChi: "Địa chỉ bị chặn", nhanVuot: "Tôi hiểu rủi ro, vẫn truy cập", trangChan: true,
    onHanhDong: async (hanhDong, ms) => {
      await ghi(hanhDong, ms);
      if (hanhDong === "roi-di") await gui({ loai: "roi-trang" });
      else if (hanhDong === "trang-chinh-thuc") await gui({ loai: "roi-trang", den: td.chinhChu?.url });
      else if (hanhDong === "o-lai" || hanhDong === "tin-tuong") {
        if (hanhDong === "tin-tuong") await gui({ loai: "tin-tuong", mien: td.diaChi.mien });
        await gui({ loai: "cho-phep-tam", url: dich });
        location.replace(dich);
      }
    }
  });
  ghi("hien");
})();

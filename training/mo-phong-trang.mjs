// Mô phỏng phần thu tín hiệu của content.js (hàm thuThap) trên chuỗi HTML tải về, để chạy toàn bộ
// đường quyết định của extension (detect.js + mô hình) trên PhreshPhish mà không cần trình duyệt.
// Chỉ dùng cho đánh giá; extension thật đọc DOM sau JS nên thấy nhiều hơn HTML gốc.
const boDau = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d");
const attr = (tag, ten) => {
  const m = tag.match(new RegExp(`\\b${ten}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? (m[1] ?? m[2] ?? m[3] ?? "") : "";
};
const giaiThucThe = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
const vanBanCua = (s) => giaiThucThe(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
function mienCuaUrl(u, nen) { try { return new URL(u, nen).hostname; } catch { return null; } }

const LOAI_O_NHAY = [
  ["mat-khau", (i) => i.type === "password"],
  ["otp", (i) => /one-time-code/i.test(i.autocomplete) || /\botp\b|ma.?xac.?thuc|xac.?thuc.?giao.?dich/i.test(i.nhan)],
  ["the", (i) => /^cc-/i.test(i.autocomplete) || /card.?number|so.?the|cvv|cvc|ngay.?het.?han/i.test(i.nhan)],
  ["cccd-sdt", (i) => /cccd|cmnd|can.?cuoc|so.?dinh.?danh|so.?dien.?thoai|phone|\bsdt\b/i.test(i.nhan)]
];

export function tinHieuTuHtml(html, url) {
  const h = html.length > 2_000_000 ? html.slice(0, 2_000_000) : html;
  const truongNhay = new Set();
  for (const t of h.match(/<input\b[^>]*>/gi) || []) {
    const type = (attr(t, "type") || "text").toLowerCase();
    if (["hidden", "checkbox", "radio", "submit"].includes(type)) continue;
    const i = { type, autocomplete: attr(t, "autocomplete"), nhan: boDau([attr(t, "name"), attr(t, "id"), attr(t, "placeholder"), attr(t, "aria-label")].join(" ")) };
    for (const [ten, kt] of LOAI_O_NHAY) if (kt(i)) truongNhay.add(ten);
  }
  const than = h.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, " ");
  if (/seed phrase|recovery phrase|connect (your )?wallet|walletconnect|private key/i.test(vanBanCua(than).slice(0, 6000))) truongNhay.add("vi-crypto");
  const logo = (h.match(/<img\b[^>]*>/gi) || []).slice(0, 40).map((t) => {
    const src = attr(t, "src");
    const tenTep = src.split("?")[0].split("/").pop() || "";
    let tt = tenTep; try { tt = decodeURIComponent(tenTep); } catch { /* giữ nguyên */ }
    return { alt: giaiThucThe(attr(t, "alt")), tenTep: tt.replace(/[-_.]/g, " "), mienAnh: src ? mienCuaUrl(src, url) : null };
  });
  const fav = (h.match(/<link\b[^>]*rel\s*=\s*["']?[^"'>]*icon[^>]*>/i) || [])[0];
  return {
    truongNhay: [...truongNhay],
    title: vanBanCua((h.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ""),
    siteName: giaiThucThe(attr((h.match(/<meta\b[^>]*property\s*=\s*["']og:site_name["'][^>]*>/i) || [""])[0], "content")),
    headings: (h.match(/<h[12]\b[^>]*>[\s\S]*?<\/h[12]>/gi) || []).slice(0, 8).map(vanBanCua),
    logo,
    mienFavicon: fav && attr(fav, "href") ? mienCuaUrl(attr(fav, "href"), url) : null
  };
}

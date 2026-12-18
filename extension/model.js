// Suy luận mô hình từ model.json, không cần thư viện. Huấn luyện bằng scikit-learn, xem training/huan_luyen.py.
// Gồm 2 tầng (từ v0.10):
//   1. Mô hình từ ngữ (hồi quy logistic thưa, L1) trên túi từ băm do features.js tạo ra (token): cho ra điểm m_tu_ngu.
//   2. GBDT trên các đặc trưng số của features.js cộng thêm m_tu_ngu.
export function napMoHinh(json) {
  const mh = { ...json, chiSo: new Map(json.ten_dac_trung.map((t, i) => [t, i])) };
  if (json.tu_ngu) {
    mh.trongSoTuNgu = new Map(json.tu_ngu.o.map((o, i) => [o, json.tu_ngu.w[i]]));
    mh.soO = 2 ** json.tu_ngu.bit;
  }
  return mh;
}

// Điểm của mô hình từ ngữ (logit). token: mảng mã băm 32 bit từ NCKHFeatures.phanTich(...).token.
export function diemTuNgu(mh, token = []) {
  if (!mh.trongSoTuNgu) return 0;
  const o = new Set(token.map((h) => h % mh.soO));
  let z = mh.tu_ngu.chan;
  for (const i of o) z += mh.trongSoTuNgu.get(i) ?? 0;
  return Math.fround(z); // GBDT của scikit-learn đọc đặc trưng dạng float32
}

// dacTrung: đối tượng { ten: so } do NCKHFeatures.phanTich trả về; token: túi từ băm (bỏ trống nếu mô hình không dùng).
export function chamDiem(mh, dacTrung, token) {
  const dt = mh.trongSoTuNgu && token ? { ...dacTrung, m_tu_ngu: diemTuNgu(mh, token) } : dacTrung;
  const x = mh.ten_dac_trung.map((t) => Number(dt[t]) || 0);
  let raw = mh.khoi_tao;
  for (const c of mh.cay) {
    let n = 0;
    while (c.l[n] !== -1) n = x[c.f[n]] <= c.t[n] ? c.l[n] : c.r[n];
    raw += mh.toc_do_hoc * c.v[n];
  }
  return { raw, xacSuat: 1 / (1 + Math.exp(-raw)) };
}

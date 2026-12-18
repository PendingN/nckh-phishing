// Suy luận GBDT (cây tăng cường độ dốc) từ model.json, không cần thư viện. Huấn luyện bằng scikit-learn, xem train/huan-luyen.py.
export function napMoHinh(json) {
  return { ...json, chiSo: new Map(json.ten_dac_trung.map((t, i) => [t, i])) };
}

// dacTrung: đối tượng { ten: so } do NCKHFeatures.extract/phanTich trả về.
export function chamDiem(mh, dacTrung) {
  const x = mh.ten_dac_trung.map((t) => Number(dacTrung[t]) || 0);
  let raw = mh.khoi_tao;
  for (const c of mh.cay) {
    let n = 0;
    while (c.l[n] !== -1) n = x[c.f[n]] <= c.t[n] ? c.l[n] : c.r[n];
    raw += mh.toc_do_hoc * c.v[n];
  }
  return { raw, xacSuat: 1 / (1 + Math.exp(-raw)) };
}

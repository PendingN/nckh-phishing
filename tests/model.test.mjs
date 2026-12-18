// Chạy: node --test tests/model.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { napMoHinh, chamDiem, diemTuNgu } from "../extension/model.js";

const mh = napMoHinh(JSON.parse(readFileSync(new URL("../extension/data/model.json", import.meta.url), "utf8")));
const mau = JSON.parse(readFileSync(new URL("./fixtures/parity.json", import.meta.url), "utf8"));

test("JS cho cùng kết quả với scikit-learn trên 200 mẫu", () => {
  for (const m of mau) {
    const dt = Object.fromEntries(mh.ten_dac_trung.map((t, i) => [t, m.x[i]]));
    if (m.tok) assert.ok(Math.abs(diemTuNgu(mh, m.tok) - dt.m_tu_ngu) < 1e-3, "điểm từ ngữ JS khác Python");
    const { raw, xacSuat } = chamDiem(mh, dt);
    assert.ok(Math.abs(raw - m.raw) < 1e-4, `raw ${raw} khác ${m.raw}`);
    assert.ok(Math.abs(xacSuat - m.p) < 1e-4);
  }
});
test("mô hình khớp danh sách đặc trưng hiện tại của features.js", async () => {
  await import("../extension/features.js");
  const them = mh.tu_ngu ? ["m_tu_ngu"] : [];
  assert.deepEqual(mh.ten_dac_trung, [...globalThis.NCKHFeatures.names, ...them]);
});

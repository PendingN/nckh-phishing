"""Huấn luyện mô hình cho extension (v0.10): LR từ ngữ (túi từ băm) xếp chồng vào GBDT.

Cách dùng: python huan_luyen.py [THU_MUC_JSONL] [THU_MUC_KET_QUA] [--chi-trang-co-o] [--cay N] [--do-sau D]
  mặc định: rec/ và out/, huấn luyện trên MỌI trang (v0.9 chỉ dùng trang có ô nhạy cảm hoặc mồi nhử ví).

Chia dữ liệu:
  - test  = shard test-*, bỏ host đã có trong shard train-* (tránh học thuộc host).
  - validation = 30% mẫu train MỚI NHẤT theo ngày, bỏ host đã có trong 70% cũ (kiểm tra lệch theo thời gian).
  - Ngưỡng chọn trên validation (không nhìn test): "đáng ngờ" ở FPR 0,05%, "nguy hiểm" ở FPR 0,01%.
  - Mô hình xuất ra được huấn luyện lại trên toàn bộ train (cũ + mới) với cùng siêu tham số.
"""
import json, glob, os, sys
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.metrics import roc_auc_score

args = [a for a in sys.argv[1:]]
def opt(name, default):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
CHI_CO_O = '--chi-trang-co-o' in args
if CHI_CO_O: args.remove('--chi-trang-co-o')
DUNG_HGB = '--hgb' in args
if DUNG_HGB: args.remove('--hgb')
N_CAY = int(opt('--cay', '300')); DO_SAU = int(opt('--do-sau', '4')); TOC_DO = float(opt('--toc-do-hoc', '0.1'))
LA_TOI_THIEU = int(opt('--la', '50'))          # số mẫu tối thiểu mỗi lá của GBDT
BIT_TU_NGU = int(opt('--bit-tu-ngu', '18'))   # số ô băm của mô hình từ ngữ = 2^BIT; 0 = tắt
C_TU_NGU = float(opt('--c-tu-ngu', '0.3'))     # độ mạnh điều chuẩn L1 (nhỏ = thưa hơn)
THU_MUC_VAO = args[0] if len(args) > 0 else 'rec'
THU_MUC_RA = args[1] if len(args) > 1 else 'out'
os.makedirs(THU_MUC_RA, exist_ok=True)

rows = []; seen = set()
for f in sorted(glob.glob(os.path.join(THU_MUC_VAO, '*.jsonl'))):
    sp = 'test' if os.path.basename(f).startswith('test-') else 'train'
    for l in open(f):
        r = json.loads(l)
        if r['sha'] in seen: continue
        seen.add(r['sha'])
        rows.append({'url': r['url'], 'label': r['label'], 'date': r['date'], 'feats': r['feats'], 'split': sp,
                     'tok': np.unique(np.array(r.get('tok', []), np.int64) % (1 << BIT_TU_NGU)).astype(np.int32) if BIT_TU_NGU else np.zeros(0, np.int32)})
names = list(rows[0]['feats'].keys())
import re
_RE_HOST = re.compile(r'^[a-zA-Z][a-zA-Z0-9+.-]*://(?:[^/?#@]*@)?(\[[^\]]*\]|[^/?#:]*)')
def host(u):
    # Tách host bằng regex (giống danh-gia-dau-cuoi.mjs), không dùng urlparse vì nó lỗi với một số URL lạ.
    m = _RE_HOST.match(u or ''); return m.group(1).lower() if m else ''
def gate(r):
    f = r['feats']
    return f['d_password'] > 0 or f['d_otp'] > 0 or f['d_card'] > 0 or f['d_id'] > 0 or f['d_wallet_lure'] >= 1
if CHI_CO_O: rows = [r for r in rows if gate(r)]

tr = [r for r in rows if r['split'] == 'train']
th = {host(r['url']) for r in tr}
te = [r for r in rows if r['split'] == 'test' and host(r['url']) not in th]
X = lambda S: np.array([[r['feats'][n] for n in names] for r in S], np.float32)
y = lambda S: np.array([int(r['label'] == 'phish') for r in S])

def nguong_tai(yt, s, fpr):
    """Ngưỡng nhỏ nhất sao cho FPR trên tập (yt, s) không vượt fpr."""
    neg = np.sort(s[yt == 0])[::-1]
    k = int(np.floor(fpr * len(neg)))  # số trang hợp lệ được phép vượt ngưỡng
    return float(np.nextafter(neg[k], 1)) if k < len(neg) else 0.0
def do(yt, s, t):
    return float(((s >= t) & (yt == 1)).sum() / max(1, (yt == 1).sum())), float(((s >= t) & (yt == 0)).sum() / max(1, (yt == 0).sum()))
from scipy.sparse import csr_matrix
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold
DUNG_TU_NGU = BIT_TU_NGU > 0 and any(len(r['tok']) for r in rows[:100])
def S(R):
    ind = np.concatenate([r['tok'] for r in R]) if R else np.zeros(0, np.int32); ptr = np.cumsum([0] + [len(r['tok']) for r in R])
    return csr_matrix((np.ones(len(ind), np.float32), ind, ptr), shape=(len(R), 1 << BIT_TU_NGU))
import inspect
# scikit-learn >= 1.8 bỏ tham số penalty (dùng l1_ratio); giữ tương thích cả hai.
if 'penalty' in inspect.signature(LogisticRegression.__init__).parameters:
    LR_THAM_SO = dict(penalty='l1', C=C_TU_NGU, solver='liblinear', max_iter=200)
else:
    LR_THAM_SO = dict(l1_ratio=1.0, alpha=1 / C_TU_NGU, solver='liblinear', max_iter=200)
def lr_fit(R):
    m = LogisticRegression(**LR_THAM_SO).fit(S(R), y(R))
    # Làm tròn đúng như khi ghi ra model.json, để điểm trong Python và JS giống nhau.
    m.coef_ = np.round(m.coef_, 5); m.intercept_ = np.round(m.intercept_, 6)
    return m
def lr_oof(R):
    """Điểm từ ngữ ngoài-fold (5 phần, chia theo host) để GBDT không học trên điểm đã thấy nhãn."""
    out = np.zeros(len(R)); g = [host(r['url']) for r in R]
    for a, b in GroupKFold(5).split(np.zeros(len(R)), groups=g):
        out[b] = lr_fit([R[i] for i in a]).decision_function(S([R[i] for i in b]))
    return out
def XX(R, diem):
    return np.hstack([X(R), np.asarray(diem, np.float32)[:, None]]) if DUNG_TU_NGU else X(R)
def mk():
    if DUNG_HGB:
        # HistGradientBoosting: nhanh hơn nhiều (đa luồng), cho phép nhiều cây hơn; xuất cùng định dạng cây như GBDT.
        from sklearn.ensemble import HistGradientBoostingClassifier
        return HistGradientBoostingClassifier(max_iter=N_CAY, learning_rate=TOC_DO, max_leaf_nodes=2 ** DO_SAU,
                                              min_samples_leaf=LA_TOI_THIEU, l2_regularization=1.0, early_stopping=False, random_state=0)
    # min_samples_leaf: không cho lá chỉ chứa vài mẫu (trang trùng kit có cùng điểm từ ngữ tạo lá cực trị, gây báo nhầm 100%).
    return GradientBoostingClassifier(n_estimators=N_CAY, max_depth=DO_SAU, learning_rate=TOC_DO, subsample=0.8,
                                      min_samples_leaf=LA_TOI_THIEU, random_state=0)

tr = sorted(tr, key=lambda r: r['date']); k = int(len(tr) * 0.7)
cu, moi = tr[:k], tr[k:]
hc = {host(r['url']) for r in cu}; moi = [r for r in moi if host(r['url']) not in hc]
print(f'train {len(tr)} (cũ {len(cu)}, validation mới {len(moi)}) | test {len(te)}: {int(y(te).sum())} phishing, {int((1 - y(te)).sum())} hợp lệ', flush=True)
print(f'mốc thời gian: train cũ tới {cu[-1]["date"][:10]}, validation tới {tr[-1]["date"][:10]}', flush=True)

if DUNG_TU_NGU:
    lr_cu = lr_fit(cu); d_moi = lr_cu.decision_function(S(moi)); d_cu = lr_oof(cu)
    print(f'từ ngữ: {int((lr_cu.coef_ != 0).sum())} trọng số khác 0, AUC validation (chỉ từ ngữ) {roc_auc_score(y(moi), d_moi):.4f}', flush=True)
else:
    d_cu = d_moi = None
m_cu = mk().fit(XX(cu, d_cu), y(cu)); sv = m_cu.predict_proba(XX(moi, d_moi))[:, 1]; yv = y(moi)
# Ngưỡng "đáng ngờ" lấy ở FPR 0,05% trên validation (một nửa mục tiêu 0,1%): các lần thử trước cho thấy FPR trên dữ liệu
# mới hơn (test) cao gấp khoảng 2 lần validation do trôi theo thời gian. "Nguy hiểm" ở FPR 0,01%.
FPR_DANG_NGO = float(opt('--fpr-dang-ngo', '0.0005'))
nguong = {'dang_ngo': nguong_tai(yv, sv, FPR_DANG_NGO), 'nguy_hiem': nguong_tai(yv, sv, 0.0001)}
np.save(os.path.join(THU_MUC_RA, 'val_diem.npy'), np.vstack([yv, sv]))
if DUNG_TU_NGU:
    lr = lr_fit(tr); d_tr = lr_oof(tr); d_te = lr.decision_function(S(te))
else:
    d_tr = d_te = None
gb = mk().fit(XX(tr, d_tr), y(tr))
st = gb.predict_proba(XX(te, d_te))[:, 1]; yt = y(te)
res = {'n_train': len(tr), 'n_val_thoi_gian': len(moi), 'val_hop_le': int((1 - yv).sum()), 'n_test': len(te),
       'test_phish': int(yt.sum()), 'test_hop_le': int((1 - yt).sum()),
       'AUC_val_thoi_gian': float(roc_auc_score(yv, sv)), 'AUC_test': float(roc_auc_score(yt, st))}
for ten, t in nguong.items():
    rv, fv = do(yv, sv, t); rt, ft = do(yt, st, t)
    res[ten] = {'nguong': t, 'val_recall': rv, 'val_FPR': fv, 'test_recall': rt, 'test_FPR': ft}
for fpr in (0.01, 0.001, 0.0001):
    t = nguong_tai(yt, st, fpr); res[f'oracle_test_recall@{fpr}'] = do(yt, st, t)[0]
# Bảng: ngưỡng chọn trên validation ở nhiều mức FPR, kết quả tương ứng trên test (để báo cáo)
res['bang_nguong_val'] = {}
for fpr in (0.002, 0.001, 0.0005, 0.0002, 0.0001):
    t = nguong_tai(yv, sv, fpr); rv, fv = do(yv, sv, t); rt, ft = do(yt, st, t)
    res['bang_nguong_val'][str(fpr)] = {'nguong': t, 'val_recall': rv, 'val_FPR': fv, 'test_recall': rt, 'test_FPR': ft}
np.save(os.path.join(THU_MUC_RA, 'test_diem.npy'), np.vstack([yt, st]))
print(json.dumps(res, indent=1, ensure_ascii=False), flush=True)

def cay_gbdt(gb):
    ra = []
    for est in gb.estimators_[:, 0]:
        t = est.tree_
        ra.append({'f': [int(x) for x in t.feature], 't': [round(float(x), 6) for x in t.threshold],
                   'l': [int(x) for x in t.children_left], 'r': [int(x) for x in t.children_right],
                   'v': [round(float(x[0][0]), 6) for x in t.value]})
    return ra
def cay_hgb(gb):
    """Cây của HistGradientBoosting: giá trị lá đã nhân learning rate, nên xuất với toc_do_hoc = 1."""
    ra = []
    for (pred,) in gb._predictors:
        n = pred.nodes
        la = n['is_leaf'].astype(bool)
        ra.append({'f': [-2 if la[i] else int(n['feature_idx'][i]) for i in range(len(n))],
                   # Không làm tròn ngưỡng: HGB chia theo bin nên giá trị sát ngưỡng rất hay gặp.
                   't': [-2.0 if la[i] else float(n['num_threshold'][i]) for i in range(len(n))],
                   'l': [-1 if la[i] else int(n['left'][i]) for i in range(len(n))],
                   'r': [-1 if la[i] else int(n['right'][i]) for i in range(len(n))],
                   'v': [round(float(n['value'][i]), 8) if la[i] else 0.0 for i in range(len(n))]})
    return ra
trees = cay_hgb(gb) if DUNG_HGB else cay_gbdt(gb)
if DUNG_HGB:
    init = float(gb._baseline_prediction.ravel()[0]); TOC_DO_XUAT = 1.0
else:
    prior = float(np.mean(y(tr))); init = float(np.log(prior / (1 - prior))); TOC_DO_XUAT = TOC_DO
ten_mh = names + (['m_tu_ngu'] if DUNG_TU_NGU else [])
model = {'loai': 'gbdt', 'ten_dac_trung': ten_mh, 'khoi_tao': init, 'toc_do_hoc': TOC_DO_XUAT, 'cay': trees,
         'nguong_dang_ngo': nguong['dang_ngo'], 'nguong_nguy_hiem': nguong['nguy_hiem'],
         'nguong_ghi_chu': f'chọn trên validation theo thời gian (30% mẫu train mới nhất, host chưa thấy): đáng ngờ ở FPR {FPR_DANG_NGO:.2%}, nguy hiểm ở FPR 0,01%',
         'pham_vi': 'trang có ô nhạy cảm' if CHI_CO_O else 'mọi trang',
         'du_lieu': f'PhreshPhish v1.0.1, {len(glob.glob(os.path.join(THU_MUC_VAO, "*.jsonl")))} shard',
         'chi_so_kiem_tra': res}
if DUNG_TU_NGU:
    w = lr.coef_[0]; nz = np.nonzero(w)[0]
    # Mô hình từ ngữ (LR, L1): điểm = chặn + tổng trọng số các ô băm có mặt; đưa vào GBDT như đặc trưng m_tu_ngu.
    model['tu_ngu'] = {'bit': BIT_TU_NGU, 'chan': round(float(lr.intercept_[0]), 6),
                       'o': [int(i) for i in nz], 'w': [round(float(w[i]), 5) for i in nz]}
json.dump(model, open(os.path.join(THU_MUC_RA, 'model.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
# Dữ liệu kiểm tra tương đương JS/Python
idx = np.random.RandomState(0).choice(len(te), 200, replace=False)
Xp = XX([te[i] for i in idx], None if d_te is None else d_te[idx])
json.dump([{'x': [float(v) for v in Xp[j]], 'tok': [int(v) for v in te[idx[j]]['tok']], 'raw': float(gb.decision_function(Xp[j:j + 1])[0]), 'p': float(gb.predict_proba(Xp[j:j + 1])[0, 1])} for j in range(len(idx))],
          open(os.path.join(THU_MUC_RA, 'parity.json'), 'w'))
if not DUNG_HGB:
    imp = sorted(zip(gb.feature_importances_, ten_mh), reverse=True)[:20]
    print('top đặc trưng:', [(n, round(float(v), 3)) for v, n in imp])
print('top đặc trưng: xong')

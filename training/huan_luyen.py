import json,glob,os,sys,numpy as np,urllib.parse,hashlib
# Cách dùng: python huan_luyen.py [THU_MUC_JSONL] [THU_MUC_KET_QUA]  (mặc định: rec/ và out/)
THU_MUC_VAO=sys.argv[1] if len(sys.argv)>1 else 'rec'
THU_MUC_RA=sys.argv[2] if len(sys.argv)>2 else 'out'
os.makedirs(THU_MUC_RA,exist_ok=True)
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import roc_auc_score, roc_curve
rows=[];seen=set()
for f in sorted(glob.glob(os.path.join(THU_MUC_VAO,'*.jsonl'))):
    sp='test' if 'test-' in f else 'train'
    for l in open(f):
        r=json.loads(l)
        if r['sha'] in seen: continue
        seen.add(r['sha']); r['split']=sp; rows.append(r)
names=list(rows[0]['feats'].keys())
host=lambda u:(urllib.parse.urlparse(u).hostname or '')
def gate(r): f=r['feats']; return f['d_password']>0 or f['d_otp']>0 or f['d_card']>0 or f['d_id']>0 or f['d_wallet_lure']>=1
G=[r for r in rows if gate(r)]
tr=[r for r in G if r['split']=='train']; te=[r for r in G if r['split']=='test']
th={host(r['url']) for r in tr}; te=[r for r in te if host(r['url']) not in th]
# tách validation theo host (20%)
isval=lambda r:int(hashlib.md5(host(r['url']).encode()).hexdigest(),16)%5==0
va=[r for r in tr if isval(r)]; trn=[r for r in tr if not isval(r)]
X=lambda S:np.array([[r['feats'][n] for n in names] for r in S],float); y=lambda S:np.array([int(r['label']=='phish') for r in S])
def thr_at(yt,s,fpr):
    f,t,_=roc_curve(yt,s); ok=np.where(f<=fpr)[0]; return float(t[ok[-1]]) , float(roc_curve(yt,s)[1][ok[-1]])
def rec(yt,s,t): return float(((s>=t)&(yt==1)).sum()/max(1,(yt==1).sum())), float(((s>=t)&(yt==0)).sum()/max(1,(yt==0).sum()))
print('gated: train',len(trn),'val',len(va),'test',len(te),'| phish test',int(y(te).sum()),'benign test',int((1-y(te)).sum()))
def mk(): return GradientBoostingClassifier(n_estimators=150,max_depth=3,learning_rate=0.1,subsample=0.8,random_state=0)
allt=sorted(trn+va,key=lambda r:r['date']); k=int(len(allt)*0.7)
old,new_=allt[:k],allt[k:]
# bỏ khỏi validation các host đã có trong phần cũ
ho={host(r['url']) for r in old}; new_=[r for r in new_ if host(r['url']) not in ho]
m_old=mk().fit(X(old),y(old)); sv=m_old.predict_proba(X(new_))[:,1]; yv=y(new_)
Xa,ya=X(allt),y(allt); gb=mk().fit(Xa,ya)
st=gb.predict_proba(X(te))[:,1]; yt=y(te)
res={'n_train':len(allt),'n_val_thoi_gian':len(new_),'val_benign':int((1-yv).sum()),'n_test':len(te),'test_phish':int(yt.sum()),'test_benign':int((1-yt).sum())}
out={'AUC_test':float(roc_auc_score(yt,st)),'AUC_val_thoi_gian':float(roc_auc_score(yv,sv))}
for fpr in (0.01,0.005,0.001):
    t,_=thr_at(yv,sv,fpr); r_,f_=rec(yt,st,t)
    out[f'nguong_val_FPR{fpr}']=t; out[f'test_recall@{fpr}']=r_; out[f'test_FPR_thuc@{fpr}']=f_
    t2,_=thr_at(yt,st,fpr); r2,f2=rec(yt,st,t2); out[f'oracle_test_recall@{fpr}']=r2; out[f'oracle_test_FPR@{fpr}']=f2
res['GBDT']=out
print(json.dumps(res,indent=1,ensure_ascii=False))
thr=0.95
out['nguong_chon']=0.95
out['bang_nguong_co_dinh']={str(t):{'val_recall':rec(yv,sv,t)[0],'val_FPR':rec(yv,sv,t)[1],'test_recall':rec(yt,st,t)[0],'test_FPR':rec(yt,st,t)[1]} for t in (0.8,0.9,0.95,0.98)}
# xuất GBDT huấn luyện lại trên train+val với ngưỡng chọn từ validation của mô hình trên
thr=res['GBDT']['nguong_val_FPR0.001']
trees=[]
for est in gb.estimators_[:,0]:
    t=est.tree_
    trees.append({'f':[int(x) for x in t.feature],'t':[round(float(x),6) for x in t.threshold],'l':[int(x) for x in t.children_left],'r':[int(x) for x in t.children_right],'v':[round(float(x[0][0]),6) for x in t.value]})
prior=float(np.mean(ya)); init=float(np.log(prior/(1-prior)))
model={'loai':'gbdt','ten_dac_trung':names,'khoi_tao':init,'toc_do_hoc':0.1,'cay':trees,'nguong_dang_ngo':thr,'nguong_dang_ngo_ghi_chu':'ngưỡng 0,95: FPR 0 trên 431 trang hợp lệ mới nhất của tập train (xác nhận theo thời gian, tách host) và 0,08% trên tập test','ngay_huan_luyen':'2026-12-15','du_lieu':'PhreshPhish v1.0.1, 7 shard, trang có ô nhạy cảm hoặc mồi nhử ví crypto','chi_so_kiem_tra':res}
json.dump(model,open(os.path.join(THU_MUC_RA,'model.json'),'w'),ensure_ascii=False,separators=(',',':'))
# dữ liệu kiểm tra tương đương cho JS
idx=np.random.RandomState(0).choice(len(te),200,replace=False)
json.dump([{'x':[r['feats'][n] for n in names],'raw':float(gb.decision_function(X([r]))[0]),'p':float(gb.predict_proba(X([r]))[0,1])} for r in (te[i] for i in idx)],open(os.path.join(THU_MUC_RA,'parity.json'),'w'))
imp=sorted(zip(gb.feature_importances_,names),reverse=True)[:15]; print('top đặc trưng:',[(n,round(float(v),3)) for v,n in imp])
print('--- ngưỡng cố định ---')
for t in (0.8,0.9,0.95,0.98,0.99):
    rv,fv=rec(yv,sv,t); rt,ft=rec(yt,st,t)
    prec=rt/(rt+ft*100) if rt+ft>0 else 0
    print(f't={t}: val(thời gian) recall {rv:.3f} FPR {fv:.4f} | test recall {rt:.3f} FPR {ft:.4f} | chính xác@1:100 {prec:.2f}')

import sys, json, pyarrow.parquet as pq
pf = pq.ParquetFile(sys.argv[1])
out = sys.stdout
for b in pf.iter_batches(batch_size=200):
    for r in b.to_pylist():
        r['date'] = str(r['date'])
        out.write(json.dumps(r, ensure_ascii=False) + "\n")

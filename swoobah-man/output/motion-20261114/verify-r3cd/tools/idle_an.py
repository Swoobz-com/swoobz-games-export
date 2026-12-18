import json, glob, os, sys, statistics as st
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
dev = sys.argv[1]
rows = {}
for f in sorted(glob.glob(os.path.join(D, "ft4_*_%s_*.json" % dev))):
    d = json.load(open(f)); b, dv, pg, n = d["label"].split("_")
    F = d["F"]
    idle = [x for x in F if 0 <= x[0] <= 6000]
    big = [(round(x[0]), round(x[1])) for x in idle if x[1] > 50]
    pre = [x[1] for x in idle if x[0] < 1500]
    warm = [x[1] for x in idle if 1500 <= x[0] < 4000]
    late = [x[1] for x in idle if x[0] >= 4000]
    p95 = lambda a: sorted(a)[int(len(a) * 0.95)] if a else None
    rows.setdefault((pg, b), []).append(dict(n=n, worst_all=max(x[1] for x in idle), worst_pre1500=max(pre) if pre else None, worst_1500_4000=max(warm) if warm else None, worst_after4000=max(late) if late else None, p95=p95([x[1] for x in idle]), p99=sorted([x[1] for x in idle])[int(len(idle) * 0.99)], n50=len(big), big=big[:8], first=F[0][:2], nfr=len(idle)))
for k in sorted(rows):
    print("==", k)
    for r in rows[k]: print("  run", r["n"], "worst_all %.1f | pre1500 %.1f | 1500-4000 %.1f | >4000 %.1f | p95 %.2f p99 %.1f | n>50: %d | frames %d | big %s" % (r["worst_all"], r["worst_pre1500"] or 0, r["worst_1500_4000"] or 0, r["worst_after4000"] or 0, r["p95"], r["p99"], r["n50"], r["nfr"], r["big"]))

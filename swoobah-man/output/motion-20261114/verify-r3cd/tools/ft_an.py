import json, glob, os, sys, statistics as st, collections
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
PH = ["idle", "run", "celebrate", "warden-approach", "warden-withdraw"]
def pct(a, q):
    s = sorted(a); return s[min(len(s) - 1, int(len(s) * q))]
cells = collections.defaultdict(lambda: collections.defaultdict(list))   # (dev,pg,build) -> phase -> [(worst,p95,n)]
for f in sorted(glob.glob(os.path.join(D, "ft4_*.json"))):
    d = json.load(open(f)); lab = d["label"]
    parts = lab.split("_")           # build_dev_pg_n
    build, dev, pg = parts[0], parts[1], parts[2]
    F = d["F"]
    for ph in PH:
        if ph == "idle": a = [x[1] for x in F if 0 <= x[0] <= 6000]
        else: a = [x[1] for x in F if x[2] == ph and x[0] > 6000]
        if a: cells[(dev, pg, build)][ph].append((max(a), pct(a, 0.95), len(a)))
        else: cells[(dev, pg, build)][ph].append((None, None, 0))
def summ(v):
    w = [x[0] for x in v if x[0] is not None]; p = [x[1] for x in v if x[1] is not None]
    if not w: return None
    return dict(n=len(w), worst_med=round(st.median(w), 1), worst_min=round(min(w), 1), worst_max=round(max(w), 1), p95_med=round(st.median(p), 1), p95_min=round(min(p), 1), p95_max=round(max(p), 1), over50=sum(1 for x in w if x > 50))
print("cell: dev page phase | after (runs) worst med [min-max] p95 med [min-max] runs>50ms | before ... | verdict")
worse = []
for dev in ("desktop", "phone"):
    for pg in ("def", "env"):
        for ph in PH:
            a = summ(cells[(dev, pg, "after")][ph]) if (dev, pg, "after") in cells else None
            b = summ(cells[(dev, pg, "before")][ph]) if (dev, pg, "before") in cells else None
            def fm(s): return "n=%d worst %.1f [%.1f-%.1f] p95 %.1f [%.1f-%.1f] >50ms in %d runs" % (s["n"], s["worst_med"], s["worst_min"], s["worst_max"], s["p95_med"], s["p95_min"], s["p95_max"], s["over50"]) if s else "no data"
            v = ""
            if a and b:
                wv = "WORSE" if a["worst_med"] > b["worst_max"] else ("within-spread" if a["worst_med"] > b["worst_med"] else "not worse")
                pv = "WORSE" if a["p95_med"] > b["p95_max"] else ("within-spread" if a["p95_med"] > b["p95_med"] else "not worse")
                v = "worst:%s p95:%s" % (wv, pv)
                if wv == "WORSE" or pv == "WORSE": worse.append((dev, pg, ph, wv, pv))
            print("%-7s %-3s %-16s | AFTER %s | BEFORE %s | %s" % (dev, pg, ph, fm(a), fm(b), v))
print("CELLS WORSE:", worse)

import json, glob, os, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
dev = sys.argv[1]; thr = float(sys.argv[2]) if len(sys.argv) > 2 else 50
for pg in ("def", "env"):
    for b in ("before", "after"):
        print("==", dev, pg, b)
        for f in sorted(glob.glob(os.path.join(D, "ft4_%s_%s_%s_*.json" % (b, dev, pg)))):
            d = json.load(open(f)); F = d["F"]; out = []; first = None
            for i, x in enumerate(F):
                if x[0] < 6000: continue
                if x[2] == "celebrate":
                    if first is None or x[0] - last_t > 3000: first = x[0]
                    last_t = x[0]
                    if x[1] > thr: out.append((round(x[0] - first), round(x[1])))
            print("  ", d["label"], "celebrate frames >%d at (ms since celebrate start, ms):" % thr, out)

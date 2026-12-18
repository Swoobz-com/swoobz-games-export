import json, glob, os
base = "C:/Users/Erstr/swoobz-work/m4/verify-r4c/data/c3"
tot = 0
dec = 0
last_ends = []
for f in sorted(glob.glob(base + "/ca-*.ndjson") + glob.glob(base + "/catchca-*.ndjson")):
    prev = None
    n = 0
    d = 0
    mx = [0] * 12
    for line in open(f, encoding="utf8"):
        try:
            r = json.loads(line)
        except Exception:
            continue
        cu = r.get("cu")
        if cu is None:
            continue
        v = [int(x) for x in cu.split(",")]
        n += 1
        if prev is not None and any(a < b for a, b in zip(v, prev)):
            d += 1
        prev = v
        mx = [max(a, b) for a, b in zip(mx, v)]
    tot += n
    dec += d
    print(os.path.basename(f), "frames", n, "frames where any counter fell", d, "max", mx)
print("TOTAL frames", tot, "decreases", dec)

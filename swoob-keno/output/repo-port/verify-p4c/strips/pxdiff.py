import glob, os
import numpy as np
from PIL import Image
tot = 0; bad = []
for p in sorted(glob.glob("cand-usdc/cand-usdc-*.png")):
    q = p.replace("cand-usdc", "base-usdc")
    a = np.asarray(Image.open(p).convert("RGB")).astype(int); b = np.asarray(Image.open(q).convert("RGB")).astype(int)
    tot += 1
    if a.shape != b.shape: bad.append((p, "shape", a.shape, b.shape)); continue
    d = np.abs(a - b)
    if d.max() > 0: bad.append((p, "maxdiff", int(d.max()), int((d.max(axis=2) > 24).sum())))
print("usdc crops compared:", tot, "differing:", len(bad))
for x in bad[:10]: print(x)

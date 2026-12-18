"""rigotty f0-seat: per-frame pixel diff of every shipped 1x render sequence, prev-f0 vs new.
Expected: only frames where muzzle_flash_0 is on screen differ; rest / idle / hit / splash identical."""
import os, sys, json
import numpy as np
from PIL import Image
V2 = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/art/r3/rig/v2"
res = {}
for seq in sorted(os.listdir(V2 + "/prev-f0/render")):
    p, n = V2 + "/prev-f0/render/" + seq, V2 + "/render/" + seq
    if not os.path.isdir(p) or seq.startswith("_"):
        continue
    fr = sorted(f for f in os.listdir(p) if f.endswith(".png"))
    diff = []
    for f in fr:
        a = np.asarray(Image.open(p + "/" + f)).astype(int)
        if not os.path.exists(n + "/" + f):
            diff.append((f, "missing")); continue
        b = np.asarray(Image.open(n + "/" + f)).astype(int)
        if a.shape != b.shape:
            diff.append((f, "shape")); continue
        d = np.abs(a - b).max(-1) if a.ndim == 3 else np.abs(a - b)
        if d.max() > 0:
            diff.append((f, int((d > 0).sum()), int(d.max())))
    res[seq] = {"frames": len(fr), "differ": diff}
    print(seq, len(fr), "frames; differ:", diff)
json.dump(res, open(sys.argv[1], "w"), indent=1)

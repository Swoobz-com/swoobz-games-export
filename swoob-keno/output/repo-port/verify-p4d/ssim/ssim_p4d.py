import json
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity
MASK = {"phone": (3, 844 - 70, 844), "desktop": (1, 840, 900)}  # dpr, strip band y0,y1 css px
def load(n, vp, mask):
    a = np.asarray(Image.open("%s-%s-rm.png" % (n, vp)).convert("RGB")).astype(np.uint8).copy()
    if mask:
        dpr, y0, y1 = MASK[vp]; a[y0 * dpr:y1 * dpr, :, :] = 0
    return a
def cmp(a, b):
    if a.shape != b.shape: return "shape %s %s" % (a.shape, b.shape)
    s = structural_similarity(a, b, channel_axis=2, data_range=255, gaussian_weights=True, sigma=1.5, use_sample_covariance=False)
    d = np.abs(a.astype(int) - b.astype(int)).max(axis=2); ys, xs = np.nonzero(d > 24)
    bb = [int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())] if len(ys) else None
    return {"ssim": round(float(s), 5), "px>24": int((d > 24).sum()), "maxAbs": int(d.max()), "bbox_xxyy_px": bb}
res = {}
PAIRS = [("ref", "cand-usdc"), ("ref", "base-usdc"), ("base-usdc", "cand-usdc"), ("base-practice", "cand-practice"), ("ref", "cand-practice"), ("ref", "base-practice")]
for vp in ("phone", "desktop"):
    for mask in (True, False):
        for x, y in PAIRS:
            r = cmp(load(x, vp, mask), load(y, vp, mask))
            res["%s %s %s/%s" % (vp, "masked" if mask else "full", x, y)] = r
for k, v in res.items(): print(k, v)
json.dump(res, open("ssim-p4d.json", "w"), indent=1)

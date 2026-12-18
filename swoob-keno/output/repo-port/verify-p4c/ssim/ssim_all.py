import json, sys
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity
MASK = {"phone": (3, 844 - 70, 844), "desktop": (1, 840, 900)}  # dpr, y0, y1 css px (strip band)
def load(n, vp):
    a = np.asarray(Image.open("%s-%s-rm.png" % (n, vp)).convert("RGB")).astype(np.uint8)
    dpr, y0, y1 = MASK[vp]
    a = a.copy(); a[y0 * dpr:y1 * dpr, :, :] = 0
    return a
def ssim(a, b):
    s, m = structural_similarity(a, b, channel_axis=2, data_range=255, gaussian_weights=True, sigma=1.5, use_sample_covariance=False, full=True)
    return float(s), m
res = {}
for vp in ("phone", "desktop"):
    img = {n: load(n, vp) for n in ("ref", "base-practice", "cand-practice", "base-usdc", "cand-usdc")}
    for pair in (("ref", "base-practice"), ("ref", "cand-practice"), ("base-practice", "cand-practice"), ("ref", "base-usdc"), ("ref", "cand-usdc"), ("base-usdc", "cand-usdc")):
        a, b = img[pair[0]], img[pair[1]]
        if a.shape != b.shape: res[vp + ":" + "/".join(pair)] = "shape %s %s" % (a.shape, b.shape); continue
        s, m = ssim(a, b)
        d = np.abs(a.astype(int) - b.astype(int)).max(axis=2)
        res[vp + ":" + "/".join(pair)] = {"ssim": round(s, 5), "px>24": int((d > 24).sum()), "maxAbs": int(d.max())}
for k, v in res.items(): print(k, v)
json.dump(res, open("ssim-masked.json", "w"), indent=1)

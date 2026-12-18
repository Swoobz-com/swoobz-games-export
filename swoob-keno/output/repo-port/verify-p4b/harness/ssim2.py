import sys, json
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity
base = sys.argv[1]
res = {}
for vp in ("phone", "desktop"):
    A = np.asarray(Image.open(f"{base}/ref-{vp}-rm.png").convert("RGB"))
    B = np.asarray(Image.open(f"{base}/mount-{vp}-rm-bad404.png").convert("RGB"))
    if A.shape != B.shape:
        res[vp] = {"shape": [list(A.shape), list(B.shape)]}; continue
    s = structural_similarity(A, B, channel_axis=2, data_range=255, gaussian_weights=True, sigma=1.5, use_sample_covariance=False)
    d = np.abs(A.astype(int) - B.astype(int))
    res[vp] = {"ssim": round(float(s), 5), "maxAbs": int(d.max()), "meanAbs": round(float(d.mean()), 3)}
print(json.dumps(res))
json.dump(res, open(f"{base}/ssim-bad404.json", "w"), indent=1)

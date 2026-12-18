import sys, json
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity
base = sys.argv[1]
res = {}
for vp in ("phone", "desktop"):
    A = np.asarray(Image.open(f"{base}/ref-{vp}-rm.png").convert("RGB"))
    B = np.asarray(Image.open(f"{base}/mount-{vp}-rm.png").convert("RGB"))
    if A.shape != B.shape:
        res[vp] = {"shape": [list(A.shape), list(B.shape)]}; continue
    s, m = structural_similarity(A, B, channel_axis=2, data_range=255, gaussian_weights=True, sigma=1.5, use_sample_covariance=False, full=True)
    m = m.mean(axis=2); H, W = m.shape; T = 64; worst = (2.0, 0, 0)
    for y in range(0, H - T + 1, T):
        for x in range(0, W - T + 1, T):
            v = float(m[y:y+T, x:x+T].mean())
            if v < worst[0]: worst = (v, x, y)
    d = np.abs(A.astype(int) - B.astype(int))
    res[vp] = {"ssim": round(float(s), 5), "worstTile": round(worst[0], 4), "worstAt": [worst[1], worst[2]], "maxAbs": int(d.max()), "meanAbs": round(float(d.mean()), 3)}
    Image.fromarray(np.clip(d * 4, 0, 255).astype(np.uint8)).save(f"{base}/diffx4-{vp}.png")
print(json.dumps(res))
json.dump(res, open(f"{base}/ssim.json", "w"), indent=1)

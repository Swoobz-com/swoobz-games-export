# verotty own SSIM: python ssim_v.py <n3Dir> <b1Dir> <vp> <outJson>
import sys, os, json, numpy as np
from PIL import Image
from skimage.metrics import structural_similarity
a_dir, b_dir, vp, outp = sys.argv[1:5]
res = {}
os.makedirs("crops", exist_ok=True)
for f in sorted(os.listdir(os.path.join(a_dir, vp))):
    if not f.endswith(".png"): continue
    pa, pb = os.path.join(a_dir, vp, f), os.path.join(b_dir, vp, f)
    if not os.path.exists(pb): res[f] = {"missing": True}; continue
    A = np.asarray(Image.open(pa).convert("RGB")); B = np.asarray(Image.open(pb).convert("RGB"))
    if A.shape != B.shape: res[f] = {"shape": [list(A.shape), list(B.shape)]}; continue
    s, m = structural_similarity(A, B, channel_axis=2, data_range=255, gaussian_weights=True, sigma=1.5, use_sample_covariance=False, full=True)
    m = m.mean(axis=2); H, W = m.shape
    def worst(T):
        w = (2.0, 0, 0)
        for y in range(0, H - T + 1, T):
            for x in range(0, W - T + 1, T):
                v = float(m[y:y+T, x:x+T].mean())
                if v < w[0]: w = (v, x, y)
        return w
    w64 = worst(64); w32 = worst(32)
    d = np.abs(A.astype(int) - B.astype(int))
    big = float((d.max(axis=2) > 24).mean() * 100)   # % of pixels with any channel diff > 24/255
    psnr = float(10 * np.log10(255.0 ** 2 / max(1e-9, (d.astype(float) ** 2).mean())))
    res[f] = {"ssim": round(float(s), 5), "tile64": round(w64[0], 4), "at64": [w64[1], w64[2]], "tile32": round(w32[0], 4), "pctPxDiffGT24": round(big, 3), "psnr": round(psnr, 2), "maxAbs": int(d.max()),
              "pass": bool(s >= 0.98 and w64[0] >= 0.93)}
    # worst tile crop side by side (n3 | b1 | diff x4), 64px tile padded to 192px context, scaled x3
    x, y = w64[1], w64[2]; x0, y0 = max(0, x - 64), max(0, y - 64); x1, y1 = min(W, x + 128), min(H, y + 128)
    ca, cb = A[y0:y1, x0:x1], B[y0:y1, x0:x1]; cd = np.clip(np.abs(ca.astype(int) - cb.astype(int)) * 4, 0, 255).astype(np.uint8)
    row = np.concatenate([ca, np.full((ca.shape[0], 6, 3), 255, np.uint8), cb, np.full((ca.shape[0], 6, 3), 255, np.uint8), cd], axis=1)
    Image.fromarray(row).resize((row.shape[1] * 3, row.shape[0] * 3), Image.NEAREST).save(f"crops/{vp}-{f[:-4]}-worst64.png")
json.dump(res, open(outp, "w"), indent=1)
mn = [v for v in res.values() if "ssim" in v]
print(vp, "min frame SSIM", min(v["ssim"] for v in mn), "min tile64", min(v["tile64"] for v in mn), "min tile32", min(v["tile32"] for v in mn), "fails", [k for k, v in res.items() if not v.get("pass")])
for k, v in res.items(): print(" ", k, json.dumps(v))

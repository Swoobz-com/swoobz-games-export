import json, numpy as np
from PIL import Image
M = json.load(open("tree/art-b1/manifest.json"))
rows = []
for e in M:
    sp = "../n3-world/tree/" + e["src"]; op = "tree/" + e["out"]
    try:
        S = Image.open(sp).convert("RGBA"); W = Image.open(op).convert("RGBA")
    except Exception as ex:
        rows.append((e["out"], "ERR " + str(ex)[:60])); continue
    if W.size != S.size: S = S.resize(W.size, Image.LANCZOS)
    A = np.asarray(S).astype(float); B = np.asarray(W).astype(float)
    pa = A[..., :3] * A[..., 3:] / 255; pb = B[..., :3] * B[..., 3:] / 255
    mse = ((pa - pb) ** 2).mean(); psnr = 10 * np.log10(255 ** 2 / max(mse, 1e-9))
    da = np.abs(A[..., 3] - B[..., 3]); 
    rows.append((e["out"], round(psnr, 2), round(float(da.mean()), 3), int(np.percentile(da, 99.9)), int(da.max()), e["class"], e.get("k")))
ok = [r for r in rows if len(r) > 2]
print("entries", len(M), "compared", len(ok), "errors", [r for r in rows if len(r) == 2][:5])
ok.sort(key=lambda r: r[1])
print("lowest PSNR (premultiplied RGBA, vs Lanczos-downscaled source):")
for r in ok[:8]: print("  ", r)
print("alpha p99.9 diff worst:", sorted(ok, key=lambda r: -r[3])[:5])
print("median PSNR", np.median([r[1] for r in ok]), "min", ok[0][1])

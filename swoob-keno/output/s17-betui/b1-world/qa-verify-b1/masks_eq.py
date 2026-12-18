import re, base64, io, sys, numpy as np
from PIL import Image
n3 = "../n3-world/tree/"; b1 = "tree/"
def datauri(js, name):
    s = open(n3 + js, encoding="utf8").read()
    m = re.search(r"export const " + name + r" = \"data:image/png;base64,([A-Za-z0-9+/=]+)\"", s)
    return Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGBA")
pairs = [("js/s8-art-data.js", "WATER_MASK", "art-b1/masks/water-layout.webp"),
         ("js/s13-water-masks.js", "WATER_MASK_LIGHT", "art-b1/masks/water-light-desktop.webp"),
         ("js/s13-water-masks.js", "WATER_MASK_LIGHT_PHONE", "art-b1/masks/water-light-phone.webp")]
for js, nm, w in pairs:
    A = np.asarray(datauri(js, nm)); B = np.asarray(Image.open(b1 + w).convert("RGBA"))
    print(nm, A.shape, B.shape, "EXACT pixel equal:", A.shape == B.shape and bool((A == B).all()), "max abs diff", int(np.abs(A.astype(int) - B.astype(int)).max()) if A.shape == B.shape else None)
# rig page alpha
src = np.asarray(Image.open(n3 + "art/s13/rig/swoob_rig_v2_s13.png").convert("RGBA"))
for nm in ("kit", "phone"):
    p = b1 + "art-b1/" + nm + "/art/s13/rig/swoob_rig_v2_s13.webp"
    try:
        B = np.asarray(Image.open(p).convert("RGBA"))
    except Exception as e:
        print(nm, "missing", e); continue
    print("rig", nm, src.shape, B.shape, "alpha exact:", bool((src[..., 3] == B[..., 3]).all()), "alpha maxdiff", int(np.abs(src[..., 3].astype(int) - B[..., 3].astype(int)).max()))
    m = src[..., 3] > 0
    d = np.abs(src[..., :3].astype(int) - B[..., :3].astype(int))[m]
    print("   RGB where alpha>0: mean", round(float(d.mean()), 3), "p99.9", int(np.percentile(d, 99.9)), "max", int(d.max()), "px", int(m.sum()))

import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
base = sys.argv[1]
for vp, dpr in (("phone", 3), ("desktop", 1)):
    A = np.asarray(Image.open(f"{base}/ref-{vp}-rm.png").convert("RGB")).astype(int)
    B = np.asarray(Image.open(f"{base}/mount-{vp}-rm.png").convert("RGB")).astype(int)
    d = np.abs(A - B).max(axis=2)
    m = d > 24
    m = ndi.binary_dilation(m, iterations=6 * dpr)
    lab, n = ndi.label(m)
    out = []
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        ys, xs = sl
        px = int((d[sl] > 24).sum())
        out.append({"css_x": [xs.start // dpr, xs.stop // dpr], "css_y": [ys.start // dpr, ys.stop // dpr], "changed_px": px})
    out.sort(key=lambda r: -r["changed_px"])
    tot = int((d > 24).sum())
    print(vp, "shape", A.shape, "pixels diff>24:", tot, "of", d.size, f"({100*tot/d.size:.3f}%)", "regions", len(out))
    for r in out[:12]: print("  ", r)

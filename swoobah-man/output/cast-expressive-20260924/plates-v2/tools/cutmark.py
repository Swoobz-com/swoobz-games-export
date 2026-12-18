"""Visible body-cut marker: composite px that are the magenta marker (body.png's bottom 6 texel rows), in game px^2,
and their horizontal extent in game px. Rest must be 0 (the hem covers the cut)."""
import sys, os, json, numpy as np
from PIL import Image
def cut_exposure(path, SS=12):
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32)
    r, g, b, a = [im[..., i] for i in range(4)]
    mk = (a > 128) & (r > 200) & (g < 60) & (b > 200)
    xs = np.nonzero(mk)[1]
    return dict(cut_px2=round(mk.sum() / SS / SS, 2), cut_span_px=round((xs.max() - xs.min() + 1) / SS, 2) if len(xs) else 0.0)
if __name__ == '__main__':
    d = sys.argv[1]; out = {}
    for f in sorted(os.listdir(d)):
        if f.endswith('__full.png'): out[f[:-10]] = cut_exposure(os.path.join(d, f))
    json.dump(out, open(sys.argv[2], 'w'), indent=0)
    for k, v in out.items():
        if v['cut_px2'] > 0: print(k, v)

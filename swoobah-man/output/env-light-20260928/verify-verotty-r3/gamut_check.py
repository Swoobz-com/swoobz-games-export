import numpy as np, warnings, json
from skimage import color as skc
from PIL import Image
M_ = np.array([[3.2404542, -1.5371385, -0.4985314], [-0.9692660, 1.8760108, 0.0415560], [0.0556434, -0.2040259, 1.0572252]])
def lin(L, a, b):
    fy = (L + 16) / 116; fx = fy + a / 500; fz = fy - b / 200
    f = lambda t: t ** 3 if t ** 3 > 216 / 24389 else (116 * t - 16) / (24389 / 27)
    return M_ @ np.array([0.95047 * f(fx), f(fy), 1.08883 * f(fz)])
def maxC(L, h):
    lo, hi = 0., 200.
    for _ in range(40):
        m = (lo + hi) / 2; r = lin(L, m * np.cos(np.radians(h)), m * np.sin(np.radians(h)))
        lo, hi = (m, hi) if (r >= -1e-9).all() and (r <= 1 + 1e-9).all() else (lo, m)
    return round(lo, 1)
out = {'maxC_h38': {L: maxC(L, 38) for L in (44, 46, 47.7, 50, 54)}, 'maxC_h40': {L: maxC(L, 40) for L in (44, 46, 47.7, 50, 54)},
       'maxC_h58': {L: maxC(L, 58) for L in (68, 72, 75, 77)}}
with warnings.catch_warnings():
    warnings.simplefilter('ignore')
    lab = np.array([[[72.0, 40.0, 90.0]]])
    t = skc.lab2rgb(lab)[0, 0]
out['test_lab_72_40_90'] = {'in_gamut_mine': bool(((lin(72, 40, 90) >= 0) & (lin(72, 40, 90) <= 1)).all()), 'skimage_rgb': [round(float(x), 4) for x in t],
                            'skimage_L_back': round(float(skc.rgb2lab(t[None, None, :])[0, 0, 0]), 1)}
for tag, p in (('r2C', '../img-r2/board-desktop-C.png'), ('r3C', '../img-r3/board-desktop-C.png'), ('now', '../img-r3/board-desktop-now.png')):
    a = np.asarray(Image.open(p).convert('RGB'))
    warm = (a[..., 0] > a[..., 2] + 60)
    out['sat_channel_pct_warm_' + tag] = round(float(((a[..., 0] == 255) | (a[..., 2] == 0) | (a[..., 1] == 255))[warm].mean() * 100), 2)
open('gamut-check.json', 'w').write(json.dumps(out, indent=1)); print(json.dumps(out))

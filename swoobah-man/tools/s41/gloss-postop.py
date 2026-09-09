"""S42 gloss variant (Tim, 2026-09-09) - a POST-OP on the existing cut layers, no generation.
  highlight: alpha x 0.4
  body:      levels pass - the lightest 10 % of body pixels (by L*) are mapped so that the
             10th-percentile-from-the-top L* becomes 85; pixels below the knee are untouched,
             pixels above are linearly stretched between the knee and L* 100 (no clipping).
usage: python tools/s41/gloss-postop.py <images-dir-in> <images-dir-out>
Writes every layer; only body.png and highlight.png change. Prints the measured L* numbers."""
import sys, os, shutil, numpy as np
from PIL import Image

def srgb_to_lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def lin_to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255.0
def lum(rgb):
    l = srgb_to_lin(rgb.astype(np.float64))
    return 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]
def Lstar(Y):
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
def Y_of_L(L):
    return ((L + 16) / 116) ** 3 if L > 8 else L * 27 / 24389


M = np.array([[0.4124564, 0.3575761, 0.1804375],[0.2126729, 0.7151522, 0.0721750],[0.0193339, 0.1191920, 0.9503041]])
WP = np.array([0.95047, 1.0, 1.08883])
def _f(t): return np.where(t > 216/24389, np.cbrt(t), t * (24389/27) / 116 + 16/116)
def _finv(t): return np.where(t ** 3 > 216/24389, t ** 3, (116 * t - 16) * 27/24389)
def rgb_to_lab(rgb):
    xyz = srgb_to_lin(rgb.astype(np.float64)) @ M.T / WP
    f = _f(xyz)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)
def lab_to_rgb_raw(lab):
    fy = (lab[..., 0] + 16) / 116; fx = fy + lab[..., 1] / 500; fz = fy - lab[..., 2] / 200
    xyz = np.stack([_finv(fx), _finv(fy), _finv(fz)], -1) * WP
    return xyz @ np.linalg.inv(M).T
def lab_to_rgb_ingamut(lab):
    """Per-pixel chroma scale found by bisection (continuous, 14 steps) so neighbouring pixels
    get neighbouring scales - a stepped scale mottles the shoulder."""
    lo = np.zeros(lab.shape[:-1]); hi = np.ones(lab.shape[:-1])
    def oob(scale):
        t = lab.copy(); t[..., 1:] *= scale[..., None]
        lin = lab_to_rgb_raw(t)
        return (lin.max(-1) > 1.0005) | (lin.min(-1) < -0.0005)
    ok1 = ~oob(hi)
    for _ in range(14):
        mid = (lo + hi) / 2
        bad = oob(mid)
        lo = np.where(bad, lo, mid); hi = np.where(bad, mid, hi)
    scale = np.where(ok1, 1.0, lo)
    t = lab.copy(); t[..., 1:] *= scale[..., None]
    return lin_to_srgb(lab_to_rgb_raw(t))

HIGHLIGHT_ALPHA = 0.4
TOP_FRAC, TARGET_L, SHOULDER = 0.10, 85.0, 8.0

def main(src, dst):
    os.makedirs(dst, exist_ok=True)
    for f in os.listdir(src):
        if f.lower().endswith('.png') and f not in ('body.png', 'highlight.png'):
            shutil.copy2(os.path.join(src, f), os.path.join(dst, f))
    # highlight
    h = np.array(Image.open(os.path.join(src, 'highlight.png')).convert('RGBA')).astype(np.float64)
    h[..., 3] *= HIGHLIGHT_ALPHA
    Image.fromarray(h.round().astype(np.uint8), 'RGBA').save(os.path.join(dst, 'highlight.png'))
    # body levels, done in CIE Lab so the target L* is actually reached (a plain luminance gain
    # clips G/B on a saturated cyan and stalls at ~81 L*); chroma is reduced only where the sRGB
    # gamut forces it (in-gamut search per pixel, 6 steps).
    b = np.array(Image.open(os.path.join(src, 'body.png')).convert('RGBA')).astype(np.float64)
    a = b[..., 3] > 0
    lab = rgb_to_lab(b[..., :3]); L = lab[..., 0]
    knee = float(np.quantile(L[a], 1 - TOP_FRAC))
    L_before_max = float(L[a].max())
    if knee >= TARGET_L:
        print('knee %.2f already >= target %.1f; body untouched' % (knee, TARGET_L))
        out = b.copy()
    else:
        # stretch above the knee; a SHOULDER of 8 L* below the knee eases into it (smoothstep),
        # so at L == knee the lift is complete (floor of the top 10 % == TARGET_L) and there is
        # no hard corner in the shading just under the highlights
        lift = (TARGET_L - knee) * (100 - L) / (100 - knee)
        w = np.clip((L - (knee - SHOULDER)) / SHOULDER, 0, 1); w = w * w * (3 - 2 * w)
        Lm = L + lift * w
        lab2 = lab.copy(); lab2[..., 0] = Lm
        rgb2 = lab_to_rgb_ingamut(lab2)
        out = b.copy(); out[..., :3] = np.where(a[..., None], rgb2, b[..., :3])
    Image.fromarray(out.round().astype(np.uint8), 'RGBA').save(os.path.join(dst, 'body.png'))
    L2 = rgb_to_lab(out[..., :3])[..., 0]
    top = a & (L > knee)
    print('body L*: knee(top %d%%) %.2f ; lightest-10%% floor %.2f -> %.2f ; max %.2f -> %.2f ; mean %.2f -> %.2f ; top-10%% mean %.2f -> %.2f' % (
        TOP_FRAC * 100, knee, float(L[top].min()), float(L2[top].min()), L_before_max, float(L2[a].max()),
        float(L[a].mean()), float(L2[a].mean()), float(L[top].mean()), float(L2[top].mean())))
    print('highlight alpha x %.1f' % HIGHLIGHT_ALPHA)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])

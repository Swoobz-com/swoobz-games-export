"""plateotty plates-v2 (2026-09-24): thief GRADE candidates, parametric, $0. Applied per part (same function on every part of
every view), so the rest pose reassembles from graded parts exactly as the graded plate would (A/B: a per-pixel colour map;
C adds a per-part local-contrast term, measured separately).
Material weights from the clay colour itself: ORANGE (Lab hue 25-95 deg, chroma > 12), CYAN (the visor/eye glow, hue 150-230 deg),
the dark body and face untouched. Chroma is gamut-mapped (bisection) so no channel passes 250: nothing clips.
usage: python thief_grade.py <base_set_dir> <out_root>  -> <out_root>/<cand>/<view>/<part>.png"""
import os, sys, json, shutil, numpy as np
from scipy import ndimage as ndi
from plib import rgb2lab, lab2rgb, load_rgba, save_rgba

CANDS = {
    # orange: L pivot (the clay median), contrast k, lift, chroma x, hue shift; cyan (visor/eye glow): L lift, chroma x, hue shift;
    # key: top-lit key-light ramp in L* (+key at the hood top .. -key at the hem, plate position); lc: local contrast (sigma px, amount)
    'A-warm':       dict(pivot=49.4, k=1.45, lift=5.0, cx=1.30, dh=-1.0, cyanL=2.0, cyanC=1.8, cyanH=196.0, cyanLmax=88.0, cyanCmin=34.0, key=0.0, lc=(0, 0.0)),
    'B-vivid':      dict(pivot=49.4, k=1.60, lift=6.0, cx=1.50, dh=0.0, cyanL=2.0, cyanC=2.2, cyanH=200.0, cyanLmax=85.0, cyanCmin=42.0, key=0.0, lc=(0, 0.0)),
    'C-sunlit-form': dict(pivot=49.4, k=1.50, lift=6.0, cx=1.50, dh=0.0, cyanL=2.0, cyanC=2.2, cyanH=200.0, cyanLmax=85.0, cyanCmin=42.0, key=6.0, lc=(9.0, 0.8)),
}
CEIL = 245.0

def smooth_step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def weights(lab):
    C = np.hypot(lab[..., 1], lab[..., 2]); h = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    w_or = smooth_step(C, 8, 16) * smooth_step(h, 20, 30) * (1 - smooth_step(h, 90, 100))
    w_cy = smooth_step(C, 6, 14) * smooth_step(h, 140, 150) * (1 - smooth_step(h, 230, 240))
    return w_or, w_cy, C, h

def gamut_map(L, C, h):
    """largest chroma <= C for which sRGB stays in [0, CEIL] (bisection, 18 steps)"""
    hr = np.radians(h); lo = np.zeros_like(C); hi = C.copy()
    def ok(c):
        rgb = lab2rgb(np.stack([L, c * np.cos(hr), c * np.sin(hr)], -1)); return (rgb.max(-1) <= CEIL) & (rgb.min(-1) >= 0)
    good = ok(hi); res = np.where(good, hi, 0.0); todo = ~good
    for _ in range(18):
        mid = (lo + hi) / 2; m = ok(mid); lo = np.where(m & todo, mid, lo); hi = np.where(~m & todo, mid, hi)
    return np.where(todo, lo, res)

def local_contrast(L, a, sigma):
    """L - blur(L), blur normalised by alpha so transparent texels do not pull the edge"""
    w = (a > 0).astype(np.float32); num = ndi.gaussian_filter(L * w, sigma); den = ndi.gaussian_filter(w, sigma)
    return np.where(den > 1e-3, L - num / np.maximum(den, 1e-3), 0.0)

def grade(img, p, y0=0, fig=(3, 509), lc_map=None):
    rgb = img[..., :3]; a = img[..., 3]; lab = rgb2lab(rgb); w_or, w_cy, C, h = weights(lab)
    L = lab[..., 0]
    # orange: contrast about the clay median, lift, chroma, hue shift toward a warmer orange
    L_or = p['pivot'] + (L - p['pivot']) * p['k'] + p['lift']
    if p['lc'][0] > 0:
        own = local_contrast(L, a, p['lc'][0])
        if lc_map is not None:   # rest-visible px take the term computed on the rest COMPOSITE (no part-boundary seam at rest)
            w_vis, lcp = lc_map; own = w_vis * lcp + (1 - w_vis) * own
        L_or = L_or + p['lc'][1] * own
    if p['key']:
        yy = (np.arange(img.shape[0]) + y0 - fig[0]) / (fig[1] - fig[0]); L_or = L_or + p['key'] * (1 - 2 * np.clip(yy, 0, 1))[:, None]
    L_or = np.clip(L_or, 4, 92); C_or = C * p['cx']; h_or = h + p['dh']
    # cyan: brighter and more saturated, clamped under the ceiling by the gamut map
    # the eye/visor core: bright mint (L~90, C~22) -> a saturated sky cyan held under the ceiling (L <= cyanLmax, C >= cyanCmin)
    core = smooth_step(L, 55, 75)
    L_cy = np.clip(L + p['cyanL'], 0, 96); L_cy = L_cy - core * np.maximum(L_cy - p['cyanLmax'], 0)
    C_cy = np.maximum(C * p['cyanC'], core * p['cyanCmin'])
    Ln = L + w_or * (L_or - L) + w_cy * (L_cy - L)
    Cn = C + w_or * (C_or - C) + w_cy * (C_cy - C)
    hn = h + w_or * (h_or - h) + w_cy * (p['cyanH'] - h) * 0.85
    Cn = gamut_map(Ln, Cn, hn)
    out = lab2rgb(np.stack([Ln, Cn * np.cos(np.radians(hn)), Cn * np.sin(np.radians(hn))], -1))
    return np.concatenate([np.clip(out, 0, 255), a[..., None]], -1)

def run(base, out_root, names=None):
    log = {}
    for name in (names or CANDS):
        p = CANDS[name]; dst = os.path.join(out_root, name)
        for view in sorted(os.listdir(base)):
            vd = os.path.join(base, view)
            if not os.path.isdir(vd): continue
            os.makedirs(os.path.join(dst, view), exist_ok=True)
            bb = json.load(open(os.path.join(base, 'repair.json')))[view]['_bbox']
            lcm = None
            if p['lc'][0] > 0:
                from thief_lib import load_set, compose
                from thief_repair import cover_above
                V, Pn = load_set(base, view); comp, layers = compose(V, Pn)
                LCp = local_contrast(rgb2lab(comp[..., :3])[..., 0], comp[..., 3], p['lc'][0])
            for f in sorted(os.listdir(vd)):
                if not f.endswith('.png'): continue
                x, y, w, h = bb[f[:-4]]; lcm = None
                if p['lc'][0] > 0:
                    part = f[:-4]; cov = cover_above(V, layers, part)[y:y + h, x:x + w]
                    vis = (layers[part][y:y + h, x:x + w, 3] > 0) & (cov < 254.5)
                    wv = ndi.gaussian_filter(vis.astype(np.float32), 1.5); wv = np.where(vis, 1.0, wv)
                    lcm = (wv, LCp[y:y + h, x:x + w])
                save_rgba(grade(load_rgba(os.path.join(vd, f)), p, y0=y, lc_map=lcm), os.path.join(dst, view, f))
        for j in ('repair.json',):
            if os.path.exists(os.path.join(base, j)): shutil.copy(os.path.join(base, j), dst)
        log[name] = p
    return log

if __name__ == '__main__':
    print(json.dumps(run(sys.argv[1], sys.argv[2]), indent=0))

# verotty pass 2: analyses on the pass-1 crops (no media decode). Writes ONLY reviews/technical/.
import os, sys
sys.dont_write_bytecode = True
assert os.environ.get('PYTHONDONTWRITEBYTECODE') == '1'
import json, math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
LV = Path(__file__).resolve().parents[2]; OUT = LV.parent; RT = LV / 'reviews' / 'technical'; TMP = RT / '_tmp'
def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27).astype(np.float32)
def luma(u8):
    f = u8.astype(np.float32); return 0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]
C = {s: dict(np.load(TMP / ('crops-' + s + '.npz'))) for s in ('lc', 'll', 'lr', 'dc', 'dl')}
CROPS = {'erupt': (1100, 330, 1180, 462), 'rc': (258, 626, 360, 716), 'fe': (18, 522, 156, 680), 'steam': (1280, 2, 1370, 156)}
hot = np.load(OUT / 'env-motion-20260929' / 'build-r3' / 'hot-desktop.npy')
still = np.asarray(Image.open(OUT / 'env-light-20260928' / 'img-r3' / 'board-desktop-C.png').convert('RGB'))
uc = np.load(LV / 'masks' / 'current-own-union-10s.npz'); ul = np.load(LV / 'masks' / 'livelier-own-union-10s.npz')
M = np.load(OUT / 'env-light-20260928' / 'build-r3' / 'masks-desktop.npz')
act = np.load(OUT / 'env-cave-life-20260929' / 'build-r2' / 'actor-union-desktop-720.npy')
def cr(a, c):
    x0, y0, x1, y1 = CROPS[c]; return a[y0:y1, x0:x1]
R = {}
# ---------- hot pixels: split same-clock change by true opaque rock vs rest
hy, hx = np.nonzero(hot)
rop = (uc['rock_opaque'] | ul['rock_opaque']); rk = (uc['rock'] | ul['rock'])
res = {}
for c in CROPS:
    hc = cr(hot, c); o = cr(rop, c); r_ = cr(rk, c)
    Ll = Lstar(C['ll'][c]); Lc = Lstar(C['lc'][c]); dL = Ll - Lc
    ch = (np.abs(dL) > 0) & hc[None]
    res[c] = {'hot_px': int(hc.sum()), 'hot_changed_px_union_over_time': int(ch.any(0).sum()),
              'changed_in_rock_opaque': int((ch.any(0) & o).sum()), 'changed_in_rock_nonopaque(rim/ring alpha)': int((ch.any(0) & r_ & ~o).sum()),
              'changed_outside_rock': int((ch.any(0) & ~r_).sum()),
              'max_brighter_dL_nonopaque': float(np.where(ch & (r_ & ~o)[None], dL, -99).max()),
              'max_brighter_dL_outside_rock': float(np.where(ch & (~r_)[None], dL, -99).max())}
R['hot_split'] = res
# ---------- sparks: own-emission vs reduced (static) board, per variant
E = 'erupt'; x0, y0 = CROPS[E][:2]
Lr = Lstar(C['lr'][E]).astype(np.float32)
sp = {}
for v in ('lc', 'll'):
    Lv = Lstar(C[v][E]); e = Lv - Lr
    rows = []
    for k in range(600):
        m = e[k] > 12
        # exclude R-a rock area (crop rows>=75 & cols 22..71) only for travel stats: sparks rise above the site
        lab, n = ndimage.label(m)
        ys, xs = np.nonzero(m)
        rows.append({'k': k, 'n_blobs': int(n), 'px': int(m.sum()), 'ymin': int(ys.min() + y0) if len(ys) else None,
                     'xmin': int(xs.min() + x0) if len(xs) else None, 'xmax': int(xs.max() + x0) if len(xs) else None,
                     'peakL': float(Lv[k].max()), 'peak_e': float(e[k].max())})
    act_ = [r for r in rows if r['px'] > 0]
    ks = [r['k'] for r in act_]
    runs = []
    for k in ks:
        if runs and k == runs[-1][1] + 1: runs[-1][1] = k
        else: runs.append([k, k])
    sp[v] = {'active_frames': len(ks), 'runs(k)': runs, 'ymin_min': min(r['ymin'] for r in act_) if act_ else None,
             'x_span': [min(r['xmin'] for r in act_), max(r['xmax'] for r in act_)] if act_ else None,
             'max_blobs_per_frame': max(r['n_blobs'] for r in rows), 'peakL_max_window': max(r['peakL'] for r in rows),
             'peak_emission_dL_max': max(r['peak_e'] for r in rows),
             'ymin_timeline_every6': [[r['k'], r['ymin'], r['n_blobs']] for r in rows if r['k'] % 6 == 0 and r['px'] > 0]}
R['sparks_emitted_vs_reduced'] = sp
np.save(TMP / 'spark_e_liv.npy', (Lstar(C['ll'][E]) - Lr).astype(np.float16))
# hot-pixel interruptions along livelier emission: hot pixels inside the livelier emission footprint whose emission is ~0
hc = cr(hot, E)
el = Lstar(C['ll'][E]) - Lr; ec = Lstar(C['lc'][E]) - Lr
# footprint of livelier spark glow per frame: dilated (e>6) region
inter = []
for k in range(600):
    fp = ndimage.binary_dilation(el[k] > 6, iterations=2)
    holes = fp & hc & (el[k] < 3)
    inter.append(int(holes.sum()))
R['sparks_hot_identity_holes'] = {'frames_with_hot_hole_in_spark_footprint': int(sum(1 for x in inter if x > 0)),
                                  'max_hot_px_hidden_per_frame': max(inter), 'sum_px_frames': int(sum(inter)),
                                  'frames': [[k, x] for k, x in enumerate(inter) if x > 0][:80]}
# clearance of the livelier emitted spark/glow footprint over 10 s (full frame coords)
Hh, Ww = hot.shape
fpu = np.zeros((Hh, Ww), bool)
x0, y0, x1, y1 = CROPS[E]
fpu[y0:y1, x0:x1] = ((np.abs(Lstar(C['ll'][E]) - Lstar(C['lc'][E])) > 0.5).any(0)) & ~cr(rk, E)
walk = M['route'] | M['lane'] | M['pellets']
dw = ndimage.distance_transform_edt(~walk); da = ndimage.distance_transform_edt(~act)
R['erupt_diff_footprint_clearance'] = {'px': int(fpu.sum()), 'min_dist_walk': float(dw[fpu].min()), 'min_dist_actor_union720': float(da[fpu].min()),
                                       'overlaps_pool_mask_frac': float((fpu & M['pool']).sum() / max(1, fpu.sum()))}
json.dump(R, open(RT / 'vt_pass2a.json', 'w'), indent=0, default=float)
print(json.dumps({k: (v if k != 'sparks_emitted_vs_reduced' else {kk: {a: b for a, b in vv.items() if a != 'ymin_timeline_every6'} for kk, vv in v.items()}) for k, v in R.items() if k != 'sparks_hot_identity_holes'}, default=float, indent=0)[:5000])
print({k: v for k, v in R['sparks_hot_identity_holes'].items() if k != 'frames'})

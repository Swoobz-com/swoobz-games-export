# verotty pass 2b: sparks via same-clock difference, rocks, fE, steam, crop flash. Writes ONLY reviews/technical/.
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
C = {s: dict(np.load(TMP / ('crops-' + s + '.npz'))) for s in ('lc', 'll', 'lr', 'dc', 'dl')}
CROPS = {'erupt': (1100, 330, 1180, 462), 'rc': (258, 626, 360, 716), 'fe': (18, 522, 156, 680), 'steam': (1280, 2, 1370, 156)}
hot = np.load(OUT / 'env-motion-20260929' / 'build-r3' / 'hot-desktop.npy')
still = np.asarray(Image.open(OUT / 'env-light-20260928' / 'img-r3' / 'board-desktop-C.png').convert('RGB'))
uc = np.load(LV / 'masks' / 'current-own-union-10s.npz'); ul = np.load(LV / 'masks' / 'livelier-own-union-10s.npz')
def cr(a, c):
    x0, y0, x1, y1 = CROPS[c]; return a[y0:y1, x0:x1]
R = {}
# ---- sparks by same-clock difference (rock union excluded)
E = 'erupt'; x0, y0 = CROPS[E][:2]
rk = cr(uc['rock'] | ul['rock'], E)
Ll = Lstar(C['ll'][E]); Lc = Lstar(C['lc'][E]); D = Ll - Lc
D[:, rk] = 0
hc = cr(hot, E)
def track(sign, thr=4.0):
    rows = []
    for k in range(600):
        m = sign * D[k] > thr
        lab, n = ndimage.label(m)
        ys, xs = np.nonzero(m)
        rows.append((k, int(n), int(ys.min() + y0) if len(ys) else None, int(xs.min() + x0) if len(xs) else None, int(xs.max() + x0) if len(xs) else None,
                     float((sign * D[k]).max())))
    act_ = [r for r in rows if r[2] is not None]
    ks = [r[0] for r in act_]; runs = []
    for k in ks:
        if runs and k <= runs[-1][1] + 2: runs[-1][1] = k
        else: runs.append([k, k])
    return {'active_frames': len(ks), 'runs_k(gap<=2)': runs, 'top_y_min': min(r[2] for r in act_) if act_ else None,
            'x_span': [min(r[3] for r in act_), max(r[4] for r in act_)] if act_ else None, 'max_blobs': max(r[1] for r in rows),
            'max_dL_vs_other': max(r[5] for r in rows), 'timeline_every4': [[r[0], r[1], r[2]] for r in act_ if r[0] % 4 == 0]}
R['spark_liv_added(liv>cur)'] = track(1.0); R['spark_cur_removed(cur>liv)'] = track(-1.0)
R['spark_peak_L_window_nonrock'] = {'cur': float(np.where(rk[None], 0, Lc).max()), 'liv': float(np.where(rk[None], 0, Ll).max())}
# hot identity holes inside the livelier spark glow footprint (liv>cur by >4, dilated 2): hot px there have D==0 by construction
holes = []
for k in range(600):
    fp = ndimage.binary_dilation(D[k] > 4, iterations=2)
    holes.append(int((fp & hc).sum()))
nz = [(k, h) for k, h in enumerate(holes) if h]
R['spark_footprint_hot_px_kept_identity'] = {'frames': len(nz), 'max_px': max(holes), 'list': nz}
# ---- rocks R-c (own masks) and R-a
rocks = {}
for name, c in (('R-c', 'rc'), ('R-a', 'erupt')):
    mk = np.load(LV / 'masks' / ('rock-' + name + '-livelier.npz')); rx0, ry0, rx1, ry1 = [int(v) for v in mk['roi']]
    cx0, cy0 = CROPS[c][:2]; sl = (slice(ry0 - cy0, ry1 - cy0), slice(rx0 - cx0, rx1 - cx0))
    ll = C['ll'][c][:, sl[0], sl[1]].astype(np.int16); lc = C['lc'][c][:, sl[0], sl[1]].astype(np.int16)
    plate = np.asarray(Image.open(LV / 'masks' / ('rock-' + name + '-livelier-plate.png')).convert('RGB')).astype(np.int16)
    st = still[ry0:ry1, rx0:rx1].astype(np.int16)
    hole = mk['hole']; sw = mk['swept_alpha_gt_0p02']
    d = np.abs(ll - lc).max(-1)
    edge_in = hole & ~ndimage.binary_erosion(hole, iterations=1)
    ring_out = ndimage.binary_dilation(hole, iterations=2) & ~hole
    # rock-layer content at the clip edge: livelier differs from its own plate on the inner edge band
    dp = np.abs(ll - plate[None]).max(-1)
    dstill = np.abs(ll - st[None]).max(-1)
    per = []
    for k in range(600):
        per.append((int((d[k] > 2).sum()), int(((d[k] > 0) & ~hole).sum()), int(((dp[k] > 20) & edge_in).sum()),
                    int(((dstill[k] > 20) & ring_out).sum())))
    per = np.array(per)
    kmax = int(per[:, 0].argmax())
    # contrast step across the hole boundary at the worst frame vs frame 0 (rest), livelier
    rocks[name] = {'hole_px': int(hole.sum()), 'swept_outside_hole_px': int((sw & ~hole).sum()),
                   'liv_vs_cur_changed_outside_hole_px_max': int(per[:, 1].max()),
                   'inner_edge_px_differs_from_plate>20_max': int(per[:, 2].max()), 'inner_edge_px_frame0': int(per[0, 2]),
                   'inner_edge_px_worst_k': int(per[:, 2].argmax()),
                   'outer_ring_px_differs_from_still>20_max_liv': int(per[:, 3].max()), 'outer_ring_frame0': int(per[0, 3]),
                   'frame_max_change': kmax, 'edge_band_px': int(edge_in.sum())}
    # same inherited measure on current for the outer ring band
    dsc = np.abs(lc - st[None]).max(-1)
    rocks[name]['outer_ring_px_differs_from_still>20_max_cur'] = int(max(int(((dsc[k] > 20) & ring_out).sum()) for k in range(600)))
R['rocks'] = rocks
json.dump(R, open(RT / 'vt_pass2b.json', 'w'), indent=0, default=float)
out = {k: v for k, v in R.items()}
for k in ('spark_liv_added(liv>cur)', 'spark_cur_removed(cur>liv)'):
    out[k] = {a: b for a, b in R[k].items() if a != 'timeline_every4'}
out['spark_footprint_hot_px_kept_identity'] = {a: b for a, b in R['spark_footprint_hot_px_kept_identity'].items() if a != 'list'}
print(json.dumps(out, default=float))
print('liv timeline', R['spark_liv_added(liv>cur)']['timeline_every4'][:60])
print('cur timeline', R['spark_cur_removed(cur>liv)']['timeline_every4'][:40])
print('holes', R['spark_footprint_hot_px_kept_identity']['list'][:80])

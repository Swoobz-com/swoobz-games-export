"""measure-light.py <shots dir> -> JSON of the light/steam numbers quoted in BUILD-LOG (L* from sRGB, canvas px, game size)"""
import numpy as np, json, sys, os
from PIL import Image
from lstar import lstar
SP = sys.argv[1] + '/'
man = json.load(open('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/manifest.json'))
def load(n):
    j = json.load(open(SP + n.replace('.png', '.json'))); return lstar(np.asarray(Image.open(SP + n).convert('RGB')).astype(float)), j['view']
def win(L, v, box):
    x0, y0, x1, y1 = [int(round(v['x'] + box[0] * v['s'])), int(round(v['y'] + box[1] * v['s'])), int(round(v['x'] + box[2] * v['s'])), int(round(v['y'] + box[3] * v['s']))]
    return L[y0:y1, x0:x1], (x0, y0, x1, y1)
out = {}
# --- warm halo: dL* (halo on - halo off), whole canvas, and on lane cells (static part may touch lanes)
a, va = load('halo1-desktop-new-t8000.png'); b, vb = load('halo0-desktop-new-t8000.png'); d = a - b
out['halo'] = {'max_dLstar': round(float(d.max()), 2), 'p99.9': round(float(np.percentile(d, 99.9)), 2), 'p99': round(float(np.percentile(d, 99)), 2), 'pixels_over_0_5': int((d > 0.5).sum()), 'cap_on_board': 12.0, 'under_cap': bool(d.max() <= 12.0)}
# --- steam: baked plume (old - patched wall, steam off) vs the new plume over 8 phases, in the plume window with the F-B layer boxes masked out
old, vo = load('old-desktop-old-t8000.png'); off, vf = load('st0-desktop-new-t3000.png')
box = (2273, 40, 2437, 275)
wo, (x0, y0, x1, y1) = win(old, vo, box); wf, _ = win(off, vf, box)
mask = np.ones(wo.shape, bool)
for l in man['layers']:
    if l['group'] != 'F-B': continue
    bx = [l['x'] - 6, l['y'] - 6, l['x'] + l['w'] + 6, l['y'] + l['h'] + 6]
    _, (a0, b0, a1, b1) = win(old, vo, bx)
    mask[max(0, b0 - y0):max(0, b1 - y0), max(0, a0 - x0):max(0, a1 - x0)] = False
db = (wo - wf)[mask]
res = []
for t in [3000, 4500, 6000, 7500, 9000, 10500, 12000, 13500]:
    n, vn = load('st1-desktop-new-t%d.png' % t); wn, _ = win(n, vn, box); dn = (wn - wf)[mask]
    res.append((float(dn.mean()), float((np.abs(dn) > 1.5).mean()), float(np.percentile(dn, 95))))
r = np.array(res)
out['steam'] = {'window_plate_px': list(box), 'pixels': int(mask.sum()),
                'baked_plume': {'mean_dLstar': round(float(db.mean()), 2), 'coverage_abs_dL_gt_1_5': round(float((np.abs(db) > 1.5).mean()), 3), 'p95_dLstar': round(float(np.percentile(db, 95)), 1)},
                'new_plume_over_8_phases': {'mean_dLstar': round(float(r[:, 0].mean()), 2), 'min_mean_dLstar': round(float(r[:, 0].min()), 2), 'coverage': round(float(r[:, 1].mean()), 3), 'min_coverage': round(float(r[:, 1].min()), 3), 'p95_dLstar': round(float(r[:, 2].mean()), 1)},
                'new_at_least_baked_on_mean_and_coverage': bool(r[:, 0].min() >= db.mean() and r[:, 1].min() >= (np.abs(db) > 1.5).mean())}
# --- flash: dL* of the event warmth after the pop, tau 380 ms
fl = {}
for t in [3925, 4100, 4300, 4700]:
    a, va = load('fl1-desktop-new-t%d.png' % t); b, vb = load('fl0-desktop-new-t%d.png' % t); d = a - b
    sub, _ = win(d, va, (1930, 640, 2200, 840))
    fl[str(t)] = {'max_dLstar': round(float(sub.max()), 2), 'mean_over_pixels_gt_0_3': round(float(sub[sub > 0.3].mean()), 2) if (sub > 0.3).any() else 0.0, 'pixels_gt_0_3': int((sub > 0.3).sum())}
out['flash_event_warmth'] = {'burst_at_ms': 3922, 'by_time_after_burst': fl, 'tau_ms_design': 380}
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'light-measure.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))

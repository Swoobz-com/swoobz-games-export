"""gateotty delta - shadow plate TOP edge raggedness at visible iso-levels (0.25/0.5 x alpha max), plus hit quad verts identity."""
import json, os
import numpy as np, cv2
from PIL import Image
from rast3 import *
res = {}
for g in ('bl', 'br'):
    a = np.asarray(Image.open(os.path.join(RIG, 'images', f'shadow_{g}.png')).convert('RGBA')).astype(np.float32)[..., 3] / 255
    r = {}
    for lv in (0.25, 0.5):
        cs, _ = cv2.findContours((a > lv * a.max()).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=len)[:, 0, :].astype(np.float32); k = 8; cy = np.nonzero(a > lv * a.max())[0].mean()
        idx = np.arange(-3 * k, 3 * k + 1); w = np.exp(-idx ** 2 / (2 * k * k)); w /= w.sum()
        sm = np.stack([np.convolve(np.concatenate([c[-3 * k:, i], c[:, i], c[:3 * k, i]]), w, 'valid') for i in (0, 1)], -1)
        dev = np.linalg.norm(c - sm, axis=1); top = c[:, 1] < cy
        gy, gx = np.gradient(a); gr = np.hypot(gx, gy)[c[:, 1].astype(int), c[:, 0].astype(int)]
        r[f'iso{lv}'] = {'top_rms': round(float(np.sqrt((dev[top] ** 2).mean())), 2), 'top_max': round(float(dev[top].max()), 2), 'top_alpha_grad_p95': round(float(np.percentile(gr[top], 95)), 3)}
    res[g] = r
hq = {}
for n in ('hit24', 'hit120', 'splash120'):
    A = json.load(open(os.path.join(os.environ['DELTA'], 'new', 'quads', n + '.json'))); B = json.load(open(os.path.join(os.environ['DELTA'], 'prev', 'quads', n + '.json')))
    hq[n] = all(qa['verts'] == qb['verts'] and qa['alpha'] == qb['alpha'] and qa['name'] == qb['name'] for fa, fb in zip(A, B) for qa, qb in zip(fa['quads'], fb['quads'])) and len(A) == len(B)
res['impact_quads_verts_alpha_identical_new_vs_prev'] = hq
print(json.dumps(res)); json.dump(res, open(os.path.join(HERE, 'numbers_shadow_iso.json'), 'w'), indent=1)

# B2 run 2, gate 4.1: last pre-ready (HEAD) frame vs the first env frame (loadstart FULL-PRE / FULL-E0). Changed px (any channel) outside the declared zone boxes
# (canvas px = view.x + plate * scale, rounded outward by 1 px for the box edge's anti-aliased column). python firstframe.py <prefix> <loadstart.json> <out.json>
import json, sys, numpy as np
from PIL import Image
pre, js, outp = sys.argv[1], sys.argv[2], sys.argv[3]
J = json.load(open(js)); out = {}
for vp in ['desktop', 'phone']:
    V = J['viewports'][vp]['view']; a = np.asarray(Image.open(f'{pre}-{vp}-FULL-PRE.png').convert('RGBA')).astype(int); b = np.asarray(Image.open(f'{pre}-{vp}-FULL-E0.png').convert('RGBA')).astype(int)
    d = np.abs(a - b).max(axis=2); H, W = d.shape; ch = d > 0
    def rect(box):
        x0 = int(np.floor(V['x'] + box[0] * V['s'])) - 1; y0 = int(np.floor(V['y'] + box[1] * V['s'])) - 1; x1 = int(np.ceil(V['x'] + box[2] * V['s'])) + 1; y1 = int(np.ceil(V['y'] + box[3] * V['s'])) + 1
        x0 = min(max(0, x0), W); y0 = min(max(0, y0), H); return [x0, y0, max(x0, min(W, x1)), max(y0, min(H, y1))]
    R = {z['id']: rect(z['box']) for z in V['zones']}
    inside = np.zeros_like(ch)
    per = {}
    for zid, r in R.items():
        m = np.zeros_like(ch); m[r[1]:r[3], r[0]:r[2]] = True; inside |= m; per[zid] = {'rectCanvasPx': r, 'changedInside': int((ch & m).sum()), 'over2Inside': int(((d > 2) & m).sum())}
    outside = ch & ~inside; ys, xs = np.nonzero(outside)
    out[vp] = {'zones': per, 'changedTotal': int(ch.sum()), 'changedOutsideAllBoxes': int(outside.sum()), 'maxOutside': int(d[outside].max()) if outside.any() else 0,
               'bboxOutside': [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if outside.any() else None, 'canvas': [W, H], 'view': V}
    # per-zone attribution: changed px in zone2's rect that are NOT in zone1's rect, and vice versa
    print(vp, json.dumps({k: v for k, v in out[vp].items() if k != 'view'}))
json.dump(out, open(outp, 'w'), indent=1)

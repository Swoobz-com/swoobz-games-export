# B2 run 2, gate 4.1 per zone. B = both zones, N = zone-2 manifest 404 (same viewport, same HEAD pre-frame). For each viewport:
#  zone1 swap  = E0(N) vs PRE(N): changed px outside zone 1's declared box
#  zone2 swap  = E0(B) vs E0(N): changed px outside zone 2's declared box (zone 2's own first frame)
#  both        = E0(B) vs PRE(B): changed px outside the union of the boxes
# python firstframe2.py <Bprefix> <Bjson> <Nprefix> <Njson> <out.json> [vps]
import json, sys, numpy as np
from PIL import Image
bp, bj, np_, nj, outp = sys.argv[1:6]; vps = (sys.argv[6] if len(sys.argv) > 6 else 'desktop,phone').split(',')
BJ, NJ = json.load(open(bj)), json.load(open(nj)); out = {}
ld = lambda p: np.asarray(Image.open(p).convert('RGBA')).astype(int)
for vp in vps:
    V = BJ['viewports'][vp]['view']; VN = NJ['viewports'][vp]['view']
    pb, eb, pn, en = ld(f'{bp}-{vp}-FULL-PRE.png'), ld(f'{bp}-{vp}-FULL-E0.png'), ld(f'{np_}-{vp}-FULL-PRE.png'), ld(f'{np_}-{vp}-FULL-E0.png')
    H, W = eb.shape[:2]
    def rect(box):
        x0 = int(np.floor(V['x'] + box[0] * V['s'])) - 1; y0 = int(np.floor(V['y'] + box[1] * V['s'])) - 1; x1 = int(np.ceil(V['x'] + box[2] * V['s'])) + 1; y1 = int(np.ceil(V['y'] + box[3] * V['s'])) + 1
        x0 = min(max(0, x0), W); y0 = min(max(0, y0), H); return [x0, y0, max(x0, min(W, x1)), max(y0, min(H, y1))]
    boxes = {z['id']: z['box'] for z in V['zones']}; R = {k: rect(b) for k, b in boxes.items()}
    def m(r): a = np.zeros((H, W), bool); a[r[1]:r[3], r[0]:r[2]] = True; return a
    def stat(a, b, keep):
        d = np.abs(a - b).max(axis=2); ch = (d > 0) & ~keep; ys, xs = np.nonzero(ch)
        return {'changedOutside': int(ch.sum()), 'over2Outside': int(((d > 2) & ~keep).sum()), 'maxOutside': int(d[ch].max()) if ch.any() else 0, 'bbox': [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if ch.any() else None, 'changedTotal': int((d > 0).sum())}
    out[vp] = {'viewB': [V['x'], V['y'], V['s']], 'viewN': [VN['x'], VN['y'], VN['s']], 'rects': R, 'preB_vs_preN': stat(pb, pn, np.zeros((H, W), bool)),
               'zone1swap_outsideZ1box': stat(en, pn, m(R['zone1'])), 'zone2firstFrame_outsideZ2box': stat(eb, en, m(R['zone2'])), 'both_outsideUnion': stat(eb, pb, m(R['zone1']) | m(R['zone2']))}
    print(vp, json.dumps(out[vp]))
json.dump(out, open(outp, 'w'), indent=1)


import json, sys
import numpy as np
from PIL import Image
import scipy.ndimage as nd

out = sys.argv[1]; reg = json.load(open(sys.argv[2]))
A = Image.open(out + 'V2-pixel7-bet-entry.png').convert('RGB')
B = Image.open(out + 'V2-pixel7-playing.png').convert('RGB')
if A.size != B.size:
    print(json.dumps({'error': 'size mismatch', 'a': A.size, 'b': B.size})); sys.exit(1)
a = np.asarray(A).astype(int); b = np.asarray(B).astype(int)
d = np.abs(a - b).max(axis=2)
mask = d > 12
mask = nd.binary_closing(mask, np.ones((5, 5)))
lab, n = nd.label(mask, structure=np.ones((3, 3)))
dsf = reg['dsf']
boxes = []
for i in range(1, n + 1):
    ys, xs = np.where(lab == i)
    if len(xs) < 60: continue
    boxes.append({'device_px': [int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1],
                  'css_px': [round(xs.min()/dsf, 1), round(ys.min()/dsf, 1),
                             round((xs.max()+1)/dsf, 1), round((ys.max()+1)/dsf, 1)],
                  'changed_px': int(len(xs))})
boxes.sort(key=lambda z: -z['changed_px'])

# SKELETON MOTION: for each frozen element, brute-force the offset in [-6..6]
# that best aligns its gradient map between the two states. (0,0) == it did not move.
def shift_score(reg_box, pad=8):
    x0, y0, x1, y1 = [int(round(v * dsf)) for v in reg_box]
    x0 = max(0, x0 - pad); y0 = max(0, y0 - pad)
    x1 = min(a.shape[1], x1 + pad); y1 = min(a.shape[0], y1 + pad)
    ga = nd.gaussian_gradient_magnitude(a[y0:y1, x0:x1].mean(2), 1.5)
    gb = nd.gaussian_gradient_magnitude(b[y0:y1, x0:x1].mean(2), 1.5)
    best, bxy = None, None
    for dy in range(-6, 7):
        for dx in range(-6, 7):
            sa = ga[6:-6, 6:-6]
            sb = gb[6+dy:gb.shape[0]-6+dy, 6+dx:gb.shape[1]-6+dx]
            if sa.shape != sb.shape: continue
            s = float(np.abs(sa - sb).mean())
            if best is None or s < best: best, bxy = s, (dx, dy)
    return {'best_offset_px': list(bxy), 'residual': round(best, 3)}

sk = {}
for name in ('header', 'panel', 'pad', 'wordmark'):
    if reg.get(name): sk[name] = shift_score(reg[name])

# the picture: bet-entry dimmed, changed pixels in ember, boxes outlined
vis = (np.asarray(A).astype(float) * 0.38).astype(np.uint8).copy()
vis[mask] = np.array([255, 209, 102], dtype=np.uint8)
for bx in boxes:
    x0, y0, x1, y1 = bx['device_px']
    for t in range(2):
        vis[max(0, y0-t):y0-t+1, x0:x1] = [255, 93, 93]
        vis[y1+t:y1+t+1, x0:x1] = [255, 93, 93]
        vis[y0:y1, max(0, x0-t):x0-t+1] = [255, 93, 93]
        vis[y0:y1, x1+t:x1+t+1] = [255, 93, 93]
Image.fromarray(vis).save(out + 'DIFF-pixel7.png')

print(json.dumps({'size': list(A.size), 'dsf': dsf, 'changed_px_total': int(mask.sum()),
                  'changed_pct': round(100.0 * mask.sum() / mask.size, 3),
                  'regions': boxes, 'skeleton': sk}, indent=1))

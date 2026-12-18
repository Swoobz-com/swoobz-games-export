"""gateotty v2 - barrel plate silhouette raggedness (largest alpha>0.5 component): contour deviation from a sigma-6 px smoothed contour; bl vs br."""
import json, os
import numpy as np, cv2
from PIL import Image
from rast2 import *
res = {}
for g in ('bl', 'br'):
    b = np.asarray(Image.open(os.path.join(RIG, 'images', f'barrel_{g}.png')).convert('RGBA')).astype(np.float32) / 255
    n, l, st, _ = cv2.connectedComponentsWithStats((b[..., 3] > 0.5).astype(np.uint8), 8); big = 1 + int(np.argmax(st[1:, 4]))
    cs, _ = cv2.findContours((l == big).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE); c = max(cs, key=len)[:, 0, :].astype(np.float32)
    k = 6; idx = np.arange(-3 * k, 3 * k + 1); w = np.exp(-idx ** 2 / (2 * k * k)); w /= w.sum()
    sm = np.stack([np.convolve(np.concatenate([c[-3 * k:, i], c[:, i], c[:3 * k, i]]), w, 'valid') for i in (0, 1)], -1)
    dev = np.linalg.norm(c - sm, axis=1)
    res[g] = {'contour_px': len(c), 'dev_rms': round(float(np.sqrt((dev ** 2).mean())), 2), 'dev_p99': round(float(np.percentile(dev, 99)), 2), 'px_dev_gt_2': int((dev > 2).sum())}
print(json.dumps(res)); json.dump(res, open(os.path.join(HERE, 'numbers_barrel_edge.json'), 'w'), indent=1)

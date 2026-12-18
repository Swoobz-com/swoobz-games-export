"""Body-only range over time for the five cobbles, from tools/region.cjs heat output. usage: python bodyrange.py <prefix> <outjson>"""
import json, sys, math, numpy as np
from PIL import Image
pre, outp = sys.argv[1], sys.argv[2]
R = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/'
rem = json.load(open(R + 'manifest.removed-fixed-stones.json'))['layers']
res = json.load(open(pre + '.json')); sc = res['scale']; vx = 116.0; vy = 0.0
out = {'method': 'verotty vregion range-over-time (compositor screenshots, 201 samples, 30 s), counted over cobble BODY pixels only (layer alpha >= 128)', 'opt': res['opt']}
for l in rem:
    if l['id'] not in res['rects']: continue
    a = np.asarray(Image.open(R + l['file']).convert('RGBA'))[:, :, 3]
    w, h = res['rects'][l['id']]['size']
    heat = np.frombuffer(open(f"{pre}-{l['id']}-heat.raw", 'rb').read(), dtype=np.uint8).reshape(h, w)
    cx = math.floor(vx + l['x'] * sc); cy = math.floor(vy + l['y'] * sc); body = np.zeros((h, w), bool)
    for j in range(h):
        for i in range(w):
            ix = int((cx + i + 0.5 - vx) / sc - l['x']); iy = int((cy + j + 0.5 - vy) / sc - l['y'])
            if 0 <= ix < a.shape[1] and 0 <= iy < a.shape[0] and a[iy, ix] >= 128: body[j, i] = True
    r = heat[body].astype(float) / 20.0
    out[l['id']] = {'bodyPx': int(body.sum()), 'over1': int((r > 1).sum()), 'over3': int((r > 3).sum()), 'max': round(float(r.max()), 2)}
json.dump(out, open(outp, 'w'), indent=1); print(json.dumps(out))

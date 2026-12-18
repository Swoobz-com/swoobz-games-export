"""bandprofile.py: flow weight (with flowExclude / without) vs distance to the nearest cobble body pixel. Reads ../band-profile-raw.json, writes ../band-profile.json."""
import json, os, numpy as np
from PIL import Image
from scipy import ndimage
here = os.path.dirname(os.path.abspath(__file__))
R = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/'
raw = json.load(open(os.path.join(here, '..', 'band-profile-raw.json')))
x0, y0, w, h = raw['x0'], raw['y0'], raw['w'], raw['h']
a = np.array(raw['with'], float).reshape(h, w); b = np.array(raw['without'], float).reshape(h, w)
body = np.zeros((h, w), bool)
for l in json.load(open(R + 'manifest.removed-fixed-stones.json'))['layers']:
    if l['id'] not in ('S08', 'S10', 'S11', 'S12', 'S14'): continue
    al = np.asarray(Image.open(R + l['file']).convert('RGBA'))[:, :, 3]
    for yy in range(al.shape[0]):
        for xx in range(al.shape[1]):
            if al[yy, xx] >= 128:
                X, Y = l['x'] + xx - x0, l['y'] + yy - y0
                if 0 <= X < w and 0 <= Y < h: body[Y, X] = True
dist = ndimage.distance_transform_edt(~body)
out = {'what': 'mean flow weight with flowExclude divided by the weight without it, by distance (plate px) to the nearest cobble body pixel; only pixels where the flow exists without the exclude (mask >= 40)', 'rows': []}
for d0 in range(0, 32, 2):
    m = (dist >= d0) & (dist < d0 + 2) & (b >= 40)
    if m.sum() < 20: out['rows'].append({'dist_px': '%d-%d' % (d0, d0 + 2), 'pixels': int(m.sum())}); continue
    out['rows'].append({'dist_px': '%d-%d' % (d0, d0 + 2), 'pixels': int(m.sum()), 'flowWeight_ratio': round(float(a[m].sum() / b[m].sum()), 3)})
lava_total = ((b >= 40) & (dist > 0)).sum(); band = ((b >= 40) & (dist > 0) & (a < 0.5 * b)).sum(); full = ((b >= 40) & (dist > 0) & (a < 0.05 * b)).sum()
out['lavaPixelsInTheWindow'] = int(lava_total); out['pixelsWithLessThanHalfTheFlow'] = int(band); out['pixelsWithLessThan5pctOfTheFlow'] = int(full)
out['share_lessThanHalf'] = round(float(band / max(1, lava_total)), 3); out['share_lessThan5pct'] = round(float(full / max(1, lava_total)), 3)
json.dump(out, open(os.path.join(here, '..', 'band-profile.json'), 'w'), indent=1); print(json.dumps(out, indent=1))

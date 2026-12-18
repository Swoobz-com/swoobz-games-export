# t13r2: compare two full-frame PNGs per ROI rect (rects from a loadstart json). usage: python cmpfull.py <json> <vp> <a.png> <b.png> -> prints per ROI n>2, max, mean
import sys, json
from PIL import Image, ImageChops
j = json.load(open(sys.argv[1])); vp = sys.argv[2]; rects = j['viewports'][vp]['rects']
a = Image.open(sys.argv[3]).convert('RGB'); b = Image.open(sys.argv[4]).convert('RGB')
d = ImageChops.difference(a, b); out = {}
import numpy as np
D = np.asarray(d).max(axis=2)
for k, r in list(rects.items()) + [('all', {'x': 0, 'y': 0, 'w': a.width, 'h': a.height})]:
    s = D[r['y']:r['y'] + r['h'], r['x']:r['x'] + r['w']]
    out[k] = {'px': int(s.size), 'n2': int((s > 2).sum()), 'max': int(s.max()) if s.size else 0, 'mean': round(float(s.mean()), 4) if s.size else 0}
print(json.dumps(out))

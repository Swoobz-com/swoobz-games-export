"""gateotty delta - capsule validity against the rig's own rest barrel silhouette (alpha > 0.5) placed on d14 (backdrop px == d14.jpg px),
plus d14.jpg vs desktop-d14.png identity in the capsule region."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
from rast3 import *
CON = np.asarray(Image.open(os.path.join(KENO, 'art', 'directions', 'd14.jpg')).convert('RGB')).astype(np.float32) / 255
D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
CAPS = {'bl': ((190, 1205), (400, 1105)), 'br': ((2575, 1215), (2350, 1110))}
bc = json.load(open(os.path.join(HERE, 'numbers_barrel_caps.json')))
res = {}
for g, (p0, p1) in CAPS.items():
    r = quads(f'rest_{g}')[0]
    bar = raster(r['quads'], (1, -1, 0, 0), 2752, 1536, only=lambda s: s == 'barrel')[..., 3] > 0.5
    dist_in = cv2.distanceTransform(bar.astype(np.uint8), cv2.DIST_L2, 5)
    row = {'d14jpg_vs_png_mean_abs_255_in_capsule': None}
    for rr in (32, 28, 24, 20, 16):
        m = np.zeros(bar.shape, np.uint8); cv2.line(m, p0, p1, 1, 2 * rr); m = m > 0
        if rr == 32: row['d14jpg_vs_png_mean_abs_255_in_capsule'] = round(float(np.abs(CON[m] - D14[m]).mean() * 255), 2)
        row[f'r{rr}'] = {'share_outside_barrel': round(float((~bar[m]).mean()), 3), 'share_within_4px_of_edge_or_out': round(float((dist_in[m] < 4).mean()), 3),
                         'min_dist_px': round(float(dist_in[m].min()), 1)}
    res[g] = row
json.dump(res, open(os.path.join(HERE, 'numbers_caps_valid.json'), 'w'), indent=1); print(json.dumps(res, indent=1))

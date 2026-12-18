"""plateotty v4c: paint the light rim onto the hidden underside edge of front/stub-L.png. RGB only; the alpha channel is copied verbatim.
Domain  = texels with alpha > 0 that are (a) within the rim depth of the alpha outline, (b) near the located cut-edge texels
          (gateotty's 29, data/locate_before.json), and (c) SAFE: no rest/idle composite sample (contribution > 0, any of the 28 rest+idle
          front poses) has its bilinear 2x2 footprint on them -> 3x3 max filter of the rest/idle contribution map == 0.
Weight  = g * s(depth) * w(dist to the cut-edge texels);  s = 1.0 / 0.55 / 0.2 for depth 1 / 2 / 3 (depth = EDT inside alpha >= 100;
          the half-alpha bottom row counts as depth 1), w = clip((5 - dist) / 3, 0, 1) so the rim tapers out at both ends.
Colour  = orig + weight * (RIM - orig), RIM = the plate's OWN light rim: median RGB of its outline texels (depth <= 1) with luma >= 165.
usage: python paint_rim.py <src png> <seen .npy> <locate json> <g> <out png> [<log json>]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, seenf, locf, g, outp = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), sys.argv[5]
im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float64); a = im[..., 3]
L = 0.299 * im[..., 0] + 0.587 * im[..., 1] + 0.114 * im[..., 2]
seen = np.load(seenf); assert seen.shape == a.shape
safe = ndi.maximum_filter(seen, size=3, mode='constant', cval=0.0) == 0
depth = ndi.distance_transform_edt(a >= 100)
run = np.zeros(a.shape, bool)
for x, y in json.loads(Path(locf).read_text())['texel_union']: run[y, x] = True
dist = ndi.distance_transform_edt(~run)
rimsel = (ndi.distance_transform_edt(a >= 128) <= 1) & (a >= 128) & (L >= 165)
RIM = np.median(im[rimsel][:, :3], 0)
s = np.select([depth <= 1, depth <= 2, depth <= 3], [1.0, 0.55, 0.2], 0.0)
w = np.clip((5 - dist) / 3, 0, 1)
wt = np.clip(g * s * w, 0, 1) * ((a > 0) & safe)
out = im.copy()
out[..., :3] = im[..., :3] + wt[..., None] * (RIM[None, None, :] - im[..., :3])
out = np.clip(np.round(out), 0, 255).astype(np.uint8); out[..., 3] = im[..., 3].astype(np.uint8)
Image.fromarray(out, 'RGBA').save(outp)
chg = np.any(out[..., :3] != im[..., :3].astype(np.uint8), -1)
log = {'g': g, 'RIM_rgb': [round(float(v), 1) for v in RIM], 'rim_source_texels': int(rimsel.sum()), 'weighted_texels': int((wt > 0).sum()),
       'rgb_changed_texels': int(chg.sum()), 'changed_but_unsafe': int((chg & ~safe).sum()),
       'run_texels_covered': int((run & (wt > 0)).sum()), 'run_texels': int(run.sum()),
       'changed_bbox_xyxy': [int(v) for v in (np.nonzero(chg)[1].min(), np.nonzero(chg)[0].min(), np.nonzero(chg)[1].max(), np.nonzero(chg)[0].max())] if chg.any() else None}
if len(sys.argv) > 6: Path(sys.argv[6]).write_text(json.dumps(log, indent=1))
print(json.dumps(log))

"""debug view: R2 face vs candidate face in the plate frame (hood-notip + visor clipped by the polygon), 3x nearest.
usage: python view_face.py <cand_dir> <out.png>"""
import sys
from p4lib import *
from p3_face import POLY, poly_mask, VIS_O


def face(hood, vis, Q):
    H, W = 300, 200
    c = np.zeros((H, W, 4), np.float32); c[3:3 + hood.shape[0], 32:] = hood[:, :W - 32]
    v = np.zeros((H, W, 4), np.float32); v[VIS_O[1]:VIS_O[1] + vis.shape[0], VIS_O[0]:VIS_O[0] + vis.shape[1]] = vis
    v[..., 3] *= poly_mask(Q, H, W, 0, 0)
    a = v[..., 3:] / 255; b = c[..., 3:] / 255; oa = a + b * (1 - a)
    rgb = (v[..., :3] * a + c[..., :3] * b * (1 - a)) / np.maximum(oa, 1e-6)
    return rgb * oa + 70 * (1 - oa)


d = sys.argv[1]; meta = json.load(open(os.path.join(d, '_p3_meta.json')))
r2 = face(load(os.path.join(V3, 'thief', 'side', 'hood-notip.png')), load(os.path.join(V2, 'thief', 'C-sunlit-form', 'right', 'visor.png')), POLY)
nw = face(load(os.path.join(d, 'hood-notip.png')), load(os.path.join(d, 'visor.png')), meta['clip_polygon_plate_px'])
im = np.concatenate([r2[40:270, 20:150], nw[40:270, 20:150]], 1)
Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)).resize((im.shape[1] * 3, im.shape[0] * 3), Image.NEAREST).save(sys.argv[2])

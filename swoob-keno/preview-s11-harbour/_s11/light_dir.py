"""S11 · screen-space light direction of lit objects: angle of (bright-10 % centroid - object centroid), image axes (x right, y down),
0 deg = light from the right, 90 = from below, 180 = from the left, 225 = from the upper-left. Also warm tops R-B and shade teal.
Usage: python _s11/light_dir.py  (hard-wired object list)"""
import numpy as np, cv2, math, json
from PIL import Image
def ang(img, mask):
    L = img @ np.array([.299, .587, .114]); ys, xs = np.nonzero(mask); v = L[ys, xs]; t = np.percentile(v, 90)
    b = v >= t; dx = xs[b].mean() - xs.mean(); dy = ys[b].mean() - ys.mean()
    return round(math.degrees(math.atan2(dy, dx)) % 360, 1), round(float(np.hypot(dx, dy)) / max(1, np.sqrt(mask.sum())), 3)
out = {}
P = np.array(Image.open('preview-s11-harbour/art/s11/backdrop/desktop-s11.png').convert('RGB')).astype(np.float32)
# plate objects: flood-select by colour inside hand boxes (rocks/barrel are compact blobs on sand)
for nm, (x0, y0, x1, y1), sel in [('rock_1 (plate)', (1553, 332, 1600, 368), 'rock'), ('rock_2 (plate)', (1596, 336, 1626, 354), 'rock'),
                                  ('big rock (plate)', (1640, 240, 1720, 300), 'rock'), ('barrel (plate)', (1462, 208, 1508, 268), 'barrel'),
                                  ('rock_small (plate)', (1382, 250, 1410, 268), 'rock')]:
    s = P[y0:y1, x0:x1]; hsv = cv2.cvtColor(s.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); h = hsv[..., 0] * 360 / 256
    m = ((h > 230) | (h < 20)) & (hsv[..., 1] < 140) if sel == 'rock' else ((h < 45) & (hsv[..., 1] > 90))
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
    out[nm] = ang(s, m)
for nm, p in [('raft_b_idle (M3g)', 'art/s8/crop/raft_b_idle.png'), ('boat_hull (M3g)', 'art/s8/crop/boat_hull.png'), ('chest_closed (M3g)', 'art/s8/crop/chest_closed.png')]:
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32); out[nm] = ang(a[..., :3], a[..., 3] > 200)
print(json.dumps(out, indent=0))

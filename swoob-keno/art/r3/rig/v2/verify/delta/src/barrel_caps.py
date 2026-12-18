"""gateotty delta - barrel vs d14 barrel per RULING-GUNS 'Fire gate v2' text: d14 sample = plateotty capsules (D14_CAPS, r 32, d14.jpg px),
per gun, never pooled; candidate = barrel plate alpha > 250, eroded by 25 % of the barrel diameter, minus first 12 % of L (cascabel) and
last 8 % (muzzle face); metric = dE00 of mean Lab <= 8. Validity: capsule px vs a colour-class silhouette of the painted barrel
(bronze: H<=40 or >=330, 0.08<=S<=0.62, V<=0.80, not blue/flame); report the share of capsule px outside the class and the min
distance from the capsule rim to a non-bronze px, then a shrunk capsule (largest r whose rim stays >= 4 px inside the class)."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
from rast3 import *
CON = np.asarray(Image.open(os.path.join(KENO, 'art', 'directions', 'd14.jpg')).convert('RGB')).astype(np.float32) / 255
hsv = cv2.cvtColor((CON * 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
H, S, V = hsv[..., 0] * 360 / 256, hsv[..., 1] / 255, hsv[..., 2] / 255
bronze = ((H <= 40) | (H >= 330)) & (S >= 0.08) & (S <= 0.62) & (V <= 0.80)
bronze = cv2.morphologyEx(bronze.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)
CAPS = {'bl': ((190, 1205), (400, 1105)), 'br': ((2575, 1215), (2350, 1110))}
labm = lambda px: rgb2lab(px.reshape(-1, 1, 3)).reshape(-1, 3).mean(0)
def cap(p0, p1, r):
    m = np.zeros(CON.shape[:2], np.uint8); cv2.line(m, p0, p1, 1, 2 * r); return m > 0
res = {}
for g, (p0, p1) in CAPS.items():
    b = np.asarray(Image.open(os.path.join(RIG, 'images', f'barrel_{g}.png')).convert('RGBA')).astype(np.float32)
    m = b[..., 3] > 250
    n, lab_, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), 8); m = lab_ == 1 + int(np.argmax(st[1:, 4]))
    ys, xs = np.nonzero(m); P = np.stack([xs, ys], 1).astype(np.float64); c = P.mean(0)
    w, v = np.linalg.eigh(np.cov((P - c).T)); ax = v[:, -1]
    mouth_dir = np.array(p1, float) - np.array(p0, float); mouth_dir /= np.linalg.norm(mouth_dir)
    if ax @ mouth_dir < 0: ax = -ax
    t = (P - c) @ ax; nn = (P - c) @ np.array([-ax[1], ax[0]])
    t0, t1 = t.min(), t.max(); Lax = t1 - t0
    mid = (t > t0 + 0.25 * Lax) & (t < t1 - 0.25 * Lax)
    bins = np.round(t[mid]).astype(int); widths = [np.ptp(nn[mid][bins == k]) + 1 for k in np.unique(bins)]
    Dm = float(np.median(widths))
    er = cv2.erode(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * int(round(0.25 * Dm)) + 1,) * 2)) > 0
    T = np.full(m.shape, np.nan); T[ys, xs] = t
    cand = er & (T >= t0 + 0.12 * Lax) & (T <= t1 - 0.08 * Lax)
    B = labm(b[..., :3][cand] / 255)
    row = {'plate_axis_len_px': round(Lax, 1), 'diameter_px_median_mid50': round(Dm, 1), 'candidate_px': int(cand.sum())}
    for r in (32,):
        cm = cap(p0, p1, r); R_ = labm(CON[cm])
        row['plateotty_cap_r32_dE00'] = round(float(deltaE_ciede2000(B[None], R_[None])[0]), 2)
        dist_out = cv2.distanceTransform(bronze.astype(np.uint8), cv2.DIST_L2, 5)  # distance to nearest non-bronze px
        row['cap_r32_px'] = int(cm.sum()); row['cap_r32_share_non_bronze'] = round(float((~bronze[cm]).mean()), 3)
        rim = cm & ~cv2.erode(cm.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
        row['cap_r32_rim_px_within_4px_of_non_bronze_share'] = round(float((dist_out[rim] < 4).mean()), 3)
        row['VALID_by_ruling(>=4 px from silhouette)'] = bool((dist_out[cm] >= 4).all())
    for r in range(32, 4, -2):
        cm = cap(p0, p1, r)
        if (cv2.distanceTransform(bronze.astype(np.uint8), cv2.DIST_L2, 5)[cm] >= 4).mean() >= 0.995:
            R_ = labm(CON[cm]); row['largest_valid_r(99.5% of px >=4 px inside)'] = r
            row['dE00_at_largest_valid_r'] = round(float(deltaE_ciede2000(B[None], R_[None])[0]), 2); break
    for r in (24, 16, 12):
        R_ = labm(CON[cap(p0, p1, r)]); row[f'dE00_same_axis_r{r}'] = round(float(deltaE_ciede2000(B[None], R_[None])[0]), 2)
        row[f'share_non_bronze_r{r}'] = round(float((~bronze[cap(p0, p1, r)]).mean()), 3)
    res[g] = row
    v = CON.copy(); v[~bronze] *= 0.35; e = cv2.morphologyEx(cap(p0, p1, 32).astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0; v[e] = [0, 1, 1]
    x0 = min(p0[0], p1[0]) - 60; y0 = min(p0[1], p1[1]) - 60
    save(os.path.join(HERE, f'look_caps_bronze_{g}.png'), np.kron(v[y0:y0 + 230, x0:x0 + 340], np.ones((2, 2, 1))))
json.dump(res, open(os.path.join(HERE, 'numbers_barrel_caps.json'), 'w'), indent=1); print(json.dumps(res, indent=1))

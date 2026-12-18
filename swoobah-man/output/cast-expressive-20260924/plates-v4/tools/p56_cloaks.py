"""plates-v4 P5 + P6 (spec v4 §1.6 / §5), $0, alpha only (RGB unchanged).
P5 side/cloak-R (rig S_cloak-R = far cloak; source = the R2 rig image = plates-v2 C right/cloak-L.png, canvas 321 x 306 at plate (14, 192)):
   (a) the plate held 3 detached alpha components besides the cloak: a 1 x 68 px column at x 20, y 92-159 (THE E1 front-edge
       filament: a marker-texture probe maps every R2 front-edge island to it), a 1 x 7 column at x 300, y 0-6 (the top-back islands
       of the start / walk wf1-4 frames) and a single px at (20, 82). Deleted (plate rule: one component at alpha >= 16).
   (b) front-edge ERODE by 11 plate px (1.0 game px) in the chest band rest y 22.1 -> 16.1 game px (local rows 68.4 -> 134.6), full depth
       inside the band, linear taper to 0 over 11 plate px (1 game px) outside each end: a_new(x) = min(a(x), a(x - d(y))), a left-facing
       (front) edge shift only; the back edge and every other row are untouched.
P6 side/cloak-L (rig S_cloak-L = near cloak; source = plates-v3 side/cloak-L.png, canvas 343 x 317): the stop-f4 speck is a separate
   1 x 7 column at x 311, y 0-6 (marker probe: every S_cloak-L island of stop f0-f4 and walk L wf7-13 maps to it). Deleted.
usage: python p56_cloaks.py"""
from p4lib import *

GY0, GY1 = 22.1, 16.1           # game px, rest band
ERODE = 11.0                    # plate px
TAPER = 11.0                    # plate px
OY_R = 192                      # cloak-R plate top row in the right-view plate frame


def local_row(game_y):
    return 504.0 - game_y * GPX - OY_R


def erode_front(a):
    H, W = a.shape
    r0, r1 = local_row(GY0), local_row(GY1)
    out = a.copy(); prof = []
    for y in range(H):
        yc = y + 0.5
        if r0 <= yc <= r1: d = ERODE
        elif r0 - TAPER < yc < r0: d = ERODE * (yc - (r0 - TAPER)) / TAPER
        elif r1 < yc < r1 + TAPER: d = ERODE * ((r1 + TAPER) - yc) / TAPER
        else: continue
        xs = np.arange(W, dtype=np.float32)
        shifted = np.interp(xs - d, xs, a[y], left=0.0, right=a[y, -1])
        out[y] = np.minimum(a[y], shifted); prof.append((y, round(d, 2)))
    return out, (r0, r1), prof


if __name__ == '__main__':
    stats = {}
    src = load(os.path.join(R2IMG, 'side', 'cloak-R.png'))
    c1, n_rm, px_rm = one_component(src)
    a2, band, prof = erode_front(c1[..., 3])
    c2 = c1.copy(); c2[..., 3] = a2
    save(c2, os.path.join(V4, 'thief', 'side', 'cloak-R.png'))
    stats['P5'] = {'source': 'proof-r2/rigs/thief/images/side/cloak-R.png (= plates-v2 C right/cloak-L.png)', 'canvas': list(src.shape[1::-1]),
                   'components_removed': n_rm, 'component_px_removed': px_rm, 'band_local_rows': [round(b, 1) for b in band],
                   'erode_plate_px': ERODE, 'taper_plate_px': TAPER, 'rows_touched': [prof[0][0], prof[-1][0]],
                   'alpha_px_changed': int((np.abs(c2[..., 3] - src[..., 3]) > 0.5).sum()), 'rgb_changed_px': int((np.abs(c2[..., :3] - src[..., :3]) > 0).any(-1).sum())}
    srcL = load(os.path.join(V3, 'thief', 'side', 'cloak-L.png'))
    L1, n_rmL, px_rmL = one_component(srcL)
    save(L1, os.path.join(V4, 'thief', 'side', 'cloak-L.png'))
    stats['P6'] = {'source': 'plates-v3/thief/side/cloak-L.png', 'canvas': list(srcL.shape[1::-1]), 'components_removed': n_rmL,
                   'component_px_removed': px_rmL, 'alpha_px_changed': int((np.abs(L1[..., 3] - srcL[..., 3]) > 0.5).sum())}
    json.dump(stats, open(os.path.join(HERE, '_p56_meta.json'), 'w'), indent=1); print(json.dumps(stats))

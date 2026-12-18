"""gateotty delta - F0/F1 muzzle flash vs the barrel mouth EDGES (lateral profile). Per 1 px lateral bin n across the mouth
(|n| <= half the barrel's width at its last 6 px), axial gap = first muzzle px (alpha > 0.5) minus last barrel px (alpha > 0.5)
in that bin, looking 30 px ahead. Also the host-visible gap area (px between them) and the Euclidean distance from each front-face
px to the muzzle set. 1 px = backdrop px (desktop) / bastion px (phone). Normal + turbo, every F0/F1 frame, 120 fps."""
import json, os
import numpy as np, cv2
from rast3 import *
seqn = json.load(open(os.path.join(HERE, 'numbers_cannon_seq.json')))
MUZ = ('muzzle_a', 'muzzle_b'); res = {}
for g in ('bl', 'br', 'phone'):
    X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0); rows = []
    for sq, fire in (('normal', 60.0), ('turbo', 40.0)):
        for f in quads(f'{sq}_{g}'):
            names = sorted({q['name'] for q in f['quads'] if q['slot'] in MUZ})
            if not names or names[-1] not in ('muzzle_flash_0', 'muzzle_flash_1') or len(names) > 1: continue
            bar = raster(f['quads'], view, W, H, only=lambda s: s == 'barrel')[..., 3] > 0.5
            muz = raster(f['quads'], view, W, H, only=lambda s: s in MUZ)[..., 3] > float(os.environ.get('MTH', '0.5'))
            B = f['bones']['barrel']; M = f['bones']['mouth']
            ax = np.array([B[0], -B[2]]); ax /= np.linalg.norm(ax); nr = np.array([-ax[1], ax[0]])
            mouth = np.array([M[4] - X0, -M[5] - Y0])
            yy, xx = np.mgrid[0:H, 0:W]; px = np.stack([xx + 0.5 - mouth[0], yy + 0.5 - mouth[1]], -1)
            t = px @ ax; n = px @ nr
            tb = t[bar].max(); face = bar & (t >= tb - 6)
            half = (n[face].max() - n[face].min()) / 2; nc = (n[face].max() + n[face].min()) / 2
            gaps = []
            for k in np.arange(np.floor(nc - half), np.ceil(nc + half)):
                sel = (n >= k) & (n < k + 1)
                bsel = bar & sel & (t >= tb - 40); msel = muz & sel & (t >= tb - 40) & (t <= tb + 30)
                if not bsel.any(): continue
                tbk = t[bsel].max(); tmk = t[msel & (t > tbk - 40)].min() if msel.any() else tbk + 30
                gaps.append(max(0.0, tmk - tbk) if not (msel & (t <= tbk)).any() or tmk > tbk else 0.0)
            gaps = np.array(gaps)
            dist = cv2.distanceTransform((~muz).astype(np.uint8), cv2.DIST_L2, 5)
            front = face & (t >= tb - 2)
            gap_area = (~bar) & (~muz) & (t > tb - 6) & (t < tb + 8) & (np.abs(n - nc) <= half)
            rows.append({'seq': sq, 't': round(f['t'] - fire, 2), 'frame': names[-1], 'mouth_width_px': round(2 * half, 1),
                         'lateral_gap_max_px': round(float(gaps.max()), 2), 'bins_gap_gt2px': int((gaps > 2).sum()), 'bins': int(len(gaps)),
                         'front_face_euclid_max_px': round(float(dist[front].max()), 2), 'host_visible_gap_area_px': int(gap_area.sum())})
    res[g] = {'rows': rows, 'max_lateral_gap_px': max(r['lateral_gap_max_px'] for r in rows), 'max_euclid_px': max(r['front_face_euclid_max_px'] for r in rows),
              'max_gap_area_px': max(r['host_visible_gap_area_px'] for r in rows), 'max_bins_gt2': max(r['bins_gap_gt2px'] for r in rows)}
    print(g, {k: v for k, v in res[g].items() if k != 'rows'})
json.dump(res, open(os.path.join(HERE, 'numbers_mouthgap_a' + os.environ.get('MTH', '0.5') + '.json'), 'w'), indent=1)

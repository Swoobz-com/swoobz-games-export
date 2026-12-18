"""gateotty v2 DELTA - "Floor gate v2" (RULING-GUNS, FINAL incl. v2fix2 300 px rule), my own implementation of the text.
Displayed composite, all layers on. L* = CIELAB. Desktop px = backdrop px; phone px = bastion px (1:1 crop of d14 at y 1030).
  F      = rest footprint: rest carriage+barrel alpha > 0.5.
  REV    = revealed: F & gun_now < 0.5 & occluder < 0.5 & muzzle < 0.05. Count = 'revealed backdrop px' (300 px rule on this).
  BAND   = open floor 4-16 px outside F (Euclidean), gun_now < 0.05, occluder alpha == 0 (< 1/255), shadow <= 0.1, muzzle < 0.05,
           on-plate, minus px whose d14 L* is > 8 below the band's d14-L* median (parapet-foot AO / grout).
  mean   = mean L*(REV) - mean L*(BAND). Three REV readings (the text names no REV exclusions):
           R1 all REV px (displayed truth); R2 REV & shadow <= 0.1 (band-symmetric shadow rule);
           R3 R2 & floor-plate L* >= band median - 8 (band-symmetric dark rule on the static floor plate, = plateotty's reading).
  step   = inside strip (REV px within 4 px of the zone edge that faces open floor) minus outside strip (open floor within 4 px
           outside REV, same exclusions as BAND except the 4-16 ring limit). Variants S2 (shadow rule both sides) and S3 (+dark rule).
Gate per frame with REV >= 300: |mean| <= 4 and |step| <= 3. Frames fire+0..+250 at 120 fps, normal (FIRE = clip 60 ms) and
turbo (FIRE = clip 40 ms). Rest clause scored separately in rest_clause.py. Writes numbers_floorv2.json + looks."""
import json, os, sys
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from rast3 import *

D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seqn = json.load(open(os.path.join(HERE, 'numbers_cannon_seq.json')))
Ls = lambda x: rgb2lab(np.clip(x, 0, 1))[..., 0]
GUN = ('carriage', 'barrel'); MUZ = ('muzzle_a', 'muzzle_b')
PH_OFF = (0, 1030)


def d14_window(g, X0, Y0, W, H):
    img = np.zeros((H, W, 3), np.float32); valid = np.zeros((H, W), bool)
    ox, oy = (0, 0) if g != 'phone' else PH_OFF
    sx0, sy0 = max(0, X0 + ox), max(0, Y0 + oy); sx1, sy1 = min(D14.shape[1], X0 + ox + W), min(D14.shape[0], Y0 + oy + H)
    img[sy0 - Y0 - oy:sy1 - Y0 - oy, sx0 - X0 - ox:sx1 - X0 - ox] = D14[sy0:sy1, sx0:sx1]
    valid[sy0 - Y0 - oy:sy1 - Y0 - oy, sx0 - X0 - ox:sx1 - X0 - ox] = True
    return img, valid


def iso(f, view, W, H, names):
    return raster(f['quads'], view, W, H, only=lambda s: s in names)[..., 3]


def m(x, sel):
    return float(x[sel].mean()) if sel.sum() else None


out = {}
looks = []
for g in ('bl', 'br', 'phone'):
    X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0)
    d14w, valid = d14_window(g, X0, Y0, W, H)
    host = d14w if g != 'phone' else np.zeros((H, W, 3), np.float32) + 0.1
    rest = quads(f'rest_{g}')[0]
    F = iso(rest, view, W, H, GUN) > 0.5
    plate_a = iso(rest, view, W, H, ('bastion',)) if g == 'phone' else valid.astype(np.float32)
    on_plate = plate_a > 0.98
    # static floor plate (what the revealed zone shows with no gun): rest composite without gun/shadow/muzzle
    floor_static = over_rgb(host, raster(rest['quads'], view, W, H, skip=lambda s: s in GUN + MUZ + ('shadow',)))
    Lfloor = Ls(floor_static); Ld14 = Ls(d14w)
    distF = cv2.distanceTransform((~F).astype(np.uint8), cv2.DIST_L2, 5)
    ring = (distF >= 4) & (distF <= 16) & on_plate
    R = out[g] = {'window': [X0, Y0, W, H], 'footprint_px': int(F.sum())}
    for sq, fire in (('normal', 60.0), ('turbo', 40.0)):
        rows = []
        for f in quads(f'{sq}_{g}'):
            t = round(f['t'] - fire, 2)
            if t < -1e-6 or t > 250 + 1e-6: continue
            full = over_rgb(host, raster(f['quads'], view, W, H)); L = Ls(full)
            gun = iso(f, view, W, H, GUN); occ = iso(f, view, W, H, ('occluder',)); sha = iso(f, view, W, H, ('shadow',)); muz = iso(f, view, W, H, MUZ)
            rev = F & (gun < 0.5) & (occ < 0.5) & (muz < 0.05)
            openf = (gun < 0.05) & (occ < 1 / 255) & (sha <= 0.1) & (muz < 0.05) & on_plate & ~F
            band0 = ring & openf
            med = float(np.median(Ld14[band0])) if band0.sum() else np.nan
            band = band0 & (Ld14 >= med - 8)
            row = {'t': t, 'rev_px': int(rev.sum()), 'band_px': int(band.sum()), 'band_d14_median': round(med, 2)}
            if rev.sum() >= 5 and band.sum() >= 20:
                Lb = m(L, band)
                r2 = rev & (sha <= 0.1); r3 = r2 & (Lfloor >= med - 8)
                row.update(rev_px_R2=int(r2.sum()), rev_px_R3=int(r3.sum()), band_L=round(Lb, 2),
                           mean_R1=round(m(L, rev) - Lb, 2), mean_R2=None if r2.sum() < 5 else round(m(L, r2) - Lb, 2),
                           mean_R3=None if r3.sum() < 5 else round(m(L, r3) - Lb, 2),
                           mean_R2_vs_band0=None if r2.sum() < 5 or band0.sum() < 20 else round(m(L, r2) - m(L, band0), 2),
                           median_R2_vs_band0=None if r2.sum() < 5 or band0.sum() < 20 else round(float(np.median(L[r2]) - np.median(L[band0])), 2),
                           R3_share_dropped_of_R2=None if r2.sum() < 5 else round(1 - r3.sum() / r2.sum(), 3))
                # step strips
                distR_out = cv2.distanceTransform((~rev).astype(np.uint8), cv2.DIST_L2, 5)          # distance outside REV
                distR_in = cv2.distanceTransform(rev.astype(np.uint8), cv2.DIST_L2, 5)              # distance inside REV to its edge
                outside = (distR_out > 0) & (distR_out <= 4) & openf
                facing = cv2.dilate(outside.astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
                inside = rev & (distR_in <= 4) & facing
                for tag, mi, mo in (('S1', inside, outside), ('S2', inside & (sha <= 0.1), outside),
                                    ('S3', inside & (sha <= 0.1) & (Lfloor >= med - 8), outside & (Ld14 >= med - 8))):
                    row[f'step_{tag}'] = round(m(L, mi) - m(L, mo), 2) if mi.sum() >= 5 and mo.sum() >= 5 else None
                    row[f'step_{tag}_px'] = [int(mi.sum()), int(mo.sum())]
                if sq == 'normal' and abs(t - 80) < 4.17:
                    vis = full.copy(); vis[band] = vis[band] * 0.5 + np.array([0, 1, 0]) * 0.5
                    vis[rev] = vis[rev] * 0.5 + np.array([1, 0, 1]) * 0.5
                    vis[outside] = [0, 1, 1]; vis[inside] = [1, 1, 0]
                    looks.append((g, np.hstack([full, vis])))
            rows.append(row)
        R[sq] = rows
        gated = [r for r in rows if r['rev_px'] >= 300 and 'mean_R1' in r]
        summ = {'frames': len(rows), 'frames_ge300': len(gated), 'frames_lt300': [(r['t'], r['rev_px']) for r in rows if r['rev_px'] < 300]}
        for k in ('mean_R1', 'mean_R2', 'mean_R3', 'mean_R2_vs_band0', 'median_R2_vs_band0', 'step_S1', 'step_S2', 'step_S3'):
            v = [r[k] for r in gated if r.get(k) is not None]
            lim = 4 if k.startswith('mean') else 3
            bad = [(r['t'], r[k]) for r in gated if r.get(k) is not None and abs(r[k]) > lim]
            summ[k] = {'min': min(v) if v else None, 'max': max(v) if v else None, 'fail_frames': bad, 'PASS': not bad}
        R[sq + '_summary'] = summ
        print(g, sq, json.dumps({k: (v['min'], v['max'], len(v['fail_frames'])) if isinstance(v, dict) else v for k, v in summ.items() if k != 'frames_lt300'}))
for g, im in looks:
    save(os.path.join(HERE, f'look_floorv2_{g}_fire80.png'), np.kron(im, np.ones((2, 2, 1))))
json.dump(out, open(os.path.join(HERE, 'numbers_floorv2.json'), 'w'), indent=1)

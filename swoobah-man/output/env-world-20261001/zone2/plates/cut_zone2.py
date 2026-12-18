"""Zone-2 cut (plateotty, 2026-11-07). Re-runnable. Procedural, 0 USD.
Reads the plate (read-only). Writes ONLY to the worktree assets/env-world/zone2/{masks,layers,clean}/ and to this plates/ folder.
No manifest.json is written (the engine agent owns manifests); entries are in cut_zone2_report.json instead.

Method = zone 1 (zone1/plates/cut_zone1.py): masks P02/P04/P05 = plate's own lava_stencil, CC at a seed, open disk(3),
largest CC, dilate 2 inside the stencil (geodesic), 2 px feather, tight crop + 2 px pad. S01 = layer carrying the plate over
the WHOLE clean footprint (overlay larger than the hole, defect class 6) + underlayer filled with shift_clone (S15-under recipe).
"""
import os, sys, json, hashlib
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.normpath(os.path.join(HERE, '..', '..', 'zone1', 'plates')))
from cut_zone1_lib import *   # read-only import of the zone-1 helpers (load_plate, lava_stencil, feather, shift_clone, ...)
from scipy import ndimage as ndi
from PIL import Image

OUT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone2'
for d in ('masks', 'layers', 'clean'):
    os.makedirs(f'{OUT}/{d}', exist_ok=True)

CORNERS = [(577, 164), (2225, 192), (2612, 1431), (149, 1419)]
MOVE = (57, 29)


def solveH(dst):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = dst
    dx1, dx2, dx3 = x1 - x2, x3 - x2, x0 - x1 + x2 - x3
    dy1, dy2, dy3 = y1 - y2, y3 - y2, y0 - y1 + y2 - y3
    den = dx1 * dy2 - dx2 * dy1
    g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0
    d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0
    return np.array([[a, b, c], [d, e, f], [g, h, 1.0]])


HF = solveH(CORNERS)
HI = np.linalg.inv(HF)


def depth_row(x, y):
    p = HI @ np.array([x, y, 1.0]); v = p[1] / p[2]
    return round(float(v * MOVE[1]), 2)


def md5(p):
    return hashlib.md5(open(p, 'rb').read()).hexdigest()


rgb = load_plate()
Hp, Wp = rgb.shape[:2]
mxch = rgb.max(-1)
st = lava_stencil(rgb)
yy, xx = np.mgrid[0:Hp, 0:Wp]
report = {"masks": {}, "layers": {}, "clean": {}}


def comp_at(mask, x, y):
    lab, n = ndi.label(mask)
    assert lab[y, x] > 0, f'seed {x},{y} not in stencil'
    return lab == lab[y, x]


def ellipse(cx, cy, rx, ry):
    return (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2) <= 1.0


# ======================================================================================
# 1. masks P04 / P02 / P05 (same recipe as P03 / P10)
# ======================================================================================
SEEDS = {'P04': (1030, 330), 'P02': (1390, 255), 'P05': (1760, 330)}
pools = {}
for pid, (sx, sy) in SEEDS.items():
    m = comp_at(st, sx, sy)
    core = largest_cc(ndi.binary_opening(m, structure=disk(3)))
    m2 = ndi.binary_dilation(core, structure=disk(2)) & m
    pools[pid] = m2
    report['masks'][pid] = {"seed": [sx, sy], "stencil_cc_px": int(m.sum()), "after_open_px": int(core.sum()), "area_px": int(m2.sum()),
                            "bbox": tight_bbox(m2, 0)}

# ======================================================================================
# 2. S01 loose stone: dark disc + painted glow rim in the east end of P05 (plate 1703-1731 x 294-313)
# ======================================================================================
lava_wide = comp_at(st, 1760, 330)          # the whole stencil CC (incl. crack slivers): the fill source must be bright lava only
lava_ok = lava_wide & (mxch > 0.5)
seed = ellipse(1716.5, 302.0, 12.5, 9.0)
body = seed & (mxch < 0.62)
body = ndi.binary_closing(body, structure=disk(2)); body = ndi.binary_fill_holes(body)
body = largest_cc(body) & seed
ys, xs = np.nonzero(body)
cx, cy = float(xs.mean()), float(ys.mean())
AMP, TILT, HZ = 4, 6, 0.12                 # plan 2.1: bob 2-4 px @ 0.08-0.15 Hz, tilt <= 6 deg
r = 0.5 * max(xs.max() - xs.min(), ys.max() - ys.min())
head = int(np.ceil(AMP + r * np.sin(np.radians(TILT)) + 2))
solid = ndi.binary_dilation(body, structure=disk(3)) & (lava_ok | body)   # body + painted glow rim (bright lava only)
HOLE_MARGIN = int(os.environ.get('HOLE_MARGIN', 7))   # px beyond body+rim: the stone only ever vacates body+rim (+ rim slack); a wider fill (zone 1 used head+2 = 10) is more hole to hide on smooth lava
hole = ndi.binary_dilation(solid, structure=disk(HOLE_MARGIN)) & (lava_ok | body)
hole = (ndi.binary_opening(hole, structure=disk(3)) | solid) & (lava_ok | body)   # drop 1-2 px spurs where the hole grazed the bank / crimson edge
allstone = ndi.binary_dilation(body, structure=disk(5))
a = feather(hole, 2.0); a[hole] = 1.0
x0, y0, x1, y1 = tight_bbox(hole, 110)
x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(Wp, x1), min(Hp, y1)
sub = rgb[y0:y1, x0:x1]; h = hole[y0:y1, x0:x1]
# source = bright lava only, 4 px away from any bank / cobble / crimson edge (a first try with the plain lava_ok source copied a dark bank edge into the fill)
src = (ndi.binary_erosion(lava_ok, structure=disk(4)) & ~allstone)[y0:y1, x0:x1]
filled, shift, rms, resid = shift_clone(sub, h, src, ring_w=6, max_shift=90, step=1, min_valid=0.97)
# crossfade the fill into the plate over the outer XFADE px of the hole (smoothstep): the under-layer then equals the plate at the hole border,
# so the trailing edge of a moved stone never exposes a fill/plate step. The band lies in the lava aura beyond body+rim (HOLE_MARGIN > XFADE).
XFADE = int(os.environ.get('XFADE', 4))
din = ndi.distance_transform_edt(np.pad(h, 1))[1:-1, 1:-1]
wgt = np.clip(din / max(XFADE, 1e-6), 0, 1); wgt = wgt * wgt * (3 - 2 * wgt)
filled = sub * (1 - wgt[..., None]) + filled * wgt[..., None]
clean = rgb.copy(); clean[y0:y1, x0:x1] = filled
ca = feather(hole, 2.0); ca[hole] = 1.0
cb = tight_bbox(ca, 1)
save_rgba(f'{OUT}/clean/S01-under.png', clean, ca, cb)
report['clean']['S01-under'] = {"file": "clean/S01-under.png", "x": cb[0], "y": cb[1], "w": cb[2] - cb[0], "h": cb[3] - cb[1],
                                 "fill": "shift_clone", "shift": list(shift), "ring_rms": round(rms, 4), "residual_px": resid, "hole_px": int(hole.sum())}
bb = tight_bbox(a, head)
bb = (max(0, bb[0]), max(0, bb[1]), min(Wp, bb[2]), min(Hp, bb[3]))
save_rgba(f'{OUT}/layers/S01.png', rgb, a, bb)
report['layers']['S01'] = {"file": "layers/S01.png", "x": bb[0], "y": bb[1], "w": bb[2] - bb[0], "h": bb[3] - bb[1],
                           "pivot": [round(cx, 1), round(cy, 1)], "kind": "stone", "group": "S01", "parent": None, "pass": "mid",
                           "depthRow": depth_row(cx, ys.max() + 0.5), "motion": {"amp_px": AMP, "tilt_deg": TILT, "hz": HZ},
                           "body_area_px": int(body.sum()), "body_bbox": tight_bbox(body, 0), "solid_bbox": tight_bbox(solid, 0),
                           "headroom_px": head, "pad_px": head, "hole_margin_px": HOLE_MARGIN, "crossfade_px": XFADE, "hole_px": int(hole.sum())}

# the S01 body is a hole in P05 (zone-1 precedent: stones stay holes in the mask); the code cut / engine decides.
# ---- write the masks (after S01 so the report can show the hole)
for pid, m2 in pools.items():
    al = feather(m2, 2.0)
    bbx = tight_bbox(al, 2)
    fn = f'masks/{pid}.png'
    Image.fromarray((al[bbx[1]:bbx[3], bbx[0]:bbx[2]] * 255 + 0.5).astype(np.uint8), 'L').save(f'{OUT}/{fn}')
    report['masks'][pid].update({"file": fn, "x": bbx[0], "y": bbx[1], "w": bbx[2] - bbx[0], "h": bbx[3] - bbx[1], "kind": "lava"})

for k in ('masks', 'layers', 'clean'):
    for id_, e in report[k].items():
        e['md5'] = md5(f'{OUT}/{e["file"]}')
        e['bytes'] = os.path.getsize(f'{OUT}/{e["file"]}')
json.dump(report, open(f'{HERE}/cut_zone2_report.json', 'w'), indent=1)
np.savez_compressed(f'{HERE}/_s01_masks.npz', body=body, solid=solid, hole=hole, lava_ok=lava_ok)
print(json.dumps(report, indent=1))

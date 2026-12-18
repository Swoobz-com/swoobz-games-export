"""Zone-1 layer cut (plateotty, 2026-10-01). Re-runnable.
Reads the plate (read-only), writes ONLY to the worktree assets/env-world/zone1/ and to this plates/ folder.
Stages: pool masks -> stones (layer + lava fill) -> F-B stems/caps + wall fill (ST2 plume out) -> ST3 lane
repair -> manifest. F-N1 is handled by fn1_build.py (fal.ai generation + key + cut) and appended to the manifest.
Fills: shift_clone (best-matching translation of the SAME material + low-frequency colour correction) for lava and
lane stone; stroke_fill (two-sided sampling along the wall's painted ridge direction) for the wall."""
import os, sys, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut_zone1_lib import *
from scipy import ndimage as ndi
from PIL import Image

OUT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1'
EVI = os.path.dirname(os.path.abspath(__file__))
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


HI = np.linalg.inv(solveH(CORNERS))


def depth_row(x, y):
    p = HI @ np.array([x, y, 1.0]); v = p[1] / p[2]
    return round(float(v * MOVE[1]), 2)


rgb = load_plate()
Hh, Ss, Ll = hsl(rgb)
mxch = rgb.max(-1)
st = lava_stencil(rgb)
Hp, Wp = st.shape
yy, xx = np.mgrid[0:Hp, 0:Wp]
manifest = {"version": 1, "zone": "zone1", "box": list(ZONE), "cleanPatches": [], "masks": [], "layers": [],
            "vents": [{"id": "ST2", "x": 2330, "y": 255}],
            "events": [{"id": "E1", "x": 2039, "y": 746, "reactsWith": ["S15"]}]}
report = {}


def comp_at(mask, x, y):
    lab, n = ndi.label(mask)
    return lab == lab[y, x]


def write_layer(id_, rgbimg, alpha, pad, **meta):
    bb = tight_bbox(alpha, pad)
    bb = (max(0, bb[0]), max(0, bb[1]), min(Wp, bb[2]), min(Hp, bb[3]))
    fn = f'layers/{id_}.png'
    save_rgba(f'{OUT}/{fn}', rgbimg, alpha, bb)
    entry = {"id": id_, "file": fn, "x": bb[0], "y": bb[1], "w": bb[2] - bb[0], "h": bb[3] - bb[1]}
    entry.update(meta)
    manifest["layers"].append(entry)
    return entry


def write_clean(id_, rgbimg, alpha, bbox, **meta):
    fn = f'clean/{id_}.png'
    save_rgba(f'{OUT}/{fn}', rgbimg, alpha, bbox)
    e = {"id": id_, "file": fn, "x": bbox[0], "y": bbox[1], "w": bbox[2] - bbox[0], "h": bbox[3] - bbox[1]}
    e.update(meta); manifest["cleanPatches"].append(e)


def polygon(pts):
    from PIL import ImageDraw
    im = Image.new('L', (Wp, Hp), 0); ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.asarray(im) > 0


def ellipse(cx, cy, rx, ry):
    return (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2) <= 1.0


# ======================================================================================
# 1. pool masks P03 / P10
# ======================================================================================
pools = {}
for pid, (sx, sy) in {'P03': (2150, 230), 'P10': (2039, 746)}.items():
    m = comp_at(st, sx, sy)
    core = largest_cc(ndi.binary_opening(m, structure=disk(3)))
    m2 = ndi.binary_dilation(core, structure=disk(2)) & m
    a = feather(m2, 2.0)
    bb = tight_bbox(a, 2)
    pools[pid] = m2
    fn = f'masks/{pid}.png'
    Image.fromarray((a[bb[1]:bb[3], bb[0]:bb[2]] * 255 + 0.5).astype(np.uint8), 'L').save(f'{OUT}/{fn}')
    manifest["masks"].append({"id": pid, "file": fn, "x": bb[0], "y": bb[1], "w": bb[2] - bb[0], "h": bb[3] - bb[1], "kind": "lava"})
    report[pid] = {"area_px": int(m2.sum()), "bbox": tight_bbox(m2, 0)}
pool_all = pools['P03'] | pools['P10']
lava_wide = comp_at(st, 2039, 746) | comp_at(st, 2150, 230)

# ======================================================================================
# 2. loose stones: outline hand-authored from the x8 grids (plate px), trimmed to the non-hot pixels
#    (hot crack/vein = brightest channel >= 0.62), closed 2, holes filled, largest component.
# ======================================================================================
STONE_SEEDS = {
    'S08': ellipse(2074, 644, 15.5, 9),
    'S10': polygon([(1934, 642), (1962, 639), (1967, 650), (1967, 679), (1948, 682), (1933, 676)]),
    'S11': polygon([(2129, 656), (2150, 653), (2156, 662), (2155, 681), (2135, 683), (2128, 672)]),
    'S12': polygon([(2071, 667), (2090, 665), (2094, 680), (2092, 703), (2074, 705), (2069, 690)]),
    'S14': polygon([(1936, 686), (1966, 683), (1971, 692), (1968, 706), (1950, 715), (1936, 708)]),
    'S15': ellipse(2034, 781, 16.5, 14.5),
}
MOTION = {'S15': {"amp_px": 2, "tilt_deg": 6, "hz": 0.10, "note": "R-a: +6 deg/450 ms nudge on each E1 burst"},
          'S10': {"amp_px": 3, "tilt_deg": 5, "hz": 0.08}, 'S14': {"amp_px": 3, "tilt_deg": 5, "hz": 0.12},
          'S08': {"amp_px": 2, "tilt_deg": 3, "hz": 0.10}, 'S11': {"amp_px": 1, "tilt_deg": 3, "hz": 0.09},
          'S12': {"amp_px": 2, "tilt_deg": 3, "hz": 0.11}}
lava_ok = lava_wide & (mxch > 0.5)   # bright lava only: the stencil admits dark maroon cobble shadows
stone_bodies = {}
for sid, seed in STONE_SEEDS.items():
    body = seed & (mxch < 0.62)
    body = ndi.binary_closing(body, structure=disk(2)); body = ndi.binary_fill_holes(body)
    body = largest_cc(body) & seed
    stone_bodies[sid] = body
allstone = np.zeros_like(st)
for b in stone_bodies.values():
    allstone |= ndi.binary_dilation(b, structure=disk(5))
for sid, body in stone_bodies.items():
    ys, xs = np.nonzero(body)
    cx, cy = float(xs.mean()), float(ys.mean())
    solid = ndi.binary_dilation(body, structure=disk(3)) & (lava_ok | body)   # body + painted contact ring (lava only: neighbouring cobbles never ride)
    amp = MOTION[sid]["amp_px"]; tilt = MOTION[sid]["tilt_deg"]
    r = 0.5 * max(xs.max() - xs.min(), ys.max() - ys.min())
    head = int(np.ceil(amp + r * np.sin(np.radians(tilt)) + 2))
    hole = ndi.binary_dilation(solid, structure=disk(head + 2)) & (lava_ok | body)
    # the layer carries the plate over the WHOLE clean footprint (overlay larger than the hole, defect class 6):
    # at rest the plate is reproduced; in motion only the trailing <= amp band of the fill is revealed
    a = feather(hole, 2.0); a[hole] = 1.0
    x0, y0, x1, y1 = tight_bbox(hole, 110)
    x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(Wp, x1), min(Hp, y1)
    sub = rgb[y0:y1, x0:x1]; h = hole[y0:y1, x0:x1]
    src = (lava_ok & ~allstone)[y0:y1, x0:x1]
    filled, shift, rms, resid = shift_clone(sub, h, src, ring_w=6, max_shift=90, step=2)
    clean = rgb.copy(); clean[y0:y1, x0:x1] = filled
    ca = feather(hole, 2.0); ca[hole] = 1.0
    write_clean(f'{sid}-under', clean, ca, tight_bbox(ca, 1), fill="shift_clone", shift=list(shift), ring_rms=round(rms, 4), residual_px=resid)
    e = write_layer(sid, rgb, a, head, pivot=[round(cx, 1), round(cy, 1)], kind="stone", group=sid, parent=None,
                    pass_="mid", depthRow=depth_row(cx, ys.max() + 0.5), motion=MOTION[sid])
    e["pass"] = e.pop("pass_")
    report[sid] = {"body_area_px": int(body.sum()), "bbox": tight_bbox(body, 0), "centroid": [round(cx, 1), round(cy, 1)],
                   "headroom_px": head, "hole_px": int(hole.sum()), "fill_shift": list(shift), "ring_rms": round(rms, 4), "residual_px": resid}
    print(sid, report[sid])
np.savez(f'{EVI}/_stone_masks.npz', **stone_bodies)

# ======================================================================================
# 3. F-B (hand-authored seeds from the x8 grid) + wall fill (plume ST2 out, mushrooms out)
# ======================================================================================
orange = (Hh >= 5) & (Hh <= 50) & (Ss >= 0.5) & (Ll >= 0.22)
fbbox = np.zeros_like(st); fbbox[140:275, 2290:2410] = True
orange &= fbbox
orange = ndi.binary_closing(ndi.binary_opening(orange, iterations=1), structure=disk(1))
FB = {
    'A': {"cap": (2310.5, 220, 10.5, 10.5), "stem": [(2309, 229), (2309, 248)], "w": 4.5, "root": (2309, 248)},
    'B': {"cap": (2331.5, 223, 6.5, 5.5), "stem": [(2328, 228), (2327, 249)], "w": 3.5, "root": (2327, 249)},
    'C': {"cap": (2357, 200, 15, 12), "cap2": (2347.5, 210.5, 9.5, 8), "stem": [(2345, 217), (2346, 248)], "w": 11, "root": (2353, 249),
          "stem_extra": [[(2355, 219), (2354, 241)], [(2364, 219), (2369, 248)]]},
    'D': {"cap": (2377, 169, 6, 6), "stem": [(2376, 175), (2366, 190)], "w": 2.5, "root": (2365, 191)},
    'E': {"cap": (2384, 250, 7.5, 10), "stem": [(2384, 258), (2384, 267)], "w": 5, "root": (2384, 267)},
}


def tube(poly, w):
    m = np.zeros_like(st)
    for (ax, ay), (bx, by) in zip(poly[:-1], poly[1:]):
        n = int(max(abs(bx - ax), abs(by - ay)) * 2) + 2
        for t in np.linspace(0, 1, n):
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            m |= ((xx - px) ** 2 + (yy - py) ** 2) <= w * w
    return m


cap_masks = {k: (ellipse(*s["cap"]) | (ellipse(*s["cap2"]) if "cap2" in s else False)) for k, s in FB.items()}
orange_d2 = ndi.binary_dilation(orange, structure=disk(2))
orange_d1 = ndi.binary_dilation(orange, structure=disk(1))
fb_layers = {}; fb_union = np.zeros_like(st)
for k, s in FB.items():
    cap = cap_masks[k] & orange_d2
    cap = ndi.binary_fill_holes(ndi.binary_closing(cap, structure=disk(2)))
    sm = tube(s["stem"], s["w"])
    for ex in s.get("stem_extra", []):
        sm |= tube(ex, 5)
    stem = sm & orange_d1 & ~cap
    stem = ndi.binary_closing(stem, structure=disk(1))
    fb_layers[k] = (cap, stem); fb_union |= cap | stem
bloom = ndi.binary_dilation(fb_union, structure=disk(8))
clean_wall, wall_hole, wall_alpha, winfo = wall_fill(rgb, st, orange)
plume = wall_hole & ~bloom
print('wall', winfo)
write_clean('ST2-wall', clean_wall, wall_alpha, tight_bbox(wall_alpha, 1), fill="shift_clone+halo_dehaze", **winfo,
            note="baked ST2 plume + F-B footprint removed; wall ridges continued by a shift of the same wall band; vent (2330,255) re-emits")
np.savez(f'{EVI}/_wall_masks.npz', plume=plume, bloom=bloom, wall_hole=wall_hole, orange=orange)
for k, s in FB.items():
    cap, stem = fb_layers[k]
    stem_rgb = rgb.copy()
    ys, xs = np.nonzero(stem)
    stem_full = stem.copy()
    if len(ys):
        top = ys.min()
        band = stem & (yy < top + 6)
        for dy in range(1, 7):
            sh = np.roll(band, -dy, axis=0) & cap
            stem_full |= sh
            stem_rgb[sh] = rgb[np.clip(yy + dy, 0, Hp - 1), xx][sh]
    # skirt: the painted glow around the stem rides with it (the wall hole under it is 8 px wide)
    sskirt = ndi.binary_dilation(stem_full, structure=disk(7)) & ~ndi.binary_dilation(fb_union & ~stem_full, structure=disk(1))
    sa = np.maximum(feather(sskirt, 3.0), stem_full.astype(np.float32)); sa[stem_full] = 1.0
    rx, ry = s["root"]
    es = write_layer(f'FB-stem{k}', stem_rgb, sa, 6, pivot=[rx, ry], kind="stem", group="F-B", parent=None,
                     pass_="back", depthRow=depth_row(rx, ry), motion={"amp_px": 3.5, "period_s": 5.0, "hidden_px_under_cap": 6})
    es["pass"] = es.pop("pass_")
    skirt = (ndi.binary_dilation(cap, structure=disk(7)) & ~ndi.binary_dilation(fb_union & ~cap, structure=disk(1))) | cap
    ca = np.maximum(feather(skirt, 3.0), cap.astype(np.float32)); ca[cap] = 1.0
    ca[stem & ~cap] = 0.0
    cx, cy = s["cap"][0], s["cap"][1]
    jy = float(np.nonzero(cap)[0].max()) if cap.any() else cy
    ec = write_layer(f'FB-cap{k}', rgb, ca, 6, pivot=[round(cx, 1), round(jy, 1)], kind="cap", group="F-B", parent=f'FB-stem{k}',
                     pass_="back", depthRow=depth_row(rx, ry), motion={"lag_ms": 160, "glow_breathe_L": 4})
    ec["pass"] = ec.pop("pass_")
    report[f'FB-{k}'] = {"cap_px": int(cap.sum()), "stem_px": int(stem.sum()), "root": [rx, ry]}
    print('FB', k, report[f'FB-{k}'])
np.savez(f'{EVI}/_fb_masks.npz', **{f'cap{k}': v[0] for k, v in fb_layers.items()}, **{f'stem{k}': v[1] for k, v in fb_layers.items()})

# ======================================================================================
# 4. ST3 : grey smudge on the lane -> lane stone continued (shift clone from the same lane)
# ======================================================================================
mn = rgb.min(-1)
box3 = np.zeros_like(st); box3[480:660, 2035:2185] = True
sm = (ndi.gaussian_filter(mn, 2) > 0.21) & box3 & ~st
sm = ndi.binary_opening(sm, structure=disk(2))
lab3, n3 = ndi.label(sm); sz3 = ndi.sum(sm, lab3, range(1, n3 + 1)); sm = np.isin(lab3, [i + 1 for i, v in enumerate(sz3) if v > 30])
sm = ndi.binary_fill_holes(ndi.binary_closing(sm, structure=disk(6)))
sm = ndi.binary_dilation(sm, structure=disk(4)) & ~ndi.binary_dilation(st, structure=disk(2))
x0, y0, x1, y1 = 1900, 380, 2330, 760
sub = rgb[y0:y1, x0:x1]; h = sm[y0:y1, x0:x1]
lane_src = (~ndi.binary_dilation(st, structure=disk(5)))[y0:y1, x0:x1]
lane_fill, shift3, rms3, resid3 = shift_clone(sub, h, lane_src, ring_w=8, max_shift=180, step=3, min_valid=0.97)
clean_lane = rgb.copy(); clean_lane[y0:y1, x0:x1] = lane_fill
la = feather(sm, 2.0); la[sm] = 1.0
write_clean('ST3-repair', clean_lane, la, tight_bbox(la, 1), fill="shift_clone", shift=list(shift3), ring_rms=round(rms3, 4))
report['ST3'] = {"smudge_px": int(sm.sum()), "bbox": tight_bbox(sm, 0), "fill_shift": list(shift3), "ring_rms": round(rms3, 4)}
report['ST2'] = {"plume_px": int(plume.sum()), "wall_hole_px": int(wall_hole.sum()), "bbox": tight_bbox(wall_hole, 0), "vent": [2330, 255], **winfo}
print('ST3', report['ST3'])
np.savez(f'{EVI}/_repair_masks.npz', sm=sm)

with open(f'{OUT}/manifest.json', 'w') as f:
    json.dump(manifest, f, indent=1)
with open(f'{EVI}/cut_report.json', 'w') as f:
    json.dump(report, f, indent=1, default=lambda o: int(o) if isinstance(o, np.integer) else float(o))
print('done')

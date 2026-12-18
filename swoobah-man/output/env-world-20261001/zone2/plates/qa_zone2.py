"""Zone-2 QA (plateotty, 2026-11-07). Every number in the report comes from this script run on the SHIPPED files.
Writes numbers.json + contact sheets into this plates/ folder only. Read-only on the worktree assets and the plate."""
import os, sys, json, re, hashlib
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.normpath(os.path.join(HERE, '..', '..', 'zone1', 'plates')))
from cut_zone1_lib import load_plate, lava_stencil, disk, hsl
from scipy import ndimage as ndi
from PIL import Image, ImageDraw, ImageFont

WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man'
Z2 = f'{WT}/assets/env-world/zone2'
Z1 = f'{WT}/assets/env-world/zone1'
REP = json.load(open(f'{HERE}/cut_zone2_report.json'))
plate = load_plate(); Hp, Wp = plate.shape[:2]
P8 = np.asarray(Image.open(f'{WT}/characterpacman/board-plate-XL.png').convert('RGB'))
num = {}


def load_rgba(path):
    return np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255.0


def over(base, im, x, y):
    out = base.copy(); h, w = im.shape[:2]
    a = im[..., 3:4]
    out[y:y + h, x:x + w] = im[..., :3] * a + out[y:y + h, x:x + w] * (1 - a)
    return out


def q8(f):
    return np.clip(np.floor(f * 255 + 0.5), 0, 255).astype(np.uint8)


# ---------------- load shipped files ----------------
S01 = load_rgba(f'{Z2}/layers/S01.png'); L = REP['layers']['S01']
UND = load_rgba(f'{Z2}/clean/S01-under.png'); U = REP['clean']['S01-under']
assert S01.shape[:2] == (L['h'], L['w']) and UND.shape[:2] == (U['h'], U['w'])

# ---------------- (a) rebuild: plate -> underlayer -> stone layer ----------------
rest = over(over(plate, UND, U['x'], U['y']), S01, L['x'], L['y'])
rest8 = q8(rest)
d = np.abs(rest8.astype(np.int16) - P8.astype(np.int16))
dfl = np.abs(rest - plate)


def stats(box):
    x0, y0, x1, y1 = box
    s = d[y0:y1, x0:x1]; f = dfl[y0:y1, x0:x1]
    return {"box": list(box), "px": int((x1 - x0) * (y1 - y0)), "mean_abs_diff_float01": round(float(f.mean()), 6),
            "mean_abs_diff_levels8": round(float(s.mean()), 5), "max_level_8bit": int(s.max()), "px_over_1_level": int((s.max(-1) > 1).sum()),
            "max_float01": round(float(f.max()), 6)}


sb = L['solid_bbox']                                    # 1703,292,1731,313 = 28 x 21 : the real stone + glow rim
num['a_rebuild'] = {
    "S01_real_box_28x21 (stone+rim)": stats(sb),
    "S01_layer_extent": stats((L['x'], L['y'], L['x'] + L['w'], L['y'] + L['h'])),
    "S01_hole_footprint+pad": stats((U['x'], U['y'], U['x'] + U['w'], U['y'] + U['h'])),
    "inventory_box_1738_252_1766_273 (NOT where the stone is; untouched)": stats((1738, 252, 1766, 273)),
    "whole_plate_px_differing": int((d.max(-1) > 0).sum()),
    "whole_plate_max_level": int(d.max()),
}

# ---------------- (b) halo: layers over light and dark ground, 4x ----------------
a = S01[..., 3]; rgbL = S01[..., :3]
edge = (a > 0.0) & (a < 0.5)
core = a >= 0.999
inner_ring = ndi.binary_dilation(edge, structure=disk(2)) & core
mxL = rgbL.max(-1)
num['b_halo'] = {
    "fringe_px(0<a<0.5)": int(edge.sum()),
    "fringe_mean_rgb": [round(float(v), 3) for v in rgbL[edge].mean(0)] if edge.any() else None,
    "inner_ring_mean_rgb": [round(float(v), 3) for v in rgbL[inner_ring].mean(0)] if inner_ring.any() else None,
    "fringe_px_dark(max-channel<0.45)": int((mxL[edge] < 0.45).sum()),
    "fringe_px_dark_frac": round(float((mxL[edge] < 0.45).mean()), 4) if edge.any() else None,
    "fringe_min_maxchannel": round(float(mxL[edge].min()), 3) if edge.any() else None,
    "fringe_max_dist_from_inner_ring_rgb": round(float(np.abs(rgbL[edge] - rgbL[inner_ring].mean(0)).max()), 3) if edge.any() else None,
    "transparent_px_rgb_greenkey(g>0.6&r<0.3&b<0.3)": int(((S01[..., 3] < 0.02) & (S01[..., 1] > 0.6) & (S01[..., 0] < 0.3) & (S01[..., 2] < 0.3)).sum()),
}
# alpha at non-lava pixels (a dark cobble in the fringe would be a dark halo on a light ground)
lava_ok = np.load(f'{HERE}/_s01_masks.npz')['lava_ok']
sub_ok = lava_ok[L['y']:L['y'] + L['h'], L['x']:L['x'] + L['w']]
body = np.load(f'{HERE}/_s01_masks.npz')['body'][L['y']:L['y'] + L['h'], L['x']:L['x'] + L['w']]
num['b_halo']["alpha_>0.02_on_non_lava_non_body_px"] = int(((a > 0.02) & ~sub_ok & ~body).sum())

# ---------------- (c) underlayer seam: boundary step vs ring baseline ----------------
hole = np.load(f'{HERE}/_s01_masks.npz')['hole']
clean = over(plate, UND, U['x'], U['y'])
lum = lambda im: 0.299 * im[..., 0] + 0.587 * im[..., 1] + 0.114 * im[..., 2]
inner_edge = hole & ~ndi.binary_erosion(hole)                    # filled pixels touching the plate
outer_edge = ndi.binary_dilation(hole) & ~hole                   # plate pixels touching the fill
# step = |L(fill px) - L(adjacent plate px)| averaged over the 4-neighbourhood pairs crossing the boundary
steps = []
for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
    shifted = np.roll(np.roll(hole, -dy, 0), -dx, 1)             # neighbour of each pixel is in the hole?
    cross = (~hole) & shifted
    Ls = lum(clean); Ln = np.roll(np.roll(Ls, -dy, 0), -dx, 1)
    steps.append(np.abs(Ls - Ln)[cross])
steps = np.concatenate(steps) * 255
# baseline: the same pair statistic over the plate on a ring 8-10 px outside the hole (no fill there)
ring = ndi.binary_dilation(hole, structure=disk(10)) & ~ndi.binary_dilation(hole, structure=disk(8)) & lava_ok
Lp = lum(plate); base = []
for dy, dx in ((0, 1), (1, 0)):
    base.append(np.abs(Lp - np.roll(np.roll(Lp, -dy, 0), -dx, 1))[ring] * 255)
base = np.concatenate(base)
num['c_seam'] = {"boundary_pairs": int(len(steps)), "boundary_step_mean_L8": round(float(steps.mean()), 3), "boundary_step_p95_L8": round(float(np.percentile(steps, 95)), 3),
                 "boundary_step_max_L8": round(float(steps.max()), 3),
                 "baseline_neighbour_step_mean_L8 (plate lava ring 8-10px out)": round(float(base.mean()), 3),
                 "baseline_p95_L8": round(float(np.percentile(base, 95)), 3),
                 "fill_shift_dx_dy": U['shift'], "ring_rms": U['ring_rms'], "residual_px_nearest_filled": U['residual_px'], "hole_px": U['hole_px']}
# repeat check: does the fill contain a verbatim copy of a distinctive plate feature? max |fill - plate shifted| over the hole is 0 by construction
# (shift_clone is a copy); the repeat is visible only if the copied area holds a unique feature. Report the source area's own contrast (std of L) and
# the brightest-channel range of source vs hole neighbourhood.
dx, dy = U['shift']
hy, hx = np.nonzero(hole)
srcL = Lp[hy + dy, hx + dx]; ringL = Lp[ring]
num['c_seam'].update({"source_L_std": round(float(srcL.std() * 255), 3), "hole_ring_L_std": round(float(ringL.std() * 255), 3),
                      "source_bbox": [int(hx.min() + dx), int(hy.min() + dy), int(hx.max() + dx), int(hy.max() + dy)]})

# ---------------- contact sheets ----------------
def font(sz):
    for f in ('C:/Windows/Fonts/consola.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def panel(img, scale, label, f):
    im = Image.fromarray(q8(img)).resize((img.shape[1] * scale, img.shape[0] * scale), Image.NEAREST)
    can = Image.new('RGB', (im.width, im.height + 16), (20, 20, 24)); can.paste(im, (0, 16))
    ImageDraw.Draw(can).text((3, 1), label, fill=(255, 255, 255), font=f); return can


def sheet(panels, cols, gap=6):
    w = max(p.width for p in panels); h = max(p.height for p in panels)
    rows = (len(panels) + cols - 1) // cols
    S = Image.new('RGB', (cols * (w + gap) + gap, rows * (h + gap) + gap), (60, 60, 70))
    for i, p in enumerate(panels):
        S.paste(p, (gap + (i % cols) * (w + gap), gap + (i // cols) * (h + gap)))
    return S


def flat(layer_rgba, x, y, ground, crop):
    cx0, cy0, cx1, cy1 = crop
    base = np.ones((Hp, Wp, 3), np.float32) * np.array(ground, np.float32)
    return over(base, layer_rgba, x, y)[cy0:cy1, cx0:cx1]


for scale, crop, name in ((1, (1600, 240, 1800, 360), 'contact_S01_1x.png'), (4, (1672, 268, 1762, 338), 'contact_S01_4x.png')):
    f = font(12)
    cx0, cy0, cx1, cy1 = crop
    ps = [panel(plate[cy0:cy1, cx0:cx1], scale, 'plate (source)', f),
          panel(clean[cy0:cy1, cx0:cx1], scale, 'plate + S01-under (stone removed)', f),
          panel(rest[cy0:cy1, cx0:cx1], scale, 'rest = plate+under+stone', f),
          panel(np.clip(np.abs(rest - plate)[cy0:cy1, cx0:cx1] * 30, 0, 1), scale, 'abs diff x30', f),
          panel(flat(S01, L['x'], L['y'], (0.08, 0.08, 0.10), crop), scale, 'S01 layer over DARK', f),
          panel(flat(S01, L['x'], L['y'], (0.92, 0.92, 0.92), crop), scale, 'S01 layer over LIGHT', f),
          panel(flat(UND, U['x'], U['y'], (0.08, 0.08, 0.10), crop), scale, 'S01-under over DARK', f),
          panel(flat(UND, U['x'], U['y'], (0.92, 0.92, 0.92), crop), scale, 'S01-under over LIGHT', f)]
    sheet(ps, 4 if scale == 1 else 4).save(f'{HERE}/{name}')

# seam sheet: wide context 1x and 4x of the repaired pool, source patch outlined
f = font(12)
wide = (1500, 238, 1800, 362)
c0 = clean[wide[1]:wide[3], wide[0]:wide[2]].copy()
srcbox = num['c_seam']['source_bbox']; hb = [int(hx.min()), int(hy.min()), int(hx.max()), int(hy.max())]
def outline(img, box, col, off):
    im = Image.fromarray(q8(img)); dr = ImageDraw.Draw(im)
    dr.rectangle([box[0] - off[0], box[1] - off[1], box[2] - off[0], box[3] - off[1]], outline=col); return np.asarray(im).astype(np.float32) / 255
c0o = outline(outline(c0, hb, (0, 255, 255), wide[:2]), srcbox, (255, 0, 255), wide[:2])
ps = [panel(plate[wide[1]:wide[3], wide[0]:wide[2]], 1, 'plate 1x', f), panel(c0, 1, 'cleaned plate 1x (stone gone)', f),
      panel(c0o, 1, 'cyan = hole, magenta = clone source', f)]
sheet(ps, 1).save(f'{HERE}/seam_S01_1x.png')
z = (1676, 270, 1760, 336)
ps = [panel(plate[z[1]:z[3], z[0]:z[2]], 4, 'plate 4x', f), panel(clean[z[1]:z[3], z[0]:z[2]], 4, 'cleaned plate 4x', f),
      panel(clean[z[1]:z[3], z[0]:z[2]] * 0 + np.clip((clean - plate)[z[1]:z[3], z[0]:z[2]] * 4 + 0.5, 0, 1), 4, 'cleaned - plate x4 (grey = same)', f)]
sheet(ps, 3).save(f'{HERE}/seam_S01_4x.png')
# 2x2 tiled repeat test: tile the cleaned crop 2x2 (a repeat seam shows at the tile joints)
t = clean[z[1]:z[3], z[0]:z[2]]
tile = np.tile(t, (2, 2, 1))
sheet([panel(tile, 4, 'cleaned crop tiled 2x2 at 4x (joints = crop edges, not fill)', f)], 1).save(f'{HERE}/seam_S01_tile4x.png')

# ---------------- (d) masks overlaid on the plate, lane cells, slab ----------------
mapjs = open(f'{WT}/js/boardxl-map.js', encoding='utf8').read()
route = re.search(r'"route_rows":\s*\[(.*?)\]', mapjs, re.S).group(1)
ROUTE = re.findall(r'"([01]+)"', route)
assert len(ROUTE) == 29 and all(len(r) == 57 for r in ROUTE)
CORN = [(577, 164), (2225, 192), (2612, 1431), (149, 1419)]
def solveH(dst):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = dst
    dx1, dx2, dx3 = x1 - x2, x3 - x2, x0 - x1 + x2 - x3; dy1, dy2, dy3 = y1 - y2, y3 - y2, y0 - y1 + y2 - y3
    den = dx1 * dy2 - dx2 * dy1; g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den
    return np.array([[x1 - x0 + g * x1, x3 - x0 + h * x3, x0], [y1 - y0 + g * y1, y3 - y0 + h * y3, y0], [g, h, 1.0]])
HF = solveH(CORN)
def to_plate(i, j):
    p = HF @ np.array([i / 57.0, j / 29.0, 1.0]); return (p[0] / p[2], p[1] / p[2])
lane_img = Image.new('L', (Wp, Hp), 0); dr = ImageDraw.Draw(lane_img)
lane_cells = []
for j in range(29):
    for i in range(57):
        if ROUTE[j][i] == '1':
            pts = [to_plate(i, j), to_plate(i + 1, j), to_plate(i + 1, j + 1), to_plate(i, j + 1)]
            if max(p[1] for p in pts) < 200 or min(p[1] for p in pts) > 420: continue
            dr.polygon(pts, fill=255); lane_cells.append((i, j))
lane = np.asarray(lane_img) > 0
lane_d = ndi.binary_dilation(lane, structure=disk(9))             # engine LANE_DILATE_PX 8.6
SLAB = (1348, 285, 1431, 345)
slab = np.zeros_like(lane); slab[SLAB[1]:SLAB[3] + 1, SLAB[0]:SLAB[2] + 1] = True
masks = {}
for pid in ('P02', 'P04', 'P05'):
    e = REP['masks'][pid]
    im = np.asarray(Image.open(f"{Z2}/{e['file']}")).astype(np.float32) / 255
    full = np.zeros((Hp, Wp), np.float32); full[e['y']:e['y'] + e['h'], e['x']:e['x'] + e['w']] = im
    masks[pid] = full
for pid in ('P03', 'P10'):
    m = json.load(open(f'{Z1}/manifest.json'))['masks']; e = [q for q in m if q['id'] == pid][0]
    im = np.asarray(Image.open(f"{Z1}/{e['file']}")).astype(np.float32) / 255
    full = np.zeros((Hp, Wp), np.float32); full[e['y']:e['y'] + e['h'], e['x']:e['x'] + e['w']] = im
    masks[pid] = full


def softness(full):
    on = full >= 0.5
    perim = int((on & ~ndi.binary_erosion(on)).sum())
    part = (full > 0) & (full < 1)
    area = float(full.sum())
    # 10-90 % width approx: count of px with 0.1<a<0.9 per boundary pixel
    mid = (full > 0.1) & (full < 0.9)
    return {"coverage_area_px (sum alpha)": round(area, 1), "bin_area_px(a>=0.5)": int(on.sum()), "bbox": [int(v) for v in (np.nonzero(full.any(0))[0][[0, -1]].tolist() + np.nonzero(full.any(1))[0][[0, -1]].tolist())],
            "partial_px(0<a<1)": int(part.sum()), "partial_frac_of_nonzero": round(float(part.sum() / (full > 0).sum()), 4),
            "perimeter_px": perim, "edge_width_10_90_px": round(float(mid.sum() / max(perim, 1)), 3),
            "partial_width_px (partial px / perimeter)": round(float(part.sum() / max(perim, 1)), 3)}


num['d_masks'] = {}
for pid, full in masks.items():
    s = softness(full)
    on = full >= 0.5
    if pid in ('P02', 'P04', 'P05'):
        ov = on & lane
        lab, n = ndi.label(ov)
        comps = []
        for k in range(1, n + 1):
            ys, xs = np.nonzero(lab == k); comps.append({"px": int(len(ys)), "bbox": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]})
        comps.sort(key=lambda c: -c['px'])
        s['lane_cell_overlap_px(a>=0.5 & undilated lane cells)'] = int(ov.sum())
        s['lane_overlap_components(top8)'] = comps[:8]
        s['lane_dilated8.6_overlap_px'] = int((on & lane_d).sum())
        s['slab_B07_box_overlap_px(a>=0.5)'] = int((on & slab).sum())
        s['slab_B07_box_px'] = int(slab.sum())
        s['slab_B07_box_alpha_sum'] = round(float(full[slab].sum()), 1)
    mxp = plate.max(-1)
    s['share_of_mask_px_not_bright_lava(max-channel<0.5)'] = round(float((on & (mxp < 0.5)).sum() / max(on.sum(), 1)), 4)
    if pid == 'P02':
        yb = np.zeros_like(on); yb[285:, :] = True
        s['P02_mask_px_below_y285_outside_slab_box'] = int((on & yb & ~slab).sum())
        s['P02_mask_px_inside_slab_box_x1348-1431_y285-345'] = int((on & slab).sum())
    num['d_masks'][pid] = s
# S01 hole in P05
hole_all = np.load(f'{HERE}/_s01_masks.npz')['body']
num['d_masks']['P05']['S01_body_px_inside_mask(a>=0.5)'] = int(((masks['P05'] >= 0.5) & hole_all).sum())
num['lane_cells_scanned'] = len(lane_cells)

# overlays
def tint(base, full, col, k=0.55):
    out = base.copy(); a = (full * k)[..., None]; out = out * (1 - a) + np.array(col, np.float32) * a; return out


COL = {'P04': (0, 1, 1), 'P02': (1, 1, 0), 'P05': (0.2, 1, 0.2)}
ov = plate.copy()
for pid in ('P04', 'P02', 'P05'):
    ov = tint(ov, masks[pid], COL[pid])
# lane outline (magenta) on the overlay
edge_l = lane & ~ndi.binary_erosion(lane)
ovl = ov.copy(); ovl[edge_l] = [1, 0, 1]
sl = np.zeros_like(slab); sl[SLAB[1]:SLAB[3] + 1, SLAB[0]:SLAB[2] + 1] = True; sl &= ~ndi.binary_erosion(sl)
ovl[sl] = [1, 1, 1]
f = font(12)
box = (960, 226, 1820, 372)
sheet([panel(plate[box[1]:box[3], box[0]:box[2]], 1, 'plate 1x', f), panel(ov[box[1]:box[3], box[0]:box[2]], 1, 'masks tinted (P04 cyan, P02 yellow, P05 green) 1x', f),
       panel(ovl[box[1]:box[3], box[0]:box[2]], 1, 'same + lane cells (magenta outline) + B07 slab (white box) 1x', f)], 1).save(f'{HERE}/masks_overlay_1x.png')
ps = []
for pid, bx in (('P04', (990, 238, 1290, 366)), ('P02', (1326, 232, 1460, 354)), ('P05', (1500, 238, 1800, 364))):
    ps.append(panel(ovl[bx[1]:bx[3], bx[0]:bx[2]], 3, f'{pid} mask + lane outline + slab, 3x  ({bx[0]},{bx[1]})', f))
    ps.append(panel(plate[bx[1]:bx[3], bx[0]:bx[2]], 3, f'{pid} plate, 3x', f))
sheet(ps, 2).save(f'{HERE}/masks_overlay_3x.png')
# mask alpha as grey for the edge-softness look (P03 vs new)
gs = []
for pid in ('P03', 'P04', 'P02', 'P05'):
    ys, xs = np.nonzero(masks[pid] > 0); c = masks[pid][ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    gs.append(panel(np.repeat(c[..., None], 3, 2), 2, f'{pid} alpha 2x', f))
sheet(gs, 2).save(f'{HERE}/masks_alpha_2x.png')

json.dump(num, open(f'{HERE}/numbers.json', 'w'), indent=1)
print(json.dumps(num, indent=1)[:6000])

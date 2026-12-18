"""gateotty v2 DELTA - phone occluder (Floor gate v2 (2) + v2fix2 parapet) and the desktop/phone REST clauses. Own instrument.
Phone px = bastion px. Wheel = carriage alpha > 0.5 within 24 px of hub_rear (geometry_d14 (235,1308) - carriage d14 placement
(127,1125) = plate (108,183)), mapped per frame through the carriage quad's own affine. BLOCK = the painted front block =
morphological closing (41 px ellipse) of occluder alpha > 0.5, which fills the scoop; SCOOP = BLOCK & occluder < 0.5.
Writes numbers_occ_phone.json, rest_*.npy (for the cross-rig rest diff) and looks."""
import json, os
import numpy as np, cv2
from PIL import Image
from scipy.signal import savgol_filter
from rast3 import *

D14 = np.asarray(Image.open(os.path.join(KENO, 'art/r3/backdrop/desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
seqn = json.load(open(os.path.join(HERE, 'numbers_cannon_seq.json')))
atl = open(os.path.join(RIG, 'swoob_rig_v2.atlas')).read().split('\n')
BOUNDS = {atl[i - 1].strip(): [int(v) for v in l.split(':')[1].split(',')] for i, l in enumerate(atl) if l.strip().startswith('bounds:')}
GUN = ('carriage', 'barrel'); MUZ = ('muzzle_a', 'muzzle_b')
out = {}
q8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.int16)


def iso(f, view, W, H, names): return raster(f['quads'], view, W, H, only=lambda s: s in names)[..., 3]


def plate_to_win(q, px, X0, Y0):
    """plate px (x,y) of a region quad -> window px, via the affine atlas px -> world from 3 uv/vert pairs."""
    us = [q['uvs'][i] * AW for i in (0, 2, 4)]; vs = [q['uvs'][i] * AH for i in (1, 3, 5)]
    src = np.float32([[us[i], vs[i]] for i in range(3)]); dst = np.float32([[q['verts'][2 * i], q['verts'][2 * i + 1]] for i in range(3)])
    M = cv2.getAffineTransform(src, dst)
    rx, ry = BOUNDS[q['name']][:2] if q['name'] in BOUNDS else BOUNDS[q['slot'] + '_bl'][:2]
    w = M @ np.array([rx + px[0], ry + px[1], 1.0])
    return w[0] - X0, -w[1] - Y0


# ---------------- desktop REST clause: 0 px changed outside the footprint (vs d14), decomposed
for g in ('bl', 'br'):
    X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0)
    bg = np.zeros((H, W, 3), np.float32); sx0, sy0 = max(0, X0), max(0, Y0); sx1, sy1 = min(2752, X0 + W), min(1536, Y0 + H)
    bg[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    r = quads(f'rest_{g}')[0]
    comp = over_rgb(bg, raster(r['quads'], view, W, H)); np.save(os.path.join(HERE, f'rest_{g}.npy'), comp)
    comp_ns = over_rgb(bg, raster(r['quads'], view, W, H, skip=lambda s: s == 'shadow'))
    fp = iso(r, view, W, H, GUN) > 1 / 255; sha = iso(r, view, W, H, ('shadow',))
    d = np.abs(q8(comp) - q8(bg)).max(-1); dns = np.abs(q8(comp_ns) - q8(bg)).max(-1)
    o = ~fp
    out[f'rest_{g}'] = {'outside_fp_px_changed_ge1': int(((d >= 1) & o).sum()), 'outside_fp_px_changed_gt2': int(((d > 2) & o).sum()),
                        'outside_fp_max_lsb': int(d[o].max()), 'of_which_under_shadow_alpha_gt0': int(((d >= 1) & o & (sha > 0)).sum()),
                        'without_shadow_layer: outside_fp_px_changed_ge1': int(((dns >= 1) & o).sum()), 'without_shadow_layer: max_lsb': int(dns[o].max())}
# ---------------- phone
g = 'phone'; X0, Y0, W, H = seqn[g]['window']; view = (1, -1, -X0, -Y0)
host = np.zeros((H, W, 3), np.float32) + 0.1
BAST = np.asarray(Image.open(os.path.join(RIG, 'images', 'bastion_bl.png')).convert('RGBA')).astype(np.float32) / 255
bast = np.zeros((H, W, 3), np.float32); # place bastion plate (bastion px == world (x, -y)); window origin (X0, Y0)
ys, xs = slice(max(0, -Y0), min(H, BAST.shape[0] - Y0)), slice(max(0, -X0), min(W, BAST.shape[1] - X0))
bast[ys, xs] = BAST[ys.start + Y0:ys.stop + Y0, xs.start + X0:xs.stop + X0, :3]
r = quads('rest_phone')[0]
comp = over_rgb(host, raster(r['quads'], view, W, H)); np.save(os.path.join(HERE, 'rest_phone.npy'), comp)
occ_r = iso(r, view, W, H, ('occluder',)); gun_r = iso(r, view, W, H, GUN); car_r = iso(r, view, W, H, ('carriage',))
block = cv2.morphologyEx((occ_r > 0.5).astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41))) > 0
scoop = block & (occ_r < 0.5)
carq = next(q for q in r['quads'] if q['slot'] == 'carriage')
hub = plate_to_win(carq, (108, 183), X0, Y0)
yy, xx = np.mgrid[0:H, 0:W]
wheel_r = (car_r > 0.5) & (np.hypot(xx + 0.5 - hub[0], yy + 0.5 - hub[1]) <= 24)
d = np.abs(q8(comp) - q8(bast)).max(-1)
stone = (occ_r > 0.5)
P = out['phone'] = {
    'rest_occluder_over_gun_px(a>1/255 both)': int(((occ_r > 1 / 255) & (gun_r > 1 / 255)).sum()),
    'rest_occluder_over_gun_px(a>0.5 both)': int(((occ_r > 0.5) & (gun_r > 0.5)).sum()),
    'rest_occluder_over_wheel_px(a>1/255)': int(((occ_r > 1 / 255) & wheel_r).sum()),
    'rest_hub_win_px': [round(hub[0], 1), round(hub[1], 1)], 'rest_wheel_px': int(wheel_r.sum()),
    'rest_wheel_in_block_px (sits in front of stone, in the scoop)': int((wheel_r & block).sum()),
    'rest_stone_block_vs_bastion: px_gt2_lsb': int(((d > 2) & stone).sum()), 'rest_stone_block_vs_bastion: max_lsb': int(d[stone].max()),
    'rest_stone_block_px': int(stone.sum()), 'scoop_px': int(scoop.sum())}
# ---------------- recoil: rear wheel vs parapet, every frame
rows = []
for sq, fire in (('normal', 60.0), ('turbo', 40.0)):
    for f in quads(f'{sq}_{g}'):
        car = iso(f, view, W, H, ('carriage',)); occ = iso(f, view, W, H, ('occluder',))
        cq = next(q for q in f['quads'] if q['slot'] == 'carriage'); hb = plate_to_win(cq, (108, 183), X0, Y0)
        wh = (car > 0.5) & (np.hypot(xx + 0.5 - hb[0], yy + 0.5 - hb[1]) <= 24)
        inb = wh & block; vis_scoop = wh & scoop
        rows.append({'seq': sq, 't': round(f['t'] - fire, 2), 'wheel_px': int(wh.sum()), 'wheel_in_block_px': int(inb.sum()),
                     'hidden_frac_in_block': round(float((occ[inb] >= 0.5).mean()), 3) if inb.any() else None,
                     'wheel_visible_in_scoop_px': int(vis_scoop.sum()), 'wheel_in_block_outside_scoop_visible_px': int((inb & ~scoop & (occ < 0.5)).sum()),
                     'hub': [round(hb[0], 1), round(hb[1], 1)]})
P['recoil_rows'] = rows
pk = max(rows, key=lambda r: r['wheel_in_block_px'])
P['recoil_peak'] = pk
P['max_visible_in_scoop_px'] = max(r['wheel_visible_in_scoop_px'] for r in rows)
P['max_wheel_visible_in_block_outside_scoop_px'] = max(r['wheel_in_block_outside_scoop_visible_px'] for r in rows)
# ---------------- occluder top edge raggedness (plate), per component, visible columns = gun px within 3 px below the edge in any frame
_opf = os.path.join(RIG, 'images', 'occluder_phone.png'); _opf = _opf if os.path.exists(_opf) else os.path.join(RIG, 'images', 'occluder_bl.png'); P['occluder_plate'] = os.path.basename(_opf)
OP = np.asarray(Image.open(_opf).convert('RGBA')).astype(np.float32) / 255
A = OP[..., 3]
ncomp, lab_, st, _ = cv2.connectedComponentsWithStats((A > 0.5).astype(np.uint8), 8)
oq = next(q for q in r['quads'] if q['slot'] == 'occluder')
ox, oy = int(round(min(oq['verts'][0::2]))) - X0, int(round(-max(oq['verts'][1::2]))) - Y0   # plate top-left in window px
gun_any = np.zeros((H, W), bool)
for sq in ('normal', 'turbo'):
    for f in quads(f'{sq}_{g}'): gun_any |= iso(f, view, W, H, GUN) > 0.5
edge = {}
rng = np.random.default_rng(5)
for c in range(1, ncomp):
    if st[c, 4] < 200: continue
    m = lab_ == c; cols = np.nonzero(m.any(0))[0]
    ytop, vis = [], []
    for x in cols:
        col = A[:, x] * m[:, x]; y0 = int(np.argmax(col >= 0.5))
        yf = y0 - (col[y0] - 0.5) / max(1e-6, col[y0] - (col[y0 - 1] if y0 > 0 else 0)) if y0 > 0 else float(y0)
        ytop.append(yf)
        wy, wx = oy + y0, ox + x
        vis.append(bool(gun_any[max(0, wy - 1):wy + 4, wx].any()) if 0 <= wx < W else False)
    ytop = np.array(ytop); vis = np.array(vis)
    def stats(y, sel):
        sm = savgol_filter(y, 15, 2, mode='interp'); dev = y - sm
        gs = cv2.GaussianBlur(y.astype(np.float32).reshape(1, -1), (0, 0), 3).ravel(); dg = y - gs
        return {'cols': int(sel.sum()), 'rms_SG15': round(float(np.sqrt((dev[sel] ** 2).mean())), 3) if sel.any() else None,
                'max_SG15': round(float(np.abs(dev[sel]).max()), 3) if sel.any() else None,
                'rms_gauss3': round(float(np.sqrt((dg[sel] ** 2).mean())), 3) if sel.any() else None}
    e = {'x_range_plate': [int(cols[0]), int(cols[-1])], 'all_columns': stats(ytop, np.ones(len(cols), bool)), 'visible_columns': stats(ytop, vis)}
    for j in (2, 3):
        yj = ytop + np.round(rng.uniform(-j, j, len(ytop)))
        e[f'control_jitter_pm{j}_all(must FAIL >1)'] = stats(yj, np.ones(len(cols), bool))
    edge[f'component_{c}_area{st[c, 4]}'] = e
P['occluder_top_edge'] = edge
# ---------------- looks: rest and recoil peak, x4 zoom around the block
pkf = min(quads(f"{pk['seq']}_{g}"), key=lambda f: abs(f['t'] - (pk['t'] + (60 if pk['seq'] == 'normal' else 40))))
by, bx = np.nonzero(block); y0_, y1_, x0_, x1_ = by.min() - 30, by.max() + 10, bx.min() - 10, bx.max() + 10
tiles = []
for f in (r, pkf):
    full = over_rgb(host, raster(f['quads'], view, W, H)); v = full.copy()
    ed = cv2.morphologyEx(block.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
    v[ed] = [0, 1, 1]
    tiles.append(np.hstack([full[y0_:y1_, x0_:x1_], v[y0_:y1_, x0_:x1_]]))
save(os.path.join(HERE, 'look_occ_phone_rest_peak_x3.png'), np.kron(np.vstack(tiles), np.ones((3, 3, 1))))
json.dump(out, open(os.path.join(HERE, 'numbers_occ_phone.json'), 'w'), indent=1)
print(json.dumps({k: v for k, v in out.items() if k != 'phone'}, indent=0))
print(json.dumps({k: v for k, v in P.items() if k != 'recoil_rows'}, indent=0))

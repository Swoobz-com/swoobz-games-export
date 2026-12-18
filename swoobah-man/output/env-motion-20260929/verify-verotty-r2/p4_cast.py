"""P4: thief + cyan in the frames = r4 sheet cells (engine emulator drive) + the C light pass? Foot contact vs walk cycle; wrap."""
import json, math, sys
import numpy as np
from PIL import Image
from skimage import color as skc
from vm_common import *
sys.dont_write_bytecode = True
sys.path.insert(0, str(GAME / 'output' / 'cast-s49-sheets-r4' / 'tools'))
import s49_sim as SIM
R4 = GAME / 'output' / 'cast-s49-sheets-r4'
SH = json.loads((R4 / 'sheets.json').read_text())
G = {(c['c'], c['r']): c for c in json.loads((LIGHT / 'build' / 'geometry-desktop.json').read_text())['cells']}
H, W = 846, 1568
setup = json.loads((WORK / 'build' / 'setup.json').read_text())

def expand(route):
    cells = [tuple(route[0])]
    for a, b in zip(route[:-1], route[1:]):
        dc, dr = int(np.sign(b[0] - a[0])), int(np.sign(b[1] - a[1])); c = tuple(a)
        while c != tuple(b):
            c = (c[0] + dc, c[1] + dr); cells.append(c)
    return cells
cells = expand(setup['thief_route'])
path = SIM.Path({c: (float(c[0]), float(c[1])) for c in cells}, cells)
TF = SIM.run_thief(path, NF, face='D', k_in=0, breaks='schedule')
_img = {}
def cell(fig, rec, view, n, flip):
    J = SH['figures'][fig]['clips'][rec][view]
    if J['file'] not in _img:
        _img[J['file']] = np.asarray(Image.open(R4 / J['file']).convert('RGBA')).astype(np.float32) / 255
    im = _img[J['file']]; cw, ch = J['cell']
    if isinstance(n, str):
        grid = J['s49']['grid']
        if n not in grid:
            nn, wf = map(int, n.split(',')); c_ = [k for k in grid if int(k.split(',')[0]) == nn] or list(grid)
            n = min(c_, key=lambda k: abs(int(k.split(',')[1]) - wf))
        idx = grid[n]
    else:
        idx = int(n) % J['frames']
    c = im[:ch, idx * cw:(idx + 1) * cw]
    return (c[:, ::-1] if flip else c), J
def at(gx, gy):
    c0, r0 = int(math.floor(gx)), int(math.floor(gy)); fx, fy = gx - c0, gy - r0
    def g(c, r):
        k = G[(min(max(c, 0), 56), min(max(r, 0), 28))]; return np.array([k['x'], k['y'], min(k['sw'], k['sh'])])
    v = g(c0, r0) * (1 - fx) * (1 - fy) + g(c0 + 1, r0) * fx * (1 - fy) + g(c0, r0 + 1) * (1 - fx) * fy + g(c0 + 1, r0 + 1) * fx * fy
    return v
def premul(t, w, h):
    a = t[..., 3:4]; pre = np.concatenate([t[..., :3] * a, a], -1)
    ch = [np.asarray(Image.fromarray(pre[..., k].astype(np.float32), 'F').resize((w, h), Image.LANCZOS)) for k in range(4)]
    p = np.clip(np.stack(ch, -1), 0, 1); a2 = p[..., 3:4]
    return np.concatenate([np.where(a2 > 1e-4, p[..., :3] / np.maximum(a2, 1e-4), 0), a2], -1)
def sprite(fig, rec, view, n, flip, pos):
    c, J = cell(fig, rec, view, n, flip)
    x, y, s = at(*pos); kk = s / 27.5
    rw, rh = round(J['cell_board'][0] * kk), round(J['cell_board'][1] * kk)
    rx, ry = rw / J['cell_board'][0], rh / J['cell_board'][1]
    rootx = J['root_board'][0] if not flip else J['cell_board'][0] - J['root_board'][0]
    dx, dy = int(round(x - rootx * rx)), int(round(y - J['root_board'][1] * ry))
    return premul(c, rw, rh), (dx, dy), (x, y)

still = load_u8(LIGHT / 'img-r3' / 'board-desktop-C.png')
res = {'thief': {}, 'passcheck': {}}
rows = []; contact = []
L_raw_all, L_out_all, dh_all, cr_all = [], [], [], []
for k in range(NF):
    if k % 60 == 0: stop_check()
    f = TF[k]
    rec, skin, flip, n = SIM.pick_thief_v5(f['sn'])
    t, (dx, dy), (x, y) = sprite('thief', rec, skin, n, flip, f['pos'])
    h, w = t.shape[:2]
    alpha = t[..., 3]
    ys, xs = np.nonzero(alpha >= 0.5)
    by = ys.max(); bot = xs[ys >= by - 1]
    contact.append({'k': k, 'rec': rec, 'n': n, 'root_x': x, 'root_y': y, 'dx': dx, 'foot_xmin': int(bot.min() + dx), 'foot_xmax': int(bot.max() + dx), 'foot_y': int(by + dy)})
    if k % 12 == 0 or k in (0, 1, 718, 719):
        Fr = load_u8(WORK / 'frames-r2' / 'desktop-reduced' / ('f%04d.png' % k)).astype(np.float32) / 255
        core = alpha >= 0.98
        ys_, xs_ = np.nonzero(core)
        frame_px = Fr[ys_ + dy, xs_ + dx]
        raw = t[..., :3][core]
        lr = skc.rgb2lab(raw[None])[0]; lo = skc.rgb2lab(frame_px[None])[0]
        pred = lr[:, 0] + 4.0 * np.sin(np.pi * np.clip(lr[:, 0], 0, 95) / 95.0) * (lr[:, 0] <= 95)
        Cr, Co = np.hypot(lr[:, 1], lr[:, 2]), np.hypot(lo[:, 1], lo[:, 2])
        sel = Cr > 12
        dh = np.abs(((np.degrees(np.arctan2(lo[sel, 2], lo[sel, 1])) - np.degrees(np.arctan2(lr[sel, 2], lr[sel, 1])) + 180) % 360) - 180)
        rows.append({'k': k, 'rec': rec, 'n_core': int(core.sum()), 'L_resid_vs_curve_median': round(float(np.median(np.abs(lo[:, 0] - pred))), 2),
                     'L_resid_p95': round(float(np.quantile(np.abs(lo[:, 0] - pred), .95)), 2),
                     'hue_shift_median': round(float(np.median(dh)), 2), 'hue_shift_p95': round(float(np.quantile(dh, .95)), 2), 'chroma_ratio_median': round(float(np.median(Co[sel] / Cr[sel])), 3),
                     'raw_vs_frame_mean8': round(float(np.abs(raw - frame_px).mean() * 255), 2)})
res['thief']['sampled'] = rows
res['thief']['worst'] = {q: max(r[q] for r in rows) for q in ('L_resid_vs_curve_median', 'L_resid_p95', 'hue_shift_median')}
res['thief']['chroma_ratio_range'] = [min(r['chroma_ratio_median'] for r in rows), max(r['chroma_ratio_median'] for r in rows)]
# foot slip: straight walk segments (plain 'move' frames), per art-frame change: world foot extent vs root advance
seg = [c for c in contact if c['rec'] == 'move']
slips = []
for a, b in zip(seg[:-1], seg[1:]):
    if b['k'] != a['k'] + 1: continue
    droot = math.hypot(b['root_x'] - a['root_x'], b['root_y'] - a['root_y'])
    if abs(b['root_y'] - a['root_y']) > 0.5: continue        # horizontal segments only (side view: feet readable along x)
    same_cell = a['n'] == b['n']
    slips.append({'k': a['k'], 'same_art': same_cell, 'droot': round(droot, 2),
                  'd_back_foot': b['foot_xmax'] - a['foot_xmax'] if b['root_x'] < a['root_x'] else b['foot_xmin'] - a['foot_xmin']})
chg = [s for s in slips if not s['same_art']]
res['thief']['walk_frames_horizontal'] = len(slips)
res['thief']['root_px_per_frame_median'] = round(float(np.median([s['droot'] for s in slips])), 2) if slips else None
res['thief']['art_change_steps'] = len(chg)
res['thief']['heel_move_on_art_change_px_median'] = float(np.median([abs(s['d_back_foot']) for s in chg])) if chg else None
res['thief']['heel_move_on_hold_px_median'] = float(np.median([abs(s['d_back_foot']) for s in slips if s['same_art']])) if slips else None
res['thief']['wrap'] = {'k719': contact[-1], 'k0': contact[0], 'pos719': list(TF[-1]['pos']), 'pos0': list(TF[0]['pos'])}
(HERE / 'p4-cast.json').write_text(json.dumps(res, indent=1, default=float))
print(json.dumps({k: v for k, v in res['thief'].items() if k != 'sampled'}, default=float))

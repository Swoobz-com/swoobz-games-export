"""gateotty v2 - impact gates on REAL board captures (task 4 + 5). Own cell finder, own rasteriser, own G-FIRE-v2 terms
from the RULING-GUNS text, adversarial controls. Writes verify/numbers_impact2.json + strips."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
from rast2 import *

SH = os.path.join(KENO, 'output', 'shots-s7r2')
RAFT = np.asarray(Image.open(os.path.join(KENO, 'art', 'r3', 'deck', 'raft_cell.png')).convert('RGBA')).astype(np.float32)
# (capture, dpr, target CSS cell width, render dpr, approx cell box in capture px (x0,y0,w), label, pitch direction to neighbours)
HOSTS = {
    'desk88_dpr1_boat13': ('desktop-picked.png', 1.0, 88.0, 1.0, (725, 325, 90), 'boat'),
    'desk88_dpr2_boat13': ('desktop-picked.png', 1.0, 88.0, 2.0, (725, 325, 90), 'boat'),
    'desk88_dpr2_raft21': ('desktop-picked.png', 1.0, 88.0, 2.0, (725, 415, 90), 'raft'),
    'phone60_dpr3_boat13': ('iphone14pro-picked.png', 3.0, 60.0, 3.0, (488, 568, 196), 'boat'),
    'phone60_dpr3_raft18': ('iphone14pro-picked.png', 3.0, 60.0, 3.0, (488, 758, 196), 'raft'),
}


def find_cell(cap, x0, y0, w):
    best = None
    for sw in np.arange(w * 0.95, w * 1.05, 1.0):
        sh = sw * 320 / 352
        t = cv2.resize(RAFT, (int(round(sw)), int(round(sh))), interpolation=cv2.INTER_AREA)
        m = (t[..., 3] > 250).astype(np.float32); hh, ww = m.shape
        m[int(hh * .15):int(hh * .85), int(ww * .18):int(ww * .82)] = 0
        reg = cap[max(0, y0 - 14):y0 + hh + 14, max(0, x0 - 14):x0 + ww + 14]
        r = cv2.matchTemplate(reg, t[..., :3], cv2.TM_SQDIFF, mask=np.repeat(m[..., None], 3, -1))
        mn, _, loc, _ = cv2.minMaxLoc(r)
        e = mn / m.sum() / 3
        if best is None or e < best[0]:
            best = (e, max(0, x0 - 14) + loc[0], max(0, y0 - 14) + loc[1], ww, hh)
    return best


def lab(x):
    return rgb2lab(np.clip(x, 0, 1))


def hsv(x):
    h = cv2.cvtColor((np.clip(x, 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
    return h[..., 0] * 360 / 256, h[..., 1] / 255


def terms(frame, base, box, roi):
    Lf, Lb = lab(frame), lab(base)
    de = deltaE_ciede2000(Lf, Lb); dL = Lf[..., 0] - Lb[..., 0]
    H, S = hsv(frame)
    cell = box.sum()
    ch_roi = (de >= 15) & roi; ch_box = (de >= 15) & box
    fire = (H >= 15) & (H <= 55) & (S >= 0.55)
    # proposed (c'): internal value structure of the changed set, host-independent: px whose L* differs from the changed-set median by >= 25
    if ch_roi.sum() > 10:
        med = np.median(Lf[..., 0][ch_roi]); cprime = ((np.abs(Lf[..., 0] - med) >= 25) & ch_roi).sum() / cell * 100
        up = ((dL >= 25) & roi).sum() / cell * 100
    else:
        cprime = 0.0; up = 0.0
    return dict(a_roi=round(float(ch_roi.sum() / cell * 100), 1), a_box=round(float(ch_box.sum() / cell * 100), 1),
                b_roi=round(float((ch_roi & fire).sum() / max(1, ch_roi.sum()) * 100), 1), b_box=round(float((ch_box & fire).sum() / max(1, ch_box.sum()) * 100), 1),
                c=round(float(((np.abs(dL) >= 25) & roi).sum() / cell * 100), 1), c_up=round(float(up), 1), c_prime=round(float(cprime), 1),
                d=round(float(((frame >= 250 / 255).all(-1) & roi).sum() / cell * 100), 2),
                e=round(float(((de <= 3) & roi).sum() / roi.sum() * 100), 1))


def verdict(rows, akey, bkey, strict):
    pairs = []
    for k in range(len(rows) - 2):
        A = [rows[k], rows[k + 1]]
        if all(r[akey] >= 45 and r[bkey] >= 50 for r in A) and ((min if strict else max)(r['c'] for r in A) >= 12):
            pairs.append(k)
    d = all(r['d'] <= 2 for r in rows[:-1]); e = rows[-1]['e'] >= 97
    return dict(pairs=pairs, d=d, e=e, PASS=bool(pairs) and d and e)


def verdict_prime(rows, akey, bkey):
    pairs = [k for k in range(len(rows) - 2) if all(r[akey] >= 45 and r[bkey] >= 50 for r in rows[k:k + 2]) and max(r['c_prime'] for r in rows[k:k + 2]) >= 12]
    return bool(pairs) and all(r['d'] <= 2 for r in rows[:-1]) and rows[-1]['e'] >= 97


out = {}
strips = []
for name, (capf, cdpr, css, rdpr, approx, kind) in HOSTS.items():
    cap = np.asarray(Image.open(os.path.join(SH, capf)).convert('RGB')).astype(np.float32)
    e, bx, by, bw, bh = find_cell(cap, *approx)
    cw = css * rdpr                       # target cell width in render px
    f = cw / bw                           # capture -> render resample
    n = int(round(cw * 3.4)) // 2 * 2     # canvas 3.4 cells wide, centred on the struck cell
    cx, cy = bx + bw / 2, by + bh / 2
    M = np.float32([[f, 0, n / 2 - f * cx + (f - 1) * 0.5], [0, f, n / 2 - f * cy + (f - 1) * 0.5]])
    base = cv2.warpAffine(cap / 255, M, (n, n), flags=cv2.INTER_AREA if f < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0, 1)
    ch = bh * f
    X0, Y0 = n / 2 - cw / 2, n / 2 - ch / 2
    box = np.zeros((n, n), bool); box[int(round(Y0)):int(round(Y0 + ch)), int(round(X0)):int(round(X0 + cw))] = True
    rg = int(round(0.15 * cw)); roi = np.zeros((n, n), bool); roi[int(round(Y0)) - rg:int(round(Y0 + ch)) + rg, int(round(X0)) - rg:int(round(X0 + cw)) + rg] = True
    s = cw / 100.0; view = (s, -s, n / 2, n / 2)
    # pitch from the capture grid: desktop gap 8 CSS, phone gap 4 CSS (arcade.css board gap), in render px
    gap = (8.0 if cdpr == 1.0 else 4.0) * rdpr * (css / (bw / cdpr))
    px_, py_ = cw + gap, ch + gap
    # neighbour numeral ink: cream glyph (L709 > 180, S < .42) components centred in each neighbour box, + their dark outline (dilate 1 px)
    H_, S_ = hsv(base); Lm = lum(base) * 255
    cream = (Lm > 180) & (S_ < 0.42)
    ink = {}
    for side, (dx, dy) in {'left': (-1, 0), 'right': (1, 0), 'up': (0, -1), 'down': (0, 1)}.items():
        nb = np.zeros((n, n), bool); nx0, ny0 = X0 + dx * px_, Y0 + dy * py_
        nb[max(0, int(round(ny0))):int(round(ny0 + ch)), max(0, int(round(nx0))):int(round(nx0 + cw))] = True
        k_, labs, st, cen = cv2.connectedComponentsWithStats((cream & nb).astype(np.uint8), 8)
        keep = np.zeros((n, n), bool)
        for q in range(1, k_):
            qx, qy = cen[q]
            if st[q, cv2.CC_STAT_AREA] >= 8 * rdpr and nx0 + .2 * cw <= qx <= nx0 + .8 * cw and ny0 + .15 * ch <= qy <= ny0 + .85 * ch:
                keep |= labs == q
        keep = cv2.dilate(keep.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        ys, xs = np.nonzero(keep)
        inset = None
        if len(xs):
            inset = {'left': (nx0 + cw - xs.max()) / cw, 'right': (xs.min() - nx0) / cw, 'up': (ny0 + ch - ys.max()) / ch, 'down': (ys.min() - ny0) / ch}[side]
        ink[side] = (keep, None if inset is None else round(float(inset), 3))
    R = out[name] = {'host': capf, 'kind': kind, 'match_err': round(float(e), 1), 'cell_capture_px': [int(bx), int(by), int(bw), int(bh)],
                     'cell_render_px': [round(cw, 1), round(ch, 1)], 'render_dpr': rdpr, 'ink_px': {k: int(v[0].sum()) for k, v in ink.items()},
                     'ink_inset_cells': {k: v[1] for k, v in ink.items()}}
    # ---- G-FIRE-v2 at 24 fps midpoints + 292.5
    fr24 = quads('hit24')
    rows = []; comps = []
    for fq in fr24:
        comp = raster(fq['quads'], view, n, n, base=base)[..., :3]
        r = terms(comp, base, box, roi); r['t'] = round(fq['t'], 1); rows.append(r); comps.append(comp)
    R['gfire_rows'] = rows
    R['verdict_maker_reading(a,b in ROI; c on either)'] = verdict(rows, 'a_roi', 'b_roi', False)
    R['verdict_strict(a,b in box; c on both)'] = verdict(rows, 'a_box', 'b_box', True)
    R['verdict_with_c_prime'] = verdict_prime(rows, 'a_roi', 'b_roi')
    # ---- controls: flat #F58220 disc at d x cell width, present on 2 consecutive frames, gone at 292
    ctl = {}
    for dfrac in (0.6, 0.8, 1.0, 1.2, 1.4):
        img = base.copy()
        cv2.circle(img, (n // 2, n // 2), int(round(dfrac / 2 * cw)), (0xF5 / 255, 0x82 / 255, 0x20 / 255), -1, lineType=cv2.LINE_AA)
        r = terms(img, base, box, roi)
        rr = [r, r] + [terms(base, base, box, roi)] * 0 + [terms(base, base, box, roi)]
        rr = [r, r, r, r, r, r, r, terms(base, base, box, roi)]
        ctl[f'disc_{dfrac}'] = dict(r, gate_maker=verdict(rr, 'a_roi', 'b_roi', False)['PASS'], gate_strict=verdict(rr, 'a_box', 'b_box', True)['PASS'],
                                    gate_c_prime=verdict_prime(rr, 'a_roi', 'b_roi'))
        if dfrac in (0.6, 1.0): comps.append(img)
    # two-tone disc (orange ring + pale yellow core 40 %): a painted-looking but flat control
    img = base.copy(); cv2.circle(img, (n // 2, n // 2), int(round(0.5 * cw)), (0xF5 / 255, 0x82 / 255, 0x20 / 255), -1, lineType=cv2.LINE_AA)
    cv2.circle(img, (n // 2, n // 2), int(round(0.2 * cw)), (0xFE / 255, 0xFE / 255, 0xA9 / 255), -1, lineType=cv2.LINE_AA)
    r = terms(img, base, box, roi); rr = [r] * 7 + [terms(base, base, box, roi)]
    ctl['twotone_1.0'] = dict(r, gate_maker=verdict(rr, 'a_roi', 'b_roi', False)['PASS'], gate_strict=verdict(rr, 'a_box', 'b_box', True)['PASS'], gate_c_prime=verdict_prime(rr, 'a_roi', 'b_roi'))
    R['controls'] = ctl
    # ---- neighbour ink overlap + spill + clear, hit and splash, 120 fps grid, FX isolation alpha
    for seqn in ('hit120', 'splash120'):
        ov = {k: 0 for k in ink}; sp = {'left': 0.0, 'right': 0.0, 'up': 0.0, 'down': 0.0}; empty_from = None
        for fq in quads(seqn):
            a = raster(fq['quads'], view, n, n)[..., 3]
            for k, (m, _) in ink.items(): ov[k] = max(ov[k], int(((a > 1 / 255) & m).sum()))
            ys, xs = np.nonzero(a > 0.02)
            if len(xs):
                sp['left'] = max(sp['left'], (X0 - xs.min()) / cw); sp['right'] = max(sp['right'], (xs.max() + 1 - X0 - cw) / cw)
                sp['up'] = max(sp['up'], (Y0 - ys.min()) / ch); sp['down'] = max(sp['down'], (ys.max() + 1 - Y0 - ch) / ch)
                empty_from = None
            elif empty_from is None and a.max() < 1 / 255:
                empty_from = fq['t']
        R[seqn] = {'ink_overlap_px_max': ov, 'spill_cells_max': {k: round(float(v), 3) for k, v in sp.items()}, 'empty_from_ms': empty_from}
    # (a) duration on the 120 fps grid (a_roi >= 45)
    dur = [fq['t'] for fq in quads('hit120') if terms(raster(fq['quads'], view, n, n, base=base)[..., :3], base, box, roi)['a_roi'] >= 45]
    R['a_roi_ge45_ms_on_120fps_grid'] = [dur[0], dur[-1]] if dur else None
    vis = [c.copy() for c in comps]
    for v in vis:
        for k, (m, _) in ink.items(): v[m & (np.arange(n)[None, :] % 2 == 0)] = [1, 0, 1]
    strip = np.hstack([cv2.resize(v, (240, 240), interpolation=cv2.INTER_AREA) for v in vis])
    strips.append(strip)
    print(name, json.dumps({k: R[k] for k in R if k.startswith('verdict')}), json.dumps(R['hit120']), R['cell_capture_px'], R['match_err'])
save(os.path.join(HERE, 'look_gfire_strips.png'), np.vstack(strips))
json.dump(out, open(os.path.join(HERE, 'numbers_impact2.json'), 'w'), indent=1)

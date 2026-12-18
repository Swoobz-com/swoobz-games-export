"""verotty r2 probe = probe_verotty.py (r1 instrument, unchanged definitions) pointed at img-r2 + the lava warden spot (28,23). Writes only into verify-verotty-r2/."""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from skimage import color as skc

HERE = Path(__file__).resolve().parent
WORK = HERE.parent
GAME = WORK.parents[1]
R4 = GAME / 'output/cast-s49-sheets-r4'
IMG = WORK / 'img-r2'
OUT = {}
VARS = ['now', 'A', 'B', 'C']

def rgb(p): return np.asarray(Image.open(p).convert('RGB'), np.float32) / 255
def rgba(p): return np.asarray(Image.open(p).convert('RGBA'), np.float32) / 255
def lab(x): return skc.rgb2lab(np.clip(x, 0, 1))
def lch(x):
    l = lab(x); return l[..., 0], np.hypot(l[..., 1], l[..., 2]), np.degrees(np.arctan2(l[..., 2], l[..., 1])) % 360
def Y(x):
    c = np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4)
    return c[..., 0] * 0.2126 + c[..., 1] * 0.7152 + c[..., 2] * 0.0722
def wcag(a, b): return (max(a, b) + 0.05) / (min(a, b) + 0.05)

G = json.loads((WORK / 'build/geometry-desktop.json').read_text())
cells = {(c['c'], c['r']): c for c in G['cells']}
W, H = 1568, 846

def premul_resize(t, w, h):
    a = t[..., 3:4]; pre = np.concatenate([t[..., :3] * a, a], -1)
    ch = [np.asarray(Image.fromarray(pre[..., k].astype(np.float32), 'F').resize((w, h), Image.LANCZOS)) for k in range(4)]
    p = np.clip(np.stack(ch, -1), 0, 1); a2 = p[..., 3:4]
    return np.concatenate([np.where(a2 > 1e-4, p[..., :3] / np.maximum(a2, 1e-4), 0), a2], -1)

def layer(t, x, y):
    L = np.zeros((H, W, 4), np.float32); h, w = t.shape[:2]
    L[y:y + h, x:x + w] = t; return L

sheets = json.loads((R4 / 'sheets.json').read_text())
def r4(fig, col, row):
    rec = sheets['figures'][fig]['clips']['idle']['front']
    sh = rgba(R4 / rec['file']); cw, ch = rec['cell']; t = sh[:ch, :cw]
    c = cells[(col, row)]; s = min(c['sw'], c['sh'])
    w = round(rec['cell_board'][0] * s / 27.5); h = round(rec['cell_board'][1] * s / 27.5)
    rx, ry = w / rec['cell_board'][0], h / rec['cell_board'][1]
    x = math.floor(c['x'] - rec['root_board'][0] * rx + 0.5); y = math.floor(c['y'] - rec['root_board'][1] * ry + 0.5)
    return layer(premul_resize(t, w, h), x, y), (x, y, w, h), t

def eng(path, col, row, rad, lift):
    t = rgba(path)[:128, :128]
    c = cells[(col, row)]; s = min(c['sw'], c['sh']); ra = rad * s
    w = round(2 * ra); x = math.floor(c['x'] - ra + 0.5); y = math.floor(c['y'] - lift * s - ra + 0.5)
    return layer(premul_resize(t, w, w), x, y), (x, y, w, w), t

FIG = {}
for fid, fig, cr in (('thief_a', 'thief', (55, 12)), ('thief_c', 'thief', (42, 6)), ('cyan_b', 'cyan', (11, 23)), ('cyan_c', 'cyan', (45, 6))):
    FIG[fid] = r4(fig, *cr)
for fid, cr in (('pink', (8, 23)), ('white', (16, 23)), ('violet', (42, 9))):
    FIG[fid] = eng(GAME / ('assets/ghosts-small/%s_D.png' % fid), *cr, 1.8889, 0.5659)
FIG['warden_bronze'] = eng(GAME / 'assets/hunter/walk_D.png', 52, 12, 1.9806, 0.1595)
FIG['wardenlava_bronze'] = eng(GAME / 'assets/hunter/walk_D.png', 28, 23, 1.9806, 0.1595)
maker_rects = json.loads((WORK / 'build-r2/figures.json').read_text())['figures']['desktop']
OUT['rects_mine_vs_maker'] = {k: {'mine': list(v[1]), 'maker': maker_rects[k]['rect']} for k, v in FIG.items()}

full = {(v, w): rgb(IMG / ('full-desktop-%s-%s.png' % (v, w))) for v in VARS for w in ('bronze', 'obsidian')}
board = {v: rgb(IMG / ('board-desktop-%s.png' % v)) for v in VARS}
alpha_all = np.zeros((H, W), np.float32)
for k, v in FIG.items(): alpha_all = np.maximum(alpha_all, v[0][..., 3])

# ---------- 3. cast identity ----------
ident = {}
for k, (L_, rect, _) in FIG.items():
    core = L_[..., 3] >= 0.98
    other = np.zeros((H, W), bool)
    for k2, v2 in FIG.items():
        if k2 != k: other |= v2[0][..., 3] > 0.02
    core &= ~other
    d_now = np.abs(full[('now', 'bronze')][core] - L_[..., :3][core]) * 255
    d_B = np.abs(full[('B', 'bronze')][core] - full[('now', 'bronze')][core]) * 255
    rec = {'n_core': int(core.sum()), 'now_vs_mysrc_mean8': round(float(d_now.mean()), 2), 'now_vs_mysrc_p99_8': round(float(np.quantile(d_now, 0.99)), 1),
           'B_vs_now_max8': round(float(d_B.max()), 2)}
    Ln = lab(full[('now', 'bronze')])[core]
    for v in ('A', 'C'):
        Lv = lab(full[(v, 'bronze')])[core]
        rec['%s_corr_Lnow' % v] = round(float(np.corrcoef(Ln[:, 0], Lv[:, 0])[0, 1]), 4)
        cn = np.hypot(Ln[:, 1], Ln[:, 2]); cv = np.hypot(Lv[:, 1], Lv[:, 2])
        hn = np.degrees(np.arctan2(Ln[:, 2], Ln[:, 1])); hv = np.degrees(np.arctan2(Lv[:, 2], Lv[:, 1]))
        dh = np.abs(((hv - hn + 180) % 360) - 180); sel = cn > 15
        rec['%s_hue_shift_med' % v] = round(float(np.median(dh[sel])), 2) if sel.any() else None
        rec['%s_chroma_ratio_med' % v] = round(float(np.median(cv[sel] / cn[sel])), 3) if sel.any() else None
        rec['%s_Lmax' % v] = round(float(Lv[:, 0].max()), 1)
        rec['%s_pct_L_gt88' % v] = round(float((Lv[:, 0] > 88).mean() * 100), 2)
        rec['%s_pct_L_gt80' % v] = round(float((Lv[:, 0] > 80).mean() * 100), 2)
        rec['%s_form_p10p90' % v] = round(float(np.quantile(Lv[:, 0], .9) - np.quantile(Lv[:, 0], .1)), 1)
        lo = (Ln[:, 0] >= 80) & (Ln[:, 0] <= 85); hi = (Ln[:, 0] > 85)
        rec['%s_inversion' % v] = {'n_src80_85': int(lo.sum()), 'n_src_gt85': int(hi.sum()),
                                   'out_med_src80_85': round(float(np.median(Lv[lo, 0])), 1) if lo.any() else None,
                                   'out_med_src_gt85': round(float(np.median(Lv[hi, 0])), 1) if hi.any() else None}
    rec['now_pct_L_gt80'] = round(float((Ln[:, 0] > 80).mean() * 100), 2)
    rec['now_form_p10p90'] = round(float(np.quantile(Ln[:, 0], .9) - np.quantile(Ln[:, 0], .1)), 1)
    rec['src_excluded_Lgt85_pct'] = round(float((Ln[:, 0] > 85).mean() * 100), 2)
    ident[k] = rec
OUT['cast_identity'] = ident

# ---------- 2. same placement across variants ----------
fp = {}
for v in VARS:
    for w in ('bronze', 'obsidian'):
        fp[(v, w)] = np.abs(full[(v, w)] - board[v]).max(-1) > 3 / 255
core_all = alpha_all >= 0.98
pl = {}
for v in VARS:
    for w in ('bronze', 'obsidian'):
        m = fp[(v, w)] & core_all; base = fp[('now', w)] & core_all
        pl['%s/%s' % (v, w)] = round(float((m & base).sum() / max((m | base).sum(), 1)), 4)
x, y, ww, hh = FIG['warden_bronze'][1]
wc = {}
for w in ('bronze', 'obsidian'):
    for v in VARS:
        m = (np.abs(full[(v, w)] - board[v]).max(-1) > 0.08)[y:y + hh, x:x + ww]
        yy, xx = np.nonzero(m); wc['%s/%s' % (v, w)] = [round(float(xx.mean() + x), 1), round(float(yy.mean() + y), 1), int(m.sum())]
OUT['placement_core_IoU_vs_now'] = pl
OUT['warden_silhouette_centroid'] = wc

# ---------- pellets ----------
on = rgb(WORK / 'build/board-desktop.png'); off = rgb(WORK / 'build/board-desktop-nomarks.png')
OUT['now_board_vs_engine_capture_max8'] = round(float(np.abs(board['now'] - on).max() * 255), 2)
pm = np.abs(on - off).max(-1) > 6 / 255
lbl, n = ndimage.label(pm)
sizes = ndimage.sum(pm, lbl, range(1, n + 1))
keep = [i + 1 for i in range(n) if 3 <= sizes[i] <= 400]
objs = ndimage.find_objects(lbl)
Yon = Y(on)
pel = {}
for v in VARS:
    Yv = Y(board[v]); vals = []; moves = 0
    for i in keep:
        sl = objs[i - 1]; sl2 = (slice(max(0, sl[0].start - 7), sl[0].stop + 7), slice(max(0, sl[1].start - 7), sl[1].stop + 7))
        m = lbl[sl2] == i
        d = ndimage.distance_transform_edt(~m)
        ann = (d >= 3) & (d <= 6) & ~(lbl[sl2] > 0)
        if ann.sum() < 5: continue
        core = Yv[sl2][m]; top = np.quantile(core, 0.8)
        vals.append(wcag(float(core[core >= top].mean()), float(np.median(Yv[sl2][ann]))))
        a1 = np.unravel_index(np.argmax(np.where(m, Yv[sl2], -1)), m.shape); a0 = np.unravel_index(np.argmax(np.where(m, Yon[sl2], -1)), m.shape)
        moves += int(abs(a1[0] - a0[0]) + abs(a1[1] - a0[1]) > 1)
    vals = np.array(vals)
    pel[v] = {'n': int(vals.size), 'median_local_wcag': round(float(np.median(vals)), 2), 'p05': round(float(np.quantile(vals, .05)), 2),
              'min': round(float(vals.min()), 2), 'n_below_1_5': int((vals < 1.5).sum()), 'peak_moved_gt1px': moves}
OUT['pellets'] = pel

# ---------- board region + lava masks (mine) ----------
im = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(im)
for c in G['cells']: dr.polygon([tuple(q) for q in c['quad']], fill=255)
boardreg = ndimage.binary_dilation(np.asarray(im) > 127, iterations=3)
def lavamask(img):
    L_, C_, h_ = lch(img)
    m = (C_ >= 50) & (h_ >= 15) & (h_ <= 85) & (L_ >= 25) & boardreg
    m = ndimage.binary_opening(m, np.ones((2, 2), bool))
    lb, nl = ndimage.label(m); sz = ndimage.sum(m, lb, range(1, nl + 1))
    return np.isin(lb, 1 + np.where(sz >= 300)[0])
lava_now = lavamask(board['now'])
pel_d = ndimage.binary_dilation(pm, iterations=2)
dist_out = ndimage.distance_transform_edt(~lava_now); dist_in = ndimage.distance_transform_edt(lava_now)
geo = {}
for v in VARS:
    lv = lavamask(board[v])
    geo[v] = {'lava_area': int(lv.sum()), 'IoU_vs_now': round(float((lv & lava_now).sum() / (lv | lava_now).sum()), 4),
              'grown_px_outside_now': int((lv & ~ndimage.binary_dilation(lava_now, iterations=1)).sum())}
OUT['lava_geometry'] = geo

# ---------- 6. edge integrity ----------
def circ_mean(hh):
    r = np.radians(hh); return float(np.degrees(np.arctan2(np.sin(r).mean(), np.cos(r).mean())) % 360)
edge = {}
for band_name, (d0, d1) in (('stone_1_3px', (0.5, 3.01)), ('stone_4_7px', (3.5, 7.01))):
    band = (dist_out > d0) & (dist_out <= d1) & boardreg & ~pel_d
    rec = {}
    for v in VARS:
        L_, C_, h_ = lch(board[v])
        ll = (C_[band] >= 60) & (h_[band] >= 20) & (h_[band] <= 75) & (L_[band] >= 40)
        rec[v] = {'n': int(band.sum()), 'L': round(float(L_[band].mean()), 1), 'C': round(float(C_[band].mean()), 1),
                  'hue_circ': round(circ_mean(h_[band]), 1), 'lava_like_pct': round(float(ll.mean() * 100), 1)}
    edge[band_name] = rec
OUT['edge_bands'] = edge
interior = dist_in > 3
def bandpass(L, s1, s2): return ndimage.gaussian_filter(L, s1) - ndimage.gaussian_filter(L, s2)
Lnow = lch(board['now'])[0]; bn = bandpass(Lnow, 0.7, 3.0)
lav = {}
for v in VARS:
    L_, C_, h_ = lch(board[v])
    b = bandpass(L_, 0.7, 3.0); hf = L_ - ndimage.gaussian_filter(L_, 1.2)
    gm = np.hypot(*np.gradient(ndimage.gaussian_filter(L_, 0.7)))
    hot = (L_ > 80) & interior
    hl, hn = ndimage.label(hot)
    lav[v] = {'midband_sd': round(float(b[interior].std()), 2), 'hf_sd': round(float(hf[interior].std()), 2),
              'grad_mean': round(float(gm[interior].mean()), 2),
              'midband_corr_vs_now': round(float(np.corrcoef(bn[interior], b[interior])[0, 1]), 3),
              'L_p10_p50_p90': [round(float(q), 1) for q in np.quantile(L_[interior], [.1, .5, .9])],
              'C_med': round(float(np.median(C_[interior])), 1), 'hue_med': round(float(np.median(h_[interior])), 1),
              'hue_p10_p90': [round(float(q), 1) for q in np.quantile(h_[interior], [.1, .9])],
              'red_hue_lt38_pct': round(float((h_[interior] < 38).mean() * 100), 1),
              'yellow_hue_gt65_L_gt75_pct': round(float(((h_[interior] > 65) & (L_[interior] > 75)).mean() * 100), 1),
              'hot_blobs_L80': int(hn), 'hot_pct': round(float(hot.sum() / interior.sum() * 100), 2)}
OUT['lava_detail'] = lav
x0, y0, x1, y1 = 270, 521, 621, 657
strip = np.concatenate([board['now'][y0:y1, x0:x1], board['C'][y0:y1, x0:x1], board['B'][y0:y1, x0:x1]], 0)
Image.fromarray((strip * 255).astype(np.uint8)).resize(((x1 - x0) * 3, (y1 - y0) * 9), Image.NEAREST).save(HERE / '_unused1.png')
x0, y0, x1, y1 = 969, 143, 1157, 317
strip = np.concatenate([board['now'][y0:y1, x0:x1], board['C'][y0:y1, x0:x1]], 1)
Image.fromarray((strip * 255).astype(np.uint8)).resize(((x1 - x0) * 6, (y1 - y0) * 3), Image.NEAREST).save(HERE / '_unused2.png')

a0 = rgba(GAME / 'output/fal/s38wob_wardenD/f000-k.png')
t0 = premul_resize(a0[62:506, 34:478], 111, 111); tile = np.zeros((128, 128, 4), np.float32); tile[8:119, 8:119] = t0
c_ = cells[(52, 12)]; s_ = min(c_['sw'], c_['sh']); ra = 1.9806 * s_; w_ = round(2 * ra)
OBS = (layer(premul_resize(tile, w_, w_), math.floor(c_['x'] - ra + 0.5), math.floor(c_['y'] - 0.1595 * s_ - ra + 0.5)),)
def obs_at(col, row):
    c2 = cells[(col, row)]; s2 = min(c2['sw'], c2['sh']); r2_ = 1.9806 * s2; w2 = round(2 * r2_)
    return layer(premul_resize(tile, w2, w2), math.floor(c2['x'] - r2_ + 0.5), math.floor(c2['y'] - 0.1595 * s2 - r2_ + 0.5))
OBSL = obs_at(28, 23)
core = (OBS[0][..., 3] >= 0.98)
OUT['obsidian_now_vs_mysrc_mean8'] = round(float((np.abs(full[('now', 'obsidian')][core] - OBS[0][..., :3][core]) * 255).mean()), 2)
# ---------- 4. contrast vs immediate surround (my ring: 3-9 px, medians, all body px) ----------
maker = json.loads((WORK / 'build-r2/measurements.json').read_text())
con = {}
for v in VARS:
    for w in ('bronze', 'obsidian'):
        img = full[(v, w)]; Yi = Y(img); Li = lab(img)
        for k, (L_, rect, _) in FIG.items():
            kk = k; a = L_[..., 3]
            if k in ('warden_bronze', 'wardenlava_bronze'):
                kk = k.split('_')[0] + '_' + w
                if w == 'obsidian':
                    a = (OBS[0] if k == 'warden_bronze' else OBSL)[..., 3]
            body = a >= 0.9
            others = (alpha_all > 0.05) & ~(a > 0.05)
            d = ndimage.distance_transform_edt(~(a > 0.5))
            ring = (d >= 3) & (d <= 9) & ~others
            yb, yr = float(np.median(Yi[body])), float(np.median(Yi[ring]))
            mref = maker['r2/%s/%s' % (v, w)]['figures'].get(kk)
            mv = mref['ring3_9']['wcag_median'] if mref else None
            con['%s/%s/%s' % (v, w, kk)] = {'wcag_mine': round(wcag(yb, yr), 2),
                                              'wcag_maker_ring3_9_median': mv,
                                              'dev_pct': round((wcag(yb, yr) / mv - 1) * 100, 1) if mv else None}
OUT['contrast'] = con

# ---------- 5. brown check reproduced with my own lava mask ----------
def brown(img, mask):
    L_, C_, h_ = lch(img); Lp, Cp, hp = L_[mask], C_[mask], h_[mask]
    br = (hp >= 25) & (hp <= 80) & (Lp <= 48) & (Cp >= 12) & (Cp <= 68)
    q = np.quantile(Lp, .87); big = Lp < q
    f, mL, mC = float(br.mean()), float(np.median(Lp[big])), float(np.median(Cp[big]))
    return {'brown_frac': round(f, 3), 'medL_big': round(mL, 1), 'medC_big': round(mC, 1),
            'pass_moved': bool(f <= .45 and mL >= 30 and mC >= 60), 'pass_first': bool(f <= .30 and mL >= 45 and mC >= 62)}
lava_mask = lava_now & ~pel_d
bc = {v: brown(board[v], lava_mask) for v in VARS}
oi = rgb(GAME / 'output/for-tim-20260915/b0/option-ii-lane-light.png')[:H]
oc = rgb(GAME / 'output/for-tim-20260915/b0/current-board.png')[:H]
def edges(x): return np.hypot(*np.gradient(ndimage.gaussian_filter(Y(x), 1)))
e_new, e_old = edges(off), edges(oc)
best = None
for dy in range(-4, 5):
    for dx in range(-4, 5):
        s = np.roll(np.roll(e_old, dy, 0), dx, 1)[10:-10, 10:-10]
        c = float(np.corrcoef(s.ravel(), e_new[10:-10, 10:-10].ravel())[0, 1])
        if best is None or c > best[0]: best = (c, dy, dx)
OUT['old_b0_alignment_best_shift'] = {'corr': round(best[0], 3), 'dy': best[1], 'dx': best[2]}
old_lava = lavamask(oc)
bc['old_current_ownmask'] = brown(oc, old_lava); bc['old_option_ii_ownmask'] = brown(oi, old_lava)
for nm, fl, fc in (('now_L_x0.85', 0.85, 1.0), ('now_L_x0.75', 0.75, 1.0), ('now_L_x0.70_C_x0.80', 0.70, 0.80)):
    Lx = lab(board['now']); Lx[..., 0] *= fl; Lx[..., 1:] *= fc
    bc[nm + '_probe'] = brown(np.clip(skc.lab2rgb(Lx), 0, 1), lava_mask)
OUT['brown'] = bc

# ---------- 7. phone ----------
Gp = json.loads((WORK / 'build/geometry-phone.json').read_text())
fpj = json.loads((WORK / 'build/figures.json').read_text())['figures']['phone']
cw, chh = Gp['capture']['canvasW'], Gp['capture']['canvasH']
onp = rgb(WORK / 'build/board-phone.png'); offp = rgb(WORK / 'build/board-phone-nomarks.png')
dp = np.abs(onp - offp).max(-1) > 6 / 255
lp, npb = ndimage.label(dp); szp = ndimage.sum(dp, lp, range(1, npb + 1))
tx, ty = fpj['thief_c']['xy']
fc = [c for c in Gp['cells'] if c['c'] == 42 and c['r'] == 6][0]
OUT['phone'] = {'canvas': [cw, chh], 'thief_c_xy': [round(tx, 1), round(ty, 1)], 'engine_cell_42_6_xy': [round(fc['x'], 1), round(fc['y'], 1)],
                'offset_from_canvas_centre_px': [round(tx - cw / 2, 1), round(ty - chh / 2, 1)],
                'largest_on_off_blob_px': int(szp.max()), 'n_blobs': int(npb),
                'cam': Gp['capture']['cam'], 'focusCell': Gp['capture']['focusCell']}
pass
print('ok')

# ---------- ghost separation (my def: median Lab of the full body, alpha >= 0.9) ----------
gh = {}
for v in VARS:
    Li = lab(full[(v, 'bronze')]); med = {}
    for k in ('pink', 'white', 'violet', 'cyan_c'):
        med[k] = np.median(Li[FIG[k][0][..., 3] >= 0.9], axis=0)
    names = list(med); pr = []
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            pr.append((a, b, float(skc.deltaE_ciede2000(med[a].reshape(1, 1, 3), med[b].reshape(1, 1, 3))[0, 0])))
    mn = min(pr, key=lambda t: t[2]); gh[v] = [mn[0], mn[1], round(mn[2], 1)]
OUT['ghost_min_dE00_mine'] = gh
pass
print('ghost', gh)

# ---------- r2 extras ----------
X = {}
# (a) band with the painted-pool interior excluded (my own hole-fill), to compare with the maker's new band
filled = ndimage.binary_fill_holes(lava_now)
eb = {}
for band_name, (d0, d1) in (('stone_1_3px_nointerior', (0.5, 3.01)), ('stone_4_7px_nointerior', (3.5, 7.01))):
    band = (dist_out > d0) & (dist_out <= d1) & boardreg & ~pel_d & ~filled
    rec = {}
    for v in VARS:
        L_, C_, h_ = lch(board[v])
        ll = (C_[band] >= 60) & (h_[band] >= 20) & (h_[band] <= 75) & (L_[band] >= 40)
        rec[v] = {'n': int(band.sum()), 'lava_like_pct': round(float(ll.mean() * 100), 2)}
    eb[band_name] = rec
# veins inside pools: how much of my r1 band was inside the filled pool, and what r1-C did there
X['edge_bands_nointerior'] = eb
b13 = (dist_out > 0.5) & (dist_out <= 3.01) & boardreg & ~pel_d
X['band1_3_share_inside_filled_pool_pct'] = round(float((b13 & filled).sum() / b13.sum() * 100), 1)
r1C = rgb(WORK / 'img' / 'board-desktop-C.png')
L_, C_, h_ = lch(r1C); outside = b13 & ~filled
X['r1C_band1_3_outside_pool_lava_like_pct'] = round(float(((C_[outside] >= 60) & (h_[outside] >= 20) & (h_[outside] <= 75) & (L_[outside] >= 40)).mean() * 100), 1)
# (b) grade halo: mean dL / dC (variant - now) on stone vs distance from the painted lava
Ln0, Cn0, _ = lch(board['now'])
stone = boardreg & ~filled & ~pel_d
prof = {}
for v in ('A', 'B', 'C'):
    Lv, Cv, _ = lch(board[v]); row = []
    for d in range(1, 21):
        m = stone & (dist_out > d - 0.5) & (dist_out <= d + 0.5)
        row.append([d, round(float((Lv - Ln0)[m].mean()), 2), round(float((Cv - Cn0)[m].mean()), 2)])
    prof[v] = row
X['grade_profile_dL_dC_by_distance'] = prof
# (c) regressions r1 -> r2
wbox = FIG['wardenlava_bronze'][1]
def outside_box(a, b, pad=30):
    d = np.abs(a - b).max(-1) * 255
    x, y, w_, h_ = wbox; d[max(0, y - pad):y + h_ + pad, max(0, x - pad):x + w_ + pad] = 0
    return round(float(d.max()), 2)
X['r1_vs_r2_now_full_bronze_max8_outside_lavawarden'] = outside_box(rgb(WORK / 'img/full-desktop-now-bronze.png'), full[('now', 'bronze')])
X['r1_vs_r2_now_board_max8'] = round(float(np.abs(rgb(WORK / 'img/board-desktop-now.png') - board['now']).max() * 255), 2)
X['r1_vs_r2_phone_now_board_max8'] = round(float(np.abs(rgb(WORK / 'img/board-phone-now.png') - rgb(IMG / 'board-phone-now.png')).max() * 255), 2)
cast_core = alpha_all >= 0.98
X['r1_vs_r2_B_castcore_max8'] = round(float((np.abs(rgb(WORK / 'img/full-desktop-B-bronze.png') - full[('B', 'bronze')]).max(-1)[cast_core & ~(FIG['wardenlava_bronze'][0][..., 3] > 0)]).max() * 255), 2)
m1 = json.loads((WORK / 'build/figures.json').read_text())['figures']
m2 = json.loads((WORK / 'build-r2/figures.json').read_text())['figures']
X['figures_json_rects_equal_r1'] = {vw: all(m1[vw][k]['rect'] == m2[vw][k]['rect'] for k in m1[vw]) for vw in ('desktop', 'phone')}
X['wardenlava_rect_mine_vs_maker'] = [list(wbox), m2['desktop']['wardenlava_bronze']['rect']]
cr1 = json.loads((WORK / 'build/crops.json').read_text())['boxes']; cr2 = json.loads((WORK / 'build-r2/crops.json').read_text())['boxes']
X['crop_boxes_r1_kept'] = all(cr2[k] == cr1[k] for k in cr1)
OUT['r2_extras'] = X
x0, y0, x1, y1 = 270, 521, 621, 657
strip = np.concatenate([board['now'][y0:y1, x0:x1], board['C'][y0:y1, x0:x1], board['B'][y0:y1, x0:x1]], 0)
Image.fromarray((strip * 255).astype(np.uint8)).resize(((x1 - x0) * 3, (y1 - y0) * 9), Image.NEAREST).save(HERE / 'edge-lava-now-C-B-3x-r2.png')
x0, y0, x1, y1 = 969, 143, 1157, 317
strip = np.concatenate([board['now'][y0:y1, x0:x1], board['C'][y0:y1, x0:x1]], 1)
Image.fromarray((strip * 255).astype(np.uint8)).resize(((x1 - x0) * 6, (y1 - y0) * 3), Image.NEAREST).save(HERE / 'crossing-now-C-3x-r2.png')
(HERE / 'probe-results-r2.json').write_text(json.dumps(OUT, indent=1))
print('r2 ok')

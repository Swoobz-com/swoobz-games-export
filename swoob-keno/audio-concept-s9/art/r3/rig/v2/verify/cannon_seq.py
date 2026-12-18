"""gateotty v2 - cannon pixel gates from my own renders (tasks 3, 6, 7).
Units: desktop 1 px = 1 backdrop px (desktop-d14.png); phone 1 px = 1 bastion px. FIRE = clip 60 ms (normal) / 40 ms (turbo).
Writes verify/numbers_cannon_seq.json + look_*.png."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab
from rast2 import *

R3 = os.path.join(KENO, 'art', 'r3')
D14 = np.asarray(Image.open(os.path.join(R3, 'backdrop', 'desktop-d14.png')).convert('RGB')).astype(np.float32) / 255
BAST = np.asarray(Image.open(os.path.join(RIG, 'images', 'bastion_bl.png')).convert('RGBA')).astype(np.float32) / 255
Lstar = lambda rgb: rgb2lab(np.clip(rgb, 0, 1))[..., 0]
GUN = ('carriage', 'barrel')
MUZ = ('muzzle_a', 'muzzle_b')
out = {}


def window(names):
    xs, ys = [], []
    for n in names:
        for f in quads(n):
            for q in f['quads']:
                xs += q['verts'][0::2]; ys += [-v for v in q['verts'][1::2]]
    return int(np.floor(min(xs))) - 4, int(np.floor(min(ys))) - 4, int(np.ceil(max(xs))) + 4, int(np.ceil(max(ys))) + 4


def host(g, X0, Y0, W, H):
    if g == 'phone':
        img = np.zeros((H, W, 3), np.float32) + 0.1
        return img  # phone: the bastion is IN the rig (slot 'bastion'); host is irrelevant under it
    img = np.zeros((H, W, 3), np.float32)
    sx0, sy0, sx1, sy1 = max(0, X0), max(0, Y0), min(D14.shape[1], X0 + W), min(D14.shape[0], Y0 + H)
    img[sy0 - Y0:sy1 - Y0, sx0 - X0:sx1 - X0] = D14[sy0:sy1, sx0:sx1]
    return img


def axial(bar_a, muz_a, mouth_px, axis, band=6.0):
    H, W = bar_a.shape
    yy, xx = np.mgrid[0:H, 0:W]
    px, py = xx + 0.5 - mouth_px[0], yy + 0.5 - mouth_px[1]
    t = px * axis[0] + py * axis[1]; n = -px * axis[1] + py * axis[0]
    inb = np.abs(n) <= band
    b = (bar_a > 0.5) & inb; m = (muz_a > 0.5) & inb
    if not b.any() or not m.any(): return None, None
    tb = t[b].max(); tm = t[m].min()
    # euclid min distance muzzle set -> barrel set
    dt = cv2.distanceTransform((~(bar_a > 0.5)).astype(np.uint8), cv2.DIST_L2, 5)
    eu = float(dt[muz_a > 0.5].min())
    return float(tm - tb), eu


for g in ('bl', 'br', 'phone'):
    R = out[g] = {}
    X0, Y0, X1, Y1 = window([f'normal_{g}', f'turbo_{g}', f'rest_{g}'])
    W, H = X1 - X0, Y1 - Y0
    view = (1, -1, -X0, -Y0)
    bg = host(g, X0, Y0, W, H)
    rest = quads(f'rest_{g}')[0]
    rest_full = over_rgb(bg, raster(rest['quads'], view, W, H))
    rest_gun = raster(rest['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
    rest_occ = raster(rest['quads'], view, W, H, only=lambda s: s == 'occluder')[..., 3]
    rest_bp = raster(rest['quads'], view, W, H, only=lambda s: s in ('basepatch', 'bastion'))[..., 3]
    Lrest = Lstar(rest_full)
    gm = (rest_gun > 0.5).astype(np.uint8)
    band = (cv2.dilate(gm, np.ones((41, 41), np.uint8)) - cv2.dilate(gm, np.ones((9, 9), np.uint8))) > 0
    band &= (rest_bp > 0.98) & (rest_occ < 0.02)
    bw = cv2.GaussianBlur(band.astype(np.float32), (0, 0), 15); bl_ = cv2.GaussianBlur((Lrest * band).astype(np.float32), (0, 0), 15)
    local_band_L = bl_ / np.maximum(bw, 1e-6)
    R['floor_band_px'] = int(band.sum())
    for seq, fire_ms in (('normal', 60.0), ('turbo', 40.0)):
        fr = quads(f'{seq}_{g}')
        rows = []
        for f in fr:
            t = f['t'] - fire_ms
            names = sorted({q['name'] for q in f['quads'] if q['slot'] in MUZ})
            bar = raster(f['quads'], view, W, H, only=lambda s: s == 'barrel')[..., 3]
            muz = raster(f['quads'], view, W, H, only=lambda s: s in MUZ)[..., 3]
            gun = raster(f['quads'], view, W, H, only=lambda s: s in GUN)[..., 3]
            full = over_rgb(bg, raster(f['quads'], view, W, H))
            row = {'t_from_fire': round(t, 2), 'muzzle': names}
            if names:
                B = f['bones']['barrel']; M = f['bones']['mouth']
                ax = np.array([B[0], -B[2]]); ax /= np.linalg.norm(ax)
                mouth = (M[4] - X0, -M[5] - Y0)
                ag, eu = axial(bar, muz, mouth, ax)
                row.update(axial_gap_px=None if ag is None else round(ag, 2), euclid_gap_px=None if eu is None else round(eu, 2), muzzle_alpha_max=round(float(muz.max()), 3))
            rev = (rest_gun > 0.5) & (gun < 0.5) & (rest_occ < 0.5) & (muz < 0.05)
            if rev.sum() >= 5:
                dL = Lstar(full)[rev] - local_band_L[rev]
                row.update(revealed_px=int(rev.sum()), revealed_dLstar_mean=round(float(dL.mean()), 2), revealed_dLstar_p5_p95=[round(float(np.percentile(dL, 5)), 2), round(float(np.percentile(dL, 95)), 2)])
            rows.append(row)
        R[seq] = rows
        mz = [r for r in rows if 'axial_gap_px' in r and r['axial_gap_px'] is not None and r['t_from_fire'] >= 0]
        # painted frame windows from the render grid (120 fps)
        wins = {}
        for r in rows:
            for n in r['muzzle']:
                w = wins.setdefault(n, [1e9, -1e9]); w[0] = min(w[0], r['t_from_fire']); w[1] = max(w[1], r['t_from_fire'])
        rv = [r for r in rows if 'revealed_px' in r]
        R[seq + '_summary'] = {
            'axial_gap_px_max': max(r['axial_gap_px'] for r in mz), 'axial_gap_px_min': min(r['axial_gap_px'] for r in mz),
            'euclid_gap_px_max': max(r['euclid_gap_px'] for r in mz if r['euclid_gap_px'] is not None),
            'muzzle_frame_windows_ms_120fps_grid': wins,
            'revealed_max_px': max((r['revealed_px'] for r in rv), default=0),
            'revealed_dLstar_mean_range': [min((r['revealed_dLstar_mean'] for r in rv), default=None), max((r['revealed_dLstar_mean'] for r in rv), default=None)],
            'revealed_dLstar_at_max_area': next((r['revealed_dLstar_mean'] for r in rv if r['revealed_px'] == max(x['revealed_px'] for x in rv)), None),
        }
    # look: normal strip, every 2nd frame 0..300 from FIRE-20
    fr = quads(f'normal_{g}')
    pick = [f for f in fr if -20 <= f['t'] - 60 <= 300][::4]
    strip = np.hstack([over_rgb(bg, raster(f['quads'], view, W, H)) for f in pick])
    save(os.path.join(HERE, f'look_strip_normal_{g}.png'), strip)
    R['window'] = [X0, Y0, W, H]

# ---------------- 6a. the "dark band" on sheet_round_normal_bl: viewport cover math + the sheet's own dim ratio
def cover(Wv, Hv):
    Gw, Gh = Wv + 16, Hv + 16; s = max(Gw / 2752, Gh / 1536)
    ox = -8 + (Gw - 2752 * s) / 2; oy = -8 + (Gh - 1536 * s) / 2
    return s, ox, oy
band = {}
rest = quads('rest_bl')[0]
gunq = raster(rest['quads'], (1, -1, 0, -1000), 700, 536, only=lambda s: s in GUN)[..., 3]
allq = raster(rest['quads'], (1, -1, 0, -1000), 700, 536)[..., 3]
for Wv, Hv in ((1440, 900), (1280, 800), (1366, 768), (1536, 864), (1920, 1080), (2560, 1440), (1024, 768)):
    s, ox, oy = cover(Wv, Hv); xmin = -ox / s
    xs = np.arange(700) + 0.5
    off = xs[None, :] < xmin
    band[f'{Wv}x{Hv}'] = {'first_visible_backdrop_x': round(xmin, 2), 'gun_px_offscreen_pct': round(float((gunq > 0.5)[:, :].__and__(off).sum() / (gunq > 0.5).sum() * 100), 1),
                         'rig_px_offscreen_pct': round(float(((allq > 0.5) & off).sum() / (allq > 0.5).sum() * 100), 1)}
# sheet: tile f0 at (0,0) 190x190 from a 640 px frame centred on anchor (276,1170): backdrop x = -44 + tile_x*640/190
sh = np.asarray(Image.open(os.path.join(RIG, 'render', 'sheet_round_normal_bl.png')).convert('RGB')).astype(np.float32) / 255
x0b, y0b = 276 - 320, 1170 - 320
mine = over_rgb(host('bl', x0b, y0b, 640, 640), raster(quads('rest_bl')[0]['quads'], (1, -1, -x0b, -y0b), 640, 640))
mine190 = cv2.resize(mine, (190, 190), interpolation=cv2.INTER_AREA)
ratios = []
for tr in range(6):
    for tc in range(10):
        tile = sh[tr * 190:(tr + 1) * 190, tc * 190:(tc + 1) * 190]
        Lt = lum(tile); ratios.append(Lt)
Lt = np.stack(ratios)
col_ratio = (lum(sh[0:190, 0:190]) / np.maximum(lum(mine190), 1e-3))[30:170].mean(0)  # rest frame f0 vs my own rest composite
edge_cols = np.where(np.abs(np.diff(col_ratio)) > 0.2)[0].tolist()
band['sheet_f0_vs_my_rest_ratio'] = {'mean_left_cols_14_58': round(float(col_ratio[14:58].mean()), 3), 'sd_left': round(float(col_ratio[14:58].std()), 3),
                                     'mean_right_cols_70_185': round(float(col_ratio[70:185].mean()), 3), 'step_cols': edge_cols,
                                     'expected_step_tile_col': round((168.66 + 44) * 190 / 640, 1)}
# temporal: is the band column position identical in all 60 tiles?
band['band_edge_col_per_tile_unique'] = sorted({int(np.argmax(np.abs(np.diff(Lt[i][20:170].mean(0)))[40:90]) + 40) for i in range(60)})
out['dark_band'] = band

# ---------------- 6b. shadow_bl top edge: raggedness of the EXPOSED contour + its visibility over the floor
def contour_stats(g):
    X0, Y0, W, H = out[g]['window']; view = (1, -1, -X0, -Y0)
    res = {}
    for label, seq, tt in (('rest', 'rest', None), ('recoil_peak', 'normal', 140.0)):
        f = quads(f'rest_{g}')[0] if tt is None else min(quads(f'normal_{g}'), key=lambda x: abs(x['t'] - tt))
        sha = raster(f['quads'], view, W, H, only=lambda s: s == 'shadow')[..., 3]
        cov = raster(f['quads'], view, W, H, only=lambda s: s in GUN + ('occluder',) + MUZ)[..., 3]
        full = over_rgb(host(g, X0, Y0, W, H), raster(f['quads'], view, W, H))
        amax = sha.max(); lvl = 0.35 * amax
        cs, _ = cv2.findContours((sha > lvl).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=len)[:, 0, :].astype(np.float32)
        # smooth along arc length (sigma 8 px), deviation = raggedness
        k = 8; n = len(c); idx = np.arange(-3 * k, 3 * k + 1); wts = np.exp(-idx ** 2 / (2 * k * k)); wts /= wts.sum()
        sm = np.stack([np.convolve(np.concatenate([c[-3 * k:, i], c[:, i], c[:3 * k, i]]), wts, 'valid') for i in (0, 1)], -1)
        dev = np.linalg.norm(c - sm, axis=1)
        exposed = cov[c[:, 1].astype(int).clip(0, H - 1), c[:, 0].astype(int).clip(0, W - 1)] < 0.1
        gy, gx = np.gradient(sha); grad = np.hypot(gx, gy)[c[:, 1].astype(int).clip(0, H - 1), c[:, 0].astype(int).clip(0, W - 1)]
        Lc = lum(full) * 255
        # visible step: L 3 px outside vs 3 px inside along the local normal (from the alpha gradient)
        steps = []
        for (x, y) in c[exposed][::2]:
            xi, yi = int(x), int(y); nx, ny = -gx[yi, xi], -gy[yi, xi]; nn = np.hypot(nx, ny)
            if nn < 1e-6: continue
            nx, ny = nx / nn, ny / nn
            xo, yo = int(round(x + 3 * nx)), int(round(y + 3 * ny)); xin, yin = int(round(x - 3 * nx)), int(round(y - 3 * ny))
            if 0 <= xo < W and 0 <= yo < H and 0 <= xin < W and 0 <= yin < H and cov[yo, xo] < 0.1 and cov[yin, xin] < 0.1:
                steps.append(Lc[yo, xo] - Lc[yin, xin])
        res[label] = {'alpha_max': round(float(amax), 3), 'contour_px': int(n), 'exposed_contour_px': int(exposed.sum()),
                      'ragged_dev_px_exposed_rms_max': [round(float(np.sqrt((dev[exposed] ** 2).mean())), 2) if exposed.any() else None, round(float(dev[exposed].max()), 2) if exposed.any() else None],
                      'ragged_dev_px_all_rms': round(float(np.sqrt((dev ** 2).mean())), 2),
                      'alpha_grad_per_px_exposed_p95': round(float(np.percentile(grad[exposed], 95)), 3) if exposed.any() else None,
                      'alpha_grad_per_px_all_p50': round(float(np.percentile(grad, 50)), 3),
                      'edge_step_L_out_minus_in_mean_p95': [round(float(np.mean(steps)), 1), round(float(np.percentile(np.abs(steps), 95)), 1)] if steps else None,
                      'n_steps': len(steps)}
        if label == 'rest' or label == 'recoil_peak':
            vis = full.copy(); m = np.zeros(sha.shape, np.uint8)
            for (x, y), e in zip(c.astype(int), exposed):
                if e: cv2.circle(m, (int(x), int(y)), 0, 1, -1)
            vis[m > 0] = [1, 0, 1]
            save(os.path.join(HERE, f'look_shadow_edge_{g}_{label}.png'), np.kron(vis, np.ones((2, 2, 1))))
    return res
out['shadow_edge'] = {g: contour_stats(g) for g in ('bl', 'br')}
json.dump(out, open(os.path.join(HERE, 'numbers_cannon_seq.json'), 'w'), indent=1)
print(json.dumps({g: {k: v for k, v in out[g].items() if k.endswith('summary')} for g in ('bl', 'br', 'phone')}, indent=1))
print(json.dumps(out['dark_band'], indent=1)); print(json.dumps(out['shadow_edge'], indent=1))

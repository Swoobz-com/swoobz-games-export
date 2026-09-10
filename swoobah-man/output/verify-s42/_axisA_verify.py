"""VERIFY S42 round 5 - AXIS A: the S44 bake, measured with the verifier's OWN instrument on the
SHIPPED sheets (output/spine-s41/<fig>/sheets/*.png + sheets.json), with the 8x _seq frames used
only after PROVING they BOX-downsample to the shipped cells byte-for-byte (so a sub-pixel number
read off them is a number about the shipped pixels).

    python output/verify-s42/_axisA_verify.py            -> output/verify-s42/r5-axisA-<fig>.json + stdout

Nothing here reads _gates.json, _measure.json, _iso*, setup-vs-tile.json or any maker number.
"""
import glob, json, math, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
os.chdir(ROOT)
CAST = 'output/spine-s41'
OUT = 'output/verify-s42'
CFG = json.load(open(CAST + '/cast-config.json', encoding='utf-8'))


def merge(d, o):
    out = dict(d)
    for k, v in o.items():
        out[k] = dict(out[k], **v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


# ------------------------------------------------------------------ colour helpers (own)
def srgb_to_lin(c):
    c = np.asarray(c, float) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def rel_lum(rgb):
    r, g, b = srgb_to_lin(rgb[..., 0]), srgb_to_lin(rgb[..., 1]), srgb_to_lin(rgb[..., 2])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def wcag(a, b):
    la, lb = rel_lum(np.asarray(a, float)), rel_lum(np.asarray(b, float))
    hi, lo = max(la, lb), min(la, lb)
    return float((hi + 0.05) / (lo + 0.05))


M = np.array([[0.4124564, 0.3575761, 0.1804375], [0.2126729, 0.7151522, 0.0721750], [0.0193339, 0.1191920, 0.9503041]])
WP = np.array([0.95047, 1.0, 1.08883])


def rgb_to_lab(rgb):
    xyz = srgb_to_lin(np.asarray(rgb, float)) @ M.T / WP
    f = lambda t: np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16.0 / 116.0)
    fx, fy, fz = f(xyz[..., 0]), f(xyz[..., 1]), f(xyz[..., 2])
    return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], -1)


def fit_sin(t, y, hz):
    """least squares a + b sin(wt) + c cos(wt): returns (tau_s, amp, rms) for A sin(w (t - tau))."""
    w = 2 * math.pi * hz
    A = np.stack([np.ones_like(t), np.sin(w * t), np.cos(w * t)], 1)
    coef, *_ = np.linalg.lstsq(A, y, rcond=None)
    a, b, c = coef
    amp = math.hypot(b, c)
    tau = math.atan2(-c, b) / w
    rms = float(np.sqrt(np.mean((A @ coef - y) ** 2)))
    return tau, amp, rms, a


def bezier_y_at_x(x, p1x, p1y, p2x, p2y):
    """cubic bezier (0,0),(p1),(p2),(1,1): y at x by bisection on the parameter."""
    lo, hi = 0.0, 1.0
    for _ in range(60):
        mid = (lo + hi) / 2
        bx = 3 * (1 - mid) ** 2 * mid * p1x + 3 * (1 - mid) * mid ** 2 * p2x + mid ** 3
        if bx < x:
            lo = mid
        else:
            hi = mid
    s = (lo + hi) / 2
    return 3 * (1 - s) ** 2 * s * p1y + 3 * (1 - s) * s ** 2 * p2y + s ** 3


def verify(fig):
    F = merge(CFG['defaults'], CFG['figures'][fig])
    R = {'figure': fig, 'checks': {}}
    C = R['checks']
    D = json.load(open('%s/%s/sheets/sheets.json' % (CAST, fig), encoding='utf-8'))
    SH = D['sheets']
    cfg_cell = F['sheet']['cell']; cfg_root = F['sheet']['root_in_cell']
    scale = D['scale']

    # ---------------- 1. schema ---------------------------------------------------------
    schema = {'top_scale': scale, 'top_cell_px': D['cell_px'], 'top_root_px': D['root_in_cell_px'],
              'top_cell': D['cell'], 'top_root': D['root_in_cell'], 'config_cell': cfg_cell, 'config_root': cfg_root,
              'per_sheet_bad': []}
    for name, s in SH.items():
        png = '%s/%s/sheets/%s.png' % (CAST, fig, name)
        im = Image.open(png)
        want = (s['cell_px'][0] * s['cells'], s['cell_px'][1])
        bad = []
        if s['scale'] != 2: bad.append('scale %s' % s['scale'])
        if s['cell_px'] != [2 * s['cell'][0], 2 * s['cell'][1]]: bad.append('cell_px != 2*cell')
        if s['root_in_cell_px'] != [2 * s['root_in_cell'][0], 2 * s['root_in_cell'][1]]: bad.append('root_px != 2*root')
        if s['cell'] != cfg_cell or s['root_in_cell'] != cfg_root: bad.append('cell/root != config')
        if im.size != want: bad.append('png %s != %s' % (im.size, want))
        if s['ground_row_px'] != s['root_in_cell_px'][1]: bad.append('ground_row_px != root_px y')
        if abs(s['cells'] / float(s['sheet_fps']) - s['loop_seconds']) > 1e-9: bad.append('cells/fps != loop_seconds')
        if bad: schema['per_sheet_bad'].append({name: bad})
    schema['sheets'] = len(SH)
    C['schema'] = schema
    idle = SH['idle-front']
    C['idle_timing'] = {'cells': idle['cells'], 'fps': idle['sheet_fps'], 'seconds': idle['cells'] / float(idle['sheet_fps']),
                        'move': [SH['move-side']['cells'], SH['move-side']['sheet_fps'], SH['move-side']['cells'] / float(SH['move-side']['sheet_fps'])],
                        'power': [SH['power-front']['cells'], SH['power-front']['sheet_fps']],
                        'turn': [SH['turn-front']['cells'], SH['turn-front']['sheet_fps']],
                        'blink': [SH['blink-front']['cells'], SH['blink-front']['sheet_fps']],
                        'move_in': [SH['move_in-side']['cells'], SH['move_in-side']['sheet_fps']],
                        'move_out': [SH['move_out-side']['cells'], SH['move_out-side']['sheet_fps']]}

    # ---------------- 2. below ground on EVERY sheet (2x rows, alpha>=1) + at 1x -------------
    def below_ground(png, cells, cell_px, root_px, cell_b, root_b):
        im = Image.open(png).convert('RGBA')
        a = np.asarray(im)[..., 3]
        g = root_px[1]
        rows_any = np.where(a.max(1) >= 1)[0]
        lowest = int(rows_any.max()) if len(rows_any) else -1
        below = int((a[g + 1:, :] >= 1).sum()) if g + 1 < a.shape[0] else 0
        ground_row_px = int((a[g, :] >= 1).sum()) if g < a.shape[0] else 0
        # per-cell lowest row too, and the 1x (BOX) view
        cw, ch = cell_px
        worst1x = 0; ground1x = 0
        for i in range(cells):
            cell = im.crop((i * cw, 0, (i + 1) * cw, ch)).resize(tuple(cell_b), Image.BOX)
            a1 = np.asarray(cell)[..., 3]
            gb = root_b[1]
            worst1x += int((a1[gb + 1:, :] >= 1).sum())
            ground1x += int((a1[gb, :] >= 1).sum())
        return {'lowest_row_alpha1': lowest, 'ground_row': g, 'px_below_ground_alpha1': below,
                'px_on_ground_row_alpha1': ground_row_px, 'clearance_rows_alpha1': g - lowest,
                'px_below_ground_1x': worst1x, 'px_on_ground_row_1x': ground1x}
    bg = {}
    for name, s in SH.items():
        bg[name] = below_ground('%s/%s/sheets/%s.png' % (CAST, fig, name), s['cells'], s['cell_px'], s['root_in_cell_px'], s['cell'], s['root_in_cell'])
    m50p = '%s/%s/sheets-move50/sheets.json' % (CAST, fig)
    bg50 = {}
    if os.path.exists(m50p):
        D50 = json.load(open(m50p, encoding='utf-8'))
        for name, s in D50['sheets'].items():
            bg50[name] = below_ground('%s/%s/sheets-move50/%s.png' % (CAST, fig, name), s['cells'], s['cell_px'], s['root_in_cell_px'], s['cell'], s['root_in_cell'])
            bg50[name]['cells_fps'] = [s['cells'], s['sheet_fps']]
    C['below_ground'] = {'sheets': bg, 'move50': bg50,
                         'all_clear_2x': all(v['px_below_ground_alpha1'] == 0 and v['px_on_ground_row_alpha1'] == 0 for v in bg.values()),
                         'all_clear_1x': all(v['px_below_ground_1x'] == 0 and v['px_on_ground_row_1x'] == 0 for v in bg.values()),
                         'move50_clear': all(v['px_below_ground_alpha1'] == 0 and v['px_on_ground_row_alpha1'] == 0 for v in bg50.values()) if bg50 else None,
                         'n_sheets': len(bg), 'n_move50': len(bg50),
                         'min_clearance_rows_2x': min(v['clearance_rows_alpha1'] for v in bg.values())}

    # ---------------- 3. the 8x frames: prove they are the sheets' source ---------------------
    SS = 8; dev_per_board = 2 * SS
    CW, CH = cfg_cell; RB = cfg_root
    seq_root = '%s/%s/_seq' % (CAST, fig)
    f0 = Image.open(seq_root + '/idle-front/idle_0000.png').convert('RGBA')
    sheet_if = Image.open('%s/%s/sheets/idle-front.png' % (CAST, fig)).convert('RGBA')
    cell0 = np.asarray(sheet_if.crop((0, 0, idle['cell_px'][0], idle['cell_px'][1]))).astype(int)
    canvW, canvH = f0.size
    best = None
    # search the crop origin: estimate it from the two alpha bboxes (1 sheet px = 8 device px: the 8x render is 8 device px per rig px and a 2x sheet px IS a rig px), then
    # try every origin in a +-6 device-px window and keep the one that reproduces cell 0 exactly
    fa = np.asarray(f0)[..., 3]; yy, xx = np.where(fa >= 128); fx0, fy0 = int(xx.min()), int(yy.min())
    yy, xx = np.where(cell0[..., 3] >= 128); sx0, sy0 = int(xx.min()), int(yy.min())
    ex0, ey0 = fx0 - 8 * sx0, fy0 - 8 * sy0
    for cy0 in range(ey0 - 6, ey0 + 7):
        for cx0 in range(ex0 - 6, ex0 + 7):
            crop = f0.crop((cx0, cy0, cx0 + CW * dev_per_board, cy0 + CH * dev_per_board)).resize(tuple(idle['cell_px']), Image.BOX)
            d = int(np.abs(np.asarray(crop).astype(int) - cell0).max())
            if best is None or d < best[0]:
                best = (d, cx0, cy0)
            if d == 0: break
        if best[0] == 0: break
    d0, cx0, cy0 = best
    RX = cx0 + RB[0] * dev_per_board; RY = cy0 + RB[1] * dev_per_board
    # verify EVERY idle-front cell reproduces from its 8x frame with that origin
    maxd = 0
    files = sorted(glob.glob(seq_root + '/idle-front/*.png'))
    for i, f in enumerate(files):
        fr = Image.open(f).convert('RGBA')
        crop = fr.crop((cx0, cy0, cx0 + CW * dev_per_board, cy0 + CH * dev_per_board)).resize(tuple(idle['cell_px']), Image.BOX)
        ci = np.asarray(sheet_if.crop((i * idle['cell_px'][0], 0, (i + 1) * idle['cell_px'][0], idle['cell_px'][1]))).astype(int)
        maxd = max(maxd, int(np.abs(np.asarray(crop).astype(int) - ci).max()))
    C['seq8x_is_source'] = {'origin_dev': [cx0, cy0], 'root_dev': [RX, RY], 'cell0_maxdiff': d0, 'all30_maxdiff': maxd, 'frames': len(files),
                            'proven': (d0 == 0 and maxd == 0 and len(files) == idle['cells'])}
    use8 = C['seq8x_is_source']['proven']

    def rig_top(row):      # rig y (above the lane) of a device row's TOP edge
        return (RY - row) / float(SS)

    def rig_bottom(row):   # rig y of its BOTTOM edge
        return (RY - (row + 1)) / float(SS)

    # ---------------- 4. idle-front series at 8x: crown, hem centre, hem lowest, eye top, eye x --
    BOB = F['bob_amp_rig_px']; CYC = F['bob_cycles_per_idle']; FPS = F['fps']['idle']; DUR = F['idle_loop_s']
    N = idle['cells']
    eyeboxes = json.load(open('%s/%s/eyes-setup.json' % (CAST, fig), encoding='utf-8'))['skins']['front']
    crown = []; hemc = []; hem1 = []; hem32 = []; eye_top = []; eye_x = {'L': [], 'R': []}; width = []
    body_rgb = None
    for i, f in enumerate(files):
        fr = np.asarray(Image.open(f).convert('RGBA'))
        a = fr[..., 3]
        rows32 = np.where(a.max(1) >= 32)[0]; rows1 = np.where(a.max(1) >= 1)[0]
        top = int(rows32.min())
        crown.append(rig_top(top))
        hem32.append(rig_bottom(int(rows32.max()))); hem1.append(rig_bottom(int(rows1.max())))
        x0 = int(round(RX - 2 * SS)); x1 = int(round(RX + 2 * SS))
        col = a[:, x0:x1]
        hemc.append(rig_bottom(int(np.where(col.max(1) >= 32)[0].max())))
        cols = np.where(a.max(0) >= 32)[0]
        width.append((cols.max() - cols.min() + 1) / float(SS))
        # eye tracker (v2): the eye's own DARK ink (pupil / lid / eye outline: lum < 70, chroma < 45) inside
        # a crown-relative window around the eye box - the LOWEST such row is the eye's bottom edge, a
        # face-bone feature the lids never cover; the crown highlight (white, on the body bone) and the
        # brows (above the box) are outside the window by construction, the mouth by the column inset.
        rgb = fr[..., :3].astype(int)
        chroma = rgb.max(-1) - rgb.min(-1)
        lum = rgb.mean(-1)
        dark = (a >= 200) & (chroma < 45) & (lum < 70)
        if i == 0:
            off0 = crown[0] - eyeboxes['eye-L']['rig'][1]          # crown -> eye-box top, at the mean pose
        tops = []; xs = {}
        for eye in ('eye-L', 'eye-R'):
            ex, ey, ew, eh = eyeboxes[eye]['rig']
            inner = 4.0
            if eye == 'eye-L': cx_a = int(round(RX + (ex + 1) * SS)); cx_b = int(round(RX + (ex + ew - inner) * SS))
            else:              cx_a = int(round(RX + (ex + inner) * SS)); cx_b = int(round(RX + (ex + ew - 1) * SS))
            r0 = int(round(RY - (crown[i] - off0 + 3.0) * SS))            # 3 rig above the eye-box top
            r1 = int(round(RY - (crown[i] - off0 - eh - 3.5) * SS))       # 3.5 rig below its bottom
            band = dark[r0:r1, cx_a:cx_b]
            rr = np.where(band.any(1))[0]
            tops.append(rig_bottom(r0 + int(rr.max())) if len(rr) else float('nan'))
            # dart x: the dark ink inside the box rows only (lids + pupil + iris edge ride the eye bone)
            r0d = int(round(RY - (crown[i] - off0 - 2.0) * SS)); r1d = int(round(RY - (crown[i] - off0 - eh + 2.0) * SS))
            cxa = int(round(RX + (ex - 4) * SS)); cxb = int(round(RX + (ex + ew + 4) * SS))
            bd = dark[r0d:r1d, cxa:cxb]
            yy, xx = np.where(bd)
            xs[eye] = ((cxa + xx.mean()) - RX) / float(SS) if len(xx) else float('nan')
        eye_top.append(float(np.mean(tops)))
        eye_x['L'].append(xs['eye-L']); eye_x['R'].append(xs['eye-R'])
    crown = np.array(crown); hemc = np.array(hemc); eye_top = np.array(eye_top)
    t = np.arange(N) / float(FPS)
    # squash cells (own derivation): the two rendered cells nearest each bob reversal (peaks and troughs)
    sq = set()
    for k in range(CYC):
        for frac in (0.25, 0.75):
            tr = (DUR / CYC) * (frac + k)
            k0 = int(math.floor(tr * FPS + 1e-6))
            sq.update({k0 % N, (k0 + 1) % N})
    jk = set()
    J = F.get('jerk')
    if J:
        for tj in J['idle_times_s']:
            c0 = int(math.floor((tj - J['rise_cells'] / float(FPS)) * FPS + 1e-6))
            jk.update(c % N for c in range(c0, c0 + J['rise_cells'] + J['frames'] + J['settle_cells']))
    keep = np.array([i not in sq and i not in jk for i in range(N)])
    bob_hz = CYC / DUR
    tau_c, amp_c, rms_c, mean_c = fit_sin(t[keep], crown[keep], bob_hz)
    pred = mean_c + amp_c * np.sin(2 * math.pi * bob_hz * (t - tau_c))
    resid = crown - pred
    dips = {int(c): round(float(-resid[c]), 3) for c in sorted(sq)}
    hops = {int(c): round(float(resid[c]), 3) for c in sorted(jk)}
    wave_hz = F['wave_cycles']['idle'] / DUR
    tau_h, amp_h, rms_h, _ = fit_sin(t[keep], (hemc - crown)[keep], wave_hz)
    tau_e, amp_e, rms_e, mean_e = fit_sin(t[keep], eye_top[keep], bob_hz)
    C['idle_series_8x'] = {
        'crown_rig': [round(float(v), 3) for v in crown], 'hem_centre_rig': [round(float(v), 3) for v in hemc],
        'hem_lowest_alpha32_rig': [round(float(v), 3) for v in hem32], 'hem_lowest_alpha1_rig': [round(float(v), 3) for v in hem1],
        'eye_top_rig': [round(float(v), 3) for v in eye_top], 'eye_x_L': [round(float(v), 3) for v in eye_x['L']], 'eye_x_R': [round(float(v), 3) for v in eye_x['R']],
        'width_rig': [round(float(v), 2) for v in width],
        'squash_cells': sorted(sq), 'jerk_cells': sorted(jk),
        'crown_fit': {'hz': bob_hz, 'tau_ms': round(tau_c * 1000, 1), 'amp_rig': round(amp_c, 3), 'rms_rig': round(rms_c, 3), 'mean_rig': round(mean_c, 3),
                      'expected_amp': BOB, 'kept_pp': round(float(crown[keep].max() - crown[keep].min()), 3),
                      'all_pp': round(float(crown.max() - crown.min()), 3), 'max_abs_resid_kept': round(float(np.abs(resid[keep]).max()), 3)},
        'crown_cell0_vs_mean': round(float(crown[0] - mean_c), 3),
        'squash_dip_rig': dips, 'squash_dip_expected': round(F['rig_px'] * (1 - F['curves']['bob_reversal_squash']['scale_y']), 3),
        'jerk_hop_rig': hops,
        'wave_lag': {'hz': wave_hz, 'tau_ms': round(tau_h * 1000, 1), 'rel_crown_ms': round((tau_h - tau_c) * 1000, 1), 'amp_rig': round(amp_h, 3), 'rms': round(rms_h, 3), 'config_ms': F['curves']['wave_lag_ms']},
        'eye_drag': {'tau_ms': round(tau_e * 1000, 1), 'rel_crown_ms': round((tau_e - tau_c) * 1000, 1), 'amp_rig': round(amp_e, 3), 'rms': round(rms_e, 3), 'config_ms': F['curves']['eye_drag_ms'],
                     'mean_lift_vs_cell0': round(float(eye_top.mean() - eye_top[0]), 3)},
        'hover': {'hem_lowest_alpha32_cell0': round(float(hem32[0]), 3), 'hem_lowest_alpha32_loopmean': round(float(np.mean(hem32)), 3),
                  'hem_lowest_alpha1_min': round(float(min(hem1)), 3), 'hem_lowest_alpha1_argmin': int(np.argmin(hem1)),
                  'hem_centre_cell0': round(float(hemc[0]), 3), 'hem_centre_loopmean': round(float(np.mean(hemc)), 3)},
    }
    # wave lag on the left/right controls too (own cross-check): lowest row within +-2 rig of x = +-24.5
    lag_lr = {}
    for label, xr, ph in (('left', -24.5, 120.0), ('right', 24.5, -120.0)):
        ys = []
        for f in files:
            a = np.asarray(Image.open(f).convert('RGBA'))[..., 3]
            x0 = int(round(RX + (xr - 2) * SS)); x1 = int(round(RX + (xr + 2) * SS))
            ys.append(rig_bottom(int(np.where(a[:, x0:x1].max(1) >= 32)[0].max())))
        ys = np.array(ys)
        tau, amp, rms, _ = fit_sin(t[keep], (ys - crown)[keep], wave_hz)
        # A sin(w(t-lag) + ph) == A sin(w(t - (lag - ph/w))): tau_measured = lag - ph_rad/w
        lag = tau + math.radians(ph) / (2 * math.pi * wave_hz)
        lag_lr[label] = {'tau_ms': round(tau * 1000, 1), 'implied_lag_ms': round(lag * 1000, 1), 'amp': round(amp, 3), 'rms': round(rms, 3)}
    C['idle_series_8x']['wave_lag_left_right'] = lag_lr

    # ---------------- 5. darts (violet): eye-x series curvature ---------------------------------
    if F.get('dart'):
        ex = np.array(eye_x['R']); exl = np.array(eye_x['L'])
        cfg = F['curves']['ease_out_bezier']
        # the bezier's value at the mid-ramp cell (a 2-cell ramp sampled at 1 cell in) - ease-out puts it well past 0.5
        C['darts'] = {'eye_x_R': [round(float(v), 3) for v in ex], 'eye_x_L': [round(float(v), 3) for v in exl],
                      'deltas_R': [round(float(ex[i + 1] - ex[i]), 3) for i in range(N - 1)],
                      'bezier': cfg, 'bezier_y_at_x_0.5': round(bezier_y_at_x(0.5, *cfg), 3),
                      'beats_s': F['dart']['idle_times_s'], 'amp_cfg': F['dart']['amp_rig_px'], 'ramp_cells': F['dart'].get('ramp_cells')}
    # ---------------- 6. move_in / move_out lean + squash per cell -----------------------------
    def lean_of(a):
        m = a >= 32
        rows = np.where(m.any(1))[0]; top, bot = rows.min(), rows.max()
        h = bot - top + 1
        tb = m[top: top + max(2, int(h * 0.15))]; bb = m[bot - max(2, int(h * 0.15)) + 1: bot + 1]
        cxt = np.where(tb)[1].mean(); cxb = np.where(bb)[1].mean()
        dy = h * (1 - 0.15)
        cols = np.where(m.any(0))[0]
        return math.degrees(math.atan2(cxt - cxb, dy)), (cols.max() - cols.min() + 1), h, top, bot
    mio = {}
    for clip in ('move_in', 'move_out'):
        for skin in ('side', 'front', 'back'):
            name = '%s-%s' % (clip, skin)
            s = SH[name]
            im = Image.open('%s/%s/sheets/%s.png' % (CAST, fig, name)).convert('RGBA')
            cw, ch = s['cell_px']
            cells = [np.asarray(im.crop((i * cw, 0, (i + 1) * cw, ch))) for i in range(s['cells'])]
            rows = []
            for i, c in enumerate(cells):
                ang, w, h, top, bot = lean_of(c[..., 3])
                rows.append({'cell': i, 'lean_deg': round(ang, 2), 'w': int(w), 'h': int(h), 'top': int(top), 'bot': int(bot)})
            # the handoff seams: move_in cell 0 vs idle cell 0; move_in cell 2 vs move cell 0; move_out cell 0 vs move cell 0; move_out cell 2 vs idle cell 0
            idle_c0 = np.asarray(Image.open('%s/%s/sheets/idle-%s.png' % (CAST, fig, skin)).convert('RGBA').crop((0, 0, cw, ch))).astype(int)
            move_c0 = np.asarray(Image.open('%s/%s/sheets/move-%s.png' % (CAST, fig, skin)).convert('RGBA').crop((0, 0, cw, ch))).astype(int)
            def dpx(a, b):
                return int((np.abs(a.astype(int) - b).max(-1) > 8).sum())
            seams = {'c0_vs_idle0': dpx(cells[0], idle_c0), 'c0_vs_move0': dpx(cells[0], move_c0),
                     'c2_vs_move0': dpx(cells[2], move_c0), 'c2_vs_idle0': dpx(cells[2], idle_c0),
                     'c0_vs_c1': dpx(cells[0], cells[1]), 'c1_vs_c2': dpx(cells[1], cells[2])}
            ia, iw, ih, _, _ = lean_of(idle_c0[..., 3]); ma, mw, mh, _, _ = lean_of(move_c0[..., 3])
            mio[name] = {'cells': rows, 'idle0': {'lean_deg': round(ia, 2), 'w': int(iw), 'h': int(ih)},
                         'move0': {'lean_deg': round(ma, 2), 'w': int(mw), 'h': int(mh)}, 'seam_diff_px': seams}
    C['move_in_out'] = mio

    # ---------------- 7. silhouette every idle cell at 32 px (1x) -------------------------------
    sil = {}
    for skin in ('front', 'side', 'back'):
        s = SH['idle-' + skin]
        im = Image.open('%s/%s/sheets/idle-%s.png' % (CAST, fig, skin)).convert('RGBA')
        cw, ch = s['cell_px']
        masks = []
        for i in range(s['cells']):
            c = im.crop((i * cw, 0, (i + 1) * cw, ch)).resize(tuple(s['cell']), Image.BOX)
            a = c.split()[3].point(lambda v: 255 if v >= 32 else 0).resize((32, 32), Image.BOX)
            masks.append(np.asarray(a) >= 128)
        def al(m):
            yy, xx = np.where(m); o = np.zeros_like(m); o[yy - yy.min(), xx - xx.min()] = True; return o
        ref = al(masks[0])
        res = []
        for m in masks:
            ncomp = ndimage.label(m)[1]
            holes = ndimage.label(~m)[1] - 1
            ma = al(m)
            res.append((int(ncomp), int(holes), round(float((ma & ref).sum()) / float((ma | ref).sum()), 3), int(m.sum())))
        sil[skin] = {'cells': len(res), 'one_component': all(r[0] == 1 for r in res), 'no_holes': all(r[1] == 0 for r in res),
                     'min_iou_vs_cell0': min(r[2] for r in res), 'min_fill_px': min(r[3] for r in res)}
    C['silhouette_32px'] = sil

    # ---------------- 8. IoU setup vs tile (own) ------------------------------------------------
    P = json.load(open('%s/%s/parts.json' % (CAST, fig), encoding='utf-8'))
    tile = Image.open(P['source']).convert('RGBA')
    setup = Image.open(seq_root + '/setup-front/setup_0000.png').convert('RGBA')
    S = P['scale_tile_to_rig']                       # rig px per tile px
    k = (1.0 / S) / SS                               # tile px per device px of the 8x render
    ren = setup.resize((int(round(setup.width * k)), int(round(setup.height * k))), Image.BOX)
    ta = np.asarray(tile)[..., 3] >= 32; ra = np.asarray(ren)[..., 3] >= 32
    def bb(m):
        yy, xx = np.where(m); return xx.min(), yy.min(), xx.max(), yy.max()
    tb, rb = bb(ta), bb(ra)
    H = max(tb[3] - tb[1], rb[3] - rb[1]) + 1; Wd = max(tb[2] - tb[0], rb[2] - rb[0]) + 1
    A = np.zeros((H, Wd), bool); Bm = np.zeros((H, Wd), bool)
    A[:tb[3] - tb[1] + 1, :tb[2] - tb[0] + 1] = ta[tb[1]:tb[3] + 1, tb[0]:tb[2] + 1]
    Bm[:rb[3] - rb[1] + 1, :rb[2] - rb[0] + 1] = ra[rb[1]:rb[3] + 1, rb[0]:rb[2] + 1]
    C['iou_setup_vs_tile'] = {'iou_bbox_aligned_alpha32': round(float((A & Bm).sum()) / float((A | Bm).sum()), 5),
                              'tile_bbox_wh': [int(tb[2] - tb[0] + 1), int(tb[3] - tb[1] + 1)], 'render_bbox_wh': [int(rb[2] - rb[0] + 1), int(rb[3] - rb[1] + 1)],
                              'tile': P['source'], 'scale_tile_to_rig': S}

    # ---------------- 9. blink: 3 distinct cells --------------------------------------------------
    s = SH['blink-front']; cw, ch = s['cell_px']
    b = Image.open('%s/%s/sheets/blink-front.png' % (CAST, fig)).convert('RGBA')
    bc = [np.asarray(b.crop((i * cw, 0, (i + 1) * cw, ch))).astype(int) for i in range(3)]
    C['blink'] = {'diff_01': int((np.abs(bc[0] - bc[1]).max(-1) > 0).sum()), 'diff_12': int((np.abs(bc[1] - bc[2]).max(-1) > 0).sum()),
                  'diff_02': int((np.abs(bc[0] - bc[2]).max(-1) > 0).sum())}

    # ---------------- 10. contrast (own WCAG) ----------------------------------------------------
    cw, ch = idle['cell_px']
    c0 = np.asarray(sheet_if.crop((0, 0, cw, ch))).astype(float)
    m255 = c0[..., 3] >= 255; m1 = c0[..., 3] >= 1
    ink255 = c0[..., :3][m255].mean(0)
    wts = c0[..., 3][m1] / 255.0
    ink_w = (c0[..., :3][m1] * wts[:, None]).sum(0) / wts.sum()
    c1 = np.asarray(sheet_if.crop((0, 0, cw, ch)).resize(tuple(idle['cell']), Image.BOX)).astype(float)
    m1x = c1[..., 3] >= 255
    ink1x = c1[..., :3][m1x].mean(0)
    refL = np.array(F['contrast']['lane_stone_reference']['rgb']); refD = np.array(F['contrast']['lane_stone_reference_darker']['rgb'])
    lab_ink = rgb_to_lab(ink255)
    C['contrast'] = {'ink_rgb_alpha255': [round(float(v), 2) for v in ink255], 'ink_Lstar': round(float(lab_ink[0]), 2), 'n_alpha255': int(m255.sum()),
                     'ratio_vs_lighter': round(wcag(ink255, refL), 4), 'ratio_vs_darker': round(wcag(ink255, refD), 4),
                     'ratio_alphaweighted_vs_lighter': round(wcag(ink_w, refL), 4), 'ratio_1x_vs_lighter': round(wcag(ink1x, refL), 4),
                     'ref_lighter': refL.tolist(), 'ref_darker': refD.tolist(), 'ref_lighter_Lstar': round(float(rgb_to_lab(refL)[0]), 2), 'ref_darker_Lstar': round(float(rgb_to_lab(refD)[0]), 2),
                     'min_ratio': F['contrast']['min_ratio_vs_lane_stone']}
    # the plate luminance that would put this ink exactly at 2.0: (Y_ink+0.05)/2 - 0.05
    Yi = float(rel_lum(ink255))
    C['contrast']['plate_Y_at_ratio_2'] = round((Yi + 0.05) / 2.0 - 0.05, 5)
    C['contrast']['plate_Y_lighter'] = round(float(rel_lum(refL)), 5)
    C['contrast']['plate_Y_darker'] = round(float(rel_lum(refD)), 5)

    R['verdict'] = {
        'schema_ok': not schema['per_sheet_bad'] and scale == 2,
        'idle_1000ms': abs(C['idle_timing']['seconds'] - 1.0) < 1e-9 and idle['cells'] == 30 and idle['sheet_fps'] == 30,
        'below_ground_all_clear': C['below_ground']['all_clear_2x'] and C['below_ground']['all_clear_1x'] and (C['below_ground']['move50_clear'] is True),
        'seq8x_proven_source': use8,
        'crown_amp_is_bob': abs(amp_c - BOB) < 0.15,
        'crown_cell0_is_mean': abs(crown[0] - mean_c) < 0.25,
        'squash_dip_3_6': all(abs(v - 3.6) < 0.3 for v in dips.values()) and len(dips) == 2 * 2 * CYC,
        'wave_lag_within_10ms': abs((tau_h - tau_c) * 1000 - F['curves']['wave_lag_ms']) <= 10,
        'eye_drag_within_10ms': abs((tau_e - tau_c) * 1000 - F['curves']['eye_drag_ms']) <= 10,
        'eye_amp_is_bob': abs(amp_e - BOB) < 0.3,
        'silhouette_all': all(v['one_component'] and v['no_holes'] and v['min_iou_vs_cell0'] >= 0.85 for v in sil.values()),
        'iou_ge_0_98': C['iou_setup_vs_tile']['iou_bbox_aligned_alpha32'] >= 0.98,
        'blink_3_distinct': all(v > 0 for v in C['blink'].values()),
        'contrast_ge_2_lighter': C['contrast']['ratio_vs_lighter'] >= 2.0,
    }
    R['verdict']['ALL'] = all(R['verdict'].values())
    json.dump(R, open('%s/r5-axisA-%s.json' % (OUT, fig), 'w'), indent=1, default=lambda o: bool(o) if isinstance(o, (np.bool_,)) else (float(o) if isinstance(o, (np.floating,)) else int(o)))
    # ---- print
    print('==== %s ====' % fig.upper())
    print(' schema: scale %s cell_px %s root_px %s board cell %s root %s (config %s/%s) bad=%s' % (scale, D['cell_px'], D['root_in_cell_px'], D['cell'], D['root_in_cell'], cfg_cell, cfg_root, schema['per_sheet_bad']))
    print(' idle %d @ %d = %.3f s · move %s · power %s · turn %s · blink %s · move_in %s · move_out %s' % (idle['cells'], idle['sheet_fps'], C['idle_timing']['seconds'], C['idle_timing']['move'], C['idle_timing']['power'], C['idle_timing']['turn'], C['idle_timing']['blink'], C['idle_timing']['move_in'], C['idle_timing']['move_out']))
    print(' below ground: %d sheets 2x clear=%s 1x clear=%s · move50 %d sheets clear=%s · min clearance rows(2x)=%d' % (len(bg), C['below_ground']['all_clear_2x'], C['below_ground']['all_clear_1x'], len(bg50), C['below_ground']['move50_clear'], C['below_ground']['min_clearance_rows_2x']))
    for n, v in sorted(bg.items()):
        print('    %-16s lowest a1 row %3d ground %3d clr %d rows  below %d  on-ground %d  1x below %d on-ground %d' % (n, v['lowest_row_alpha1'], v['ground_row'], v['clearance_rows_alpha1'], v['px_below_ground_alpha1'], v['px_on_ground_row_alpha1'], v['px_below_ground_1x'], v['px_on_ground_row_1x']))
    for n, v in sorted(bg50.items()):
        print('    move50 %-9s %s  lowest a1 row %3d ground %3d  below %d on-ground %d' % (n, v['cells_fps'], v['lowest_row_alpha1'], v['ground_row'], v['px_below_ground_alpha1'], v['px_on_ground_row_alpha1']))
    print(' 8x frames -> shipped cells: origin %s root %s cell0 maxdiff %d, all-30 maxdiff %d, proven=%s' % ([cx0, cy0], [RX, RY], d0, maxd, use8))
    cs = C['idle_series_8x']
    print(' crown (rig):', cs['crown_rig'])
    print(' crown fit @%.1f Hz: amp %.3f (bob %.1f) tau %.1f ms mean %.3f rms %.3f · cell0-mean %.3f · kept p-p %.3f all p-p %.3f · max|resid| kept %.3f' % (bob_hz, amp_c, BOB, tau_c * 1000, mean_c, rms_c, crown[0] - mean_c, cs['crown_fit']['kept_pp'], cs['crown_fit']['all_pp'], cs['crown_fit']['max_abs_resid_kept']))
    print(' squash cells %s dips %s (expect %.1f) · jerk cells %s hops %s' % (cs['squash_cells'], dips, cs['squash_dip_expected'], cs['jerk_cells'], hops))
    print(' wave lag: hem-centre - crown @%.0f Hz tau %.1f ms (rel crown %.1f) amp %.3f rms %.3f · config %d · left %s right %s' % (wave_hz, tau_h * 1000, (tau_h - tau_c) * 1000, amp_h, rms_h, F['curves']['wave_lag_ms'], lag_lr['left'], lag_lr['right']))
    print(' eye drag: eye-top abs y tau %.1f ms (rel crown %.1f) amp %.3f (bob %.1f) rms %.3f · config %d · mean lift vs cell0 %.3f' % (tau_e * 1000, (tau_e - tau_c) * 1000, amp_e, BOB, rms_e, F['curves']['eye_drag_ms'], cs['eye_drag']['mean_lift_vs_cell0']))
    print(' eye top (rig):', cs['eye_top_rig'])
    print(' hover: hem lowest a32 cell0 %.3f loop-mean %.3f · hem a1 min %.3f (cell %d) · hem centre cell0 %.3f mean %.3f' % (cs['hover']['hem_lowest_alpha32_cell0'], cs['hover']['hem_lowest_alpha32_loopmean'], cs['hover']['hem_lowest_alpha1_min'], cs['hover']['hem_lowest_alpha1_argmin'], cs['hover']['hem_centre_cell0'], cs['hover']['hem_centre_loopmean']))
    if 'darts' in C:
        print(' darts eye-R x:', C['darts']['eye_x_R'])
        print(' darts deltas :', C['darts']['deltas_R'], '· bezier', C['darts']['bezier'], 'y(0.5)=', C['darts']['bezier_y_at_x_0.5'])
    for n, v in sorted(mio.items()):
        print(' %-15s ' % n + '  '.join('c%d lean %+.2f w %d h %d' % (r['cell'], r['lean_deg'], r['w'], r['h']) for r in v['cells']) + '  | idle0 %+.2f %dx%d move0 %+.2f %dx%d | seams %s' % (v['idle0']['lean_deg'], v['idle0']['w'], v['idle0']['h'], v['move0']['lean_deg'], v['move0']['w'], v['move0']['h'], v['seam_diff_px']))
    print(' silhouette 32px:', sil)
    print(' IoU setup vs tile:', C['iou_setup_vs_tile'])
    print(' blink diff px:', C['blink'])
    print(' contrast: ink %s L* %.2f (n %d) · vs lighter %.4f · vs darker %.4f · alpha-weighted %.4f · 1x %.4f · plate Y for 2.0 = %.5f (lighter Y %.5f darker %.5f)' % (C['contrast']['ink_rgb_alpha255'], C['contrast']['ink_Lstar'], C['contrast']['n_alpha255'], C['contrast']['ratio_vs_lighter'], C['contrast']['ratio_vs_darker'], C['contrast']['ratio_alphaweighted_vs_lighter'], C['contrast']['ratio_1x_vs_lighter'], C['contrast']['plate_Y_at_ratio_2'], C['contrast']['plate_Y_lighter'], C['contrast']['plate_Y_darker']))
    print(' VERDICT:', R['verdict'])
    return R


if __name__ == '__main__':
    figs = sys.argv[1:] or ['cyan', 'violet']
    for f in figs:
        verify(f)

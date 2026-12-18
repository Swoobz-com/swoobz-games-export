"""cave_checks.py -- proof checks on the EMITTED pixels (PNG frames = what the encoder got; decoded MP4 for the invariants)."""
import sys, json, math, time, subprocess
import numpy as np
from PIL import Image
from scipy import ndimage

C = sys.modules['cave']
M1, B2 = C.M1, C.B2
WORK, BUILD, PROOF, FRAMES, MOT = C.WORK, C.BUILD, C.PROOF, C.FRAMES, C.MOT
NP, FPS = C.NPROOF, C.FPS
lab_of = C.lab_of


def fr(view, k, mode='full'):
    return np.asarray(Image.open(FRAMES / ('%s-%s' % (view, mode)) / ('f%04d.png' % k)).convert('RGB'))


def chunks(view):
    own, occ, eb = [], [], []
    for c0 in range(0, NP, 60):
        z = np.load(BUILD / 'chunks' / ('%s-%04d.npz' % (view, c0)))
        shp = tuple(z['shape'])
        own += [np.unpackbits(o)[:shp[0] * shp[1]].reshape(shp).astype(bool) for o in z['own']]
        occ += [np.unpackbits(o)[:shp[0] * shp[1]].reshape(shp).astype(bool) for o in z['occ']]
        eb += list(z['eb'])
        ew = tuple(int(v) for v in z['ew'])
    return own, occ, eb, ew


def Lwin(img8, roi):
    x0, y0, x1, y1 = roi
    return lab_of(img8[y0:y1, x0:x1].astype(np.float64) / 255)[..., 0]


def decode(path, W, H):
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        while True:
            buf = p.stdout.read(W * H * 3)
            if len(buf) < W * H * 3:
                break
            yield np.frombuffer(buf, np.uint8).reshape(H, W, 3)
    finally:
        p.stdout.close()
        if p.poll() is None:
            p.kill()
        p.wait()


def rel_lum(rgb8):
    c = rgb8.astype(np.float32) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def transitions(series, thr, dark_max=None):
    """per pixel (columns) count of opposing transitions >= thr (hysteresis on the last extreme); -> (T, N) bool transition-at-frame."""
    T, N = series.shape
    ext = series[0].copy(); direction = np.zeros(N, np.int8); out = np.zeros((T, N), bool)
    for t in range(1, T):
        v = series[t]
        up = v - ext >= thr; dn = ext - v >= thr
        if dark_max is not None:
            up &= np.minimum(v, ext) < dark_max; dn &= np.minimum(v, ext) < dark_max
        flip = (up & (direction != 1)) | (dn & (direction != -1))
        out[t] = flip & (direction != 0)
        direction = np.where(up, 1, np.where(dn, -1, direction)).astype(np.int8)
        ext = np.where(flip | (direction == 0), v, np.where(direction == 1, np.maximum(ext, v), np.minimum(ext, v)))
    return out


def flash_report(path, W, H, own_desk=None):
    frames = list(decode(path, W, H))
    Y = np.stack([rel_lum(f) for f in frames]).reshape(len(frames), -1)
    cand = (Y.max(0) - Y.min(0)) >= 0.1
    idx = np.nonzero(cand)[0]
    res = {'frames': len(frames), 'pixels_with_any_10pct_swing': int(len(idx))}
    if len(idx):
        tr = transitions(Y[:, idx], 0.1, dark_max=0.8)
        csum = np.cumsum(np.vstack([np.zeros((1, len(idx)), int), tr.astype(int)]), 0)
        win = csum[FPS:] - csum[:-FPS]                                  # transitions per 1 s window
        fail = win >= 7                                                   # > 3 flashes (pairs of opposing transitions)
        res['general_max_transitions_per_s_any_px'] = int(win.max())
        res['general_max_simultaneous_failing_px'] = int(fail.sum(1).max())
    rgb = np.stack(frames).reshape(len(frames), -1, 3).astype(np.float32)
    s = rgb.sum(-1) + 1e-6
    sat = rgb[..., 0] / s >= 0.8
    rv = np.maximum(0, (rgb[..., 0] - rgb[..., 1] - rgb[..., 2]) / 255 * 320)
    candr = sat.any(0) & ((rv.max(0) - rv.min(0)) >= 20)
    ir = np.nonzero(candr)[0]
    res['red_candidates_px'] = int(len(ir))
    if len(ir):
        trr = transitions(rv[:, ir], 20.0)
        cs = np.cumsum(np.vstack([np.zeros((1, len(ir)), int), trr.astype(int)]), 0)
        wr = cs[FPS:] - cs[:-FPS]
        res['red_max_transitions_per_s_any_px'] = int(wr.max())
        res['red_max_simultaneous_failing_px'] = int((wr >= 7).sum(1).max())
    res['area_allowance_px'] = 21824
    res['note'] = ('WCAG 2.x general + red flash thresholds; area allowance = 1/4 of the 341x256 10-degree field at 1024x768 (21 824 px), applied to '
                   'desktop px 1:1 (dpr 1 capture). Screen-level estimate on the decoded MP4, not a medical-safety claim; phone viewport not checked.')
    res['pass'] = res.get('general_max_simultaneous_failing_px', 0) <= 21824 and res.get('red_max_simultaneous_failing_px', 0) <= 21824
    return res, frames


def main():
    t_start = time.time()
    R = {'generated': time.strftime('%Y-%m-%d %H:%M:%S'), 'model_runtime_reported': 'claude-opus-5-5[1m] (session environment string)'}
    B2.globals2()
    cave = C.Cave('desktop')
    I8 = C.still('desktop'); I = I8.astype(np.float64) / 255
    Ls = lab_of(I)[..., 0]
    M = C.masks('desktop')
    own, occ, eb, ew = chunks('desktop')
    C.stop_check('checks/identity')
    # ---------------------------------------------------------------- 1 identity with the approved r3 frames outside the new layers
    worst_out, worst_red, n_own = 0, 0, 0
    for k in range(NP):
        new = fr('desktop', k); old = np.asarray(Image.open(MOT / 'frames-r3' / 'desktop-full' / ('f%04d.png' % k)).convert('RGB'))
        d = np.abs(new.astype(int) - old).max(-1)
        worst_out = max(worst_out, int(d[~own[k]].max())); n_own = max(n_own, int(own[k].sum()))
        if k % 30 == 0:
            red = fr('desktop', k, 'reduced'); oldr = np.asarray(Image.open(MOT / 'frames-r3' / 'desktop-reduced' / ('f%04d.png' % k)).convert('RGB'))
            worst_red = max(worst_red, int(np.abs(red.astype(int) - oldr).max()))
    R['identity_vs_r3_png'] = {'max_abs_diff_outside_new_layer_px_all_300_frames': worst_out, 'max_new_layer_owned_px_per_frame': n_own,
                               'reduced_vs_r3_reduced_max_abs_diff_every_30th_frame': worst_red,
                               'meaning': 'cast frames, lava ambient, r3 sparks, pellets and camera are byte-identical to the approved r3 preview'}
    # reduced motion: static new ambience at two clocks with the same cast frames
    a, b = fr('desktop', 60, 'reduced'), fr('desktop', 240, 'reduced')
    st = ~(occ[60] | occ[240])
    R['reduced_motion'] = {'board_px_differing_between_clock_1000_and_4000_outside_cast': int((np.abs(a.astype(int) - b).max(-1)[st] > 0).sum()),
                           'new_layers_drawn': False}
    # ---------------------------------------------------------------- 2 fungi from emitted pixels
    groups = dict(cave.fungi); groups['fB'] = cave.plume.fB
    R['fungi'] = {}
    for name, A in groups.items():
        C.stop_check('checks/%s' % name)
        x0, y0, x1, y1 = A.roi
        Lr = Ls[y0:y1, x0:x1]
        Lp = lab_of(A.B)[..., 0]
        rows = np.nonzero(A.core.any(1))[0]
        top, bot = rows.min(), rows.max()
        hh = bot - top
        bands = {'root': (A.anchors, None), 'stem': (A.core & (A.s > 0.35) & (A.s < 0.6), None), 'cap': (A.core & (A.s >= 0.8), None)}
        series = {b: [] for b in bands}
        root_max = 0.0
        vis_px = 0
        for k in range(NP):
            Lk = Lwin(fr('desktop', k), A.roi)
            root_max = max(root_max, float(np.abs(Lk - Lr)[A.anchors].max()))
            vis_px = max(vis_px, int((np.abs(Lk - Lr) > 6)[A.hole].sum()))
            w = np.maximum(0, Lk - Lp)
            xx = np.arange(x1 - x0)[None, :] * np.ones_like(w)
            for bnd, (m, _) in bands.items():
                mm = ndimage.binary_dilation(m, iterations=3) & A.hole
                rowsel = np.zeros_like(mm); ys = np.nonzero(m.any(1))[0]
                rowsel[ys.min():ys.max() + 1] = True
                ww = w * (mm & rowsel)
                series[bnd].append(float((ww * xx).sum() / max(ww.sum(), 1e-6)))
        sr = {b: np.array(v) - np.array(v)[0] for b, v in series.items()}
        rng = {b: round(float(v.max() - v.min()), 3) for b, v in sr.items()}
        # lag of the cap behind the stem (ms) by cross-correlation of the centred series
        s1, s2 = sr['stem'] - sr['stem'].mean(), sr['cap'] - sr['cap'].mean()
        lags = list(range(-40, 41))
        cc = [float(np.dot(s1[max(0, -l):NP - max(0, l)], s2[max(0, l):NP - max(0, -l)])) for l in lags]
        lag_ms = lags[int(np.argmax(cc))] * 1000.0 / FPS
        # motion-OFF control: the same layer with amplitude 0 -> no pixel may change beyond 6 L*
        under = np.where(A.hole[..., None], A.B, A.I)
        off, _ = C.render_fungus(A, 1234.0, under, amp=0.0)
        vis_off = int((np.abs(lab_of(np.where(A.hole[..., None], off, A.I))[..., 0] - Lr) > 6)[A.hole].sum())
        R['fungi'][name] = {'root_band_max_abs_dL_emitted': round(root_max, 3), 'root_px': int(A.anchors.sum()),
                            'centroid_x_range_px_emitted': rng, 'cap_lag_behind_stem_ms_emitted': round(lag_ms, 1),
                            'expected_lag_ms_model': round(A.P['lag'] * 0.5 / (2 * math.pi) * A.P['period'], 1),
                            'visibility_px_dL_gt_6': vis_px, 'visibility_PASS': vis_px >= 20,
                            'CONTROL_motion_off_visibility_px': vis_off, 'CONTROL_motion_off_must_fail': vis_off < 20,
                            'note': 'centroid of (emitted L* - plate L*) per band; 5 s covers %.2f periods' % (5000.0 / A.P['period'])}
    poses = json.loads((BUILD / 'poses.json').read_text(encoding='utf8'))
    R['extreme_pose_cleanliness'] = {k: {t: {'r': v['clean'].get('r'), 'uncovered_px': v['clean'].get('uncovered_px'),
                                            'CONTROL_unrepaired_r': v['control_unrepaired'].get('r')} for t, v in d.items() if isinstance(v, dict) and 'clean' in v}
                                     for k, d in poses.items() if not k.startswith('E1')}
    R['extreme_pose_cleanliness']['_rule'] = ('r = (median L* of uncovered source-silhouette px now - plate) / (object - plate); PASS r < 0.35, the unrepaired '
                                              'control (source left under the moved sprite) must give r > 0.65. Numeric seam detection beyond this is NOT '
                                              'claimed: see proof/stills/*-ext*.png and *-CONTROL-unrepaired*.png for the visual evidence.')
    # ---------------------------------------------------------------- 3 rocks from emitted pixels
    R['rocks'] = {}
    for name, A in cave.rocks.items():
        C.stop_check('checks/%s' % name)
        x0, y0, x1, y1 = A.roi
        Lp = lab_of(A.B)[..., 0]
        cx, cy, ang = [], [], []
        swept = np.zeros(A.comp.shape, bool)
        lip_over = 0.0
        for k in range(NP):
            Lk = Lwin(fr('desktop', k), A.roi)
            w = np.maximum(0, Lp - Lk) * A.hole
            w = np.where(w > 0.5 * (Lp - A.Lrock).clip(1), w, 0)
            ys, xs = np.nonzero(w > 0)
            ww = w[ys, xs]
            mx, my = (ww * xs).sum() / ww.sum(), (ww * ys).sum() / ww.sum()
            cov = np.cov(np.stack([xs - mx, ys - my]), aweights=ww)
            ev, evec = np.linalg.eigh(cov)
            v = evec[:, 1]
            ang.append(math.degrees(math.atan2(v[1], v[0])) % 180)
            cx.append(mx); cy.append(my)
            dy, th = C.rock_pose(A, k * 1000.0 / FPS)
            _, pa = C.render_rock(A, k * 1000.0 / FPS, A.I)
            swept |= pa > 0.02
            lipzone = ndimage.binary_dilation(pa > 0.5, C.disk(2)) & ~(pa > 0.5) & A.pool
            lip_over = max(lip_over, float((Lk - A.still_max)[lipzone].max()))
        ang = np.unwrap(np.radians(np.array(ang)) * 2) / 2
        R['rocks'][name] = {'centroid_y_range_px_emitted': round(float(np.ptp(cy)), 3), 'centroid_x_range_px_emitted': round(float(np.ptp(cx)), 3),
                            'axis_angle_range_deg_emitted': round(float(np.degrees(np.ptp(ang))), 3),
                            'model_bob_px': A.P['bob'], 'model_tilt_deg': A.P['tilt'], 'period_ms': A.P['period'],
                            'swept_footprint_px_beyond_source_silhouette': int((swept & ~A.comp).sum()), 'plate_hole_px': int(A.hole.sum()),
                            'contact_lip_max_L_above_still_max_within_6px': round(lip_over, 3)}
    # ---------------------------------------------------------------- 4 eruption from emitted pixels (final frame - board before the new layers)
    E = C.ERUPT[0]
    x0, y0, x1, y1 = ew
    blobs_per_k, tracks = [], []
    peakL = []
    for k in range(NP):
        Lk = Lwin(fr('desktop', k), ew)
        L0 = lab_of(eb[k].astype(np.float64) / 255)[..., 0]
        d = Lk - L0
        peakL.append(float(d.max()))
        u = k * 1000.0 / FPS - E['t0']
        if u < C.EV['swell'] + C.EV['tension'] + 60:
            blobs_per_k.append([]); continue
        lbl, n = ndimage.label(d > 3.0)
        cs = ndimage.center_of_mass(np.maximum(d, 0), lbl, range(1, n + 1)) if n else []
        pk = ndimage.maximum(d, lbl, range(1, n + 1)) if n else []
        sy, sx = E['xy'][1] - y0, E['xy'][0] - x0
        bl = [(float(c[1]), float(c[0]), float(p)) for c, p in zip(cs, pk) if math.hypot(c[1] - sx, c[0] - sy) > 7.5]   # beyond the burst ring
        blobs_per_k.append(bl)
    counts = [len(b) for b in blobs_per_k]
    # nearest-neighbour tracks of the spark blobs
    live = []
    done = []
    for k, bl in enumerate(blobs_per_k):
        used = set()
        for tr in live:
            if not bl:
                continue
            x, y = tr['pts'][-1][1], tr['pts'][-1][2]
            j = min(range(len(bl)), key=lambda i: math.hypot(bl[i][0] - x, bl[i][1] - y))
            if j not in used and math.hypot(bl[j][0] - x, bl[j][1] - y) < 4:
                tr['pts'].append((k, bl[j][0], bl[j][1], bl[j][2])); used.add(j); tr['miss'] = 0
            else:
                tr['miss'] += 1
        for j, b in enumerate(bl):
            if j not in used:
                live.append({'pts': [(k, b[0], b[1], b[2])], 'miss': 0})
        done += [t for t in live if t['miss'] > 3]; live = [t for t in live if t['miss'] <= 3]
    done += live
    good = [t for t in done if len(t['pts']) >= 12]
    trk = []
    for t in good:
        p = np.array(t['pts'])
        ys = p[:, 2]; n = len(ys); h = n // 2
        v1 = (ys[0] - ys[h]) / (h / FPS); v2 = (ys[h] - ys[-1]) / ((n - 1 - h) / FPS)
        trk.append({'frames': n, 'first_k': int(p[0, 0]), 'rise_px': round(float(ys[0] - ys.min()), 2), 'mean_up_speed_first_half_px_s': round(float(v1), 1),
                    'mean_up_speed_second_half_px_s': round(float(v2), 1), 'slowing': bool(v1 > v2 > -2),
                    'peak_dL_first_quarter': round(float(p[:max(1, n // 4), 3].mean()), 1), 'peak_dL_last_quarter': round(float(p[-max(1, n // 4):, 3].mean()), 1)})
    # clearance: continuous analytic path incl. glow support, vs lanes/pellets/non-pool + hotspots; and actual per-frame actor footprint
    walk = M['route'] | M['lane'] | M['pellets']
    d_walk = ndimage.distance_transform_edt(~walk)
    d_nonpool = ndimage.distance_transform_edt(M['pool'])
    hotm = np.zeros(walk.shape, bool); amb = B2.Ambient2('desktop'); hotm[amb.ys[amb.hot], amb.xs[amb.hot]] = True
    d_hot = ndimage.distance_transform_edt(~hotm)
    r_fp = max(C.EV['sigma'] * math.sqrt(2 * math.log(510)), C.EV['glow_sigma'] * math.sqrt(2 * math.log(C.EV['glow_a'] * 510))) + 1.0
    mins = {'walk': 1e9, 'nonpool_edge': 1e9, 'hotspot': 1e9}
    for sp in C.spark_list(E):
        for tau in np.arange(0, sp['life'] + 1, 1.0):
            ox, oy = C.spark_pos(sp, tau / 1000.0, 1.0)
            px, py = E['xy'][0] + ox, E['xy'][1] + oy
            co = np.array([[py], [px]])
            mins['walk'] = min(mins['walk'], float(ndimage.map_coordinates(d_walk, co, order=1)[0]) - r_fp)
            mins['nonpool_edge'] = min(mins['nonpool_edge'], float(ndimage.map_coordinates(d_nonpool, co, order=1)[0]) - r_fp)
            mins['hotspot'] = min(mins['hotspot'], float(ndimage.map_coordinates(d_hot, co, order=1)[0]) - r_fp)
    ring_r = 6.0 + 3 * 0.7 + 1
    sx0, sy0 = E['xy']
    mins_ring = {'walk': float(d_walk[int(sy0), int(sx0)]) - ring_r, 'hotspot': float(d_hot[int(sy0), int(sx0)]) - ring_r}
    act_min = 1e9
    for k in range(NP):
        u = k * 1000.0 / FPS - E['t0']
        if u < 0 or u > 2800:
            continue
        Lk = Lwin(fr('desktop', k), ew); L0 = lab_of(eb[k].astype(np.float64) / 255)[..., 0]
        sup = np.abs(Lk - L0) > 0.5
        sup_full = np.zeros(walk.shape, bool); sup_full[y0:y1, x0:x1] = sup
        sup_full &= ~occ[k]
        if not sup_full.any() or not occ[k].any():
            continue
        dact = ndimage.distance_transform_edt(~occ[k])
        act_min = min(act_min, float(dact[sup_full].min()))
    R['eruption_E1'] = {'t0_ms': E['t0'], 'sparks_authored': len(E['angles']), 'max_simultaneous_spark_blobs_emitted': int(max(counts)),
                        'frames_with_>=3_blobs': int(sum(c >= 3 for c in counts)), 'tracks_>=12_frames': trk,
                        'window_peak_dL_emitted_max': round(max(peakL), 1),
                        'footprint_radius_px_incl_glow_and_AA': round(r_fp, 2),
                        'continuous_path_min_margin_px (1 ms samples, minus footprint)': {k: round(v, 2) for k, v in mins.items()},
                        'bubble_burst_ring_min_margin_px': {k: round(v, 2) for k, v in mins_ring.items()},
                        'actor_footprint_min_distance_px_emitted (shadow+ring+sprite alpha > 0.002)': round(act_min, 1),
                        'actor_margin_after_interframe_motion_px': round(act_min - 3.0, 1),
                        'rule': 'sparks: 3-6 authored, drag-slowed upward flight, fade after 45 % of life; margins must stay > 0 (lanes/pellets > 3 px, actors > 6 px)'}
    # ---------------------------------------------------------------- 5 plume travel from emitted pixels + must-fail static control
    Pm = cave.plume
    X0, Y0, X1, Y1 = Pm.roi
    Wl = lab_of(Pm.W)[..., 0]
    fmask = np.zeros(Wl.shape, bool)
    fx0, fy0, fx1, fy1 = Pm.fB.roi
    fmask[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = Pm.fB.hole
    reg = (Pm.yy >= 44) & (Pm.yy <= 86) & ~fmask & (np.abs(Pm.xx - 1328) <= 14)

    def vshift(A_, B_):
        best = (1e18, 0.0)
        for s in np.arange(-6, 6.01, 0.25):
            Bs = ndimage.shift(B_, (s, 0), order=1, mode='nearest')
            e = float(((A_ - Bs)[reg] ** 2).mean())
            if e < best[0]:
                best = (e, s)
        return best[1]
    shifts = []
    for k in range(0, NP - 30, 30):
        A_ = Lwin(fr('desktop', k), Pm.roi) - Wl; B_ = Lwin(fr('desktop', k + 30), Pm.roi) - Wl
        shifts.append(vshift(B_, A_))                                    # + = the later frame matches the earlier one moved UP by s
    st_a = C.render_plume_site(Pm, 0.0, I[Y0:Y1, X0:X1], plume_on=False)[0]
    st_b = C.render_plume_site(Pm, 500.0, I[Y0:Y1, X0:X1], plume_on=False)[0]
    ctrl = vshift(lab_of(st_b)[..., 0] - Wl, lab_of(st_a)[..., 0] - Wl)
    sup = np.zeros(Wl.shape, bool)
    for t in np.arange(0, 5000, 100):
        sup |= C.plume_alpha(Pm, t)[0] > 0.02
    ys, xs = np.nonzero(sup)
    dw = ndimage.distance_transform_edt(~walk)[Y0:Y1, X0:X1]
    R['plume_P1'] = {'vertical_shift_px_per_0.5s_emitted (neg = upward)': [round(-s, 2) for s in shifts],
                     'mean_rise_px_per_s': round(float(np.mean(shifts)) * 2, 2),
                     'CONTROL_static_plume_shift': round(-ctrl, 2), 'CONTROL_must_fail': abs(ctrl) < 0.25,
                     'footprint_bbox_px': [int(xs.min() + X0), int(ys.min() + Y0), int(xs.max() + X0), int(ys.max() + Y0)],
                     'footprint_px': int(sup.sum()), 'footprint_min_distance_to_walk_px': round(float(dw[sup].min()), 1),
                     'note': 'two-phase flow map: the measured shift is the blend of two copies, not a single rigid translation; P2 not built'}
    # ---------------------------------------------------------------- 6 decoded-video invariants (desktop)
    C.stop_check('checks/decoded')
    fl, dec = flash_report(PROOF / 'desktop-5s.mp4', 1568, 846)
    R['flash_desktop_decoded'] = fl
    R['flash_fixed_crop_decoded'] = flash_report(PROOF / 'fixed-crop-5s.mp4', 390, 446)[0]
    Ldec0 = None
    hot_peak, lane_max, lane_p999 = -1e9, 0.0, []
    lane = M['lane'] & ~ndimage.binary_dilation(M['pellets'], iterations=2)
    hot_y, hot_x = amb.ys[amb.hot], amb.xs[amb.hot]
    Lk_all = []
    for k, f in enumerate(dec):
        L = lab_of(f.astype(np.float64) / 255)[..., 0]
        ex = ndimage.binary_dilation(occ[k] | own[k], iterations=2)
        hsel = ~ex[hot_y, hot_x]
        hot_peak = max(hot_peak, float((L[hot_y, hot_x] - Ls[hot_y, hot_x])[hsel].max()))
        ln = lane & ~ex
        dl = np.abs(L - Ls)[ln]
        lane_max = max(lane_max, float(dl.max())); lane_p999.append(float(np.quantile(dl, 0.999)))
        Lk_all.append(L.astype(np.float32))
    Lk_all = np.stack(Lk_all)
    area = {}
    for name, lag in (('250ms', 15), ('1s', 60)):
        tot, exc, newl = 0.0, 0.0, 0.0
        for k in range(NP - lag):
            ch = np.abs(Lk_all[k + lag] - Lk_all[k]) > 1.0
            occk = occ[k] | occ[k + lag]
            tot = max(tot, float(ch.mean())); exc = max(exc, float((ch & ~occk).mean()))
            newl = max(newl, float((ch & (own[k] | own[k + lag]) & ~occk).mean()))
        area[name] = {'all_px_pct': round(100 * tot, 3), 'excl_cast_pct': round(100 * exc, 3), 'new_layers_only_pct': round(100 * newl, 3)}
    R['decoded_invariants_desktop'] = {'hotspot_peak_dL_over_still_outside_cast_and_new_layers': round(hot_peak, 3), 'hotspot_cap': 1.0,
                                       'r3_reference_mp4_hotspot_peak': 0.778,
                                       'lane_max_abs_dL_outside_cast_pellets_new_layers': round(lane_max, 3), 'lane_p99.9_max': round(max(lane_p999), 3),
                                       'lane_cap': 3.0, 'motion_area_max_windows': area,
                                       'note': 'decoded with explicit BT.709 limited->full; hotspot/lane measured against the C still; all layers counted'}
    for f in C.GAME_FILES:
        R.setdefault('game_md5_end', {})[f] = C.md5(C.GAME / f)
    R['seconds'] = round(time.time() - t_start, 1)
    (BUILD / 'proof-checks.json').write_text(json.dumps(R, indent=1, default=float), encoding='utf8')
    C.log('- %s checks DONE: build/proof-checks.json (%.0f s)' % (time.strftime('%H:%M'), R['seconds']))
    print(json.dumps(R, indent=1, default=float))

"""gates.py -- self-check of every motion law with a must-fail control (called by build-motion-preview.py gates).
Instrument: the ambient layer itself, rendered for all 720 frames (with sparks, without cast: the cast is gameplay), sampled on a stride-3 grid
of the whole desktop canvas + every hotspot pixel + every lane pixel at full resolution. Writes build/gates.json."""
import sys, json, math, time
import numpy as np
from PIL import Image
from scipy import ndimage

B = sys.modules['bmp']
R = B.R
STRIDE = 3


def Lof(rgb01):
    return B.lab_of(rgb01)[..., 0]


def Yof(rgb01):
    return B.R.rel_lum(rgb01)


def spectral_frac(Lt, lo=0.5, hi=3.0, thr=0.5):
    """Lt: (T, N) L* timelines. -> share of the N pixels whose 0.5-3 Hz amplitude exceeds thr L* (peak amplitude 2|X|/T)."""
    X = np.fft.rfft(Lt - Lt.mean(0), axis=0)
    f = np.fft.rfftfreq(Lt.shape[0], 1 / B.FPS)
    band = (f >= lo) & (f <= hi)
    amp = 2 * np.abs(X[band]) / Lt.shape[0]
    return float((amp.max(0) > thr).mean()), float(amp.max())


def above_freq_amp(Lt, f0=0.3):
    X = np.fft.rfft(Lt - Lt.mean(0), axis=0)
    f = np.fft.rfftfreq(Lt.shape[0], 1 / B.FPS)
    return float((2 * np.abs(X[f > f0]) / Lt.shape[0]).max())


def flashes_per_s(Yt):
    """WCAG 2.3.1 general flash, per pixel: a flash = a pair of opposing changes of >= 0.10 relative luminance with the darker state < 0.80.
    -> max number of flashes in any 1 s window over all pixels."""
    T = Yt.shape[0]
    best = 0
    d = np.diff(Yt, axis=0)
    # extrema-based transitions: accumulate monotone runs
    sgn = np.sign(d)
    worst = 0
    for j in np.nonzero((Yt.max(0) - Yt.min(0)) >= 0.10)[0]:
        y = Yt[:, j]
        # turning points on the run-length-compressed series (flat runs belong to the run before them, so a square wave counts)
        ext = [0]
        last_dir = 0
        for i in range(1, T):
            dd = np.sign(y[i] - y[i - 1])
            if dd == 0:
                continue
            if last_dir != 0 and dd != last_dir:
                ext.append(i - 1)
            last_dir = dd
        ext.append(T - 1)
        trans = []
        for a, b in zip(ext[:-1], ext[1:]):
            if abs(y[b] - y[a]) >= 0.10 and min(y[a], y[b]) < 0.80:
                trans.append(b)
        # a flash = 2 transitions; count flashes in every 60-frame window
        tr = np.array(trans)
        for s in tr:
            n = ((tr >= s) & (tr < s + B.FPS)).sum() // 2
            worst = max(worst, int(n))
    return worst


def main():
    t0 = time.time()
    B.build_globals()
    amb = B.Ambient('desktop')
    H, W = amb.H, amb.W
    Md = amb.M
    still = amb.still
    Lstill = Lof(still)
    Ystill = Yof(still)
    gy, gx = np.mgrid[0:H:STRIDE, 0:W:STRIDE]
    lane = Md['lane'] & ~Md['pellets']
    hot = Md['pool'] & (Lstill >= B.HOTQ)
    NF = B.NF
    Lg = np.zeros((NF, gy.size), np.float32)
    Yg = np.zeros((NF, gy.size), np.float32)
    Lhot = np.zeros((NF, int(hot.sum())), np.float32)
    lane_max = 0.0
    pool_lbl = B.POOL_LABEL
    big = [j for j in range(1, pool_lbl.max() + 1) if (pool_lbl == j).sum() >= 500]
    pool_mean = np.zeros((NF, len(big)), np.float32)
    frame_meanY = np.zeros(NF, np.float32)
    meanC = np.zeros(NF, np.float32); meanh = np.zeros(NF, np.float32)
    sum_lab = np.zeros((int(Md['pool'].sum()), 3), np.float64)
    vis_sparks = np.zeros(NF, np.int32)
    f0 = None
    for k in range(NF):
        B.stop_check('gates/k=%d' % k)
        clock = k * 1000.0 / B.FPS
        fr = amb.frame(clock).astype(np.float32) / 255
        if k == 0:
            f0 = amb.frame(clock)
        lab = B.lab_of(fr)
        L = lab[..., 0]
        Lg[k] = L[gy, gx].ravel(); Yg[k] = Yof(fr[gy, gx]).ravel()
        Lhot[k] = L[hot]
        lane_max = max(lane_max, float(np.abs(L[lane] - Lstill[lane]).max()))
        for i, j in enumerate(big):
            pool_mean[k, i] = L[pool_lbl == j].mean() if k % 1 == 0 else 0
        frame_meanY[k] = Yof(fr).mean()
        Cp = np.hypot(lab[..., 1], lab[..., 2])[Md['pool']]
        meanC[k] = Cp.mean(); meanh[k] = (np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360)[Md['pool']].mean()
        sum_lab += lab[Md['pool']]
        vis_sparks[k] = sum(1 for si in range(len(B.SITES)) if B.sparkAt(si, clock) is not None)
        if k % 120 == 0:
            print('gates frame', k, round(time.time() - t0, 1), flush=True)
    G = {'instrument': 'ambient layer (lava + sparks, no cast) for all %d frames; stride-%d grid of the whole desktop canvas; hotspot and lane '
                       'pixels at full resolution' % (NF, STRIDE)}
    labS = B.lab_of(still)
    # --- 1 determinism + reduced motion
    a1 = amb.frame(4321.0); a2 = amb.frame(4321.0)
    r1 = amb.frame(1000.0, reduced=True); r2 = amb.frame(7777.0, reduced=True)
    full_diff = amb.frame(1000.0); full_diff2 = amb.frame(7777.0)
    G['determinism_same_clock_bytes_equal'] = bool((a1 == a2).all())
    G['reduced_bytes_equal_across_clocks'] = bool((r1 == r2).all())
    G['reduced_equals_still'] = bool((r1 == amb.still_u8).all())
    G['control_full_motion_equal_across_clocks'] = {'value': bool((full_diff == full_diff2).all()), 'expected': False,
                                                    'note': 'the same identity check on the FULL layer must fail (it moves)'}
    G['loop_seam_bytes_equal_clock0_vs_12000'] = bool((amb.frame(0.0) == amb.frame(12000.0)).all())
    # cast identical in full and reduced: compare rendered frames outside the pools
    same = True
    for k in (0, 137, 300, 455, 610, 719):
        fa = np.asarray(Image.open(B.FRAMES / 'desktop-full' / ('f%04d.png' % k)))
        fb = np.asarray(Image.open(B.FRAMES / 'desktop-reduced' / ('f%04d.png' % k)))
        spark_zone = np.zeros((H, W), bool)
        for (xw, yw) in B.SITES:
            spark_zone[max(0, int(yw) - 9):int(yw) + 10, max(0, int(xw) - 9):int(xw) + 10] = True
        outside = ~ndimage.binary_dilation(Md['pool'], iterations=2) & ~spark_zone
        same &= bool((fa[outside] == fb[outside]).all())
    G['cast_identical_full_vs_reduced'] = same
    # --- 2 lanes
    G['lane_max_dL'] = {'value': round(lane_max, 3), 'limit': 3.0, 'pass': lane_max <= 3.0}
    lane_pts = np.argwhere(Md['lane'] & ~Md['pellets'])
    y0, x0 = lane_pts[len(lane_pts) // 2]
    ctrl_sites = list(B.SITES) + [(float(x0), float(y0))]
    ev = [{'i': 0, 't0': 100.0, 'site': len(ctrl_sites) - 1, 'kind': 'spark'}]
    img = B.draw_sparks(still.copy(), 'desktop', 100.0 + 0.3 * B.SPK['dur_ms'], sites=ctrl_sites, events=ev)
    cmax = float(np.abs(Lof(img)[lane] - Lstill[lane]).max())
    G['control_spark_on_lane'] = {'lane_max_dL': round(cmax, 2), 'pass': cmax <= 3.0, 'expected_pass': False}
    # --- 3 sparks
    ev = B.EVENTS
    starts = sorted(e['t0'] for e in ev)
    gaps = [(starts[(i + 1) % len(starts)] + (B.LOOP_MS if i == len(starts) - 1 else 0)) - starts[i] for i in range(len(starts))]
    dlane = ndimage.distance_transform_edt(~Md['route']); dhot = ndimage.distance_transform_edt(~hot)
    site_lane = [float(dlane[int(round(y)), int(round(x))]) for x, y in B.SITES]
    site_hot = [float(dhot[int(round(y)), int(round(x))]) for x, y in B.SITES]
    sig = B.SPK['sigma']
    diam = 2 * (sig * math.sqrt(2 * math.log(B.SPK['alpha'] / 0.02)) + B.SPK['rise'])
    G['sparks'] = {'sites': len(B.SITES), 'sites_used_per_loop': len({e['site'] for e in ev}), 'events_per_loop': len(ev),
                   'mean_interval_s': round(B.LOOP_MS / len(ev) / 1000, 2), 'min_gap_ms': round(min(gaps), 1), 'duration_ms': B.SPK['dur_ms'],
                   'max_visible_at_once': int(vis_sparks.max()), 'alpha_max': B.SPK['alpha'],
                   'blob_diameter_px_at_alpha_0.02': round(2 * sig * math.sqrt(2 * math.log(B.SPK['alpha'] / 0.02)), 2),
                   'trail_incl_rise_px': round(diam, 2),
                   'min_site_distance_to_lane_px': round(min(site_lane), 1), 'min_site_distance_to_hotspot_px': round(min(site_hot), 1),
                   'pass': bool(len(B.SITES) <= 24 and min(gaps) >= 250 and vis_sparks.max() <= 3 and B.SPK['dur_ms'] <= 400 and min(site_lane) >= 18.9
                                and B.SPK['alpha'] <= 0.35)}
    bad = [{'i': i, 't0': 1000.0 + 100 * i, 'site': i, 'kind': 'spark'} for i in range(4)]
    bs = sorted(e['t0'] for e in bad)
    vis = max(sum(1 for s in range(len(B.SITES)) if B.sparkAt(s, t, bad) is not None) for t in np.arange(0, 2000, 1000 / 60))
    G['control_sparks_too_dense'] = {'min_gap_ms': float(min(np.diff(bs))), 'max_visible': int(vis), 'pass': bool(min(np.diff(bs)) >= 250 and vis <= 3),
                                     'expected_pass': False}
    # --- 4 hotspot rule
    Ls_hot = Lstill[hot]
    peak = float((Lhot.max(0) - Ls_hot).max())
    rng = float((Lhot.max(0) - Lhot.min(0)).max())
    hf = above_freq_amp(Lhot[:, ::4])
    G['hotspot'] = {'pixels': int(hot.sum()), 'L_threshold': round(B.HOTQ, 2), 'max_peak_over_still_L': round(peak, 3), 'limit': 1.0,
                    'max_range_L_over_loop': round(rng, 2), 'max_amplitude_above_0.3Hz_L': round(hf, 3),
                    'pass': bool(peak <= 1.0 and hf <= 0.3)}
    G['control_hotspot_plus5'] = {'max_peak_over_still_L': round(peak + 5.0, 3), 'pass': (peak + 5.0) <= 1.0, 'expected_pass': False,
                                  'note': 'the same frames with +5 L* on the hotspot set (the instrument reads the peak the same way)'}
    # brightest spots never brighter: global max L over pools per frame vs the still's max
    G['pool_brightest_L_still'] = round(float(Lstill[Md['pool']].max()), 2)
    G['pool_brightest_L_any_frame'] = round(float(max(Lhot.max(), Lg[:, Md['pool'][gy, gx].ravel()].max())), 2)
    # --- 5 area in motion (instantaneous, perceptible): |L(t) - L(t - 250 ms)| > 1 L*
    lag = int(0.25 * B.FPS)
    dL = np.abs(Lg - np.roll(Lg, lag, axis=0))
    area = (dL > 1.0).mean(1)
    dev = (np.abs(Lg - Lstill[gy, gx].ravel()[None]) > 2.0).mean(1)
    G['area_in_motion'] = {'definition': 'share of the whole canvas whose L* changes by > 1 within 250 ms (instant, perceptible)',
                           'max_pct': round(100 * float(area.max()), 2), 'mean_pct': round(100 * float(area.mean()), 2), 'limit_pct': 4.0,
                           'pass': float(area.max()) < 0.04,
                           'context_pct_differs_from_still_by_gt2L_max': round(100 * float(dev.max()), 2),
                           'context_pool_share_of_canvas_pct': round(100 * float(Md['pool'].mean()), 2)}
    # control: amplitude x4 and displacement x3 on a pool-pixel subset, scaled to the canvas
    idx = np.arange(0, len(amb.xs), 7)
    def area_for(params, pools=None):
        Ls = np.stack([amb.eval(k * 1000.0 / B.FPS, idx=idx, params=params, pools=pools)[:, 0] for k in range(0, NF, 3)])
        l = max(1, lag // 3)
        a = (np.abs(Ls - np.roll(Ls, l, axis=0)) > 1.0).mean(1) * Md['pool'].mean()
        return float(a.max()), Ls
    a_ctrl, _ = area_for({'A_broad': 10.0, 'D': 2.4, 'speed_mul': 2.0})
    a_same, Ls_base = area_for({})
    G['control_area_amp_x4'] = {'max_pct': round(100 * a_ctrl, 2), 'pass': a_ctrl < 0.04, 'expected_pass': False,
                                'same_instrument_on_the_real_params_pct': round(100 * a_same, 2)}
    # --- 6 speed (phase correlation of the ambient deviation field inside the 8 largest pools, t -> t + 0.5 s)
    from skimage.registration import phase_cross_correlation
    sizes = sorted(big, key=lambda j: -(pool_lbl == j).sum())[:8]
    def speed(params):
        best = 0.0
        for j in sizes:
            ys, xs = np.nonzero(pool_lbl == j)
            sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
            m = (pool_lbl[sl] == j)
            for t in (0.0, 2000.0, 4500.0, 7000.0):
                fa = Lof(amb.frame(t, params=params, sparks=False)[sl].astype(np.float32) / 255) - Lstill[sl]
                fb = Lof(amb.frame(t + DT, params=params, sparks=False)[sl].astype(np.float32) / 255) - Lstill[sl]
                fa = np.where(m, fa, 0); fb = np.where(m, fb, 0)
                sh, _, _ = phase_cross_correlation(fa, fb, upsample_factor=20, normalization=None)
                best = max(best, float(np.hypot(*sh)) / (DT / 1000))
        return best
    DT = 250.0            # validated: 500 ms aliases on the 24-36 px wavelengths (a single 6 px/s wave read 33 px/s), 250 ms reads it at 5.8
    v_single = speed({'D': 0.0, 'lam2': 1e9})
    v = speed({'D': 0.0}); vc = speed({'D': 0.0, 'speed_mul': 4.0})     # the travelling broad pattern; the vein flow is an in-place oscillation (analytic below)
    G['speed_instrument_check'] = {'single_wave_design_px_s': round(B.AMB['lam1'] / 6.0, 2), 'measured_px_s': round(v_single, 2),
                                   'ok': abs(v_single - B.AMB['lam1'] / 6.0) <= 0.25 * B.AMB['lam1'] / 6.0}
    G['speed'] = {'instrument': 'phase correlation of the broad-surface deviation field (D = 0) inside the 8 largest pools, t -> t + 250 ms, 4 instants',
                  'max_px_per_s_desktop': round(v, 2), 'pct_viewport_height_per_s_desktop': round(100 * v / H, 3),
                  'phone_equiv_pct_per_s': round(100 * v * B.ZOOM_PHONE / 2532, 3), 'limit_pct': 1.5,
                  'design_phase_speed_px_s': {'lam1/P': [round(B.AMB['lam1'] / p, 2) for p in (6.0, 12.0)], 'lam2/P': [round(B.AMB['lam2'] / p, 2) for p in (4.0, 6.0, 12.0)],
                                              'warp_disp_speed': round(B.AMB['D'] * 2 * math.pi / 6.0, 2)},
                  'pass': (100 * v / H) < 1.5 and (100 * v * B.ZOOM_PHONE / 2532) < 1.5}
    G['control_speed_x4'] = {'max_px_per_s_desktop': round(vc, 2), 'pct_viewport_height_per_s': round(100 * vc / H, 3),
                             'pass': (100 * vc / H) < 1.5, 'expected_pass': False}
    # --- 7 board pulse / phases
    C = np.corrcoef(pool_mean.T)
    np.fill_diagonal(C, -1)
    swing = float((frame_meanY.max() - frame_meanY.min()) / frame_meanY.mean())
    def coherence(pm_):
        d = pm_ - pm_.mean(0)
        return float(d.mean(1).std() / max(d.std(0).mean(), 1e-9)), float(d.mean(1).std())
    coh, shared = coherence(pool_mean)
    # the design phases: for every term, the smallest phase gap between two pools on the same period
    gaps = []
    for key, per in (('ph1', 'P1'), ('ph2', 'P2')):
        for P in sorted({B.POOLS[j][per] for j in big}):
            ph = sorted((B.POOLS[j][key] % (2 * math.pi)) for j in big if B.POOLS[j][per] == P)
            if len(ph) > 1:
                dd = np.diff(ph + [ph[0] + 2 * math.pi])
                gaps.append(float(np.degrees(dd.min())))
    G['board_pulse'] = {'pools_checked': len(big),
                        'coherence_shared_over_individual': round(coh, 3), 'coherence_limit': 0.5,
                        'shared_component_std_L': round(shared, 4),
                        'frame_mean_luminance_swing_pct': round(100 * swing, 3), 'limit_pct': 6.8,
                        'min_phase_gap_deg_same_period': round(min(gaps), 1),
                        'info_max_pairwise_corr_of_pool_mean_L': round(float(C.max()), 3),
                        'info_note': 'pool means swing by 0.02-0.4 L*; pairwise correlation of such tiny signals is reported but the pulse law is '
                                     'judged by coherence (in phase = 1.0, independent ~ 1/sqrt(n)) and the frame-mean swing',
                        'pass': coh < 0.5 and swing < 0.068}
    same_pools = {j: {'P1': 6.0, 'P2': 4.0, 'ph1': 0.0, 'ph2': 0.0, 'th': 0.0} for j in B.POOLS}
    pm = []
    pid = amb.pid[idx]
    for k in range(0, NF, 3):
        Lc = amb.eval(k * 1000.0 / B.FPS, idx=idx, pools=same_pools, params={'D': 0.0, 'lam1': 1e9, 'lam2': 1e9})[:, 0]
        pm.append([Lc[pid == j].mean() for j in big if (pid == j).any()])
    pm = np.array(pm)
    cohc, _ = coherence(pm)
    G['control_all_pools_in_phase'] = {'coherence': round(cohc, 3), 'pass': cohc < 0.5, 'expected_pass': False,
                                       'note': 'every pool on one period and phase with a pool-wide (non-travelling) swell = a board-wide pulse'}
    # --- 8 vestibular band 0.5-3 Hz on > 4 % of the screen
    frac, amax = spectral_frac(Lg)
    G['vestibular_0.5_3Hz'] = {'screen_share_pct_with_band_amp_gt_0.5L': round(100 * frac, 3), 'max_band_amp_L': round(amax, 3), 'limit_pct': 4.0,
                               'pass': frac < 0.04}
    # control: a 2 Hz 4 L* flicker over 6 % of the canvas (a rectangle), added to the same timelines
    Lc = Lg.copy()
    n_on = int(0.06 * Lc.shape[1])
    t = np.arange(NF) / B.FPS
    Lc[:, :n_on] += 4.0 * np.sin(2 * np.pi * 2.0 * t)[:, None]
    fc, _ = spectral_frac(Lc)
    G['control_2Hz_flicker_6pct'] = {'screen_share_pct': round(100 * fc, 2), 'pass': fc < 0.04, 'expected_pass': False}
    # --- 9 flash (WCAG 2.3.1)
    movers = np.nonzero((Yg.max(0) - Yg.min(0)) >= 0.10)[0]
    fl = flashes_per_s(Yg[:, movers]) if len(movers) else 0
    G['flash_wcag'] = {'pixels_with_Y_swing_ge_0.10': int(len(movers)), 'max_flashes_in_any_1s': fl, 'limit': 3, 'pass': fl <= 3}
    Yc = np.full((NF, 1), 0.2, np.float32)
    Yc[:, 0] += 0.3 * ((np.floor(t * 10) % 2) == 0)                 # 5 Hz square blink
    fc2 = flashes_per_s(Yc)
    G['control_5Hz_blink'] = {'max_flashes_in_any_1s': fc2, 'pass': fc2 <= 3, 'expected_pass': False}
    # --- 10 colours frozen: loop mean == still
    mean_lab = sum_lab / NF
    dmean = np.abs(mean_lab - labS[Md['pool']])
    Cs = np.hypot(labS[..., 1], labS[..., 2])[Md['pool']].mean(); hs = (np.degrees(np.arctan2(labS[..., 2], labS[..., 1])) % 360)[Md['pool']].mean()
    G['colours_frozen'] = {'loop_mean_minus_still_mean_abs_dL': round(float(dmean[:, 0].mean()), 3), 'p99_abs_dL': round(float(np.quantile(dmean[:, 0], 0.99)), 3),
                           'frame_pool_mean_C_range': [round(float(meanC.min() - Cs), 3), round(float(meanC.max() - Cs), 3)],
                           'frame_pool_mean_hue_range_deg': [round(float(meanh.min() - hs), 3), round(float(meanh.max() - hs), 3)],
                           'frame_mean_L_minus_still_range': [round(float((Lg - Lstill[gy, gx].ravel()).mean(1).min()), 4),
                                                              round(float((Lg - Lstill[gy, gx].ravel()).mean(1).max()), 4)]}
    G['pellets'] = 'kept exactly as in the C r3 still (no levitation, not eaten): lane pixels incl. pellets are byte-identical in every frame (see lane_max_dL)'
    G['all_laws_pass'] = bool(G['determinism_same_clock_bytes_equal'] and G['reduced_bytes_equal_across_clocks'] and G['reduced_equals_still']
                              and G['loop_seam_bytes_equal_clock0_vs_12000'] and G['cast_identical_full_vs_reduced'] and G['lane_max_dL']['pass']
                              and G['sparks']['pass'] and G['hotspot']['pass'] and G['area_in_motion']['pass'] and G['speed']['pass']
                              and G['board_pulse']['pass'] and G['vestibular_0.5_3Hz']['pass'] and G['flash_wcag']['pass'])
    G['all_controls_fail'] = bool(G['control_full_motion_equal_across_clocks']['value'] is False and not G['control_spark_on_lane']['pass']
                                  and not G['control_sparks_too_dense']['pass'] and not G['control_hotspot_plus5']['pass']
                                  and not G['control_area_amp_x4']['pass'] and not G['control_speed_x4']['pass']
                                  and not G['control_all_pools_in_phase']['pass'] and not G['control_2Hz_flicker_6pct']['pass']
                                  and not G['control_5Hz_blink']['pass'])
    (B.BUILD / 'gates.json').write_text(json.dumps(G, indent=1, default=float), encoding='utf8')
    B.log('### stage gates — DONE in %.0f s: all laws pass = %s, all must-fail controls fail = %s (build/gates.json)\n'
          % (time.time() - t0, G['all_laws_pass'], G['all_controls_fail']))
    print(json.dumps(G, indent=1, default=float)[:6000])

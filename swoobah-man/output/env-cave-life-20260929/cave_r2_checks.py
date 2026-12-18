"""cave_r2_checks.py -- r2 proof checks on emitted PNG frames and decoded MP4s (imported by cave_r2_stages)."""
import sys, json, math, time, subprocess, importlib.util
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
import cv2

X = sys.modules['cave2']
C, M1, B2 = X.C, X.M1, X.B2
_s = importlib.util.spec_from_file_location('cave_checks_r1', X.WORK / 'cave_checks.py')
K1 = importlib.util.module_from_spec(_s); _s.loader.exec_module(K1)          # decode / rel_lum / transitions helpers only
decode, rel_lum, transitions = K1.decode, K1.rel_lum, K1.transitions
WORK, BUILD, PROOF, FRAMES, MOT = X.WORK, X.BUILD, X.PROOF, X.FRAMES, C.MOT
R1F = WORK / 'frames-proof'
NP, FPS = C.NPROOF, C.FPS
lab_of = C.lab_of
CSS_ALLOW = 19200
CSS_NOTE = ('phone/crop flash allowance in CSS px: a 10-degree field at ~30 cm is ~5.25 cm across; at the phone viewport 390 CSS px / ~6.4 cm '
            '(~61 CSS px/cm) that is ~320 x 240 CSS px (4:3 like WCAG 341 x 256), 1/4 = 19 200 CSS px. Viewing distance is an assumption.')


def L_of(img8):
    return lab_of(img8.astype(np.float64) / 255)[..., 0]


def png(d, k):
    return np.asarray(Image.open(d / ('f%04d.png' % k)).convert('RGB'))


def chunks(view, build=None):
    b = build or BUILD
    out = {}
    for c0 in range(0, NP, 60):
        z = np.load(b / 'chunks' / ('%s-%04d.npz' % (view, c0)))
        shp = tuple(z['shape']); n = shp[0] * shp[1]
        for key in z.files:
            if key in ('shape', 'ew'):
                continue
            arr = z[key]
            if key in ('own', 'rockop', 'erupt', 'occ'):
                arr = [np.unpackbits(o)[:n].reshape(shp).astype(bool) for o in arr]
            out.setdefault(key, []).extend(list(arr))
        out['ew'] = tuple(int(v) for v in z['ew'])
    return out


def sine_phase(ts_ms, x, period):
    w = 2 * np.pi * np.asarray(ts_ms) / period
    A = np.stack([np.sin(w), np.cos(w), np.ones_like(w)], 1)
    a, b, c = np.linalg.lstsq(A, np.asarray(x), rcond=None)[0]
    amp = math.hypot(a, b); ph = math.atan2(b, a)                      # x = amp sin(w + ph) + c
    apex = ((math.pi / 2 - ph) % (2 * math.pi)) / (2 * math.pi) * period
    return amp, apex


def hotspot_emitted(fdir, ch, Ls, hot, label):
    """positive hotspot excursions of emitted PNG frames vs the approved r3 PNGs and vs the still. Two exclusion sets, reported side by side."""
    r = {'cast_only': {'max_vs_r3': -1e9, 'px_gt_0.5_vs_r3_max_per_frame': 0, 'max_vs_still': -1e9, 'px_gt_1_vs_still_max_per_frame': 0},
         'cast_and_opaque_rock': {'max_vs_r3': -1e9, 'px_gt_0.5_vs_r3_max_per_frame': 0, 'max_vs_still': -1e9, 'px_gt_1_vs_still_max_per_frame': 0}}
    hy, hx = np.nonzero(hot)
    for k in range(NP):
        Ln = L_of(png(fdir, k)[hy, hx][None])[0]; Lr = L_of(png(MOT / 'frames-r3' / 'desktop-full', k)[hy, hx][None])[0]
        ex_c = ndimage.binary_dilation(ch['occ'][k], iterations=1)[hy, hx]
        ex_t = ex_c | (ndimage.binary_dilation(ch['rockop'][k], iterations=1)[hy, hx] if 'rockop' in ch else False)
        for name, ex in (('cast_only', ex_c), ('cast_and_opaque_rock', ex_t)):
            d3 = (Ln - Lr)[~ex]; ds = (Ln - Ls[hy, hx])[~ex]
            q = r[name]
            q['max_vs_r3'] = max(q['max_vs_r3'], float(d3.max())); q['px_gt_0.5_vs_r3_max_per_frame'] = max(q['px_gt_0.5_vs_r3_max_per_frame'], int((d3 > 0.5).sum()))
            q['max_vs_still'] = max(q['max_vs_still'], float(ds.max())); q['px_gt_1_vs_still_max_per_frame'] = max(q['px_gt_1_vs_still_max_per_frame'], int((ds > 1.0).sum()))
    for q in r.values():
        for k2 in q:
            q[k2] = round(q[k2], 3) if isinstance(q[k2], float) else q[k2]
    r['frames'] = label
    return r


def main():
    t_start = time.time()
    R = {'generated': time.strftime('%Y-%m-%d %H:%M:%S'), 'model_runtime_reported': 'claude-opus-5-5[1m] (session environment string)'}
    B2.globals2()
    cave = C.Cave('desktop')
    M = C.masks('desktop')
    Ls = X.Lstill('desktop'); hot = X.HOT['desktop']
    ch = chunks('desktop'); ch1 = chunks('desktop', WORK / 'build')
    # ------------------------------------------------------------ 1 hotspots (emitted), r2 and the r1 must-fail reproduction
    C.stop_check('checks-r2/hotspot')
    R['hotspot_emitted_png'] = {'r2': hotspot_emitted(FRAMES / 'desktop-full', ch, Ls, hot, 'r2 frames-proof-r2'),
                                'CONTROL_r1_prototype_must_fail': hotspot_emitted(R1F / 'desktop-full', ch1, Ls, hot, 'r1 frames-proof (old E1 + old lip)'),
                                'guard_clamp': {'frames_with_clamp': int(sum(1 for g in ch['guard'] if g[0] > 0)),
                                                'max_px_clamped': int(max(g[0] for g in ch['guard'])), 'max_excess_before_clamp_L': round(float(max(g[1] for g in ch['guard'])), 3)},
                                'hotspot_mask': 'env-motion-20260929/build-r3/hot-desktop.npy (%d px, from approved C)' % int(hot.sum()),
                                'rule': 'vs r3: the same frame of the approved preview (cast, lava, r3 sparks identical); vs still: the C still; cap still+1'}
    # ------------------------------------------------------------ 10 identity outside the new layers, RM
    worst = 0
    for k in range(0, NP, 3):
        d = np.abs(png(FRAMES / 'desktop-full', k).astype(int) - png(MOT / 'frames-r3' / 'desktop-full', k)).max(-1)
        worst = max(worst, int(d[~ch['own'][k]].max()))
    red_worst = max(int(np.abs(png(FRAMES / 'desktop-reduced', k).astype(int) - png(MOT / 'frames-r3' / 'desktop-reduced', k)).max()) for k in range(0, NP, 10))
    pel = ndimage.binary_dilation(M['pellets'], iterations=2)
    a, b = png(FRAMES / 'desktop-reduced', 60), png(FRAMES / 'desktop-reduced', 240)
    dd = np.abs(a.astype(int) - b).max(-1) > 0
    R['identity_and_reduced_motion'] = {'max_abs_diff_vs_r3_outside_new_layers_every_3rd_frame': worst, 'reduced_vs_r3_reduced_max_diff_every_10th': red_worst,
                                        'reduced_board_px_changed_clock_1000_vs_4000': {'total': int(dd.sum()), 'cast': int((dd & (ch['occ'][60] | ch['occ'][240])).sum()),
                                                                                        'pellets_not_cast': int((dd & pel & ~(ch['occ'][60] | ch['occ'][240])).sum()),
                                                                                        'other_ambient': int((dd & ~pel & ~(ch['occ'][60] | ch['occ'][240])).sum())}}
    # ------------------------------------------------------------ 2 rocks: exposed band vs the stationary underplate
    C.stop_check('checks-r2/rocks')
    cave1 = None
    R['rocks_exposed_band'] = {}
    for name, A in cave.rocks.items():
        x0, y0, x1, y1 = A.roi
        Lp = L_of((A.B * 255 + 0.5).astype(np.uint8))
        Lsrc = Ls[y0:y1, x0:x1]
        content = (A.a > 0.1) & ~A.comp
        best = None; tot_px = 0; res_r2, res_r1, res_src = [], [], []
        for k in range(0, NP, 2):
            _, pa = C.render_rock(A, k * 1000.0 / FPS, A.I)
            E = content & (pa < 0.05) & ~ndimage.binary_dilation(ch['occ'][k], iterations=2)[y0:y1, x0:x1]
            n = int(E.sum())
            if n < 3:
                continue
            tot_px = max(tot_px, n)
            Ln = L_of(png(FRAMES / 'desktop-full', k)[y0:y1, x0:x1]); L1 = L_of(png(R1F / 'desktop-full', k)[y0:y1, x0:x1])
            res_r2.append(float(np.median(np.abs(Ln - Lp)[E]))); res_r1.append(float(np.median(np.abs(L1 - Lp)[E]))); res_src.append(float(np.median(np.abs(Lsrc - Lp)[E])))
        R['rocks_exposed_band'][name] = {'max_exposed_px_per_frame (source rim/ring px not under the moved rock)': tot_px, 'frames_with_>=3_exposed_px': len(res_r2),
                                         'median_abs_dL_vs_underplate_r2': round(float(np.median(res_r2)), 2) if res_r2 else None,
                                         'CONTROL_r1_frames_same_px': round(float(np.median(res_r1)), 2) if res_r1 else None,
                                         'old_ring_contrast_source_vs_plate': round(float(np.median(res_src)), 2) if res_src else None,
                                         'rule': 'PASS if r2 residual < 0.35 x the old ring contrast and the r1 control > 0.5 x it'}
    # ------------------------------------------------------------ 3 plants: per-stem apex from emitted pixels (period-aware sine fit), root, orb rigidity
    C.stop_check('checks-r2/plants')
    extra = json.loads((BUILD / 'poses-r2-extra.json').read_text(encoding='utf8'))
    groups = dict(cave.fungi); groups['fB'] = cave.plume.fB
    R['plants'] = {}
    ts = np.arange(NP) * 1000.0 / FPS
    for name, A in groups.items():
        x0, y0, x1, y1 = A.roi
        Lp = L_of((np.clip(A.B, 0, 1) * 255 + 0.5).astype(np.uint8))
        Lsrc = Ls[y0:y1, x0:x1]
        frames = [L_of(png(FRAMES / 'desktop-full', k)[y0:y1, x0:x1]) for k in range(NP)]
        root = max(float(np.abs(f - Lsrc)[A.anchors].max()) for f in frames) if A.anchors.any() else None
        stems = {}
        xx = np.arange(x1 - x0)[None, :] * np.ones(A.a.shape)
        for sid, info in extra[name]['per_stem_model_apex'].items():
            sid = int(sid)
            if info['amp_px'] < 0.8:
                continue
            m = (A.stem_id == sid) & A.core
            m = m & (A.s >= 0.7 * A.s[m].max())
            zone = ndimage.binary_dilation(m, iterations=3) & A.hole
            others = ndimage.binary_dilation(A.core & (A.stem_id != sid), iterations=1)
            zone &= ~others
            if zone.sum() < 4:
                continue
            series = []
            for f in frames:
                w = np.maximum(0, f - Lp) * zone
                series.append(float((w * xx).sum() / max(w.sum(), 1e-6)))
            amp, apex = sine_phase(ts, series, A.P['period'])
            stems[sid] = {'emitted_amp_px': round(amp, 2), 'emitted_apex_ms': round(apex, 0), 'model_apex_ms': info['apex_ms'], 'model_amp_px': info['amp_px']}
        R['plants'][name] = {'root_px': int(A.anchors.sum()), 'root_max_abs_dL_emitted': round(root, 3) if root is not None else None, 'stems': stems,
                             'note': 'centroid of (emitted - plate) around each stem top, neighbours masked; sine fit at the known period over 5 s'}
    # fE top orb rigidity: best-shift residual of the orb patch, r2 vs r1 emitted
    A = cave.fungi['fE']
    x0, y0, x1, y1 = A.roi
    tops = sorted(A.pieces, key=lambda p: np.nonzero(p[0])[0].min())
    orb = tops[0][0]
    ys, xs = np.nonzero(orb)
    by0, by1, bx0, bx1 = ys.min() - 1, ys.max() + 2, xs.min() - 1, xs.max() + 2
    src = Ls[y0:y1, x0:x1][by0:by1, bx0:bx1]; om = orb[by0:by1, bx0:bx1]
    inner = ndimage.binary_erosion(om, iterations=1)

    def rigid_res(fdir):
        worst = 0.0
        for k in range(0, NP, 6):
            f = L_of(png(fdir, k)[y0:y1, x0:x1])
            best = 1e9
            for dy in np.arange(-1.0, 1.01, 0.5):
                for dx in np.arange(-4.0, 4.01, 0.25):
                    sh = ndimage.shift(f, (-dy, -dx), order=1, mode='nearest')[by0:by1, bx0:bx1]
                    best = min(best, float(np.sqrt(((sh - src)[inner] ** 2).mean())))
            worst = max(worst, best)
        return round(worst, 2)
    R['plants']['fE_top_orb_rigidity'] = {'orb_px': int(om.sum()), 'worst_best_shift_rms_L_r2': rigid_res(FRAMES / 'desktop-full'),
                                          'CONTROL_r1_sheared': rigid_res(R1F / 'desktop-full'),
                                          'rule': 'rigid piece: after the best translation the orb interior matches the source (RMS L*), r1 shear leaves a larger residual'}
    # ------------------------------------------------------------ 4 eruption: desktop rise on known tracks; phone-CSS decoded distinct cores
    C.stop_check('checks-r2/eruption')
    E = C.ERUPT[0]
    ew = ch['ew']
    rise = {}
    for sp in C.spark_list(E):
        last = None
        for k in range(NP):
            tau = k * 1000.0 / FPS - E['t0'] - sp['t_launch']
            if tau < 0 or tau > sp['life']:
                continue
            ox, oy = C.spark_pos(sp, tau / 1000.0, 1.0)
            cx, cy = E['xy'][0] + ox, E['xy'][1] + oy - 2.0
            f = L_of(png(FRAMES / 'desktop-full', k)[ew[1]:ew[3], ew[0]:ew[2]]); f0 = L_of(ch['eb'][k])
            yi, xi = int(round(cy)) - ew[1], int(round(cx)) - ew[0]
            dL = float((f - f0)[max(0, yi - 1):yi + 2, max(0, xi - 1):xi + 2].max())
            if dL > 6:
                last = (round(E['xy'][1] - cy, 1), round(tau, 0), round(dL, 1))
        rise[sp['i']] = {'rise_px_at_last_frame_dL>6': last[0] if last else None, 'tau_ms': last[1] if last else None, 'dL': last[2] if last else None}

    def phone_cores(video, chp, site_xy, label):
        gp = json.loads((C.LIGHT / 'build' / 'geometry-phone.json').read_text(encoding='utf8'))
        rect = gp['capture']['rect']; dpr = gp['capture']['dpr']
        ox, oy = int(round(rect[0] * dpr)), int(round(rect[1] * dpr))
        pew = chp['ew']
        counts, strip = [], []
        sx, sy = M1.to_view('phone', *site_xy)
        for k, fr in enumerate(decode(video, 1170, 2532)):
            if k >= NP:
                break
            u = k * 1000.0 / FPS - 1500.0
            if u < 900 or u > 2700:
                counts.append(0); continue
            win = fr[oy + pew[1]:oy + pew[3], ox + pew[0]:ox + pew[2]]
            eb = chp['eb'][k]
            h, w = (win.shape[0] // 3) * 3, (win.shape[1] // 3) * 3
            a = cv2.resize(win[:h, :w], (w // 3, h // 3), interpolation=cv2.INTER_AREA); b = cv2.resize(eb[:h, :w], (w // 3, h // 3), interpolation=cv2.INTER_AREA)
            d = L_of(a) - L_of(b)
            mx = ndimage.maximum_filter(d, size=5)
            lsx, lsy = (sx - pew[0]) / 3, (sy - pew[1]) / 3
            yy, xx = np.nonzero((d == mx) & (d > 5.0))
            pk = [(x_, y_) for x_, y_ in zip(xx, yy) if lsy - y_ > 3.5]            # above the burst ring = launched sparks
            counts.append(len(pk))
            if int(u) // 150 != int(u - 1000.0 / FPS) // 150 and len(strip) < 12:
                strip.append(a)
        return counts, strip
    chp = chunks('phone'); chp1 = chunks('phone', WORK / 'build')
    cn, sn = phone_cores(PROOF / 'phone-5s.mp4', chp, E['xy'], 'r2')
    co, so = phone_cores(WORK / 'proof' / 'phone-5s.mp4', chp1, X.R1P['ERUPT'][0]['xy'], 'r1')
    # strip: old (top) vs new (bottom), phone CSS px x3
    def row(ims):
        ims = [Image.fromarray(i).resize((i.shape[1] * 3, i.shape[0] * 3), Image.NEAREST) for i in ims]
        W_ = sum(i.width + 4 for i in ims); r = Image.new('RGB', (max(W_, 1), ims[0].height), (8, 8, 8)); x = 0
        for i in ims:
            r.paste(i, (x, 0)); x += i.width + 4
        return r
    if sn and so:
        ro, rn = row(so), row(sn)
        s = Image.new('RGB', (max(ro.width, rn.width), ro.height + rn.height + 30), (0, 0, 0)); d = ImageDraw.Draw(s)
        d.text((4, 2), 'phone CSS px x3, decoded MP4, every 150 ms from swell: TOP r1, BOTTOM r2', fill=(230, 230, 230))
        s.paste(ro, (0, 14)); s.paste(rn, (0, 30 + ro.height)); s.save(PROOF / 'E1-phone-css-decoded-strip-r1-vs-r2-x3.png')
    R['eruption_E1'] = {'site': list(E['xy']), 'site_search': json.loads(X.SITE_FILE.read_text(encoding='utf8')), 'sparks': len(E['angles']),
                        'desktop_rise_per_spark_emitted': rise,
                        'phone_css_decoded_distinct_cores': {'r2_max': int(max(cn)), 'r2_frames_>=3': int(sum(c >= 3 for c in cn)), 'r2_frames_>=4': int(sum(c >= 4 for c in cn)),
                                                             'CONTROL_r1_max': int(max(co)), 'r1_frames_>=3': int(sum(c >= 3 for c in co)),
                                                             'method': 'decoded phone MP4 -> board window -> area /3 = CSS px; minus the pre-layer board; local maxima > 5 L* (5 px window) above the ring'}}
    # ------------------------------------------------------------ 5 steam
    C.stop_check('checks-r2/steam')
    Pm = cave.plume
    X0, Y0, X1, Y1 = Pm.roi
    Wf = Pm.W; S = Pm.S
    Dn = S[None, None, :] - Wf; den = np.maximum((Dn * Dn).sum(-1), 1e-4)
    fm = np.zeros(Wf.shape[:2], bool); fx0, fy0, fx1, fy1 = Pm.fB.roi; fm[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = Pm.fB.hole
    reg = ~ndimage.binary_dilation(fm, iterations=1) & (Pm.yy <= 90)

    def alpha_est(img8):
        I = img8[Y0:Y1, X0:X1].astype(np.float64) / 255
        return np.clip(((I - Wf) * Dn).sum(-1) / den, 0, 1)

    def steam_metrics(get):
        al = [get(k) for k in range(NP)]
        ious, tops, vys = [], [], []
        for k in range(0, NP - 60, 15):
            a, b = al[k] > 0.12, al[k + 60] > 0.12
            a &= reg; b &= reg
            ious.append(float((a & b).sum() / max((a | b).sum(), 1)))
            ta = [np.nonzero(a[:, c])[0].min() for c in range(a.shape[1]) if a[:, c].any() and b[:, c].any()]
            tb = [np.nonzero(b[:, c])[0].min() for c in range(b.shape[1]) if a[:, c].any() and b[:, c].any()]
            tops.append(float(np.mean(np.abs(np.array(ta) - np.array(tb)))) if ta else 0.0)
        for k in range(0, NP - 15, 15):
            g = lambda z: cv2.resize(np.clip(z * 255, 0, 255).astype(np.uint8), None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
            fl = cv2.calcOpticalFlowFarneback(g(al[k]), g(al[k + 15]), None, 0.5, 3, 21, 5, 7, 1.5, 0)
            vy = cv2.resize(fl[..., 1], (al[k].shape[1], al[k].shape[0]), interpolation=cv2.INTER_AREA) / 4
            w = np.hypot(*np.gradient(al[k])) * reg
            vys.append(float((vy * w).sum() / max(w.sum(), 1e-6)) * 4)
        return {'iou_1s_median': round(float(np.median(ious)), 3), 'top_edge_mean_abs_shift_1s_px': round(float(np.median(tops)), 2),
                'feature_vy_px_per_s_median (neg = up)': round(float(np.median(vys)), 2), 'mean_alpha': round(float(np.mean([a[reg].mean() for a in al])), 3)}
    I8 = C.still('desktop')
    R['steam_P1'] = {'r2_emitted': steam_metrics(lambda k: alpha_est(png(FRAMES / 'desktop-full', k))),
                     'CONTROL_r1_static_outline_emitted': steam_metrics(lambda k: alpha_est(png(R1F / 'desktop-full', k))),
                     'CONTROL_motion_off': steam_metrics(lambda k: C.plume_alpha(Pm, 0.0, on=False)[0]),
                     'source_bake_alpha_mean': round(float(Pm.al[reg].mean()), 3),
                     'rule': 'PASS: silhouette changes within 1 s (IoU < 0.8, top edge moves) and features rise; controls do neither'}
    # ------------------------------------------------------------ 6 decoded invariants: hotspot/lanes/flash/tags on desktop, phone, crop
    C.stop_check('checks-r2/decoded')
    dec = {}
    hy, hx = np.nonzero(hot)
    ex_max = {'r2': -1e9, 'r3': -1e9}; ex_cnt = {'r2': 0, 'r3': 0}
    lane = M['lane'] & ~pel
    lane_new, lane_r3 = 0.0, 0.0
    for k, (fn, fr3, frd) in enumerate(zip(decode(PROOF / 'desktop-5s.mp4', 1568, 846), decode(MOT / 'video-r3' / 'desktop-full.mp4', 1568, 846),
                                           decode(PROOF / 'reduced-5s.mp4', 1568, 846))):
        if k >= NP:
            break
        exc = ndimage.binary_dilation(ch['occ'][k], iterations=2)[hy, hx]
        for nm, FF in (('r2', fn), ('r3', fr3)):
            e = (L_of(FF[hy, hx][None])[0] - Ls[hy, hx])[~exc]
            ex_max[nm] = max(ex_max[nm], float(e.max())); ex_cnt[nm] = max(ex_cnt[nm], int((e > 1.0).sum()))
        lx = lane & ~ndimage.binary_dilation(ch['occ'][k] | ch['own'][k], iterations=2)
        ly, lxx = np.nonzero(lx)
        lane_new = max(lane_new, float(np.abs(L_of(fn[ly, lxx][None])[0] - L_of(frd[ly, lxx][None])[0]).max()))
    dec['desktop_hotspot_cast_only_exclusion'] = {'r2_max_dL_over_still': round(ex_max['r2'], 3), 'r2_px_over_+1_max_per_frame': ex_cnt['r2'],
                                                  'r3_same_frames_max': round(ex_max['r3'], 3), 'r3_px_over_+1_max_per_frame': ex_cnt['r3']}
    dec['desktop_lane_full_vs_reduced_max_dL'] = round(lane_new, 3)
    # phone hotspot (decoded, board region of the page)
    gp = json.loads((C.LIGHT / 'build' / 'geometry-phone.json').read_text(encoding='utf8'))
    rect = gp['capture']['rect']; dpr = gp['capture']['dpr']
    ox, oy = int(round(rect[0] * dpr)), int(round(rect[1] * dpr))
    Lsp = X.Lstill('phone'); hp = X.HOT['phone']; py, px = np.nonzero(hp)
    ph = {}
    for nm, vid in (('r2', PROOF / 'phone-5s.mp4'), ('r3', MOT / 'video-r3' / 'phone-full.mp4')):
        for exn in ('cast_only', 'cast_and_opaque_body'):
            ph[(nm, exn)] = [-1e9, 0]
        for k, fr in enumerate(decode(vid, 1170, 2532)):
            if k >= NP:
                break
            Lh = L_of(fr[oy:oy + 1641, ox:ox + 1170][py, px][None])[0] - Lsp[py, px]
            ec = ndimage.binary_dilation(chp['occ'][k], iterations=2)[py, px]
            eo = ec | ndimage.binary_dilation(chp['rockop'][k], iterations=1)[py, px]
            for exn, ex in (('cast_only', ec), ('cast_and_opaque_body', eo)):
                e = Lh[~ex]; q = ph[(nm, exn)]
                q[0] = max(q[0], float(e.max())); q[1] = max(q[1], int((e > 1.0).sum()))
    dec['phone_hotspot_decoded'] = {'%s_%s' % k: {'max_dL_over_still': round(v[0], 3), 'px_over_+1_max_per_frame': v[1]} for k, v in ph.items()}
    fl_d, _ = K1.flash_report(PROOF / 'desktop-5s.mp4', 1568, 846)
    dec['flash_desktop'] = {k: v for k, v in fl_d.items() if k != 'note'}
    dec['flash_desktop']['allowance'] = '21 824 px (desktop capture dpr 1: CSS px = video px)'

    def flash_css(path, W, H, crop=None, scale=3):
        frames = []
        for k, f in enumerate(decode(path, W, H)):
            if crop:
                f = f[crop[1]:crop[3], crop[0]:crop[2]]
            if scale != 1:
                f = cv2.resize(f, (f.shape[1] // scale, f.shape[0] // scale), interpolation=cv2.INTER_AREA)
            frames.append(rel_lum(f))
        Y = np.stack(frames).reshape(len(frames), -1)
        idx = np.nonzero((Y.max(0) - Y.min(0)) >= 0.1)[0]
        out = {'css_px': int(Y.shape[1]), 'candidates': int(len(idx))}
        if len(idx):
            tr = transitions(Y[:, idx], 0.1, dark_max=0.8)
            cs = np.cumsum(np.vstack([np.zeros((1, len(idx)), int), tr.astype(int)]), 0); w = cs[FPS:] - cs[:-FPS]
            out['max_simultaneous_failing_css_px'] = int((w >= 7).sum(1).max())
        out['allowance_css_px'] = CSS_ALLOW
        out['pass'] = out.get('max_simultaneous_failing_css_px', 0) <= CSS_ALLOW
        out['red_flash'] = 'NOT verified on phone/crop in this pass'
        return out
    dec['flash_phone_css'] = flash_css(PROOF / 'phone-5s.mp4', 1170, 2532, scale=3)
    dec['flash_fixed_crop_css'] = flash_css(PROOF / 'fixed-crop-5s.mp4', 390, 446, crop=(0, 18, 390, 446), scale=1)
    dec['flash_css_note'] = CSS_NOTE
    tags = {}
    for v in ('desktop-5s.mp4', 'phone-5s.mp4', 'fixed-crop-5s.mp4', 'reduced-5s.mp4'):
        o = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                            'stream=pix_fmt,color_range,color_space,color_transfer,color_primaries,width,height,r_frame_rate,nb_frames',
                            '-of', 'json', str(PROOF / v)], capture_output=True, text=True)
        tags[v] = json.loads(o.stdout)['streams'][0]
    dec['stream_tags'] = tags
    R['decoded'] = dec
    R['game_md5_end'] = {f: C.md5(C.GAME / f) for f in C.GAME_FILES}
    R['seconds'] = round(time.time() - t_start, 1)
    (BUILD / 'proof-checks-r2.json').write_text(json.dumps(R, indent=1, default=float), encoding='utf8')
    C.log('- %s checks r2 DONE: build-r2/proof-checks-r2.json (%.0f s)' % (time.strftime('%H:%M'), R['seconds']))
    print(json.dumps(R, indent=1, default=float))


def browser():
    """one representative headless-Chrome playback of the fixed crop (own profile, closed in finally): presented frames + quality."""
    mjs = BUILD / 'browser-playback.mjs'
    html = BUILD / 'browser-playback.html'
    vid = (PROOF / 'fixed-crop-5s.mp4').as_uri()
    html.write_text('<!doctype html><html><body style="margin:0;background:#000"><video id="v" src="%s" muted playsinline preload="auto" '
                    'style="display:block;width:390px;height:446px"></video></body></html>' % vid, encoding='utf8')
    mjs.write_text('''import puppeteer from 'puppeteer-core';
const [html, out, shotdir] = process.argv.slice(2);
import { writeFileSync } from 'node:fs';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb'] });
try {
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 446, deviceScaleFactor: 1 });
  await p.goto('file:///' + html.replace(/\\\\/g, '/'), { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('v').readyState >= 3, { timeout: 60000 });
  const shots = [];
  const res = await p.evaluate(() => new Promise((ok) => {
    const v = document.getElementById('v'); let n = 0, first = null, last = null, maxgap = 0, prev = null;
    const cb = (now, md) => { n++; if (first === null) first = md.mediaTime; last = md.mediaTime;
      if (prev !== null) maxgap = Math.max(maxgap, now - prev); prev = now; if (!v.ended) v.requestVideoFrameCallback(cb); };
    v.requestVideoFrameCallback(cb);
    v.onended = () => { const q = v.getVideoPlaybackQuality();
      ok({ callbacks: n, firstMediaTime: first, lastMediaTime: last, maxCallbackGapMs: maxgap, totalVideoFrames: q.totalVideoFrames,
           droppedVideoFrames: q.droppedVideoFrames, duration: v.duration }); };
    v.play();
  }));
  await p.evaluate(() => new Promise((ok) => { const v = document.getElementById('v'); v.onseeked = () => ok(); v.currentTime = 2.75; }));
  await p.screenshot({ path: shotdir + '/browser-fixed-crop-t2750.png' });
  writeFileSync(out, JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res));
} finally { await b.close(); }
''', encoding='utf8')
    C.stop_check('browser')
    p = subprocess.Popen(['node', str(mjs), str(html), str(BUILD / 'browser-playback.json'), str(PROOF)], cwd=str(C.GAME.parent))
    try:
        rc = p.wait(timeout=180)
    finally:
        if p.poll() is None:
            p.kill(); p.wait()
    C.log('- %s browser playback (headless Chrome, fixed-crop-5s.mp4, requestVideoFrameCallback + getVideoPlaybackQuality): rc %s, build-r2/browser-playback.json'
          % (time.strftime('%H:%M'), rc))

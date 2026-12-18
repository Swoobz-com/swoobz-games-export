"""gates_r2.py -- every motion law measured on the PNG frames AND on the DECODED MP4 (M-R4), plus must-fail controls.
Ambient = full minus reduced (same cast, same pellets, same codec): D(k) = L*(full k) - L*(reduced k). Writes build-r2/gates.json."""
import sys, json, math, time
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage import color as sk
from skimage.registration import phase_cross_correlation

B = sys.modules['bmp2']
M1 = B.M1
STRIDE = 4
W, H = 1568, 846
NF, FPS = B.NF, B.FPS


def lab(rgb_u8):
    return sk.rgb2lab(rgb_u8.astype(np.float32) / 255)


def Y(rgb_u8):
    return M1.R.rel_lum(rgb_u8.astype(np.float32) / 255)


def png_pairs():
    for k in range(NF):
        a = np.asarray(Image.open(B.FRAMES / 'desktop-full' / ('f%04d.png' % k)).convert('RGB'))
        b = np.asarray(Image.open(B.FRAMES / 'desktop-reduced' / ('f%04d.png' % k)).convert('RGB'))
        yield k, a, b


def mp4_pairs():
    ga = B.decode_frames(B.VIDEO / 'desktop-full.mp4', W, H)
    gb = B.decode_frames(B.VIDEO / 'desktop-reduced.mp4', W, H)
    for (k, a), (_, b) in zip(ga, gb):
        yield k, a, b


def block_speeds(L1, L2, pool, dt, bs=24):
    out = []
    for y in range(0, L1.shape[0] - bs, bs):
        for x in range(0, L1.shape[1] - bs, bs):
            m = pool[y:y + bs, x:x + bs]
            if m.mean() < 0.6:
                continue
            a = L1[y:y + bs, x:x + bs]; b = L2[y:y + bs, x:x + bs]
            if a.std() < 2.0:
                continue
            sh, _, _ = phase_cross_correlation(a - a.mean(), b - b.mean(), upsample_factor=20, normalization=None)
            out.append(float(np.hypot(*sh)) / dt)
    return out


def measure(source, amb, Md, still_lab):
    t0 = time.time()
    gy, gx = np.mgrid[0:H:STRIDE, 0:W:STRIDE]
    lane = Md['lane'] & ~Md['pellets']
    hot = amb.pool & (still_lab[..., 0] >= M1.HOTQ)
    lbl = M1.POOL_LABEL
    big = [j for j in range(1, lbl.max() + 1) if (lbl == j).sum() >= 500]
    gl = lbl[gy, gx].ravel()
    idx_lane, idx_hot = np.nonzero(lane.ravel())[0], np.nonzero(hot.ravel())[0]
    Dg = np.zeros((NF, gy.size), np.float32); DY = np.zeros((NF, gy.size), np.float32)
    Dhot = np.zeros((NF, idx_hot.size), np.float32)
    lane_max = np.zeros(NF, np.float32)
    red_step = np.zeros(NF, np.float32); red_lane_step = np.zeros(NF, np.float32)
    frame_meanY = np.zeros(NF, np.float32)
    sum_full = np.zeros((int(amb.pool.sum()), 3)); sum_red = np.zeros_like(sum_full)
    keep = {}
    need = set()
    for e in M1.EVENTS:
        for u in (0.25, 0.45, 0.85):
            need.add(int(round((e['t0'] + u * B.SPK2['dur_ms']) * FPS / 1000)) % NF)
    for t in (0.0, 2000.0, 4500.0, 7000.0):
        k = int(t * FPS / 1000); need.update({k, k + 15})
    prev_red = None
    gen = png_pairs() if source == 'png' else mp4_pairs()
    for k, a, b in gen:
        B.stop_check('gates-r2/%s/%d' % (source, k))
        fa, fb = a.reshape(-1, 3), b.reshape(-1, 3)
        sel = np.concatenate([(gy * W + gx).ravel(), idx_lane, idx_hot])
        la = sk.rgb2lab(fa[sel][None].astype(np.float32) / 255)[0]; lb = sk.rgb2lab(fb[sel][None].astype(np.float32) / 255)[0]
        n1, n2 = gy.size, gy.size + idx_lane.size
        Dg[k] = la[:n1, 0] - lb[:n1, 0]
        cm = CASTMASK(k).ravel()                      # the cast is gameplay (identical in full and reduced): masked for the ambient laws
        dl = np.abs(la[n1:n2, 0] - lb[n1:n2, 0]); dl[cm[idx_lane]] = 0
        lane_max[k] = dl.max()
        dh = la[n2:, 0] - lb[n2:, 0]; dh[cm[idx_hot]] = 0
        Dhot[k] = dh
        ya = M1.R.rel_lum(fa[sel[:n1]].astype(np.float32) / 255); yb = M1.R.rel_lum(fb[sel[:n1]].astype(np.float32) / 255)
        DY[k] = ya - yb
        frame_meanY[k] = ya.mean()
        if prev_red is not None:
            d = np.abs(lb[:, 0] - prev_red)
            red_step[k] = (d[:n1] > 1.0).mean(); red_lane_step[k] = d[n1:n2].max()
        if k == 0:
            first_red = lb[:, 0].copy()
        prev_red = lb[:, 0].copy()
        pa = sk.rgb2lab(a[amb.ys, amb.xs][None].astype(np.float32) / 255)[0]
        pb = sk.rgb2lab(b[amb.ys, amb.xs][None].astype(np.float32) / 255)[0]
        sum_full += pa; sum_red += pb
        if k in need:
            keep[k] = (a.copy(), b.copy())
        if k % 180 == 0:
            print(source, 'frame', k, round(time.time() - t0, 1), flush=True)
    # the wrap step 719 -> 0 (the loop seam) on the reduced video
    d = np.abs(first_red - prev_red)
    red_step[0] = (d[:gy.size] > 1.0).mean(); red_lane_step[0] = d[gy.size:gy.size + idx_lane.size].max()
    r = {'source': source}
    r['lane_max_dL_ambient'] = round(float(lane_max.max()), 3)
    r['lane_pass'] = bool(lane_max.max() <= 3.0)
    lag = int(0.25 * FPS)
    a250 = (np.abs(Dg - np.roll(Dg, lag, 0)) > 1.0).mean(1)
    a1s = (np.abs(Dg - np.roll(Dg, FPS, 0)) > 1.0).mean(1)
    r['area_250ms_max_pct'] = round(100 * float(a250.max()), 3); r['area_1s_max_pct_reported'] = round(100 * float(a1s.max()), 3)
    r['area_pass'] = bool(a250.max() < 0.04)
    X = np.fft.rfft(Dg - Dg.mean(0), axis=0); f = np.fft.rfftfreq(NF, 1 / FPS)
    band = (f >= 0.5) & (f <= 3.0)
    amp = 2 * np.abs(X[band]) / NF
    frac = float((amp.max(0) > 0.5).mean())
    r['band_0.5_3Hz_screen_pct'] = round(100 * frac, 3); r['band_pass'] = bool(frac < 0.04)
    peak = float(Dhot.max()); Xh = np.fft.rfft(Dhot[:, ::3] - Dhot[:, ::3].mean(0), axis=0)
    r['hotspot_peak_over_still_L'] = round(peak, 3); r['hotspot_p99_peak_L'] = round(float(np.quantile(Dhot.max(0), 0.99)), 3)
    r['hotspot_amp_above_0.3Hz_L'] = round(float((2 * np.abs(Xh[f > 0.3]) / NF).max()), 3)
    r['hotspot_p999_peak_L'] = round(float(np.quantile(Dhot.max(0), 0.999)), 3)
    r['hotspot_pass'] = bool(peak <= 1.0)
    # the codec floor on the same pixels: decoded REDUCED vs the PNG still (content that does not move at all)
    if source == 'mp4':
        fl_ = []
        for kk in sorted(keep)[:12]:
            png_r = np.asarray(Image.open(B.FRAMES / 'desktop-reduced' / ('f%04d.png' % kk)).convert('RGB')).reshape(-1, 3)
            dec_r = keep[kk][1].reshape(-1, 3)
            dd = sk.rgb2lab(dec_r[idx_hot][None].astype(np.float32) / 255)[0][:, 0] - sk.rgb2lab(png_r[idx_hot][None].astype(np.float32) / 255)[0][:, 0]
            dd[CASTMASK(kk).ravel()[idx_hot]] = 0
            fl_.append((float(np.abs(dd).max()), float(np.quantile(np.abs(dd), 0.99))))
        fl_ = np.array(fl_)
        r['hotspot_codec_floor_static_max_L'] = round(float(fl_[:, 0].max()), 3); r['hotspot_codec_floor_static_p99_L'] = round(float(fl_[:, 1].max()), 3)
    pm = np.stack([Dg[:, gl == j].mean(1) for j in big if (gl == j).any()], 1)
    d = pm - pm.mean(0)
    coh = float(d.mean(1).std() / max(d.std(0).mean(), 1e-9))
    swing = float((frame_meanY.max() - frame_meanY.min()) / frame_meanY.mean())
    r['pool_coherence'] = round(coh, 3); r['frame_mean_Y_swing_pct_incl_cast'] = round(100 * swing, 3)
    ambY = DY.mean(1)
    r['ambient_mean_Y_swing_pct'] = round(100 * float((ambY.max() - ambY.min()) / frame_meanY.mean()), 3)
    r['pulse_pass'] = bool(coh < 0.5 and swing < 0.068)
    # flashes (WCAG 2.3.1) on the ambient luminance: Y_still + dY
    Ystill = M1.R.rel_lum(amb.still[gy, gx].reshape(-1, 3)).ravel()
    movers = np.nonzero(np.abs(DY).max(0) >= 0.05)[0]
    fl = GR1.flashes_per_s(Ystill[movers][None] + DY[:, movers]) if movers.size else 0
    r['flash_max_per_s'] = int(fl); r['flash_pass'] = bool(fl <= 3)
    # speed: block matching of L* (full frame) inside the pools, t -> t + 250 ms, 24 px blocks with >= 60 % pool pixels; the moving
    # features are the veins. Reported: the 95th percentile and the max block speed.
    sp = []
    for t in (0.0, 2000.0, 4500.0, 7000.0):
        k = int(t * FPS / 1000)
        a1, _ = keep[k]; a2, _ = keep[k + 15]
        sp += block_speeds(lab(a1)[..., 0], lab(a2)[..., 0], amb.pool, 0.25)
    sp = np.array(sp)
    r['speed_blocks'] = int(sp.size); r['speed_p95_px_s'] = round(float(np.quantile(sp, 0.95)), 2); r['speed_max_px_s'] = round(float(sp.max()), 2)
    r['speed_pct_vh_s_desktop'] = round(100 * float(sp.max()) / H, 3)
    r['speed_pct_vh_s_phone_equiv'] = round(100 * float(sp.max()) * M1.ZOOM_PHONE / 2532, 3)
    r['speed_pass'] = bool(100 * sp.max() / H < 1.5 and 100 * sp.max() * M1.ZOOM_PHONE / 2532 < 1.5)
    # sparks / bubbles as seen
    ev = []
    for e in M1.EVENTS:
        x, y = M1.SITES[e['site']]
        u = 0.25 if e['kind'] == 'spark' else 0.85
        k = int(round((e['t0'] + u * B.SPK2['dur_ms']) * FPS / 1000)) % NF
        a1, b1 = keep[k]
        # as SEEN: the event's pixels vs the surrounding lava of the SAME (full) frame. Core = within 7 px of the event path;
        # surround = the ring 8-12 px from the site. Peak contrast = max core L* - median ring L*; core size = px >= ring + 10 L*.
        x0, y0 = int(round(x)), int(round(y))
        win = (slice(max(0, y0 - 16), y0 + 13), slice(max(0, x0 - 13), x0 + 14))
        Lf = lab(a1[win])[..., 0]
        yy, xx = np.mgrid[win[0], win[1]]
        dcore = np.hypot(xx - x, np.minimum(0, yy - y) * 0 + (yy - (y - (B.SPK2['spark_rise_px'] * 0.25 if e['kind'] == 'spark' else 0.8))))
        ring = (np.hypot(xx - x, yy - y) >= 8) & (np.hypot(xx - x, yy - y) <= 12) & amb.pool[win]
        core = (dcore <= 7) & amb.pool[win]
        base = float(np.median(Lf[ring])) if ring.any() else float(np.median(Lf))
        pk = float(Lf[core].max()) - base
        lit = core & (Lf >= base + 10.0)
        diam = 2 * math.sqrt(lit.sum() / math.pi)
        pid = int(lbl[y0, x0])
        cap = amb.pool_max.get(pid, 100.0)
        # the SAME measure on the reduced frame (no event) = what the lava itself shows there (control for the contrast figure)
        Lr = lab(b1[win])[..., 0]
        pk_red = float(Lr[core].max()) - (float(np.median(Lr[ring])) if ring.any() else float(np.median(Lr)))
        rec = {'i': e['i'], 'kind': e['kind'], 'frame': k, 'peak_vs_surround_L': round(pk, 1), 'same_measure_without_event_L': round(pk_red, 1),
               'lit_core_diam_px': round(diam, 1), 'peak_L': round(float(Lf[core].max()), 1), 'pool_brightest_still_L': round(cap, 1),
               'under_cap': bool(float(Lf[core].max()) <= cap + 1.0)}
        if e['kind'] == 'bubble':
            ub = int(round((e['t0'] + 0.45 * B.SPK2['dur_ms']) * FPS / 1000)) % NF
            a2, b2 = keep[ub]
            dl2 = lab(a2[win])[..., 0] - lab(b2[win])[..., 0]
            near = np.hypot(xx - x, yy - y) <= 5
            rec['swell_rim_min_dL'] = round(float(dl2[near].min()), 1); rec['swell_dome_max_dL'] = round(float(dl2[near].max()), 1)
        ev.append(rec)
    r['sparks'] = ev
    r['spark_mean_peak_vs_surround_L'] = round(float(np.mean([e['peak_vs_surround_L'] for e in ev])), 1)
    r['sparks_under_cap'] = bool(all(e['under_cap'] for e in ev))
    # reduced video must be still: per-frame step share (> 1 L*) and lane step (codec pops)
    # colour drift: loop mean full vs reduced on the pools
    mf, mr = sum_full / NF, sum_red / NF
    Cf, Cr = np.hypot(mf[:, 1], mf[:, 2]), np.hypot(mr[:, 1], mr[:, 2])
    r['pool_loop_mean_dL'] = round(float((mf[:, 0] - mr[:, 0]).mean()), 3); r['pool_loop_mean_dC'] = round(float((Cf - Cr).mean()), 3)
    r['pool_loop_mean_abs_dL_p99'] = round(float(np.quantile(np.abs(mf[:, 0] - mr[:, 0]), 0.99)), 3)
    r['elapsed_s'] = round(time.time() - t0, 1)
    # ---- must-fail controls injected into THESE timelines
    c = {}
    c['hotspot_plus5'] = {'peak': round(peak + 5.0, 3), 'pass': (peak + 5.0) <= 1.0}
    t = np.arange(NF) / FPS
    Dc = Dg.copy(); n_on = int(0.06 * Dc.shape[1]); Dc[:, :n_on] += 4.0 * np.sin(2 * np.pi * 2.0 * t)[:, None]
    Xc = np.fft.rfft(Dc - Dc.mean(0), axis=0); fc = float(((2 * np.abs(Xc[band]) / NF).max(0) > 0.5).mean())
    c['flicker_2Hz_6pct'] = {'band_pct': round(100 * fc, 2), 'pass': fc < 0.04}
    lm = lane_max.copy(); lm[100] = max(lm[100], 27.0)
    c['spark_on_lane'] = {'lane_max': float(lm.max()), 'pass': lm.max() <= 3.0}
    Yc = np.full((NF, 1), 0.2, np.float32); Yc[:, 0] += 0.3 * ((np.floor(t * 10) % 2) == 0)
    c['blink_5Hz'] = {'flashes': int(GR1.flashes_per_s(Yc)), 'pass': GR1.flashes_per_s(Yc) <= 3}
    a250c = (np.abs(Dg * 4 - np.roll(Dg * 4, lag, 0)) > 1.0).mean(1)
    c['area_amp_x4'] = {'area_pct': round(100 * float(a250c.max()), 2), 'pass': float(a250c.max()) < 0.04,
                        'note': 'the same D timelines scaled x4 (an amplitude-x4 ambient seen through this instrument)'}
    r['controls'] = c
    r['controls_all_fail'] = bool(not any(v['pass'] for v in c.values()))
    r['laws_pass'] = bool(r['lane_pass'] and r['area_pass'] and r['band_pass'] and r['hotspot_pass'] and r['pulse_pass'] and r['flash_pass']
                          and r['speed_pass'] and r['sparks_under_cap'])
    return r


def function_level():
    """float-level checks and the controls that need a re-parametrised ambient (in-phase pools, speed x4)."""
    amb = B.Ambient2('desktop')
    g = {}
    a1 = amb.frame(4321.0); a2 = amb.frame(4321.0)
    g['same_clock_bytes_equal'] = bool((a1 == a2).all())
    g['reduced_bytes_equal_across_clocks'] = bool((amb.frame(1000.0, reduced=True) == amb.frame(7777.0, reduced=True)).all())
    g['reduced_equals_still'] = bool((amb.frame(1000.0, reduced=True) == amb.still_u8).all())
    g['loop_seam_bytes_equal'] = bool((amb.frame(0.0) == amb.frame(12000.0)).all())
    g['control_full_equal_across_clocks'] = {'value': bool((amb.frame(1000.0) == amb.frame(7777.0)).all()), 'expected': False}
    idx = np.arange(0, len(amb.xs), 7)
    arr_same = {k: (np.zeros_like(v) + (v[1] if k in ('P1', 'P2', 'Pw') else (1e9 if k in ('lam1', 'lam2', 'lamw') else 0.0))) for k, v in B.ARR2.items()}
    pid = amb.pid[idx]
    big = [j for j in range(1, M1.POOL_LABEL.max() + 1) if (M1.POOL_LABEL == j).sum() >= 500]
    pm = np.array([[L[pid == j].mean() for j in big if (pid == j).any()]
                   for L in (amb.eval(k * 1000.0 / FPS, idx=idx, pools=arr_same, params={'D': 0.0})[:, 0] for k in range(0, NF, 3))])
    d = pm - pm.mean(0)
    g['control_all_pools_in_phase_coherence'] = {'value': round(float(d.mean(1).std() / max(d.std(0).mean(), 1e-9)), 3), 'expected': '>= 0.5 (fail)'}
    # speed controls through the SAME block instrument (float frames): real vs speed x6 (a vein then runs ~19 px/s)
    def spd(params):
        v = []
        for t in (0.0, 2000.0, 4500.0, 7000.0):
            fa = M1.lab_of(amb.frame(t, params=params, sparks=False).astype(np.float32) / 255)[..., 0]
            fb = M1.lab_of(amb.frame(t + 250.0, params=params, sparks=False).astype(np.float32) / 255)[..., 0]
            v += block_speeds(fa, fb, amb.pool, 0.25)
        return float(np.max(v))
    g['speed_float_real_max_px_s'] = round(spd({}), 2)
    g['control_speed_x6_px_s'] = round(spd({'speed_mul': 6.0}), 2)
    g['vein_speed_design_px_s'] = round(B.AMB2['D'] * 2 * math.pi / 6.0, 2)
    return g


def main():
    global GR1
    import importlib.util
    sp = importlib.util.spec_from_file_location('gr1', B.WORK / 'tools' / 'gates.py')
    sys.modules['bmp'] = M1
    GR1 = importlib.util.module_from_spec(sp); sp.loader.exec_module(GR1)
    B.globals2()
    amb = B.Ambient2('desktop')
    Md = amb.M
    cast = M1.Cast('desktop')
    static = cast.static_union > 0.02
    def castmask(k):
        m = static.copy()
        for fig, tl in (('cyan', cast.cyan), ('thief', cast.thief)):
            _, a, (dx, dy), _ = cast.sprite(fig, tl[k])
            h, w = a.shape
            m[max(0, dy - 8):dy + h + 8, max(0, dx - 8):dx + w + 8] = True
        return m
    global CASTMASK
    CASTMASK = castmask
    still_lab = M1.lab_of(amb.still)
    out = {'instrument': 'D = L*(full) - L*(reduced) per frame (desktop), stride-%d grid + every lane and hotspot pixel at full resolution; lane and hotspot laws with the cast masked (static figure alpha + mover boxes + 8 px)' % STRIDE}
    which = [a for a in sys.argv[1:] if a in ('png', 'mp4')] or ['png', 'mp4']
    prev = {}
    if (B.BUILD / 'gates.json').exists():
        prev = json.loads((B.BUILD / 'gates.json').read_text(encoding='utf8'))
    out.update({k: v for k, v in prev.items() if k in ('png', 'mp4', 'function_level')})
    for s in which:
        out[s] = measure(s, amb, Md, still_lab)
        (B.BUILD / 'gates.json').write_text(json.dumps(out, indent=1, default=float), encoding='utf8')
    out['function_level'] = function_level()
    fl = out['function_level']
    fl['controls_fail'] = bool(fl['control_full_equal_across_clocks']['value'] is False and fl['control_all_pools_in_phase_coherence']['value'] >= 0.5
                               and fl['control_speed_x6_px_s'] / H * 100 >= 1.5)
    (B.BUILD / 'gates.json').write_text(json.dumps(out, indent=1, default=float), encoding='utf8')
    B.log('### stage gates — DONE: png laws %s / controls fail %s; mp4 laws %s / controls fail %s; function-level controls fail %s'
          % (out.get('png', {}).get('laws_pass'), out.get('png', {}).get('controls_all_fail'), out.get('mp4', {}).get('laws_pass'),
             out.get('mp4', {}).get('controls_all_fail'), fl['controls_fail']))
    print('gates done')

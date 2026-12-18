"""build-motion-preview-r3.py -- motion preview, last narrow round r3 (codotty, 2026-09-29).

    python output/env-motion-20260929/build-motion-preview-r3.py [stage ...] [--view desktop|phone]
    stages: setup frames encode decodecheck inspect gates html

Reuses r2 (build-motion-preview-r2.py) read-only and patches ONLY:
  M-R3b pellets: an eaten dot comes back on its own, with a 320 ms fade, at a moment the thief is >= 3 tiles away for the whole fade, starts
        >= 150 ms apart, spread over the loop (no reset at the wrap). Same layer in full and reduced.
  M-R5  pool phases: the 20 largest pools are re-spread (golden-ratio steps on ph1 / ph2 / phw, periods unchanged) until no pair of them
        swings in step (pairwise correlation of their pool-mean L* < 0.9).
  bubble/spark pop: the lift is measured against the lava AROUND the site (median still L* 8-12 px away): peak = max(own + lift, surround +
        20), radius 3.0 px for the bubble pop; still capped at that pool's brightest still L*.
Everything else (lava flow, hotspots + quiet ring, cast, encode CRF 1 / 1 GOP / BT.709 tags) is r2 unchanged.
"""
import sys
sys.dont_write_bytecode = True
import json, math, time, importlib.util
from pathlib import Path
import numpy as np
from scipy import ndimage

WORK = Path(__file__).resolve().parent
_argv = list(sys.argv); sys.argv = ['x']
_s = importlib.util.spec_from_file_location('bmp2', WORK / 'build-motion-preview-r2.py')
B2 = importlib.util.module_from_spec(_s); sys.modules['bmp2'] = B2; _s.loader.exec_module(B2)
sys.argv = _argv
M1 = B2.M1
NF, FPS, PHI = B2.NF, B2.FPS, B2.PHI
B2.BUILD, B2.FRAMES, B2.VIDEO, B2.IMGD = WORK / 'build-r3', WORK / 'frames-r3', WORK / 'video-r3', WORK / 'img-r3'
B2.LOG = M1.LOG = WORK / 'BUILD-LOG-R3.md'
BUILD = B2.BUILD
# r3 encode = the r2 settings (1 GOP / loop, crf 1, BT.709 tags) + x264 aq-mode=0 and psy-rd=0: measured on the r3 desktop pair, the codec
# difference full-vs-reduced on the still hotspots fell 1.035 -> 0.778 L* and on lane ink 2.52 -> 2.36 L* (sizes 12.6 -> 13.4 MB)
_i = B2.ENC.index('-crf')
B2.ENC[_i + 2:_i + 2] = ['-x264-params', 'aq-mode=0:psy-rd=0.0,0.0']
FADE_F = int(round(0.32 * FPS))            # 320 ms
GAP_F = int(math.ceil(0.15 * FPS))         # 150 ms


def log(msg):
    B2.log(msg)


# ---------------------------------------------------------------- M-R5 pool phases
_orig_build = B2.build_pools2


def pool_means(P_arr, amb, idx, big):
    pid = amb.pid[idx]
    rows = []
    for k in range(0, NF, 6):
        L = amb.eval(k * 1000.0 / FPS, idx=idx, pools=P_arr)[:, 0]
        rows.append([L[pid == j].mean() for j in big])
    return np.array(rows)


def worst_pair(pm, big):
    C = np.corrcoef(pm.T); np.fill_diagonal(C, -1)
    i, j = np.unravel_index(np.argmax(C), C.shape)
    d = pm - pm.mean(0)
    coh = float(d.mean(1).std() / max(d.std(0).mean(), 1e-9))
    return float(C[i, j]), (big[i], big[j]), coh


def build_pools3():
    P, arr = _orig_build()
    cache = BUILD / 'phases-r3.json'
    lbl = M1.POOL_LABEL
    sizes = ndimage.sum(np.ones_like(lbl), lbl, range(1, lbl.max() + 1))
    big = [int(j) for j in np.argsort(-sizes)[:20] + 1]
    if cache.exists():
        ph = json.loads(cache.read_text(encoding='utf8'))
        for j, v in ph['phases'].items():
            P[int(j)].update(v)
        arr = {k: np.array([P[j][k] for j in range(len(P))]) for k in P[1]}
        return P, arr
    B2.POOLS2, B2.ARR2 = P, arr
    amb = B2.Ambient2('desktop')
    idx = np.nonzero(np.isin(amb.pid, big))[0][::4]
    pm = pool_means(arr, amb, idx, big)
    c0, p0, h0 = worst_pair(pm, big)
    hist = [{'iter': 0, 'worst_corr': round(c0, 3), 'pair': p0, 'coherence': round(h0, 3)}]
    it = 0
    while c0 >= 0.9 and it < 60:
        it += 1
        best = None
        for j in p0:                                              # try golden-ratio steps on the three phases of either pool
            for key in ('ph1', 'ph2', 'phw'):
                for step in (PHI, 2 * PHI, 3 * PHI):
                    Pt = {k: v.copy() for k, v in arr.items()}
                    Pt[key][j] = (Pt[key][j] + 2 * math.pi * (step % 1.0)) % (2 * math.pi)
                    c, p, h = worst_pair(pool_means(Pt, amb, idx, big), big)
                    if best is None or c < best[0]:
                        best = (c, p, h, Pt, j, key, step)
        if best[0] >= c0 - 1e-4:
            break
        c0, p0, h0, arr = best[0], best[1], best[2], best[3]
        P[best[4]][best[5]] = float(arr[best[5]][best[4]])
        hist.append({'iter': it, 'moved': [best[4], best[5], round(best[6] % 1.0, 4)], 'worst_corr': round(c0, 3), 'pair': p0, 'coherence': round(h0, 3)})
        print('M-R5 iter', it, round(c0, 3), p0, round(h0, 3), flush=True)
    cache.write_text(json.dumps({'big20': big, 'history': hist, 'phases': {str(j): {k: P[j][k] for k in ('ph1', 'ph2', 'phw')} for j in big}},
                                indent=1, default=float), encoding='utf8')
    arr = {k: np.array([P[j][k] for j in range(len(P))]) for k in P[1]}
    return P, arr


B2.build_pools2 = build_pools3


# ---------------------------------------------------------------- pop relative to the surround
_orig_profile = B2.spark_profile
SURROUND = {}


def draw_sparks3(out, amb, clock_ms, sites=None, events=None):
    sites = M1.SITES if sites is None else sites
    view = amb.view
    z = M1.vzoom(view)
    key = view
    if key not in SURROUND:
        s = []
        Ls = amb.lab[..., 0]
        for (xw, yw) in sites:
            x, y = M1.to_view(view, xw, yw)
            if not (0 <= x < amb.W and 0 <= y < amb.H):            # a site this view does not show
                s.append(50.0); continue
            yy, xx = np.mgrid[max(0, int(y - 14 * z)):int(y + 14 * z), max(0, int(x - 14 * z)):int(x + 14 * z)]
            yy, xx = yy.astype(int), xx.astype(int)
            yy = np.clip(yy, 0, amb.H - 1); xx = np.clip(xx, 0, amb.W - 1)
            d = np.hypot(xx - x, yy - y)
            ring = (d >= 8 * z) & (d <= 12 * z) & amb.pool[yy, xx]
            s.append(float(np.median(Ls[yy, xx][ring])) if ring.any() else 50.0)
        SURROUND[key] = s
    for si, (xw, yw) in enumerate(sites):
        st = M1.sparkAt(si, clock_ms, events, dict(M1.SPK, dur_ms=B2.SPK2['dur_ms']))
        if st is None:
            continue
        u, kind = st
        x, y = M1.to_view(view, xw, yw)
        r = int(math.ceil((B2.SPK2['spark_rise_px'] + 3 * 3.0 + 4) * z))
        x0, y0 = max(0, int(x) - r), max(0, int(y) - r)
        x1, y1 = min(out.shape[1], int(x) + r + 1), min(out.shape[0], int(y) + r + 1)
        if x1 <= x0 or y1 <= y0:
            continue
        win = out[y0:y1, x0:x1]
        lab = M1.lab_of(win)
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
        prof = _orig_profile(kind, u, z)
        dL = np.zeros(win.shape[:2])
        sur = SURROUND[view][si]
        Lsite = float(amb.lab[min(max(int(round(y)), 0), amb.H - 1), min(max(int(round(x)), 0), amb.W - 1), 0])
        for b in prof:
            if b[0] == 'rim':
                _, rr, rim, dome = b
                d = np.hypot(xx - x, yy - y)
                dL += rim * np.exp(-((d - rr) ** 2) / (2 * (0.55 * z) ** 2)) + dome * np.exp(-(d ** 2) / (2 * (0.6 * rr) ** 2))
            else:
                ox, oy, rad, a = b
                if kind == 'bubble':
                    rad = 3.0 * z                                           # r3: the pop core 3 px like the others
                amax = B2.SPK2['spark_dL'] if kind == 'spark' else B2.SPK2['bubble_pop_dL']
                # the lift at the peak reaches at least 20 L* above the lava AROUND the site (a dark-crust site needs more than +amax)
                a_eff = a * max(1.0, (sur + 20.0 - Lsite) / amax)
                dL += a_eff * np.exp(-((xx - x - ox) ** 2 + (yy - y - oy) ** 2) / (2 * (rad / 1.6) ** 2))
        xi, yi = int(round(xw)), int(round(yw))
        pid = int(M1.POOL_LABEL[min(max(yi, 0), M1.POOL_LABEL.shape[0] - 1), min(max(xi, 0), M1.POOL_LABEL.shape[1] - 1)])
        cap = amb.pool_max.get(pid, 100.0)
        Lnew = np.minimum(lab[..., 0] + dL, np.maximum(cap, lab[..., 0]))
        lab2 = lab.copy(); lab2[..., 0] = Lnew
        ch = np.abs(Lnew - lab[..., 0]) > 0.05
        out[y0:y1, x0:x1] = np.where(ch[..., None], M1.rgb_safe(lab2), win)
    return out


B2.draw_sparks2 = draw_sparks3


# ---------------------------------------------------------------- M-R3b pellets
class Pellets3(B2.Pellets):
    def __init__(self, view, cast):
        super().__init__(view, cast)
        self.schedule = refill_schedule(self.eat_k, cast)

    def apply(self, board_u8, k):
        out = board_u8
        first = True
        for c, e in self.eat_k.items():
            if c not in self.masks:
                continue
            r = self.schedule[c]
            # gone on [e, r) (modular), fading back on [r, r + FADE_F)
            since_eat = (k - e) % NF
            since_ret = (k - r) % NF
            span = (r - e) % NF
            if since_eat < span:
                a = 0.0
            elif since_ret < FADE_F:
                a = (since_ret + 1) / FADE_F
            else:
                continue
            if first:
                out = board_u8.copy(); first = False
            m = self.masks[c]
            out[m] = (self.nomarks[m].astype(np.float32) * (1 - a) + self.on[m].astype(np.float32) * a + 0.5).astype(np.uint8) if a > 0 else self.nomarks[m]
        return out


def thief_grid(cast):
    return np.array([f['grid'] for f in cast.thief])            # (NF, 2) fractional grid position per frame


def refill_schedule(eat_k, cast):
    cache = BUILD / 'pellet-schedule-r3.json'
    if cache.exists():
        d = json.loads(cache.read_text(encoding='utf8'))
        return {tuple(map(int, k.split(','))): v for k, v in d['return_frame'].items()}
    tg = thief_grid(cast)
    order = sorted(eat_k, key=lambda c: eat_k[c])
    taken = []
    ret = {}
    for c in order:
        e = eat_k[c]
        d = np.hypot(tg[:, 0] - c[0], tg[:, 1] - c[1])
        far = d >= 3.0
        ok_start = np.array([all(far[(s + i) % NF] for i in range(FADE_F)) for s in range(NF)])
        best = None
        pref = (e + NF // 2) % NF                                 # prefer half a loop after the bite
        for delta in range(0, NF):
            for s in ((pref + delta) % NF, (pref - delta) % NF):
                span = (s - e) % NF
                if span < 2 * FPS or span + FADE_F > NF - 1:     # gone for >= 2 s, back (fade done) before the next bite
                    continue
                if not ok_start[s]:
                    continue
                if any(min((s - t) % NF, (t - s) % NF) < GAP_F for t in taken):
                    continue
                best = s; break
            if best is not None:
                break
        if best is None:
            raise RuntimeError('no refill slot for %s' % (c,))
        ret[c] = best; taken.append(best)
    starts = sorted(ret.values())
    gaps = [((starts[(i + 1) % len(starts)] - starts[i]) % NF) for i in range(len(starts))]
    tg_min = min(float(np.hypot(tg[(ret[c] + i) % NF, 0] - c[0], tg[(ret[c] + i) % NF, 1] - c[1]).min()) for c in ret for i in range(FADE_F))
    cache.write_text(json.dumps({'fade_ms': FADE_F * 1000 / FPS, 'min_start_gap_ms': min(gaps) * 1000 / FPS, 'min_thief_distance_tiles_during_fade': tg_min,
                                 'return_frame': {'%d,%d' % c: v for c, v in ret.items()}, 'eat_frame': {'%d,%d' % c: v for c, v in eat_k.items()}},
                                indent=1), encoding='utf8')
    return ret


B2.Pellets = Pellets3


def stage_setup():
    P = B2.globals2()
    info = {'phases': json.loads((BUILD / 'phases-r3.json').read_text(encoding='utf8'))}
    cast = M1.Cast('desktop')
    pel = Pellets3('desktop', cast)
    info['pellets'] = json.loads((BUILD / 'pellet-schedule-r3.json').read_text(encoding='utf8'))
    (BUILD / 'setup.json').write_text(json.dumps({'m_r5_last': info['phases']['history'][-1], 'pellet_fade_ms': info['pellets']['fade_ms'],
                                                  'pellet_min_start_gap_ms': info['pellets']['min_start_gap_ms'],
                                                  'pellet_min_thief_distance_tiles': info['pellets']['min_thief_distance_tiles_during_fade']}, indent=1, default=float),
                                      encoding='utf8')
    log('### stage setup — DONE: M-R5 %s; pellets fade %.0f ms, min start gap %.0f ms, min thief distance during a fade %.2f tiles'
        % (json.dumps(info['phases']['history'][-1], default=float), info['pellets']['fade_ms'], info['pellets']['min_start_gap_ms'],
           info['pellets']['min_thief_distance_tiles_during_fade']))
    print('setup ok', info['phases']['history'][-1], info['pellets']['min_start_gap_ms'], info['pellets']['min_thief_distance_tiles_during_fade'])


if __name__ == '__main__':
    for d in (B2.BUILD, B2.FRAMES, B2.VIDEO, B2.IMGD):
        d.mkdir(exist_ok=True)
    args = list(sys.argv[1:])
    view = None
    if '--view' in args:
        i = args.index('--view'); view = args[i + 1]; del args[i:i + 2]
    try:
        for s in args:
            B2.stop_check(s)
            if s == 'setup':
                stage_setup()
            elif s == 'frames':
                for v in ([view] if view else ['desktop', 'phone']):
                    B2.stage_frames(v)
            elif s == 'encode':
                B2.stage_encode()
            elif s == 'inspect':
                B2.globals2(); B2.stage_inspect()
            elif s in ('gates', 'decodecheck', 'html'):
                name = {'gates': 'gates_r2.py', 'decodecheck': 'decodecheck_r2.py', 'html': 'make_html_r3.py'}[s]
                spec = importlib.util.spec_from_file_location(s, WORK / 'tools' / name)
                mod = importlib.util.module_from_spec(spec); sys.modules['bmp2'] = B2; spec.loader.exec_module(mod); mod.main()
    except B2.Stop as e:
        print('STOPPED:', e); sys.exit(3)

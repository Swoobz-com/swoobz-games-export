"""build-motion-preview-r2.py -- motion preview fix round r2 (codotty, 2026-09-29).

    python output/env-motion-20260929/build-motion-preview-r2.py [stage ...] [--view desktop|phone]
    stages: setup probe frames encode decodecheck inspect gates html

Reuses r1 (build-motion-preview.py: Cast, the engine emulator wiring, composite) read-only; overrides:
  lava   per pool: flow direction = the pool's LONG AXIS (PCA), wave size lam1 in 28-60 px (golden-ratio spread), lam2 = 0.7 lam1;
         vein displacement = a travelling wave ALONG the axis, amplitude D = 2.75 px (+ 0.3 D across), period 6 or 12 s: a vein bend travels
         ~5.5 px in 3 s; hotspots + a 3 px ring round them are held STILL (no flow, no swell: the decoded video showed that even a
         +-0.9 L* hotspot swell plus codec noise crosses still + 1); broad brightness wave +-2.5 L* elsewhere.
         Chroma is carried with the nearest source sample (no interpolation blur: r1 lost 0.7 C* that way).
  sparks drawn in L*: spark = a 5 px core, +20 L* at peak, rising 8 px and fading; bubble = a dark-rimmed dome that swells (rim -12 L*,
         dome +6) and pops (a +16 L* flash); every event capped at the brightest still L* of its own pool; 380 ms, one on screen at a time.
  pellets the engine rule (js/xlplay.js stepMovement/consumeHere, read-only): the dot of a square vanishes when the thief ARRIVES on it;
         all dots return at the loop wrap (a preview artefact, labelled).
  encode one GOP per loop (-g 720 -keyint_min 720 -sc_threshold 0), crf 2 (crf 10 left 1.4 L* p99 codec noise on the hotspots and 3.3 L* on
         lane ink next to the moving cast), BT.709 limited range with explicit tags.
"""
import sys
sys.dont_write_bytecode = True
import os, json, math, time, importlib.util, subprocess
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

WORK = Path(__file__).resolve().parent
_argv = list(sys.argv); sys.argv = ['x']
_s = importlib.util.spec_from_file_location('bmp1', WORK / 'build-motion-preview.py')
M1 = importlib.util.module_from_spec(_s); sys.modules['bmp1'] = M1; _s.loader.exec_module(M1)
sys.argv = _argv
R, R2m, R3 = M1.R, M1.R2, M1.R3
GAME, LIGHT = M1.GAME, M1.LIGHT
BUILD, FRAMES, VIDEO, IMGD = WORK / 'build-r2', WORK / 'frames-r2', WORK / 'video-r2', WORK / 'img-r2'
LOG = WORK / 'BUILD-LOG-R2.md'
FPS, LOOP_MS, NF, PHI = M1.FPS, M1.LOOP_MS, M1.NF, M1.PHI
lab_of, lch, from_lch, smoothstep, rgb_safe = M1.lab_of, M1.lch, M1.from_lch, M1.smoothstep, M1.rgb_safe
M1.LOG = LOG


def log(msg):
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


stop_check = M1.stop_check
Stop = M1.Stop

AMB2 = {'A_broad': 2.5, 'hot_amp_frac': 0.0, 'D': 3.0, 'cross': 0.3, 'hot_clamp': 0.6, 'lam_range': (28.0, 60.0), 'edge_px': (1.0, 4.0)}
SPK2 = {'dur_ms': 380.0, 'spark_dL': 26.0, 'spark_core_px': 3.0, 'spark_rise_px': 8.0, 'bubble_rim_dL': -12.0, 'bubble_dome_dL': 6.0,
        'bubble_pop_dL': 22.0, 'bubble_r_px': (1.2, 2.8)}


def build_pools2():
    """per-pool axis (PCA of its pixels, desktop px), wave sizes, periods, phases."""
    M1.build_globals()
    lbl = M1.POOL_LABEL
    n = int(lbl.max())
    P = {}
    combos = [(6.0, 4.0), (12.0, 4.0), (6.0, 12.0), (12.0, 6.0), (4.0, 12.0), (4.0, 6.0)]
    for j in range(1, n + 1):
        ys, xs = np.nonzero(lbl == j)
        pts = np.stack([xs - xs.mean(), ys - ys.mean()], 1)
        if len(pts) > 3:
            w, v = np.linalg.eigh(np.cov(pts.T))
            ax = v[:, np.argmax(w)]
            th = math.atan2(ax[1], ax[0])
        else:
            th = 0.0
        if ((j * PHI) % 1.0) > 0.5:
            th += math.pi                                           # half the pools flow the other way along their axis
        f = (j * PHI) % 1.0
        P1, P2 = combos[int(f * len(combos)) % len(combos)]
        lam1 = AMB2['lam_range'][0] + (AMB2['lam_range'][1] - AMB2['lam_range'][0]) * ((j * PHI * PHI + 0.21) % 1.0)
        Pw = 6.0 if ((j * PHI + 0.4) % 1.0) < 0.5 else 12.0
        lam2, lamw = 0.7 * lam1, 1.15 * lam1
        # every travelling pattern <= 10 px/s (1.18 % of the desktop viewport height per second): a long wave gets the next slower period
        up = {4.0: 6.0, 6.0: 12.0, 12.0: 12.0}
        while lam1 / P1 > 10.0 and P1 < 12.0: P1 = up[P1]
        while lam2 / P2 > 10.0 and P2 < 12.0: P2 = up[P2]
        while lamw / Pw > 10.0 and Pw < 12.0: Pw = up[Pw]
        P[j] = {'th': th, 'P1': P1, 'P2': P2, 'lam1': lam1, 'lam2': lam2, 'lamw': lamw, 'Pw': Pw}
    for key, per, off in (('ph1', 'P1', 0.0), ('ph2', 'P2', 0.37), ('phw', 'Pw', 0.61)):
        for Pp in sorted({P[j][per] for j in P}):
            grp = [j for j in P if P[j][per] == Pp]
            order = sorted(range(len(grp)), key=lambda i: ((i + 1) * PHI) % 1.0)
            for rank, i in enumerate(order):
                P[grp[i]][key] = 2 * math.pi * ((rank / len(grp) + off) % 1.0)
    P[0] = dict(P[1])
    arr = {k: np.array([P[j][k] for j in range(n + 1)]) for k in P[1]}
    return P, arr


POOLS2 = ARR2 = None


class Ambient2(M1.Ambient):
    def __init__(self, view):
        super().__init__(view)
        L = self.Lstill
        self.w_warp = self.edge * (1 - smoothstep(self.Q - 12.0, self.Q - 3.0, L))
        # QUIET ZONE (r2, from the decoded MP4): 4:2:0 video shares one chroma sample per 2x2 pixels, so a hotspot pixel next to moving
        # lava changes its decoded L* even when its own value is fixed. A 3 px (view-scaled) ring round every hotspot is held as quiet
        # as the hotspot itself: no vein flow, the hotspot's small +-0.9 L* swell.
        hot2d = np.zeros(self.pool.shape, bool); hot2d[self.ys[self.hot], self.xs[self.hot]] = True
        zone = ndimage.binary_dilation(hot2d, iterations=max(1, int(round(3 * M1.vzoom(view))))) & self.pool
        zq = zone[self.ys, self.xs]
        self.w_warp = np.where(zq, 0.0, self.w_warp)
        self.w_mid = np.where(zq, 0.0, self.w_mid)
        self.quiet = zq
        lbl = M1.POOL_LABEL
        self.pool_max = {}                                  # brightest still L* per pool (the spark/bubble cap)
        for j in np.unique(self.pid):
            self.pool_max[int(j)] = float(L[self.pid == j].max())
        C = np.hypot(self.lab[..., 1], self.lab[..., 2])
        self.Cfull = C

    def eval(self, clock_ms, idx=None, params=None, pools=None):
        A = dict(AMB2, **(params or {}))
        arr = pools or ARR2
        t = (clock_ms % LOOP_MS) / 1000.0
        sel = slice(None) if idx is None else idx
        xw, yw, pid = self.xw[sel], self.yw[sel], self.pid[sel]
        g = lambda k: arr[k][pid]
        th, sp = g('th'), A.get('speed_mul', 1.0)
        ua = xw * np.cos(th) + yw * np.sin(th)                    # along the pool's long axis
        uc = -xw * np.sin(th) + yw * np.cos(th)                   # across it
        wave = 0.6 * np.sin(2 * np.pi * (ua / g('lam1') - sp * t / g('P1')) + g('ph1')) \
             + 0.4 * np.sin(2 * np.pi * ((0.8 * ua + 0.6 * uc) / g('lam2') - sp * t / g('P2')) + g('ph2'))
        amp = A['A_broad'] * (self.w_mid[sel] + (1 - self.w_mid[sel]) * A['hot_amp_frac']) * self.edge[sel]
        dL = amp * wave
        z = M1.vzoom(self.view)
        D = A['D'] * z * self.w_warp[sel]
        pa = 2 * np.pi * (ua / g('lamw') - sp * t / g('Pw')) + g('phw')
        da = D * np.sin(pa)
        dc = A['cross'] * D * np.cos(pa + 0.9)
        dx = da * np.cos(th) - dc * np.sin(th)
        dy = da * np.sin(th) + dc * np.cos(th)
        ys, xs = self.ys[sel], self.xs[sel]
        coords = np.stack([ys - dy, xs - dx])
        Lw = ndimage.map_coordinates(self.lab[..., 0], coords, order=1, mode='nearest')
        aw = ndimage.map_coordinates(self.lab[..., 1], coords, order=1, mode='nearest')
        bw = ndimage.map_coordinates(self.lab[..., 2], coords, order=1, mode='nearest')
        # chroma from the NEAREST source sample (the linear interpolation of a, b averages hue vectors and loses chroma)
        yi = np.clip(np.round(ys - dy).astype(int), 0, self.H - 1); xi = np.clip(np.round(xs - dx).astype(int), 0, self.W - 1)
        Cn = self.Cfull[yi, xi]
        Cw = np.hypot(aw, bw)
        s = np.where(Cw > 1e-3, Cn / np.maximum(Cw, 1e-3), 1.0)
        aw, bw = aw * s, bw * s
        Ln = Lw + dL
        hot = self.hot[sel]
        Ln = np.where(hot, np.minimum(Ln, self.Lstill[sel] + A['hot_clamp']), Ln)
        if A.get('hot_add'):
            Ln = np.where(hot, Ln + A['hot_add'], Ln)
        return np.stack([Ln, aw, bw], -1)

    def to_rgb(self, lab, sel=slice(None)):
        """colours frozen: an out-of-gamut target is pulled back TOWARD THE STILL COLOUR of that pixel (largest blend factor that fits
        sRGB), not clipped in chroma - so the motion never desaturates the lava (r1 lost 0.7 C* by chroma clipping)."""
        base = self.lab[self.ys[sel], self.xs[sel]]
        lin = R3._lab_to_linrgb(lab)
        bad = ((lin < -1e-6) | (lin > 1 + 1e-6)).any(-1)
        if bad.any():
            t, b0 = lab[bad], base[bad]
            lo, hi = np.zeros(len(t)), np.ones(len(t))
            for _ in range(10):
                mid = (lo + hi) / 2
                x = R3._lab_to_linrgb(b0 + (t - b0) * mid[:, None])
                ok = ((x >= -1e-6) & (x <= 1 + 1e-6)).all(-1)
                lo, hi = np.where(ok, mid, lo), np.where(ok, hi, mid)
            lin[bad] = R3._lab_to_linrgb(b0 + (t - b0) * lo[:, None])
            self.last_blend = float(lo.mean()) if len(lo) else 1.0
            self.last_bad_frac = float(bad.mean())
        return R3._lin_to_srgb(lin)

    def frame(self, clock_ms, reduced=False, params=None, pools=None, sparks=True):
        if reduced:
            return self.still_u8
        lab = self.eval(clock_ms, params=params, pools=pools)
        out = self.still.copy()
        # chroma clip at constant L* (r3 rgb_safe). The gamut blend toward the still (to_rgb) was tried and REJECTED: 44 % of the pool
        # pixels sit on the sRGB edge, the blend removed ~35 % of the visible motion to win back ~0.6 C* (~0.3 dE00) - see BUILD-LOG-R2
        out[self.ys, self.xs] = rgb_safe(lab[None])[0]
        if sparks:
            out = draw_sparks2(out, self, clock_ms)
        return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


def spark_profile(kind, u, z):
    """-> list of (dx, dy, radius px, dL) blobs in view px relative to the site, for event phase u in [0, 1)."""
    S = SPK2
    if kind == 'spark':
        env = u / 0.25 if u < 0.25 else max(0.0, (1 - u) / 0.75)
        return [(0.0, -S['spark_rise_px'] * z * u, S['spark_core_px'] * z, S['spark_dL'] * env)]
    if u < 0.7:                                                     # the dome swells, its rim darkens
        v = u / 0.7
        r = (S['bubble_r_px'][0] + (S['bubble_r_px'][1] - S['bubble_r_px'][0]) * v) * z
        e = math.sin(math.pi * 0.5 * v)
        return [('rim', r, S['bubble_rim_dL'] * e, S['bubble_dome_dL'] * e)]
    v = (u - 0.7) / 0.3                                             # the pop
    return [(0.0, -0.8 * z, 2.4 * z, S['bubble_pop_dL'] * math.sin(math.pi * v))]


def draw_sparks2(out, amb, clock_ms, sites=None, events=None):
    sites = M1.SITES if sites is None else sites
    view = amb.view
    z = M1.vzoom(view)
    for si, (xw, yw) in enumerate(sites):
        st = M1.sparkAt(si, clock_ms, events, dict(M1.SPK, dur_ms=SPK2['dur_ms']))
        if st is None:
            continue
        u, kind = st
        x, y = M1.to_view(view, xw, yw)
        r = int(math.ceil((SPK2['spark_rise_px'] + 3 * SPK2['spark_core_px'] + 4) * z))
        x0, y0 = max(0, int(x) - r), max(0, int(y) - r)
        x1, y1 = min(out.shape[1], int(x) + r + 1), min(out.shape[0], int(y) + r + 1)
        if x1 <= x0 or y1 <= y0:
            continue
        win = out[y0:y1, x0:x1]
        lab = lab_of(win)
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
        dL = np.zeros(win.shape[:2])
        for b in spark_profile(kind, u, z):
            if b[0] == 'rim':
                _, rr, rim, dome = b
                d = np.hypot(xx - x, yy - y)
                dL += rim * np.exp(-((d - rr) ** 2) / (2 * (0.55 * z) ** 2)) + dome * np.exp(-(d ** 2) / (2 * (0.6 * rr) ** 2))
            else:
                ox, oy, rad, a = b
                d2 = (xx - x - ox) ** 2 + (yy - y - oy) ** 2
                dL += a * np.exp(-d2 / (2 * (rad / 1.6) ** 2))     # ~ flat core of `rad` px radius at > 60 % of the peak
        # cap: never brighter than the brightest still L* of the pool under the site
        xi, yi = int(round(xw)), int(round(yw))
        pid = int(M1.POOL_LABEL[min(max(yi, 0), M1.POOL_LABEL.shape[0] - 1), min(max(xi, 0), M1.POOL_LABEL.shape[1] - 1)])
        cap = amb.pool_max.get(pid, 100.0)
        Lnew = np.minimum(lab[..., 0] + dL, np.maximum(cap, lab[..., 0]))
        lab2 = lab.copy(); lab2[..., 0] = Lnew
        # a spark is a little hotter (toward yellow-orange) where it lifts; hue kept otherwise
        out[y0:y1, x0:x1] = np.where((np.abs(dL) > 0.05)[..., None], rgb_safe(lab2), win)
    return out


# ---------------------------------------------------------------- pellets (engine rule)
class Pellets:
    def __init__(self, view, cast):
        self.view = view
        on = np.asarray(Image.open(LIGHT / 'img-r3' / ('board-%s-C.png' % view)).convert('RGB'))
        self.on = on
        Pm = dict(np.load(LIGHT / 'build-r3' / ('masks-%s.npz' % view)))
        M0 = dict(Pm); M0['pellets'] = np.zeros_like(Pm['pellets'])
        v = R.View(view)
        Pz = np.load(LIGHT / 'build' / ('pellets-%s.npz' % view))
        keep_build = R3.BUILD
        R3.BUILD = BUILD                                             # grade_C saves a debug hot mask into BUILD: keep it in THIS folder
        try:
            nomarks, _ = R3.grade_C(v, M0, 'C', Pz['P'], Pz['A'])    # the C grade with the marks pass left out = the board under the dots
        finally:
            R3.BUILD = keep_build
        self.nomarks = (np.clip(nomarks, 0, 1) * 255 + 0.5).astype(np.uint8)
        lbl, n = ndimage.label(Pm['pellets'])
        self.lbl = lbl
        G = cast.G
        # each pellet blob -> the cell whose centre is nearest to the blob centroid
        cents = ndimage.center_of_mass(Pm['pellets'], lbl, range(1, n + 1))
        keys = [k for k, c in G.items() if c['pellet'] in ('o', 'O')]
        pts = np.array([[G[k]['x'], G[k]['y']] for k in keys])
        self.cell_blob = {}
        for b, (cy, cx) in enumerate(cents, 1):
            i = int(np.argmin(np.hypot(pts[:, 0] - cx, pts[:, 1] - cy)))
            self.cell_blob.setdefault(keys[i], []).append(b)
        # the arrival frame per route square: the emulator's odometer s crosses the square index
        th = cast.thief
        cells = M1.expand(M1.THIEF_ROUTE)
        self.eat_k = {}
        s_prev = 0.0
        sim = M1.SIM.run_thief(M1.SIM.Path({c: (float(c[0]), float(c[1])) for c in cells}, cells), NF, face='D', k_in=0, breaks='schedule')
        for f in sim:
            s = f['s']
            for i in range(int(math.floor(s_prev)) + 1, int(math.floor(s + 1e-9)) + 1):
                if 1 <= i < len(cells) and cells[i] not in self.eat_k:
                    self.eat_k[cells[i]] = f['k']
            s_prev = s
        self.masks = {c: np.isin(lbl, self.cell_blob.get(c, [])) for c in self.eat_k if self.cell_blob.get(c)}

    def apply(self, board_u8, k):
        out = board_u8
        first = True
        for c, kk in self.eat_k.items():
            if kk <= k and c in self.masks:
                if first:
                    out = board_u8.copy(); first = False
                m = self.masks[c]
                out[m] = self.nomarks[m]
        return out


# ---------------------------------------------------------------- stages
def globals2():
    global POOLS2, ARR2
    POOLS2, ARR2 = build_pools2()
    return POOLS2


def stage_setup():
    P = globals2()
    info = {'ambient': AMB2, 'sparks': SPK2, 'pools': {str(j): {k: round(float(v), 4) for k, v in P[j].items()} for j in list(P)[1:]},
            'spark_sites': M1.SITES, 'spark_events': M1.EVENTS}
    (BUILD / 'setup.json').write_text(json.dumps(info, indent=1), encoding='utf8')
    log('### stage setup — DONE (per-pool axis/wave/period table in build-r2/setup.json)\n')
    print('setup ok')


def stage_probe():
    """cheap check of the HARD laws on a pool-pixel subset before any frame is rendered."""
    globals2()
    amb = Ambient2('desktop')
    idx = np.arange(0, len(amb.xs), 5)
    Ls = np.stack([amb.eval(k * 1000.0 / FPS, idx=idx)[:, 0] for k in range(NF)])
    X = np.fft.rfft(Ls - Ls.mean(0), axis=0); f = np.fft.rfftfreq(NF, 1 / FPS)
    band = (f >= 0.5) & (f <= 3.0)
    amp = 2 * np.abs(X[band]) / NF
    pool_share = amb.pool.mean()
    frac = float((amp.max(0) > 0.5).mean()) * pool_share
    lag = int(0.25 * FPS)
    area = float(((np.abs(Ls - np.roll(Ls, lag, 0)) > 1.0).mean(1)).max()) * pool_share
    d1s = np.abs(Ls - np.roll(Ls, FPS, 0)).mean()
    d3s = np.abs(Ls - np.roll(Ls, 3 * FPS, 0)).mean()
    hotsel = amb.hot[idx]
    peak = float((Ls[:, hotsel].max(0) - amb.Lstill[idx][hotsel]).max())
    r = {'band_0.5_3Hz_screen_pct': round(100 * frac, 3), 'area_250ms_pct': round(100 * area, 3), 'pool_mean_abs_dL_1s': round(float(d1s), 2),
         'pool_mean_abs_dL_3s': round(float(d3s), 2), 'hot_peak_float': round(peak, 3)}
    (BUILD / 'probe.json').write_text(json.dumps(r, indent=1), encoding='utf8')
    log('- probe (pool subset, float): %s' % json.dumps(r))
    print(r)


CHUNK = 60


def stage_frames(view):
    globals2()
    amb = Ambient2(view)
    cast = M1.Cast(view)
    pel = Pellets(view, cast)
    page = None
    if view == 'phone':
        gp = json.loads((LIGHT / 'build' / 'geometry-phone.json').read_text(encoding='utf8'))
        page = np.asarray(Image.open(LIGHT / 'build' / 'page-phone-noactors.png').convert('RGB')).copy()
        rect = gp['capture']['rect']; dpr = gp['capture']['dpr']
        ox, oy = int(round(rect[0] * dpr)), int(round(rect[1] * dpr))
    for mode in ('full', 'reduced'):
        (FRAMES / ('%s-%s' % (view, mode))).mkdir(parents=True, exist_ok=True)
    for c0 in range(0, NF, CHUNK):
        marker = BUILD / ('chunk-%s-%04d.json' % (view, c0))
        if marker.exists():
            continue
        t0 = time.time()
        for k in range(c0, min(NF, c0 + CHUNK)):
            stop_check('frames-r2/%s/k=%d' % (view, k))
            ov = cast.overlay(k)
            for mode in ('full', 'reduced'):
                board = pel.apply(amb.frame(k * 1000.0 / FPS, reduced=(mode == 'reduced')), k)
                img = M1.composite(board, ov)
                if page is not None:
                    full = page.copy(); full[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img; img = full
                Image.fromarray(img).save(FRAMES / ('%s-%s' % (view, mode)) / ('f%04d.png' % k), compress_level=1)
        marker.write_text(json.dumps({'view': view, 'k0': c0, 's': round(time.time() - t0, 1)}), encoding='utf8')
        print(view, 'chunk', c0, round(time.time() - t0, 1), flush=True)
    log('- frames-r2 %s: %d x 2 (full + reduced)' % (view, NF))


ENC = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '1', '-g', '720', '-keyint_min', '720', '-sc_threshold', '0', '-bf', '2',
       '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv', '-colorspace', 'bt709', '-color_primaries', 'bt709',
       '-color_trc', 'bt709', '-color_range', 'tv', '-profile:v', 'high', '-movflags', '+faststart']


def stage_encode():
    for view in ('desktop', 'phone'):
        for mode in ('full', 'reduced'):
            stop_check('encode-r2/%s/%s' % (view, mode))
            out = VIDEO / ('%s-%s.mp4' % (view, mode))
            if out.exists():
                continue
            if len(list((FRAMES / ('%s-%s' % (view, mode))).glob('f*.png'))) != NF:
                print('skip (frames incomplete)', view, mode); continue
            M1.ffmpeg(['-framerate', str(FPS), '-i', str(FRAMES / ('%s-%s' % (view, mode)) / 'f%04d.png')] + ENC + [str(out)])
            print('encoded', out.name, os.path.getsize(out))
    log('- encode-r2: %s' % ' '.join(ENC))


def decode_frames(path, W, H, frames=None):
    """ffmpeg -> RGB uint8 frames, decoded with the BT.709 limited-range matrix explicitly (what a tagged player does)."""
    cmd = ['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(path), '-vf', 'scale=in_color_matrix=bt709:in_range=tv:out_range=pc,format=rgb24',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    try:
        k = 0
        while True:
            buf = p.stdout.read(W * H * 3)
            if len(buf) < W * H * 3:
                break
            if frames is None or k in frames:
                yield k, np.frombuffer(buf, np.uint8).reshape(H, W, 3)
            k += 1
    finally:
        p.stdout.close()
        if p.poll() is None:
            p.kill()
        p.wait()


INSPECT = {'pool': (1180, 400, 1320, 500), 'pass': (1160, 250, 1310, 380)}


def stage_inspect():
    """3x crops (pool, character pass) from the r2 desktop PNGs + the 1:1 side-by-side r1 | r2 of the same pool (decoded r1 video)."""
    for name, box in INSPECT.items():
        out = VIDEO / ('inspect-%s-3x.mp4' % name)
        if out.exists():
            continue
        tmp = FRAMES / ('inspect-%s' % name); tmp.mkdir(exist_ok=True)
        for k in range(NF):
            stop_check('inspect-r2/%s/%d' % (name, k))
            p = tmp / ('f%04d.png' % k)
            if not p.exists():
                im = Image.open(FRAMES / 'desktop-full' / ('f%04d.png' % k)).crop(box)
                im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(p, compress_level=1)
        M1.ffmpeg(['-framerate', str(FPS), '-i', str(tmp / 'f%04d.png')] + ENC + [str(out)])
    out = VIDEO / 'pool-r1-vs-r2-1x.mp4'
    if not out.exists():
        box = (1100, 380, 1340, 540)
        tmp = FRAMES / 'sbs'; tmp.mkdir(exist_ok=True)
        for k, fr in decode_frames(WORK / 'video' / 'desktop-full.mp4', 1568, 846):   # streamed: r1 as the user saw it (decoded)
            stop_check('sbs/%d' % k)
            a = Image.fromarray(fr).crop(box)
            b = Image.open(FRAMES / 'desktop-full' / ('f%04d.png' % k)).crop(box)
            s = Image.new('RGB', (a.width * 2 + 6, a.height), (14, 11, 18)); s.paste(a, (0, 0)); s.paste(b, (a.width + 6, 0))
            s.save(tmp / ('f%04d.png' % k), compress_level=1)
        M1.ffmpeg(['-framerate', str(FPS), '-i', str(tmp / 'f%04d.png')] + ENC + [str(out)])
    log('- inspect-r2: 3x pool + pass clips, and pool-r1-vs-r2-1x.mp4 (left r1 as the user saw it = decoded r1 MP4, right r2 PNG source)')


if __name__ == '__main__':
    for d in (BUILD, FRAMES, VIDEO, IMGD):
        d.mkdir(exist_ok=True)
    args = list(sys.argv[1:])
    view = None
    if '--view' in args:
        i = args.index('--view'); view = args[i + 1]; del args[i:i + 2]
    try:
        for s in args:
            stop_check(s)
            if s == 'setup':
                stage_setup()
            elif s == 'probe':
                stage_probe()
            elif s == 'frames':
                for v in ([view] if view else ['desktop', 'phone']):
                    stage_frames(v)
            elif s == 'encode':
                stage_encode()
            elif s == 'inspect':
                globals2(); stage_inspect()
            elif s in ('gates', 'decodecheck', 'html'):
                name = {'gates': 'gates_r2.py', 'decodecheck': 'decodecheck_r2.py', 'html': 'make_html_r2.py'}[s]
                spec = importlib.util.spec_from_file_location(s, WORK / 'tools' / name)
                mod = importlib.util.module_from_spec(spec); sys.modules['bmp2'] = sys.modules[__name__]; spec.loader.exec_module(mod); mod.main()
    except Stop as e:
        print('STOPPED:', e); sys.exit(3)

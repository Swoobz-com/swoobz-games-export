"""build-motion-preview.py -- living-environment motion preview in light C r3 + obsidian warden (codotty, 2026-09-29).

    python output/env-motion-20260929/build-motion-preview.py [stage ...] [--view desktop|phone]
    stages: setup  frames  encode  inspect  gates  html

EVERY LAYER IS A PURE FUNCTION OF clockMs (loop 12 000 ms, 60 fps, frame k <-> clockMs = k * 1000 / 60):
  ambient(view, clockMs)   the C r3 still, with motion ONLY on pool pixels (the r3 painted-lava mask):
      - broad surface: two travelling sine terms per pool (world units = desktop board px), periods from {4, 6, 12} s (integer cycles per
        12 s loop => seamless and a per-pixel time mean equal to the still), phases spread evenly per period group (golden-ratio order), golden-angle directions, wavelengths 36 / 24 px, amplitude 2.5 L*
        on broad lava, 0.875 L* on the hotspot set, 0 at the pool rim (fade 1-4 px);
      - mid-tone vein flow: the still's own Lab is re-sampled at a slowly moving displacement (<= 1.2 desktop px, period = the pool's
        primary period), faded to 0 at the pool rim;
      - HOTSPOT RULE: inside the hotspot set (still L* >= the 90th percentile of the pool core) L* is clamped to still + 0.6 (8-bit
        rounding keeps the delivered peak <= still + 1); the vein flow is faded to 0 on and just below the hotspots (they never move).
  sparkAt(site, clockMs)   authored one-shots on 16 fixed sites (>= 1 tile from any lane, >= 5 px from the hotspot set): 8 events per loop,
      event i at 1500 i + 300 frac(i phi) ms, 380 ms each, site = floor(frac(0.31 + i phi) * 16); kind spark (additive warm dot rising 3 px)
      or bubble (a small dark ring, then a tiny additive pop). Additive alpha <= 0.35, diameter <= 6 desktop px.
  cast(view, frame)        thief + cyan through the r4 sheets, driven by the r4 ENGINE EMULATOR (output/cast-s49-sheets-r4/tools/s49_sim.py,
      imported read-only): walk / turn / start / stop / idle / idle-break as the engine would play them; the C cast pass (r3); s41 shadows.
      Static: violet, pink, white (S38 walk sheets, standing), the obsidian warden on a dark lane (52,12) and next to lava (28,23) with the
      PROPOSED thin-rim bounce (r3). Pellets stay exactly as in the still (no levitation, not eaten) - stated on the page.
  reduced motion           ambient = the C r3 still (static mean), no sparks, byte-identical at every clock; the cast frames are identical to full.
Writes only inside output/env-motion-20260929/.
"""
import sys, os, json, math, time, hashlib, importlib.util, subprocess, shutil
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

WORK = Path(__file__).resolve().parent
GAME = WORK.parents[1]
LIGHT = GAME / 'output' / 'env-light-20260928'
BUILD, FRAMES, VIDEO, IMGD = WORK / 'build', WORK / 'frames', WORK / 'video', WORK / 'img'
LOG = WORK / 'BUILD-LOG.md'
STOPS = [GAME / 'output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt', WORK / 'STOP']
FPS, LOOP_MS = 60, 12000
NF = FPS * LOOP_MS // 1000
PHI = (math.sqrt(5) - 1) / 2
ZOOM_PHONE = 3.2157            # phone px = 3.2157 * desktop px + (-2758.6074, 0): exact similarity fit on all 1653 cell centres
OFF_PHONE = (-2758.6074, 0.0)

sys.argv_saved = list(sys.argv)
_argv = sys.argv; sys.argv = ['x']
_s = importlib.util.spec_from_file_location('r3', LIGHT / 'build-light-compare-r3.py')
R3 = importlib.util.module_from_spec(_s); _s.loader.exec_module(R3)
sys.argv = _argv
R, R2 = R3.R, R3.R2
sys.path.insert(0, str(GAME / 'output' / 'cast-s49-sheets-r4' / 'tools'))
sys.dont_write_bytecode = True
import s49_sim as SIM          # the r4 engine emulator (read-only import)
lab_of, lch, from_lch, smoothstep = R.lab_of, R.lch, R.from_lch, R.smoothstep
rgb_safe = R3.rgb_safe


def log(msg):
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


class Stop(Exception):
    pass


def stop_check(where):
    hit = [str(p) for p in STOPS if p.exists()]
    if hit:
        log('\n### STOP at %s (%s)\n- flag: %s\n- resume: rerun the same command; finished chunks/stages are skipped.\n'
            % (where, time.strftime('%Y-%m-%d %H:%M:%S'), hit[0]))
        raise Stop(hit[0])


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


def to_world(view, x, y):
    if view == 'desktop':
        return x, y
    return (x - OFF_PHONE[0]) / ZOOM_PHONE, (y - OFF_PHONE[1]) / ZOOM_PHONE


def to_view(view, xw, yw):
    if view == 'desktop':
        return xw, yw
    return xw * ZOOM_PHONE + OFF_PHONE[0], yw * ZOOM_PHONE + OFF_PHONE[1]


def vzoom(view):
    return 1.0 if view == 'desktop' else ZOOM_PHONE


# =============================================================================== AMBIENT
AMB = {'A_broad': 2.5, 'hot_amp_frac': 0.35, 'lam1': 36.0, 'lam2': 24.0, 'lamw': 50.0, 'D': 0.8, 'hot_clamp': 0.6,
       'P1_choices': [4.0, 6.0, 12.0], 'P2_choices': [4.0, 6.0, 12.0], 'edge_px': (1.0, 4.0)}


class Ambient:
    """per-view precomputation; eval(clock_ms, idx=None, params=None) -> Lab at the pool pixels (or a subset)."""
    def __init__(self, view):
        self.view = view
        self.still = np.asarray(Image.open(LIGHT / 'img-r3' / ('board-%s-C.png' % view)).convert('RGB')).astype(np.float32) / 255
        self.still_u8 = (self.still * 255 + 0.5).astype(np.uint8)
        self.H, self.W = self.still.shape[:2]
        M = dict(np.load(LIGHT / 'build-r3' / ('masks-%s.npz' % view)))
        self.M = M
        pool = M['pool']
        self.pool = pool
        lab = lab_of(self.still)
        self.lab = lab
        z = vzoom(view)
        din = ndimage.distance_transform_edt(pool)
        ys, xs = np.nonzero(pool)
        self.ys, self.xs = ys, xs
        L = lab[..., 0][pool]
        # hotspot set: still L* >= the 90th percentile of the DESKTOP pool core (one number for both views)
        self.Q = HOTQ
        self.hot = L >= self.Q
        self.w_mid = 1 - smoothstep(self.Q - 8.0, self.Q, L)
        self.edge = smoothstep(AMB['edge_px'][0] * z, AMB['edge_px'][1] * z, din[pool])
        # the vein flow never moves the hotspots (their pixels and a ~10 L* band below them keep the still): no hotspot on/off
        self.w_warp = self.edge * (1 - smoothstep(self.Q - 12.0, self.Q - 3.0, L))
        xw, yw = to_world(view, xs.astype(np.float64), ys.astype(np.float64))
        self.xw, self.yw = xw, yw
        lbl = POOL_LABEL
        xi = np.clip(np.round(xw).astype(int), 0, lbl.shape[1] - 1); yi = np.clip(np.round(yw).astype(int), 0, lbl.shape[0] - 1)
        pid = lbl[yi, xi]
        if (pid == 0).any():                       # a phone pool pixel that rounds onto stone in the desktop label: nearest label
            _, (iy, ix) = ndimage.distance_transform_edt(lbl == 0, return_indices=True)
            pid = lbl[iy[yi, xi], ix[yi, xi]]
        self.pid = pid
        self.Lstill = L
        self.ab_still = lab[pool][:, 1:]

    def params_for(self, pid, P=None):
        P = P or POOLS
        return P[pid]

    def eval(self, clock_ms, idx=None, params=None, pools=None):
        A = dict(AMB, **(params or {}))
        pools = pools or POOLS
        t = (clock_ms % LOOP_MS) / 1000.0
        sel = slice(None) if idx is None else idx
        xw, yw, pid = self.xw[sel], self.yw[sel], self.pid[sel]
        P1 = POOLARR['P1'][pid] if pools is POOLS else np.array([pools[p]['P1'] for p in pid])
        P2 = POOLARR['P2'][pid] if pools is POOLS else np.array([pools[p]['P2'] for p in pid])
        ph1 = POOLARR['ph1'][pid] if pools is POOLS else np.array([pools[p]['ph1'] for p in pid])
        ph2 = POOLARR['ph2'][pid] if pools is POOLS else np.array([pools[p]['ph2'] for p in pid])
        th = POOLARR['th'][pid] if pools is POOLS else np.array([pools[p]['th'] for p in pid])
        sp = A.get('speed_mul', 1.0)
        u1 = xw * np.cos(th) + yw * np.sin(th)
        u2 = xw * np.cos(th + 2.4) + yw * np.sin(th + 2.4)
        wave = 0.6 * np.sin(2 * np.pi * (u1 / A['lam1'] - sp * t / P1) + ph1) + 0.4 * np.sin(2 * np.pi * (u2 / A['lam2'] - sp * t / P2) + ph2)
        amp = A['A_broad'] * (self.w_mid[sel] + (1 - self.w_mid[sel]) * A['hot_amp_frac']) * self.edge[sel]
        dL = amp * wave
        # vein flow: re-sample the still at a slowly moving displacement (view px)
        u3 = xw * np.cos(th + 1.1) + yw * np.sin(th + 1.1)
        u4 = xw * np.cos(th + 3.3) + yw * np.sin(th + 3.3)
        D = A['D'] * vzoom(self.view) * self.w_warp[sel]
        dx = D * np.sin(2 * np.pi * (u3 / A['lamw'] - sp * t / P1) + ph2)
        dy = D * np.cos(2 * np.pi * (u4 / A['lamw'] - sp * t / P1) + ph1)
        coords = np.stack([self.ys[sel] + dy, self.xs[sel] + dx])
        Lw = ndimage.map_coordinates(self.lab[..., 0], coords, order=1, mode='nearest')
        aw = ndimage.map_coordinates(self.lab[..., 1], coords, order=1, mode='nearest')
        bw = ndimage.map_coordinates(self.lab[..., 2], coords, order=1, mode='nearest')
        Ln = Lw + dL
        hot = self.hot[sel]
        Ln = np.where(hot, np.minimum(Ln, self.Lstill[sel] + A['hot_clamp']), Ln)
        if A.get('hot_add'):
            Ln = np.where(hot, Ln + A['hot_add'], Ln)
        if A.get('flicker'):                                           # must-fail control: a 2 Hz flicker on a region
            f = A['flicker']
            inreg = (xw >= f['x0']) & (xw < f['x1']) & (yw >= f['y0']) & (yw < f['y1'])
            Ln = Ln + np.where(inreg, f['amp'] * np.sin(2 * np.pi * f['hz'] * t), 0)
        return np.stack([Ln, aw, bw], -1)

    def frame(self, clock_ms, reduced=False, params=None, pools=None, sparks=True):
        """-> uint8 RGB board frame (ambient only)."""
        if reduced:
            return self.still_u8
        lab = self.eval(clock_ms, params=params, pools=pools)
        out = self.still.copy()
        out[self.ys, self.xs] = rgb_safe(lab[None])[0]
        if sparks:
            out = draw_sparks(out, self.view, clock_ms)
        return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


# =============================================================================== SPARKS
SPK = {'n_events': 8, 'every_ms': 1500.0, 'jitter_ms': 300.0, 'dur_ms': 380.0, 'alpha': 0.35, 'sigma': 1.0, 'rise': 3.0,
       'rgb': (255, 176, 92)}


def spark_events(sites, sp=None):
    sp = sp or SPK
    ev = []
    for i in range(sp['n_events']):
        t0 = i * sp['every_ms'] + sp['jitter_ms'] * ((i * PHI) % 1.0)
        site = int(((0.31 + i * PHI) % 1.0) * len(sites))
        kind = 'bubble' if ((i * PHI * 2.0 + 0.17) % 1.0) > 0.55 else 'spark'
        ev.append({'i': i, 't0': t0, 'site': site, 'kind': kind})
    return ev


def sparkAt(site, clock_ms, events=None, sp=None):
    """pure: -> (phase 0..1, kind) of the event on `site` alive at clockMs, or None."""
    sp = sp or SPK
    t = clock_ms % LOOP_MS
    for e in (events or EVENTS):
        if e['site'] != site:
            continue
        for tt in (t, t + LOOP_MS):
            u = (tt - e['t0']) / sp['dur_ms']
            if 0 <= u < 1:
                return u, e['kind']
    return None


def draw_sparks(out, view, clock_ms, sites=None, events=None, sp=None):
    sp = sp or SPK
    sites = SITES if sites is None else sites
    z = vzoom(view)
    col = np.array(sp['rgb'], np.float32) / 255
    for si, (xw, yw) in enumerate(sites):
        st = sparkAt(si, clock_ms, events, sp)
        if st is None:
            continue
        u, kind = st
        x, y = to_view(view, xw, yw)
        r = int(math.ceil(4 * sp['sigma'] * z)) + int(math.ceil(sp['rise'] * z)) + 2
        x0, x1, y0, y1 = int(x) - r, int(x) + r + 1, int(y) - r, int(y) + r + 1
        if x1 <= 0 or y1 <= 0 or x0 >= out.shape[1] or y0 >= out.shape[0]:
            continue
        x0c, y0c = max(0, x0), max(0, y0)
        yy, xx = np.mgrid[y0c:min(out.shape[0], y1), x0c:min(out.shape[1], x1)].astype(np.float32)
        if kind == 'spark':
            a = sp['alpha'] * (u / 0.3 if u < 0.3 else (1 - u) / 0.7)
            cy = y - sp['rise'] * z * u
            g = np.exp(-(((xx - x) ** 2 + (yy - cy) ** 2) / (2 * (sp['sigma'] * z) ** 2)))
            out[y0c:y0c + yy.shape[0], x0c:x0c + yy.shape[1]] += (a * g)[..., None] * col
        else:
            if u < 0.65:                                             # the bubble: a dark ring growing 0.8 -> 2.4 px
                rr = (0.8 + 1.6 * u / 0.65) * z
                d = np.hypot(xx - x, yy - y)
                ring = np.exp(-((d - rr) ** 2) / (2 * (0.45 * z) ** 2)) * 0.22 * math.sin(math.pi * u / 0.65)
                out[y0c:y0c + yy.shape[0], x0c:x0c + yy.shape[1]] *= (1 - ring)[..., None]
            else:                                                    # the pop
                v = (u - 0.65) / 0.35
                a = 0.8 * sp['alpha'] * math.sin(math.pi * v)
                g = np.exp(-(((xx - x) ** 2 + (yy - y + 1.0 * z) ** 2) / (2 * (0.8 * sp['sigma'] * z) ** 2)))
                out[y0c:y0c + yy.shape[0], x0c:x0c + yy.shape[1]] += (a * g)[..., None] * col
    return out


# =============================================================================== CAST
THIEF_ROUTE = [(42, 6), (47, 6), (47, 9), (49, 9), (49, 14), (55, 14), (55, 1), (42, 1), (42, 6)]
CYAN_ROUTE = [(36, 6), (42, 6), (42, 1), (30, 1), (30, 6), (36, 6)]
CYAN_K_MOVE = 24                         # cyan departs 0.4 s into the loop (it passes the crossing after the thief has left it)


def expand(route):
    cells = [route[0]]
    for a, b in zip(route[:-1], route[1:]):
        dc, dr = np.sign(b[0] - a[0]), np.sign(b[1] - a[1])
        c = a
        while c != b:
            c = (c[0] + int(dc), c[1] + int(dr)); cells.append(c)
    return cells


def sheet_cell(fig, rec, view_name, n, flip):
    key = (fig, rec, view_name, n, flip)
    if key in _CELLS:
        return _CELLS[key]
    J = SHEETS['figures'][fig]['clips'][rec][view_name]
    img = _SHEETIMG.get(J['file'])
    if img is None:
        img = _SHEETIMG[J['file']] = np.asarray(Image.open(GAME / 'output/cast-s49-sheets-r4' / J['file']).convert('RGBA')).astype(np.float32) / 255
    cw, ch = J['cell']
    if isinstance(n, str):
        grid = J['s49']['grid']
        if n not in grid:
            nn, wf = map(int, n.split(','))
            cands = [k for k in grid if int(k.split(',')[0]) == nn] or list(grid)
            n = min(cands, key=lambda k: abs(int(k.split(',')[1]) - wf))
        idx = grid[n]
    else:
        idx = int(n) % J['frames']
    c = img[0:ch, idx * cw:(idx + 1) * cw].copy()
    if flip:
        c = c[:, ::-1]
    _CELLS[key] = (c, J)
    return _CELLS[key]


_CELLS, _SHEETIMG = {}, {}


def thief_timeline():
    cells = expand(THIEF_ROUTE)
    CELL = {c: (float(c[0]), float(c[1])) for c in cells}            # positions in grid units; mapped per view later
    path = SIM.Path(CELL, cells)
    frames = SIM.run_thief(path, NF, face='D', k_in=0, breaks='schedule')
    out = []
    for f in frames:
        rec, skin, flip, n = SIM.pick_thief_v5(f['sn'])
        out.append({'k': f['k'], 'grid': f['pos'], 'rec': rec, 'view': skin, 'flip': flip, 'n': n, 'ev': f['ev'], 'mode': f['sn']['mode']})
    return out, len(cells) - 1


def cyan_timeline():
    cells = expand(CYAN_ROUTE)
    CELL = {c: (float(c[0]), float(c[1])) for c in cells}
    path = SIM.Path(CELL, cells)
    frames = SIM.run_cyan(path, NF + 200, k_move=CYAN_K_MOVE, spook_rule=False)
    # the emulator has no stop record for cyan: after the path end, move_out (6 cells @ 30 fps, travel view), then idle front with the
    # clock reset and the one blink (cells 8-12 of the first idle cycle after a stop), per the sheets.json drive strings
    k_end = next(f['k'] for f in frames if f['sn']['mode'] == 'idle' and f['k'] > CYAN_K_MOVE)
    last_dir = frames[k_end - 1]['sn']['dir']
    tl = []
    for k in range(NF + 200):
        f = frames[k]
        if CYAN_K_MOVE <= k < k_end:
            rec, skin, flip, n = SIM.pick_cyan_v5(f['sn'])
            tl.append({'rec': rec, 'view': skin, 'flip': flip, 'n': n, 'grid': f['pos'], 'mode': 'move'})
        elif k >= k_end:
            j = k - k_end
            nout = int(math.floor(j * 30 / 60))
            if nout < 6:
                skin, flip = SIM.cyan_view(last_dir)
                tl.append({'rec': 'move_out', 'view': skin, 'flip': flip, 'n': nout, 'grid': f['pos'], 'mode': 'stop'})
            else:
                ni = int(math.floor((j - 12) * 30 / 60))
                if ni < 51 and 8 <= ni <= 12:
                    tl.append({'rec': 'blink', 'view': 'front', 'flip': False, 'n': ni - 8, 'grid': f['pos'], 'mode': 'idle'})
                else:
                    tl.append({'rec': 'idle', 'view': 'front', 'flip': False, 'n': ni % 51, 'grid': f['pos'], 'mode': 'idle'})
        else:
            tl.append(None)
    # frames before the departure continue the END idle (seamless loop): frame k < k_move == frame NF + k of the continued timeline
    for k in range(CYAN_K_MOVE):
        j = NF + k - k_end
        ni = int(math.floor((j - 12) * 30 / 60))
        rec = 'blink' if (ni < 51 and 8 <= ni <= 12) else 'idle'
        tl[k] = {'rec': rec, 'view': 'front', 'flip': False, 'n': (ni - 8) if rec == 'blink' else ni % 51, 'grid': frames[0]['pos'], 'mode': 'idle'}
    return tl[:NF], len(cells) - 1, k_end


def grid_to_view(G, gx, gy):
    """fractional grid position -> view px + cell px, interpolated on the engine's own cell centres/sizes."""
    c0, r0 = int(math.floor(gx)), int(math.floor(gy))
    fx, fy = gx - c0, gy - r0
    def at(c, r):
        k = G[(min(max(c, 0), 56), min(max(r, 0), 28))]
        return np.array([k['x'], k['y'], min(k['sw'], k['sh'])])
    v = (at(c0, r0) * (1 - fx) * (1 - fy) + at(c0 + 1, r0) * fx * (1 - fy) + at(c0, r0 + 1) * (1 - fx) * fy + at(c0 + 1, r0 + 1) * fx * fy)
    return float(v[0]), float(v[1]), float(v[2])


class Cast:
    def __init__(self, view):
        self.view = view
        g = json.loads((LIGHT / 'build' / ('geometry-%s.json' % view)).read_text(encoding='utf8'))
        self.G = {(k['c'], k['r']): k for k in g['cells']}
        amb_still = np.asarray(Image.open(LIGHT / 'img-r3' / ('board-%s-C.png' % view)).convert('RGB'))
        self.H, self.W = amb_still.shape[:2]
        self.k = float(np.median([min(k['sw'], k['sh']) for k in g['cells'] if k['walk']])) / 18.9
        z = np.load(LIGHT / 'build-r3' / ('figures-%s.npz' % view))
        static_ids = ['violet', 'pink', 'white', 'warden_obsidian', 'wardenlava_obsidian']
        self.static = []
        a_union = np.zeros((self.H, self.W), np.float32)
        sh = np.zeros((self.H, self.W), np.float32)
        for i in static_ids:
            rgb = z[i + '__rgb'].astype(np.float32); a = z[i + '__a'].astype(np.float32); s = z[i + '__sh'].astype(np.float32)
            rgb, _ = R2.cast_pass(rgb, a, 'C')
            ys, xs = np.nonzero(a > 0.002)
            if ys.size == 0:                       # off this view (the phone camera does not see every spot)
                continue
            bb = (ys.min(), ys.max() + 1, xs.min(), xs.max() + 1)
            self.static.append((i, rgb[bb[0]:bb[1], bb[2]:bb[3]].copy(), a[bb[0]:bb[1], bb[2]:bb[3]].copy(), bb))
            a_union = np.maximum(a_union, a)
            sh = 1 - (1 - sh) * (1 - s)
        self.static_union = a_union
        self.static_shadow = sh
        self.static_ring = R.separation(a_union, 'C', self.k)
        self.thief, _ = thief_timeline()
        self.cyan, _, _ = cyan_timeline()

    def sprite(self, fig, st):
        gx, gy = st['grid']
        x, y, s = grid_to_view(self.G, gx, gy)
        c, J = sheet_cell(fig, st['rec'], st['view'], st['n'], st['flip'])
        kk = s / 27.5
        rw, rh = round(J['cell_board'][0] * kk), round(J['cell_board'][1] * kk)
        rx, ry = rw / J['cell_board'][0], rh / J['cell_board'][1]
        rootx = J['root_board'][0] if not st['flip'] else J['cell_board'][0] - J['root_board'][0]
        dx, dy = int(round(x - rootx * rx)), int(round(y - J['root_board'][1] * ry))
        t = R.premul_resize(c, (max(1, rw), max(1, rh)))
        rgb, _ = R2.cast_pass(t[..., :3], t[..., 3], 'C')
        return rgb, t[..., 3], (dx, dy), (x, y, s)

    def overlay(self, k):
        """-> (shadow multiplier HxW, ring HxW, list of (rgb, a, (x0,y0))) for frame k. Draw order = the engine's: ghosts (cyan, violet,
        pink, white), player, hunters."""
        shadow = self.static_shadow.copy()
        ring = self.static_ring.copy()
        movers = []
        for fig, tl in (('cyan', self.cyan), ('thief', self.thief)):
            st = tl[k]
            rgb, a, (dx, dy), (x, y, s) = self.sprite(fig, st)
            E = R.ENG
            el = R.ellipse_alpha(self.W, self.H, x, y + E['PLAYER_SHADOW_RY_CELLS'] * s, E['PLAYER_SHADOW_RX_CELLS'] * s, E['PLAYER_SHADOW_RY_CELLS'] * s, E['SHADOW_ALPHA'])
            shadow = 1 - (1 - shadow) * (1 - el)
            movers.append((fig, rgb, a, (dx, dy)))
        # the separation contour round the movers, in windows, from the union with the static figures
        for fig, rgb, a, (dx, dy) in movers:
            pad = int(8 * self.k) + 2
            h, w = a.shape
            y0, y1, x0, x1 = max(0, dy - pad), min(self.H, dy + h + pad), max(0, dx - pad), min(self.W, dx + w + pad)
            if y1 <= y0 or x1 <= x0:
                continue
            un = self.static_union[y0:y1, x0:x1].copy()
            for f2, r2_, a2, (dx2, dy2) in movers:
                ya, xa = max(y0, dy2), max(x0, dx2)
                yb, xb = min(y1, dy2 + a2.shape[0]), min(x1, dx2 + a2.shape[1])
                if yb > ya and xb > xa:
                    un[ya - y0:yb - y0, xa - x0:xb - x0] = np.maximum(un[ya - y0:yb - y0, xa - x0:xb - x0], a2[ya - dy2:yb - dy2, xa - dx2:xb - dx2])
            rr = R.separation(un, 'C', self.k)
            ring[y0:y1, x0:x1] = np.maximum(ring[y0:y1, x0:x1] * (un <= 0.5), rr)
        order = [('cyan', 'm'), ('violet', 's'), ('pink', 's'), ('white', 's'), ('thief', 'm'), ('warden_obsidian', 's'), ('wardenlava_obsidian', 's')]
        layers = []
        for name, kind in order:
            if kind == 'm':
                m = next(x for x in movers if x[0] == name)
                layers.append((m[1], m[2], m[3]))
            else:
                s_ = next((x for x in self.static if x[0] == name), None)
                if s_ is not None:
                    layers.append((s_[1], s_[2], (s_[3][2], s_[3][0])))
        return shadow, ring, layers


def composite(board_u8, ov):
    shadow, ring, layers = ov
    out = board_u8.astype(np.float32) / 255
    out *= (1 - shadow)[..., None]
    out = out * (1 - ring[..., None]) + np.array([0.05, 0.03, 0.06], np.float32)[None, None, :] * ring[..., None]
    H, W = out.shape[:2]
    for rgb, a, (dx, dy) in layers:
        h, w = a.shape
        ya, xa, yb, xb = max(0, dy), max(0, dx), min(H, dy + h), min(W, dx + w)
        if yb <= ya or xb <= xa:
            continue
        al = a[ya - dy:yb - dy, xa - dx:xb - dx, None]
        out[ya:yb, xa:xb] = out[ya:yb, xa:xb] * (1 - al) + rgb[ya - dy:yb - dy, xa - dx:xb - dx] * al
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)


# =============================================================================== globals built at setup
def build_globals():
    global HOTQ, POOL_LABEL, POOLS, POOLARR, SITES, EVENTS, SHEETS
    SHEETS = json.loads((GAME / 'output/cast-s49-sheets-r4/sheets.json').read_text(encoding='utf8'))
    Md = dict(np.load(LIGHT / 'build-r3' / 'masks-desktop.npz'))
    still = np.asarray(Image.open(LIGHT / 'img-r3' / 'board-desktop-C.png').convert('RGB')).astype(np.float32) / 255
    L = lab_of(still)[..., 0]
    HOTQ = float(np.quantile(L[Md['core']], 0.90))
    POOL_LABEL, n = ndimage.label(Md['pool'], np.ones((3, 3)))
    POOLS = {0: {'P1': 6.0, 'P2': 4.0, 'ph1': 0.0, 'ph2': 0.0, 'th': 0.0}}
    combos = [(6.0, 4.0), (12.0, 4.0), (6.0, 12.0), (12.0, 6.0), (4.0, 12.0), (4.0, 6.0)]
    for j in range(1, n + 1):
        f = (j * PHI) % 1.0
        P1, P2 = combos[int(f * len(combos)) % len(combos)]
        POOLS[j] = {'P1': P1, 'P2': P2, 'th': 2 * math.pi * ((j * 0.381966) % 1.0)}
    # phases: within every group of pools that share a period, spread EVENLY (360 / n) in golden-ratio order, so no two pools
    # on the same period are closer than 360 / n degrees (no shared phase, no board-wide pulse)
    for key, per, off in (('ph1', 'P1', 0.0), ('ph2', 'P2', 0.37)):
        for P in sorted({POOLS[j][per] for j in range(1, n + 1)}):
            grp = [j for j in range(1, n + 1) if POOLS[j][per] == P]
            order = sorted(range(len(grp)), key=lambda i: ((i + 1) * PHI) % 1.0)
            for rank, i in enumerate(order):
                POOLS[grp[i]][key] = 2 * math.pi * ((rank / len(grp) + off) % 1.0)
    POOLARR = {key: np.array([POOLS[j][key] for j in range(n + 1)]) for key in ('P1', 'P2', 'ph1', 'ph2', 'th')}
    # spark sites (desktop = world px): pool core, >= 1 tile from any lane square, >= 5 px from the hotspot set, >= 6 px from the pool rim
    hot = Md['pool'] & (L >= HOTQ)
    cand = Md['core'] & (ndimage.distance_transform_edt(~Md['route']) >= 18.9) & (ndimage.distance_transform_edt(~hot) >= 5) \
        & (ndimage.distance_transform_edt(Md['pool']) >= 6)
    ys, xs = np.nonzero(cand)
    pts = np.stack([xs, ys], 1).astype(np.float64)
    sites = [pts[np.argmin(pts[:, 0] + pts[:, 1])]]
    dmin = np.hypot(*(pts - sites[0]).T)
    while len(sites) < 16:
        i = int(np.argmax(dmin)); sites.append(pts[i]); dmin = np.minimum(dmin, np.hypot(*(pts - pts[i]).T))
    SITES = [(float(x), float(y)) for x, y in sites]
    EVENTS = spark_events(SITES)
    return n


HOTQ = POOL_LABEL = POOLS = POOLARR = SITES = EVENTS = SHEETS = None


# =============================================================================== stages
def stage_setup():
    n = build_globals()
    th, th_len = thief_timeline()
    cy, cy_len, cy_end = cyan_timeline()
    evs = [dict(e) for e in EVENTS]
    info = {'loop_ms': LOOP_MS, 'fps': FPS, 'frames': NF, 'hotspot_L_threshold': round(HOTQ, 2), 'pools': n,
            'pool_params': {str(j): POOLS[j] for j in list(POOLS)[1:]}, 'ambient': AMB, 'sparks': dict(SPK, sites=SITES, events=evs),
            'thief_route': THIEF_ROUTE, 'thief_route_cells': th_len, 'thief_speed_cells_per_s': SIM.T_SPEED,
            'thief_events': [(f['k'], f['ev']) for f in th if f['ev']], 'thief_clips': sorted({f['rec'] for f in th}),
            'cyan_route': CYAN_ROUTE, 'cyan_route_cells': cy_len, 'cyan_speed_cells_per_s': SIM.C_SPEED, 'cyan_k_move': CYAN_K_MOVE,
            'cyan_k_stop': cy_end, 'cyan_clips': sorted({f['rec'] for f in cy}),
            'emulator': 'output/cast-s49-sheets-r4/tools/s49_sim.py md5 ' + md5(GAME / 'output/cast-s49-sheets-r4/tools/s49_sim.py')}
    (BUILD / 'setup.json').write_text(json.dumps(info, indent=1, default=float), encoding='utf8')
    log('### stage setup — DONE: %d pools, hotspot threshold L* %.1f, %d spark sites / %d events per loop; thief route %d cells, cyan %d cells.\n'
        % (n, HOTQ, len(SITES), len(EVENTS), th_len, cy_len))
    print('setup ok', n, HOTQ, th_len, cy_len, cy_end, sorted({f['rec'] for f in th}), sorted({f['rec'] for f in cy}))


CHUNK = 60


def stage_frames(view):
    build_globals()
    amb = Ambient(view)
    cast = Cast(view)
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
        t_start = time.time()
        for k in range(c0, min(NF, c0 + CHUNK)):
            stop_check('frames/%s/k=%d' % (view, k))
            clock = k * 1000.0 / FPS
            ov = cast.overlay(k)
            for mode in ('full', 'reduced'):
                board = amb.frame(clock, reduced=(mode == 'reduced'))
                img = composite(board, ov)
                if page is not None:
                    full = page.copy(); full[oy:oy + img.shape[0], ox:ox + img.shape[1]] = img; img = full
                Image.fromarray(img).save(FRAMES / ('%s-%s' % (view, mode)) / ('f%04d.png' % k), compress_level=1)
        marker.write_text(json.dumps({'view': view, 'k0': c0, 'k1': min(NF, c0 + CHUNK), 's': round(time.time() - t_start, 1)}), encoding='utf8')
        print(view, 'chunk', c0, 'done', round(time.time() - t_start, 1), 's', flush=True)
    log('- frames %s: %d x 2 (full + reduced) in %s' % (view, NF, 'frames/%s-*' % view))


def ffmpeg(args):
    p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y'] + args)
    try:
        rc = p.wait()
    finally:
        if p.poll() is None:
            p.kill()
    if rc != 0:
        raise RuntimeError('ffmpeg failed %s' % rc)


def stage_encode():
    for view in ('desktop', 'phone'):
        for mode in ('full', 'reduced'):
            stop_check('encode/%s/%s' % (view, mode))
            out = VIDEO / ('%s-%s.mp4' % (view, mode))
            if out.exists():
                continue
            ffmpeg(['-framerate', str(FPS), '-i', str(FRAMES / ('%s-%s' % (view, mode)) / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'slow',
                    '-crf', '16', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', str(out)])
            print('encoded', out.name, os.path.getsize(out))
    log('- encode: 4 MP4 (H.264 high, yuv420p, crf 16, 60 fps) in video/')


INSPECT = {'pool': (1180, 400, 1320, 500), 'pass': (1160, 250, 1310, 380)}


def stage_inspect():
    for name, box in INSPECT.items():
        out = VIDEO / ('inspect-%s-3x.mp4' % name)
        if out.exists():
            continue
        tmp = FRAMES / ('inspect-%s' % name); tmp.mkdir(exist_ok=True)
        for k in range(NF):
            stop_check('inspect/%s/%d' % (name, k))
            p = tmp / ('f%04d.png' % k)
            if p.exists():
                continue
            im = Image.open(FRAMES / 'desktop-full' / ('f%04d.png' % k)).crop(box)
            im.resize((im.width * 3, im.height * 3), Image.NEAREST).save(p, compress_level=1)
        ffmpeg(['-framerate', str(FPS), '-i', str(tmp / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p',
                '-movflags', '+faststart', str(out)])
    log('- inspect clips: %s' % json.dumps(INSPECT))


if __name__ == '__main__':
    for d in (BUILD, FRAMES, VIDEO, IMGD):
        d.mkdir(exist_ok=True)
    args = [a for a in sys.argv_saved[1:]]
    view = None
    if '--view' in args:
        i = args.index('--view'); view = args[i + 1]; del args[i:i + 2]
    try:
        for s in args:
            stop_check(s)
            if s == 'setup':
                stage_setup()
            elif s == 'frames':
                for v in ([view] if view else ['desktop', 'phone']):
                    stage_frames(v)
            elif s == 'encode':
                stage_encode()
            elif s == 'inspect':
                build_globals(); stage_inspect()
            elif s == 'gates':
                spec = importlib.util.spec_from_file_location('gates', WORK / 'tools' / 'gates.py')
                mod = importlib.util.module_from_spec(spec); sys.modules['bmp'] = sys.modules[__name__]; spec.loader.exec_module(mod); mod.main()
            elif s == 'html':
                spec = importlib.util.spec_from_file_location('mkhtml', WORK / 'tools' / 'make_html.py')
                mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod); mod.main()
    except Stop as e:
        print('STOPPED:', e); sys.exit(3)

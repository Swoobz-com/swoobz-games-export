"""build-cave-life.py -- stage B: bounded five-second cave-life prototype (codotty, 2026-09-29).

    set PYTHONDONTWRITEBYTECODE=1, then
    python output/env-cave-life-20260929/build-cave-life.py [setup] [poses] [frames] [encode] [checks] [--view desktop|phone]

New layers, every one a pure function of clockMs, drawn on the r3 board (ambient lava + r3 sparks, unchanged) BEFORE the r3 pellets
and the r1 cast composite (unchanged, same cast frames):
  rocks   R-a, R-b, R-c: rock sprite (source pixels, alpha unmixed against an inpainted lava plate) rigidly bobbed + tilted about its
          centroid; contact lip brightens a 1.2 px ring while the rock sinks (capped at the still max L* within 6 px).
  erupt   E1: dome swell -> tension -> burst ring -> 3-6 sparks on drag-slowed paths, cooling yellow -> red, fading, no trail.
  plume   P1: baked wall steam separated from a clean wall plate W (inpaint + restored thin streaks), re-drawn with a two-phase
          flow map (0 displacement at the vent, growing with height) + a height-growing sway.
  fungi   fA, fB, fE: source cutouts (alpha from C*/L*, unmixed against a clean plate), backward-warped with a rooted bend:
          dx = A s^2 sin(wt + phase + phi(x) - lag s), s = height above the root (fA, fB) or geodesic distance from the
          component's own anchor (fE, per-tendril anchors).
Reduced motion: none of the new layers is drawn (the board is the still, byte for byte), the cast is unchanged.
Reuses output/env-motion-20260929/build-motion-preview-r3.py (-> r2 -> r1 -> light r3) READ-ONLY; all output goes to this folder.
"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1 before running (the reused modules import further modules)')
import json, math, time, hashlib, importlib.util, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
import cv2
from skimage.graph import MCP_Geometric

WORK = Path(__file__).resolve().parent
GAME = WORK.parents[1]
MOT = GAME / 'output' / 'env-motion-20260929'
LIGHT = GAME / 'output' / 'env-light-20260928'
BUILD, MASKS, PLATES, PROOF = WORK / 'build', WORK / 'masks', WORK / 'clean-plates', WORK / 'proof'
FRAMES = WORK / 'frames-proof'
STILLS = PROOF / 'stills'
LOG = WORK / 'BUILD-LOG.md'
STOPS = [WORK / 'STOP', MOT / 'STOP', GAME / 'output/perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt']
GAME_FILES = ['js/xlplay.js', 'js/boardxl.js', 'js/boardxl-map.js']
NPROOF = 300                                   # 5 s at 60 fps, clock 0..4983 ms
FPS = 60


def log(msg):
    with open(LOG, 'a', encoding='utf8') as f:
        f.write(msg.rstrip() + '\n')


class Stop(Exception):
    pass


def stop_check(where):
    hit = [str(p) for p in STOPS if p.exists()]
    if hit:
        log('\n### STOP at %s (%s) flag %s; resume = rerun the same command (finished chunks are skipped)\n' % (where, time.strftime('%H:%M:%S'), hit[0]))
        raise Stop(hit[0])


def md5(p):
    return hashlib.md5(Path(p).read_bytes()).hexdigest()


# ------------------------------------------------------------------ reuse r3 read-only
def load_r3():
    for c in ('phases-r3.json', 'pellet-schedule-r3.json'):
        if not (MOT / 'build-r3' / c).exists():            # without the cache the r3 code would WRITE into env-motion/build-r3
            raise SystemExit('missing read-only cache %s' % c)
    argv = list(sys.argv); sys.argv = ['x']
    spec = importlib.util.spec_from_file_location('bmp3', MOT / 'build-motion-preview-r3.py')
    m = importlib.util.module_from_spec(spec); sys.modules['bmp3'] = m; spec.loader.exec_module(m)
    sys.argv = argv
    B2, M1 = m.B2, m.M1
    reuse = BUILD / 'reuse'; reuse.mkdir(parents=True, exist_ok=True)
    B2.BUILD = B2.FRAMES = B2.VIDEO = B2.IMGD = reuse           # r3's own BUILD (the two caches above) stays env-motion/build-r3, read only
    M1.BUILD = M1.FRAMES = M1.VIDEO = M1.IMGD = reuse
    B2.LOG = M1.LOG = reuse / 'reused-helpers.log'
    M1.STOPS = STOPS
    return m


R3M = load_r3()
B2, M1 = R3M.B2, R3M.M1
lab_of, rgb_safe, smoothstep = M1.lab_of, M1.rgb_safe, M1.smoothstep
Z = {'desktop': 1.0, 'phone': M1.ZOOM_PHONE}


def still(view):
    return np.asarray(Image.open(LIGHT / 'img-r3' / ('board-%s-C.png' % view)).convert('RGB'))


def masks(view):
    return dict(np.load(LIGHT / 'build-r3' / ('masks-%s.npz' % view)))


# ------------------------------------------------------------------ parameters (direction/placement.json, stage-B rulings)
FUNGI = {
    'fA': dict(roi=(396, 44, 474, 90), mode='vertical', root_y=86, period=4800, phase=0.0, amp=2.4, lag=0.35, jit=0.4, ymax=88),
    'fB': dict(roi=(1286, 78, 1352, 150), mode='vertical', root_y=142, period=6000, phase=2.4, amp=2.8, lag=0.40, jit=0.35, ymax=148),
    'fE': dict(roi=(26, 530, 148, 672), mode='geodesic', root_y=660, period=8000, phase=4.1, amp=3.2, lag=0.5, jit=0.5, ymax=670, h=90.0,
               exclude=[(112, 560, 148, 598)]),                      # two horizontal WALL cracks (hex seams), not tendrils
}
ALPHA = dict(C=(55.0, 72.0), L=(30.0, 42.0), min_px=6)
ROCKS = {
    'R-a': dict(bbox=(1138, 421, 1155, 438), period=8000, phase=0.9, bob=1.4, tilt=3.0, lead=1.571),
    'R-b': dict(bbox=(994, 290, 1010, 301), period=12000, phase=3.3, bob=1.2, tilt=3.5, lead=1.571),
    'R-c': dict(bbox=(286, 645, 332, 689), period=6000, phase=5.0, bob=1.6, tilt=2.0, lead=1.571),
}
# E1 t0 moved 2400 -> 1500 ms so the whole 2 700 ms event (swell..fade) sits inside the 0-5 s proof clock; clearance re-checked in `checks`
ERUPT = [dict(site='E1', xy=(1126.0, 363.0), t0=1500.0, angles=[-16, -4, 9, 20], v0=[62, 70, 58, 66])]
EV = dict(swell=900.0, tension=150.0, burst=120.0, settle=400.0, stagger=35.0, life=(1100.0, 1400.0), k=2.3, sigma=0.8, glow_sigma=1.6,
          glow_a=0.30, L_add=28.0, L_cap=80.0, rim=-10.0, dome=6.0, burst_dL=18.0, chroma=62.0)
PLUME = dict(id='P1', roi=(1302, 36, 1356, 110), vent=(1330.0, 94.0), ell=(1328.0, 70.0, 19.0, 34.0), rise=5.0, cycle=2400.0,
             sway=1.5, sway_period=8000.0, lam=22.0, ramp=16.0, top_fade=(38.0, 50.0), alpha_max=1.0)
FIXED_CROP = (996, 40, 1360, 440)              # 364 x 400 desktop px = 390 CSS px wide at the phone scale 3.2157 / dpr 3 = 1.0719
CSS_SCALE = M1.ZOOM_PHONE / 3.0
SITE_CROP = (1090, 40, 1360, 446)              # 1:1 current-vs-new: fB + P1 + E1 + R-a


# ------------------------------------------------------------------ helpers
def telea(rgb_u8, hole, r=4):
    return cv2.inpaint(np.ascontiguousarray(rgb_u8), hole.astype(np.uint8) * 255, r, cv2.INPAINT_TELEA)


def disk(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y) <= r * r + 0.5


def walk_block(view, M):
    """pixels no new layer may touch: lanes, route, pellets + 1 px."""
    return ndimage.binary_dilation(M['route'] | M['lane'] | M['pellets'], iterations=1)


def unmix(I, B, a):
    """straight colour of the foreground given composite I, background B, alpha a (so B (1-a) + F a == I)."""
    af = np.maximum(a, 1e-3)[..., None]
    F = (I - (1 - a[..., None]) * B) / af
    return np.clip(np.where((a > 0.04)[..., None], F, I), 0, 1)


D_ALPHA = 0.25


def exact_alpha(I, B, seed, region):
    """alpha = max(seed, |I - B| / D) inside `region`; F = B + (I - B) / alpha is exact, so B (1 - a) + F a == I at rest
    (F stays in gamut because |I - B| / a <= D)."""
    d = np.linalg.norm(I - B, axis=-1)
    a = np.where(region, np.maximum(seed, np.clip(d / D_ALPHA, 0, 1)), 0.0)
    F = np.where((a > 1e-4)[..., None], B + (I - B) / np.maximum(a, 1e-4)[..., None], I)
    return a, np.clip(F, 0, 1)


# ------------------------------------------------------------------ build the layer assets (desktop world px; rocks + E1 also phone)
class Assets:
    pass


def build_fungus(name, P, I, lab, M, W_under=None):
    x0, y0, x1, y1 = P['roi']
    Ic = I[y0:y1, x0:x1]
    L = lab[y0:y1, x0:x1, 0]; C = np.hypot(lab[y0:y1, x0:x1, 1], lab[y0:y1, x0:x1, 2])
    a = smoothstep(ALPHA['C'][0], ALPHA['C'][1], C) * smoothstep(ALPHA['L'][0], ALPHA['L'][1], L)
    lbl, n = ndimage.label(a > 0.15, np.ones((3, 3)))
    keep = np.zeros(n + 1, bool)
    comps = []
    for j in range(1, n + 1):
        ys, xs = np.nonzero(lbl == j)
        touches = ys.min() == 0 or xs.min() == 0 or xs.max() == lbl.shape[1] - 1 or ys.max() == lbl.shape[0] - 1
        if len(ys) >= ALPHA['min_px'] and not touches:
            keep[j] = True; comps.append(j)
    core = keep[lbl]
    for ex0, ey0, ex1, ey1 in P.get('exclude', []):
        core[max(0, ey0 - y0):max(0, ey1 - y0), max(0, ex0 - x0):max(0, ex1 - x0)] = False
    a = a * ndimage.binary_dilation(core, iterations=1)
    yy = np.arange(y0, y1)[:, None] * np.ones((1, x1 - x0))
    a = np.where(yy <= P['ymax'], a, 0.0)
    blocked = walk_block('desktop', M)[y0:y1, x0:x1]
    a = np.where(blocked, 0.0, a)
    seed = a
    inp = ndimage.binary_dilation(seed > 0.02, disk(2)) & ~blocked & (yy <= P['ymax'])      # the only pixels the plate reconstructs
    r = int(math.ceil(P['amp'])) + 2
    hole = ndimage.binary_dilation(inp, disk(r)) & ~blocked & (yy <= P['ymax'])            # the pixels this layer owns (plate == source outside inp)
    # the displacement field: s in 0..1 per pixel of the ROI
    if P['mode'] == 'vertical':
        top = np.nonzero(core.any(1))[0].min() + y0
        h = float(P['root_y'] - top)
        s = np.clip((P['root_y'] - yy) / h, 0, 1)
        anchors = core & (yy >= P['root_y'] - 1)
        comp_phase = np.zeros_like(s)
    else:
        h = P['h']
        lbl2, n2 = ndimage.label(core, np.ones((3, 3)))
        cost = np.where(core, 1.0, 1e6)
        anchors = np.zeros_like(core)
        for j in range(1, n2 + 1):
            ys, xs = np.nonzero(lbl2 == j)
            bot = ys.max()
            anchors |= (lbl2 == j) & (np.arange(core.shape[0])[:, None] >= bot - 1)
        mcp = MCP_Geometric(cost, fully_connected=True)
        geo, _ = mcp.find_costs(list(zip(*np.nonzero(anchors))))
        geo = np.where(core, geo, np.inf)
        _, (iy, ix) = ndimage.distance_transform_edt(~core, return_indices=True)
        geo_ext = geo[iy, ix]
        s = np.clip(geo_ext / h, 0, 1)
        rng = np.random.default_rng(7)
        ph = rng.uniform(-1, 1, n2 + 1) * P['jit']
        comp_phase = ph[lbl2[iy, ix]]
    xx = np.arange(x0, x1)[None, :] * np.ones((y1 - y0, 1))
    phi = P['jit'] * np.sin(2 * np.pi * xx / 17.0 + 1.3) + comp_phase
    if W_under is not None:
        B = W_under
    else:
        B = telea((Ic * 255 + 0.5).astype(np.uint8), inp).astype(np.float64) / 255
        B = np.where(inp[..., None], B, Ic)
    a, F = exact_alpha(Ic, B, seed, inp)
    A = Assets()
    A.__dict__.update(name=name, P=P, roi=(x0, y0, x1, y1), a=a, F=F, B=B, hole=hole, inp=inp, s=s, phi=phi, anchors=anchors, core=core, h=h,
                      I=Ic, n_comp=len(comps), seed=seed)
    return A


def fungus_disp(A, t_ms, amp=None):
    P = A.P
    w = 2 * np.pi * t_ms / P['period']
    amp = P['amp'] if amp is None else amp
    dx = amp * A.s ** 2 * np.sin(w + P['phase'] + A.phi - P['lag'] * A.s)
    dy = -dx ** 2 / (2 * max(A.h, 1.0))                     # keep the stem length (a bent stem is a little shorter)
    return dx, dy


def render_fungus(A, t_ms, under, amp=None, plate=None):
    """-> composited ROI (float) = under (1 - a') + (F a)'."""
    dx, dy = fungus_disp(A, t_ms, amp)
    H, W_ = A.a.shape
    yy, xx = np.mgrid[0:H, 0:W_].astype(np.float64)
    co = np.stack([yy - dy, xx - dx])
    pa = ndimage.map_coordinates(A.a, co, order=1, mode='constant', cval=0.0)
    pf = np.stack([ndimage.map_coordinates(A.F[..., c] * A.a, co, order=1, mode='constant', cval=0.0) for c in range(3)], -1)
    return under * (1 - pa[..., None]) + pf, pa


def build_rock(name, P, view, I, lab, M):
    z = Z[view]
    bx0, by0, bx1, by1 = P['bbox']
    (vx0, vy0), (vx1, vy1) = M1.to_view(view, bx0, by0), M1.to_view(view, bx1, by1)
    lbl, n = ndimage.label(M['boulders'], np.ones((3, 3)))
    sel = np.unique(lbl[int(vy0):int(math.ceil(vy1)) + 1, int(vx0):int(math.ceil(vx1)) + 1])
    sel = [j for j in sel if j]
    sizes = ndimage.sum(np.ones_like(lbl), lbl, sel)
    sel = [sel[int(np.argmax(sizes))]]                          # the one large boulder in the box; satellite stones stay fixed
    comp = np.isin(lbl, sel)
    ys, xs = np.nonzero(comp)
    pad = int(math.ceil(4 * z + 2 * z + P['bob'] * z + 3))
    x0, y0, x1, y1 = max(0, xs.min() - pad), max(0, ys.min() - pad), min(I.shape[1], xs.max() + pad + 1), min(I.shape[0], ys.max() + pad + 1)
    Ic = I[y0:y1, x0:x1]; Lc = lab[y0:y1, x0:x1, 0]; cm = comp[y0:y1, x0:x1]
    blocked = walk_block(view, M)[y0:y1, x0:x1]
    ring_w = max(2, int(round(2 * z)))
    hole = ndimage.binary_dilation(cm, disk(ring_w)) & ~blocked
    B = telea((Ic * 255 + 0.5).astype(np.uint8), hole, r=max(3, int(3 * z))).astype(np.float64) / 255
    outer = ndimage.binary_dilation(hole, disk(max(2, int(2 * z)))) & ~hole & M['pool'][y0:y1, x0:x1]
    Lring = float(np.median(Lc[outer]))
    labB = lab_of(B)
    capL = np.minimum(labB[..., 0], Lring)                   # the fill is never brighter than the lava ring round it
    labB[..., 0] = np.where(hole, capL, labB[..., 0])
    B = np.where(hole[..., None], rgb_safe(labB), Ic)
    Lrock = float(np.median(Lc[cm]))
    # alpha: 1 on the boulder; its dark rim / contact shadow / inner seam by the exact |I - plate| rule
    a, F = exact_alpha(Ic, B, cm.astype(np.float64), hole)
    cy, cx = ndimage.center_of_mass(cm)
    still_max = ndimage.maximum_filter(Lc, size=int(2 * 6 * z + 1))
    A = Assets()
    A.__dict__.update(name=name, P=P, view=view, z=z, roi=(x0, y0, x1, y1), a=a, F=F, B=B, hole=hole, comp=cm, c=(cy, cx), I=Ic,
                      Lring=Lring, Lrock=Lrock, still_max=still_max, pool=M['pool'][y0:y1, x0:x1], sel=[int(j) for j in sel])
    return A


def rock_pose(A, t_ms, on=True):
    P = A.P
    if not on:
        return 0.0, 0.0
    w = 2 * np.pi * t_ms / P['period']
    dy = P['bob'] * A.z * math.sin(w + P['phase'])                          # + = down (sinking)
    th = math.radians(P['tilt']) * math.sin(w + P['phase'] + P['lead'])
    return dy, th


def render_rock(A, t_ms, under, on=True, plate=None):
    """under = the ambient board window; the plate is laid on the hole, the rock drawn at its pose, then the contact lip."""
    B = A.B if plate is None else plate
    base = np.where(A.hole[..., None], B, under)
    dy, th = rock_pose(A, t_ms, on)
    H, W_ = A.a.shape
    yy, xx = np.mgrid[0:H, 0:W_].astype(np.float64)
    cy, cx = A.c
    u, v = xx - cx, yy - cy - dy
    c, s = math.cos(-th), math.sin(-th)
    sx, sy = cx + c * u - s * v, cy + s * u + c * v
    co = np.stack([sy, sx])
    pa = np.clip(ndimage.map_coordinates(A.a, co, order=3, mode='constant', cval=0.0), 0, 1)
    pf = np.stack([ndimage.map_coordinates(A.F[..., k] * A.a, co, order=3, mode='constant', cval=0.0) for k in range(3)], -1)
    out = np.clip(base * (1 - pa[..., None]) + np.clip(pf, 0, None), 0, 1)
    sink = max(0.0, dy / (A.P['bob'] * A.z)) if on else 0.0
    if sink > 0:
        sil = pa > 0.5
        d = ndimage.distance_transform_edt(~sil)
        lip = (d > 0) & (d <= 1.2 * A.z) & A.pool
        lab = lab_of(out)
        Ln = np.minimum(lab[..., 0] + 6.0 * sink, np.maximum(A.still_max, lab[..., 0]))
        lab[..., 0] = np.where(lip, Ln, lab[..., 0])
        out = np.where(lip[..., None], rgb_safe(lab), out)
    return out, pa


# ---------------------------------------------------------------- eruption
def spark_list(E):
    PHI = M1.PHI
    out = []
    for i, (ang, v0) in enumerate(zip(E['angles'], E['v0'])):
        life = EV['life'][0] + (EV['life'][1] - EV['life'][0]) * ((i * PHI + 0.3) % 1.0)
        out.append(dict(i=i, a=math.radians(ang), v0=float(v0), t_launch=EV['swell'] + EV['tension'] + i * EV['stagger'], life=life))
    return out


def spark_pos(sp, tau_s, z):
    k = EV['k']
    q = (1 - math.exp(-k * tau_s)) / k
    return sp['v0'] * math.sin(sp['a']) * q * z, -sp['v0'] * math.cos(sp['a']) * q * z


def spark_env(sp, tau_ms):
    v = tau_ms / sp['life']
    if v < 0 or v >= 1:
        return 0.0
    if v < 0.45:
        return 1.0
    w = (v - 0.45) / 0.55
    return (1 - w) ** 2


def spark_hue(sp, tau_ms):
    v = min(1.0, max(0.0, tau_ms / sp['life']))
    return 75.0 - 25.0 * min(1.0, v / 0.5) - 15.0 * max(0.0, (v - 0.5) / 0.5)


def eruption_state(E, t_ms):
    """-> dict describing the bubble/burst/settle + list of live sparks (dx, dy, env, hue) at t_ms (clock), or None."""
    u = t_ms - E['t0']
    total = EV['swell'] + EV['tension'] + max(sp['t_launch'] + sp['life'] for sp in spark_list(E)) - EV['swell'] - EV['tension']
    if u < 0 or u > EV['swell'] + EV['tension'] + total:
        return None
    st = {'u': u, 'bubble': None, 'burst': None, 'settle': None, 'sparks': []}
    t1, t2 = EV['swell'], EV['swell'] + EV['tension']
    if u < t1:
        v = u / t1
        e = 0.5 - 0.5 * math.cos(math.pi * v)
        st['bubble'] = (0.8 + 2.7 * e, e)
    elif u < t2:
        st['bubble'] = (3.5 + 0.3 * math.sin(2 * math.pi * (u - t1) / 50.0), 1.0)
    elif u < t2 + EV['burst']:
        v = (u - t2) / EV['burst']
        st['burst'] = (3.5 + 2.5 * v, 1 - v)
    if t2 <= u < t2 + EV['burst'] + EV['settle']:
        v = (u - t2) / (EV['burst'] + EV['settle'])
        st['settle'] = 1 - v
    for sp in spark_list(E):
        tau = u - sp['t_launch']
        env = spark_env(sp, tau)
        if env > 0:
            st['sparks'].append((sp, tau, env, spark_hue(sp, tau)))
    return st


def erupt_window(view, E):
    z = Z[view]
    x, y = M1.to_view(view, *E['xy'])
    r = int(math.ceil((12 + 6) * z))
    up = int(math.ceil((40 + 6) * z))
    return int(x) - r, int(y) - up, int(x) + r + 1, int(y) + int(math.ceil(8 * z)) + 1


SURR = {}


def render_eruption(out, view, t_ms, lab_still, on=True):
    """draws E events into the full board frame `out` (float RGB) in place; returns the list of spark centres (view px)."""
    z = Z[view]
    centres = []
    if not on:
        return centres
    for E in ERUPT:
        st = eruption_state(E, t_ms)
        if st is None:
            continue
        x, y = M1.to_view(view, *E['xy'])
        key = (view, E['site'])
        if key not in SURR:
            yy, xx = np.mgrid[int(y - 14 * z):int(y + 14 * z), int(x - 14 * z):int(x + 14 * z)]
            d = np.hypot(xx - x, yy - y)
            ring = (d >= 8 * z) & (d <= 12 * z)
            SURR[key] = float(np.median(lab_still[yy[ring], xx[ring], 0]))
        sur = SURR[key]
        x0, y0, x1, y1 = erupt_window(view, E)
        win = out[y0:y1, x0:x1]
        lab = lab_of(win)
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
        d = np.hypot(xx - x, yy - y)
        dL = np.zeros(win.shape[:2])
        if st['bubble']:
            rr, e = st['bubble']; rr *= z
            dL += EV['rim'] * e * np.exp(-((d - rr) ** 2) / (2 * (0.55 * z) ** 2)) + EV['dome'] * e * np.exp(-(d ** 2) / (2 * (0.6 * rr) ** 2))
        if st['burst']:
            rr, e = st['burst']; rr *= z
            dL += EV['burst_dL'] * e * np.exp(-((d - rr) ** 2) / (2 * (0.7 * z) ** 2))
        if st['settle'] is not None and not st['burst']:
            dL += -4.0 * st['settle'] * np.exp(-((d - 4.5 * z) ** 2) / (2 * (0.9 * z) ** 2))
        lab[..., 0] = lab[..., 0] + dL
        Lcore = min(sur + EV['L_add'], EV['L_cap'])
        for sp, tau, env, hue in st['sparks']:
            ox, oy = spark_pos(sp, tau / 1000.0, z)
            cx, cy = x + ox, y + oy
            centres.append((sp['i'], cx, cy, env))
            d2 = (xx - cx) ** 2 + (yy - cy) ** 2
            al = env * np.clip(np.exp(-d2 / (2 * (EV['sigma'] * z) ** 2)) + EV['glow_a'] * np.exp(-d2 / (2 * (EV['glow_sigma'] * z) ** 2)), 0, 1)
            h = math.radians(hue)
            tgt = np.array([Lcore, EV['chroma'] * math.cos(h), EV['chroma'] * math.sin(h)])
            lab = lab * (1 - al[..., None]) + tgt[None, None, :] * al[..., None]
        out[y0:y1, x0:x1] = np.where((np.abs(lab_of(win) - lab).max(-1) > 0.02)[..., None], rgb_safe(lab), win)
    return centres


# ---------------------------------------------------------------- plume P1 (+ fB drawn over it)
def build_plume_site(I, lab, M):
    P = PLUME
    fBP = FUNGI['fB']
    X0, Y0 = min(P['roi'][0], fBP['roi'][0]), min(P['roi'][1], fBP['roi'][1])
    X1, Y1 = max(P['roi'][2], fBP['roi'][2]), max(P['roi'][3], fBP['roi'][3])
    Ic = I[Y0:Y1, X0:X1]
    L = lab[Y0:Y1, X0:X1, 0]
    fB = build_fungus('fB', fBP, I, lab, M)                      # first pass: its seed alpha + inpaint region
    fs = np.zeros(L.shape); fi = np.zeros(L.shape, bool)
    fx0, fy0, fx1, fy1 = fB.roi
    fs[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = fB.seed; fi[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = fB.inp
    yy, xx = np.mgrid[Y0:Y1, X0:X1].astype(np.float64)
    ex, ey, erx, ery = P['ell']
    ell = ((xx - ex) / erx) ** 2 + ((yy - ey) / ery) ** 2 <= 1.0
    Ls = ndimage.gaussian_filter(L, 1.2)
    pm = smoothstep(11.0, 20.0, Ls) * ell * (yy <= P['vent'][1] + 2)
    # thin painted streaks crossing the plume (they belong to the wall, they stay): white top-hat of L*
    th = L - ndimage.grey_opening(L, footprint=disk(2))
    streak = (th > 6.0) & (pm > 0.05) & ~fi
    blocked = walk_block('desktop', M)[Y0:Y1, X0:X1]
    pin = ndimage.binary_dilation(pm > 0.05, disk(2)) & ~blocked
    hole = pin | fi
    Wp = telea((Ic * 255 + 0.5).astype(np.uint8), hole, r=4).astype(np.float64) / 255
    opened = np.stack([ndimage.grey_opening(Ic[..., c], footprint=disk(2)) for c in range(3)], -1)
    Wp = np.where(streak[..., None], np.clip(Wp + (Ic - opened), 0, 1), Wp)
    Wp = np.where(hole[..., None], Wp, Ic)
    # plume alpha outside the fungus: exact rule (the advected layer carries exactly source - wall); under the fungus: nearest values
    al, Fp = exact_alpha(Ic, Wp, np.zeros(L.shape), pin & ~fi)
    al = np.minimum(al, P['alpha_max'])
    Fp = np.where((al > 1e-4)[..., None], Wp + (Ic - Wp) / np.maximum(al, 1e-4)[..., None], Ic)
    Fp = np.clip(Fp, 0, 1)
    _, (iy, ix) = ndimage.distance_transform_edt(fi, return_indices=True)
    al = np.where(fi, al[iy, ix] * (pm > 0.02), al)
    Fp = np.where(fi[..., None], Fp[iy, ix], Fp)
    S = np.median(Ic[(pm > 0.8) & ~fi & ~streak], axis=0)
    rest = Wp * (1 - al[..., None]) + Fp * al[..., None]
    # fB unmixed against the plume at rest (so fB over the moving plume == the source at rest)
    B_f = rest[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0]
    B_f = np.where(fB.inp[..., None], B_f, fB.I)
    fB = build_fungus('fB', fBP, I, lab, M, W_under=B_f)
    A = Assets()
    A.__dict__.update(roi=(X0, Y0, X1, Y1), W=Wp, al=al, Fp=Fp, rest=rest, hole=hole, pm=pm, streak=streak, S=S, I=Ic, fB=fB,
                      yy=yy, xx=xx)
    return A


def plume_alpha(A, t_ms, on=True):
    P = PLUME
    if not on:
        return A.al, A.Fp * A.al[..., None]
    vx, vy = P['vent']
    hgt = np.clip(vy - A.yy, 0, None)
    g = smoothstep(0.0, P['ramp'], hgt)
    sway = P['sway'] * g * np.sin(2 * np.pi * t_ms / P['sway_period'] - hgt / P['lam'])
    curl = 0.6 * g * np.sin(2 * np.pi * (t_ms / 3000.0) - hgt / 9.0)
    acc_a = np.zeros(A.al.shape); acc_p = np.zeros(A.Fp.shape)
    T = P['cycle']
    for i in (0, 1):
        tau = ((t_ms / T) + 0.5 * i) % 1.0
        wgt = 1 - abs(2 * tau - 1)
        up = P['rise'] * (T / 1000.0) * tau * g
        H, W_ = A.al.shape
        yy, xx = np.mgrid[0:H, 0:W_].astype(np.float64)
        co = np.stack([yy + up, xx - sway - curl])
        acc_a += wgt * ndimage.map_coordinates(A.al, co, order=1, mode='constant', cval=0.0)
        pf = np.stack([ndimage.map_coordinates(A.Fp[..., c] * A.al, co, order=1, mode='constant', cval=0.0) for c in range(3)], -1)
        acc_p += wgt * pf
    fade = smoothstep(P['top_fade'][0], P['top_fade'][1], A.yy)
    return acc_a * fade, acc_p * fade[..., None]


def render_plume_site(A, t_ms, board_win, plume_on=True, fungus_on=True, plate=None):
    """board_win: the frame window at A.roi (float). -> composited window."""
    Wp = A.W if plate is None else plate
    al, pp = plume_alpha(A, t_ms, plume_on)
    support = A.hole | (al > 0.004)
    under = np.where(support[..., None], Wp * (1 - al[..., None]) + pp, board_win)
    fB = A.fB
    X0, Y0 = A.roi[0], A.roi[1]
    fx0, fy0, fx1, fy1 = fB.roi
    sub = under[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0]
    comp, pa = render_fungus(fB, t_ms, sub, amp=None if fungus_on else 0.0)
    under[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = np.where(fB.hole[..., None], comp, sub)
    return under, al


# ---------------------------------------------------------------- the whole cave-life layer stack
class Cave:
    def __init__(self, view):
        self.view = view
        I8 = still(view)
        self.I = I8.astype(np.float64) / 255
        self.lab = lab_of(self.I)
        self.M = masks(view)
        self.rocks = {}
        for name, P in ROCKS.items():
            bx0, by0, bx1, by1 = P['bbox']
            (vx0, vy0) = M1.to_view(view, bx0, by0)
            (vx1, vy1) = M1.to_view(view, bx1, by1)
            if vx1 < 0 or vy1 < 0 or vx0 >= self.I.shape[1] or vy0 >= self.I.shape[0]:
                continue
            self.rocks[name] = build_rock(name, P, view, self.I, self.lab, self.M)
        self.fungi = {}
        self.plume = None
        if view == 'desktop':
            for name in ('fA', 'fE'):
                self.fungi[name] = build_fungus(name, FUNGI[name], self.I, self.lab, self.M)
            self.plume = build_plume_site(self.I, self.lab, self.M)

    def apply(self, board_u8, t_ms, on=None, plates=None):
        """board_u8 = the r3 ambient board; -> uint8 board with the new layers and a bool mask of the pixels the layers own this frame."""
        on = on or {}
        plates = plates or {}
        out = board_u8.astype(np.float64) / 255
        own = np.zeros(out.shape[:2], bool)
        for name, A in self.rocks.items():
            x0, y0, x1, y1 = A.roi
            w, pa = render_rock(A, t_ms, out[y0:y1, x0:x1], on=on.get(name, True), plate=plates.get(name))
            out[y0:y1, x0:x1] = w
            own[y0:y1, x0:x1] |= A.hole | (pa > 0.002) | ndimage.binary_dilation(pa > 0.5, disk(2))
        before = out.copy() if True else None
        render_eruption(out, self.view, t_ms, self.lab, on=on.get('E1', True))
        own |= np.abs(out - before).max(-1) > 0
        if self.plume is not None:
            A = self.plume
            x0, y0, x1, y1 = A.roi
            w, al = render_plume_site(A, t_ms, out[y0:y1, x0:x1], plume_on=on.get('P1', True), fungus_on=on.get('fB', True),
                                      plate=plates.get('P1'))
            out[y0:y1, x0:x1] = w
            fx0, fy0, fx1, fy1 = A.fB.roi
            own[y0:y1, x0:x1] |= A.hole | (al > 0.004)
            own[fy0:fy1, fx0:fx1] |= A.fB.hole
        for name, A in self.fungi.items():
            x0, y0, x1, y1 = A.roi
            under = plates.get(name, A.B)
            under = np.where(A.hole[..., None], under, out[y0:y1, x0:x1])
            comp, pa = render_fungus(A, t_ms, under, amp=None if on.get(name, True) else 0.0)
            out[y0:y1, x0:x1] = np.where(A.hole[..., None], comp, out[y0:y1, x0:x1])
            own[y0:y1, x0:x1] |= A.hole
        return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), own


# ================================================================== stages
def save_rgb(arr, p, scale=1):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8) if arr.dtype != np.uint8 else arr)
    if scale != 1:
        im = im.resize((im.width * scale, im.height * scale), Image.NEAREST)
    im.save(p)


def save_rgba(F, a, p):
    rgba = np.concatenate([np.clip(F, 0, 1), a[..., None]], -1)
    Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), 'RGBA').save(p)


def stage_setup():
    for d in (MASKS, PLATES, PROOF, STILLS):
        d.mkdir(parents=True, exist_ok=True)
    man = {'sources': {}, 'game_md5': {f: md5(GAME / f) for f in GAME_FILES}, 'fungi': {}, 'rocks': {}, 'plume': {}, 'eruption': {},
           'transforms': {'desktop_to_phone_px': 'x_p = %.4f x_d %+.4f, y_p = %.4f y_d' % (M1.ZOOM_PHONE, M1.OFF_PHONE[0], M1.ZOOM_PHONE),
                          'phone_css_per_desktop_px': round(CSS_SCALE, 4), 'phone_page_offset_px': None,
                          'fixed_crop_desktop_px': FIXED_CROP, 'fixed_crop_css_px': [round((FIXED_CROP[2] - FIXED_CROP[0]) * CSS_SCALE, 1),
                                                                                     round((FIXED_CROP[3] - FIXED_CROP[1]) * CSS_SCALE, 1)],
                          'site_crop_desktop_px': SITE_CROP},
           'params': {'fungi': FUNGI, 'alpha': ALPHA, 'rocks': ROCKS, 'eruption': ERUPT, 'event': EV, 'plume': PLUME}}
    for v in ('desktop', 'phone'):
        man['sources']['board-%s-C.png' % v] = md5(LIGHT / 'img-r3' / ('board-%s-C.png' % v))
        man['sources']['masks-%s.npz' % v] = md5(LIGHT / 'build-r3' / ('masks-%s.npz' % v))
    man['sources']['build-motion-preview-r3.py'] = md5(MOT / 'build-motion-preview-r3.py')
    for v in ('desktop', 'phone'):
        stop_check('setup/%s' % v)
        cv_ = Cave(v)
        for name, A in cv_.rocks.items():
            x0, y0, x1, y1 = A.roi
            tag = '%s-%s' % (name, v)
            save_rgba(A.F, A.a, MASKS / ('rock-%s-rgba.png' % tag))
            save_rgb(A.B, PLATES / ('rock-%s-plate.png' % tag))
            save_rgb(A.I, PLATES / ('rock-%s-source.png' % tag))
            np.savez_compressed(MASKS / ('rock-%s.npz' % tag), a=A.a.astype(np.float32), hole=A.hole, comp=A.comp)
            man['rocks'][tag] = {'roi_view_px': [int(x0), int(y0), int(x1), int(y1)], 'boulder_components': A.sel, 'area_px': int(A.comp.sum()),
                                 'centroid_view_px': [round(A.c[1] + x0, 2), round(A.c[0] + y0, 2)], 'hole_px': int(A.hole.sum()),
                                 'plate_L_cap_ring_median': round(A.Lring, 2), 'rock_median_L': round(A.Lrock, 2),
                                 'why_detached': 'boulders mask = holes of the painted pool; component fully ringed by pool pixels'}
            ring = ndimage.binary_dilation(A.comp, disk(3)) & ~ndimage.binary_dilation(A.comp, disk(1))
            man['rocks'][tag]['ring3px_pool_share'] = round(float(A.pool[ring].mean()), 3)
        if v == 'desktop':
            fungi = dict(cv_.fungi); fungi['fB'] = cv_.plume.fB
            for name, A in fungi.items():
                x0, y0, x1, y1 = A.roi
                save_rgba(A.F, A.a, MASKS / ('%s-rgba.png' % name))
                save_rgb(A.B, PLATES / ('%s-plate.png' % name))
                save_rgb(A.I, PLATES / ('%s-source.png' % name))
                np.savez_compressed(MASKS / ('%s.npz' % name), a=A.a.astype(np.float32), hole=A.hole, s=A.s.astype(np.float32), anchors=A.anchors)
                maxd = 0.0
                for t in np.arange(0, A.P['period'], A.P['period'] / 120):
                    dx, dy = fungus_disp(A, t)
                    maxd = max(maxd, float(np.abs(dx[A.core]).max()))
                man['fungi'][name] = {'roi_px': [x0, y0, x1, y1], 'mode': A.P['mode'], 'components_kept': A.n_comp,
                                      'alpha_px_gt_0.5': int((A.a > 0.5).sum()), 'hole_px': int(A.hole.sum()),
                                      'anchor_px': int(A.anchors.sum()), 'h_px': round(float(A.h), 1), 'max_disp_px': round(maxd, 3),
                                      'root_rule': 'vertical: dx = 0 at y >= root_y' if A.P['mode'] == 'vertical' else
                                      'geodesic from each component\'s own bottom rows (per-tendril anchors)'}
            Pm = cv_.plume
            save_rgb(Pm.W, PLATES / 'P1-wall-plate.png'); save_rgb(Pm.I, PLATES / 'P1-source.png')
            save_rgba(Pm.Fp, Pm.al, MASKS / 'P1-rgba.png')
            np.savez_compressed(MASKS / 'P1.npz', al=Pm.al.astype(np.float32), hole=Pm.hole, streak=Pm.streak)
            man['plume']['P1'] = {'roi_px': list(Pm.roi), 'hole_px': int(Pm.hole.sum()), 'streak_px_restored': int(Pm.streak.sum()),
                                  'alpha_max': round(float(Pm.al.max()), 3), 'core_colour_rgb': [round(float(c) * 255, 1) for c in Pm.S],
                                  'P2': 'not attempted in stage B (one plume is the prototype scope)'}
            man['eruption']['E1'] = {'site_px': ERUPT[0]['xy'], 't0_ms': ERUPT[0]['t0'], 'moved_from_t0_ms': 2400,
                                     'why': 'whole event inside the 0-5 s proof clock', 'sparks': len(ERUPT[0]['angles'])}
        else:
            gp = json.loads((LIGHT / 'build' / 'geometry-phone.json').read_text(encoding='utf8'))
            rect = gp['capture']['rect']; dpr = gp['capture']['dpr']
            man['transforms']['phone_page_offset_px'] = [int(round(rect[0] * dpr)), int(round(rect[1] * dpr))]
    (BUILD / 'asset-manifest.json').write_text(json.dumps(man, indent=1, default=float), encoding='utf8')
    log('- %s setup DONE: masks/, clean-plates/, build/asset-manifest.json' % time.strftime('%H:%M'))
    print(json.dumps({k: man[k] for k in ('fungi', 'rocks', 'plume')}, indent=1, default=float)[:4000])


if __name__ == '__main__':
    args = list(sys.argv[1:])
    view = None
    if '--view' in args:
        i = args.index('--view'); view = args[i + 1]; del args[i:i + 2]
    try:
        for s in args:
            stop_check(s)
            if s == 'setup':
                stage_setup()
            else:
                mod = importlib.util.spec_from_file_location('cave_stages', WORK / 'cave_stages.py')
                m = importlib.util.module_from_spec(mod); sys.modules['cave'] = sys.modules[__name__]; mod.loader.exec_module(m)
                m.run(s, view)
    except Stop as e:
        print('STOPPED:', e); sys.exit(3)

"""build-cave-life-r2.py -- stage B repair r2 (codotty, 2026-09-29): one combined correction of the 5 s prototype.

    set PYTHONDONTWRITEBYTECODE=1, then
    python output/env-cave-life-20260929/build-cave-life-r2.py [site] [setup] [poses] [frames] [encode] [checks] [browser] [--view desktop|phone]

Imports build-cave-life.py (r1) READ-ONLY and replaces, in its namespace, only what STAGE-B-REPAIR.md asks for:
  1 hotspots  fixed source hotspot mask (env-motion build-r3/hot-*.npy, from approved C); E1 relocated by a footprint search against
              hotspots / walk / non-pool / the actor union of the WHOLE 12 s cast timeline; every additive layer is zero on hotspot px;
              the rock contact lip is skipped on hotspots; a final guard clamps hotspot L* <= still + 0.9 and COUNTS what it clamped.
  2 rocks     plate hole grows to the lit contact ring (the dark rim AND the lit ring ride with the rock); feathered join to the lava.
  3 plants    per-stem roots (anchor clusters) and phases (golden spread >= 0.8 rad); caps/orbs are rigid pieces carried by the
              displacement at their attachment point (no per-row shear inside an orb).
  4 eruption  lit convex dome + thin shadow rim + highlight; burst ring; 4 sparks with a 1.3 px core held to 60 % of life.
  5 steam     the baked P1 plume is replaced by source-anchored puffs that rise (8 px/s at launch), curl, grow and thin out.
All output: build-r2/, masks-r2/, clean-plates-r2/, proof-r2/, frames-proof-r2/, BUILD-LOG-R2.md. r1 outputs are not written.
"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
import json, math, time, importlib.util
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.graph import MCP_Geometric

WORK = Path(__file__).resolve().parent
_argv = list(sys.argv); sys.argv = ['x']
_s = importlib.util.spec_from_file_location('cave1', WORK / 'build-cave-life.py')
C = importlib.util.module_from_spec(_s); sys.modules['cave1'] = C; _s.loader.exec_module(C)
sys.argv = _argv
M1, B2 = C.M1, C.B2
BUILD, MASKS, PLATES, PROOF = WORK / 'build-r2', WORK / 'masks-r2', WORK / 'clean-plates-r2', WORK / 'proof-r2'
FRAMES, STILLS = WORK / 'frames-proof-r2', WORK / 'proof-r2' / 'stills'
for d in (BUILD, MASKS, PLATES, PROOF, FRAMES, STILLS, BUILD / 'reuse'):
    d.mkdir(parents=True, exist_ok=True)
B2.BUILD = B2.FRAMES = B2.VIDEO = B2.IMGD = BUILD / 'reuse'
M1.BUILD = M1.FRAMES = M1.VIDEO = M1.IMGD = BUILD / 'reuse'
B2.LOG = M1.LOG = BUILD / 'reuse' / 'reused-helpers.log'
C.LOG = WORK / 'BUILD-LOG-R2.md'
C.BUILD, C.MASKS, C.PLATES, C.PROOF, C.FRAMES, C.STILLS = BUILD, MASKS, PLATES, PROOF, FRAMES, STILLS
lab_of, rgb_safe, smoothstep, disk = C.lab_of, C.rgb_safe, C.smoothstep, C.disk
log, stop_check = C.log, C.stop_check
PHI = M1.PHI
HOT = {v: np.load(C.MOT / 'build-r3' / ('hot-%s.npy' % v)) for v in ('desktop', 'phone')}
LSTILL = {}

# keep r1 callables/params for the must-fail controls
R1 = {k: getattr(C, k) for k in ('render_eruption', 'render_rock', 'build_rock', 'build_fungus', 'fungus_disp', 'render_fungus',
                                  'build_plume_site', 'plume_alpha', 'render_plume_site', 'Cave')}
R1_SPARK_LIST, R1_SPARK_ENV = C.spark_list, C.spark_env
R1P = {'ERUPT': [dict(e) for e in C.ERUPT], 'EV': dict(C.EV)}


def Lstill(view):
    if view not in LSTILL:
        LSTILL[view] = lab_of(C.still(view).astype(np.float64) / 255)[..., 0]
    return LSTILL[view]


# =============================================================== 4 eruption (params) + 1 site search
EV2 = dict(C.EV, sigma=1.3, glow_sigma=1.5, glow_a=0.20, hold=0.60, stagger=60.0, dome=10.0, rim=-5.0, hl=8.0, burst_dL=18.0,
           burst_r=(3.5, 6.0), burst=150.0, crater=-6.0)
E2_ANGLES, E2_V0 = [-17, -5, 8, 19], [62, 74, 57, 68]
SITE_FILE = BUILD / 'e1-site.json'


def spark_list2(E):
    out = []
    for i, (ang, v0) in enumerate(zip(E['angles'], E['v0'])):
        life = EV2['life'][0] + (EV2['life'][1] - EV2['life'][0]) * ((i * PHI + 0.3) % 1.0)
        out.append(dict(i=i, a=math.radians(ang), v0=float(v0), t_launch=EV2['swell'] + EV2['tension'] + i * EV2['stagger'], life=life))
    return out


def spark_env2(sp, tau):
    v = tau / sp['life']
    if v < 0 or v >= 1:
        return 0.0
    if v < EV2['hold']:
        return 1.0
    w = (v - EV2['hold']) / (1 - EV2['hold'])
    return (1 - w) ** 2


def footprint_r():
    return max(EV2['sigma'] * math.sqrt(2 * math.log(510)), EV2['glow_sigma'] * math.sqrt(2 * math.log(EV2['glow_a'] * 510))) + 1.0


def ring_r():
    return EV2['burst_r'][1] + 3 * 0.7 + 1.0


def path_offsets(E):
    pts = []
    for sp in spark_list2(E):
        for tau in np.arange(0, sp['life'] + 1, 1.0):
            ox, oy = C.spark_pos(sp, tau / 1000.0, 1.0)
            pts.append((ox, oy - 2.0))
    return np.array(pts)


def actor_union_desktop():
    p = BUILD / 'actor-union-desktop-720.npy'
    if p.exists():
        return np.load(p)
    B2.globals2()
    cast = M1.Cast('desktop')
    U = np.zeros((cast.H, cast.W), bool)
    for k in range(M1.NF):
        if k % 60 == 0:
            stop_check('site/actors/k=%d' % k)
        sh, ring, layers = cast.overlay(k)
        U |= (sh > 0.002) | (ring > 0.002)
        for rgb, a, (dx, dy) in layers:
            h, w = a.shape
            ya, xa, yb, xb = max(0, dy), max(0, dx), min(U.shape[0], dy + h), min(U.shape[1], dx + w)
            if yb > ya and xb > xa:
                U[ya:yb, xa:xb] |= a[ya - dy:yb - dy, xa - dx:xb - dx] > 0.002
    np.save(p, U)
    return U


def stage_site():
    """search the E1 site: the whole event footprint (sparks incl. glow + AA, burst ring) must clear hotspots >= 2 px, walk/lanes/dots
    >= 3 px, non-pool (walls, boulders) >= 1 px, and the union of every actor pixel over the whole 12 s cast loop >= 6 px."""
    M = C.masks('desktop')
    walk = M['route'] | M['lane'] | M['pellets']
    d_walk = ndimage.distance_transform_edt(~walk)
    d_np = ndimage.distance_transform_edt(M['pool'])
    d_hot = ndimage.distance_transform_edt(~HOT['desktop'])
    U = actor_union_desktop()
    d_act = ndimage.distance_transform_edt(~U)
    E0 = dict(R1P['ERUPT'][0], angles=E2_ANGLES, v0=E2_V0)
    off = path_offsets(E0)
    rf, rr = footprint_r(), ring_r()
    x0, y0 = R1P['ERUPT'][0]['xy']
    cands = []
    ys_, xs_ = np.nonzero(M['pool'] & (d_np >= rr + 1))
    fx0, fy0, fx1, fy1 = C.FIXED_CROP
    for y, x in zip(ys_, xs_):
        if not (max(fx0, 858) <= x <= min(fx1 - 4, 1222) and fy0 + 4 <= y <= min(fy1 - 4, 490)):     # phone camera AND fixed crop
            continue
        co = np.stack([y + off[:, 1], x + off[:, 0]])
        m = {'hot': float(ndimage.map_coordinates(d_hot, co, order=1).min()) - rf,
             'walk': float(ndimage.map_coordinates(d_walk, co, order=1).min()) - rf,
             'nonpool_incl_boulders': float(ndimage.map_coordinates(d_np, co, order=1).min()) - rf,
             'actor_all_720': float(ndimage.map_coordinates(d_act, co, order=1).min()) - rf,
             'ring_hot': float(d_hot[y, x]) - rr, 'ring_nonpool': float(d_np[y, x]) - rr}
        if m['walk'] >= 3 and m['nonpool_incl_boulders'] >= 3 and m['ring_nonpool'] >= 1 and m['actor_all_720'] >= 6:
            cands.append((-min(m['hot'], m['ring_hot']), int(x), int(y), m, True))
    if not cands:
        raise SystemExit('no E1 site in the phone camera + fixed crop clears walk/non-pool/actors: blocker')
    cands.sort(key=lambda c: c[0])
    _, x, y, m, phone = cands[0]
    res = {'site': [x, y], 'moved_px': round(math.hypot(x - x0, y - y0), 2), 'from': [x0, y0], 'margins_px': {k: round(v, 2) for k, v in m.items()},
           'phone_visible': phone, 'footprint_radius_px': round(rf, 2), 'ring_radius_px': round(rr, 2), 'candidates_ok': len(cands),
           'hotspot_margin_requested_px': 2.0, 'hotspot_margin_met': bool(min(m['hot'], m['ring_hot']) >= 2.0),
           'search': 'every pool px inside the phone camera AND the fixed crop; walk>=3, non-pool incl. boulders>=3, actors>=6; max hotspot margin',
           'actor_union': 'every actor pixel (sprites, shadows, separation rings) over all 720 frames of the 12 s cast loop'}
    SITE_FILE.write_text(json.dumps(res, indent=1), encoding='utf8')
    log('- %s site: E1 %s -> %s (%.1f px), margins %s, phone-visible %s, %d feasible candidates' % (time.strftime('%H:%M'), [x0, y0], [x, y],
                                                                                                   res['moved_px'], res['margins_px'], phone, len(cands)))
    print(json.dumps(res, indent=1))


def apply_params():
    s = json.loads(SITE_FILE.read_text(encoding='utf8'))
    C.ERUPT[:] = [dict(site='E1', xy=tuple(float(v) for v in s['site']), t0=1500.0, angles=E2_ANGLES, v0=E2_V0)]
    C.EV.clear(); C.EV.update(EV2)
    C.spark_list = spark_list2
    C.spark_env = spark_env2


def render_eruption2(out, view, t_ms, lab_still, on=True):
    z = C.Z[view]
    centres = []
    if not on:
        return centres
    hot = HOT[view]
    for E in C.ERUPT:
        st = C.eruption_state(E, t_ms)
        if st is None:
            continue
        x, y = M1.to_view(view, *E['xy'])
        key = (view, E['site'], 'r2')
        if key not in C.SURR:
            yy, xx = np.mgrid[int(y - 14 * z):int(y + 14 * z), int(x - 14 * z):int(x + 14 * z)]
            d = np.hypot(xx - x, yy - y)
            ring = (d >= 8 * z) & (d <= 12 * z)
            C.SURR[key] = float(np.median(lab_still[yy[ring], xx[ring], 0]))
        sur = C.SURR[key]
        Lcap = min(sur + EV2['L_add'], EV2['L_cap'])
        x0, y0, x1, y1 = C.erupt_window(view, E)
        x0, y0 = max(0, x0), max(0, y0)
        win = out[y0:y1, x0:x1]
        lab0 = lab_of(win)
        lab = lab0.copy()
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
        d = np.hypot(xx - x, yy - y)
        dL = np.zeros(win.shape[:2])
        if st['bubble']:
            rr, e = st['bubble']; rr *= z
            dome = EV2['dome'] * e * np.exp(-(d ** 2) / (2 * (0.6 * rr) ** 2))
            rim = EV2['rim'] * e * np.exp(-((d - rr) ** 2) / (2 * (0.45 * z) ** 2))
            hl = EV2['hl'] * e * np.exp(-((xx - x + 0.3 * rr) ** 2 + (yy - y + 0.35 * rr) ** 2) / (2 * (0.28 * rr + 0.3 * z) ** 2))
            dL += dome + rim + hl
        if st['burst']:
            v = 1 - st['burst'][1]
            rr = (EV2['burst_r'][0] + (EV2['burst_r'][1] - EV2['burst_r'][0]) * v) * z
            dL += EV2['burst_dL'] * (1 - v) ** 1.5 * np.exp(-((d - rr) ** 2) / (2 * (0.7 * z) ** 2))
        if st['settle'] is not None:
            dL += EV2['crater'] * st['settle'] * np.exp(-(d ** 2) / (2 * (1.6 * z) ** 2))
        Lb = lab[..., 0] + dL
        lab[..., 0] = np.where(dL > 0, np.minimum(Lb, np.maximum(Lcap, lab0[..., 0])), Lb)
        for sp, tau, env, hue in st['sparks']:
            ox, oy = C.spark_pos(sp, tau / 1000.0, z)
            cx, cy = x + ox, y + oy - 2.0 * z
            centres.append((sp['i'], cx, cy, env))
            d2 = (xx - cx) ** 2 + (yy - cy) ** 2
            al = env * np.clip(np.exp(-d2 / (2 * (EV2['sigma'] * z) ** 2)) + EV2['glow_a'] * np.exp(-d2 / (2 * (EV2['glow_sigma'] * z) ** 2)), 0, 1)
            h = math.radians(hue)
            tgt = np.array([Lcap, EV2['chroma'] * math.cos(h), EV2['chroma'] * math.sin(h)])
            lab = lab * (1 - al[..., None]) + tgt[None, None, :] * al[..., None]
        hw = hot[y0:y1, x0:x1]
        lab = np.where(hw[..., None], lab0, lab)                     # additive layers never touch source hotspot pixels
        ch = np.abs(lab0 - lab).max(-1) > 0.02
        out[y0:y1, x0:x1] = np.where(ch[..., None], rgb_safe(lab), win)
    return centres


# =============================================================== 2 rocks
RING_PX = 4.0


def build_rock2(name, P, view, I, lab, M):
    z = C.Z[view]
    bx0, by0, bx1, by1 = P['bbox']
    (vx0, vy0), (vx1, vy1) = M1.to_view(view, bx0, by0), M1.to_view(view, bx1, by1)
    lbl, n = ndimage.label(M['boulders'], np.ones((3, 3)))
    sel = [j for j in np.unique(lbl[int(vy0):int(math.ceil(vy1)) + 1, int(vx0):int(math.ceil(vx1)) + 1]) if j]
    sizes = ndimage.sum(np.ones_like(lbl), lbl, sel)
    sel = [sel[int(np.argmax(sizes))]]
    comp = np.isin(lbl, sel)
    others = M['boulders'] & ~comp
    ys, xs = np.nonzero(comp)
    pad = int(math.ceil((RING_PX + 6) * z + P['bob'] * z + 3))
    x0, y0, x1, y1 = max(0, xs.min() - pad), max(0, ys.min() - pad), min(I.shape[1], xs.max() + pad + 1), min(I.shape[0], ys.max() + pad + 1)
    Ic = I[y0:y1, x0:x1]; Lc = lab[y0:y1, x0:x1, 0]; cm = comp[y0:y1, x0:x1]
    oth = ndimage.binary_dilation(others[y0:y1, x0:x1], disk(max(1, int(round(1.5 * z)))))     # neighbouring fixed stones + their rim
    blocked = C.walk_block(view, M)[y0:y1, x0:x1] | oth
    hole = ndimage.binary_dilation(cm, disk(int(math.ceil(RING_PX * z)))) & ~blocked
    # inpaint from lava only: the neighbouring stones (+ rim) are marked unknown too, then pasted back unchanged
    B = C.telea((Ic * 255 + 0.5).astype(np.uint8), hole | oth, r=max(3, int(3 * z))).astype(np.float64) / 255
    outer = ndimage.binary_dilation(hole, disk(max(2, int(2 * z)))) & ~hole & M['pool'][y0:y1, x0:x1] & ~oth
    Lring = float(np.median(Lc[outer]))
    labB = lab_of(B)
    labB[..., 0] = np.where(hole, np.minimum(labB[..., 0], Lring), labB[..., 0])
    B = np.where(hole[..., None], rgb_safe(labB), Ic)
    a, F = C.exact_alpha(Ic, B, cm.astype(np.float64), hole)
    cy, cx = ndimage.center_of_mass(cm)
    # feather: full layer inside the hole shrunk by 1.5 px, blending to the (moving) lava at the hole edge
    dh = ndimage.distance_transform_edt(hole)
    feather = np.clip((dh - 0.5) / (1.5 * z), 0, 1)
    A = C.Assets()
    A.__dict__.update(name=name, P=P, view=view, z=z, roi=(x0, y0, x1, y1), a=a, F=F, B=B, hole=hole, comp=cm, c=(cy, cx), I=Ic, Lring=Lring,
                      Lrock=float(np.median(Lc[cm])), still_max=ndimage.maximum_filter(Lc, size=int(2 * 6 * z + 1)), pool=M['pool'][y0:y1, x0:x1],
                      sel=[int(j) for j in sel], feather=feather, hot=HOT[view][y0:y1, x0:x1], Lsrc=Lc, others=oth)
    return A


def render_rock2(A, t_ms, under, on=True, plate=None, lip=True):
    B = A.B if plate is None else plate
    dy, th = C.rock_pose(A, t_ms, on)
    H, W_ = A.a.shape
    yy, xx = np.mgrid[0:H, 0:W_].astype(np.float64)
    cy, cx = A.c
    u, v = xx - cx, yy - cy - dy
    c, s = math.cos(-th), math.sin(-th)
    co = np.stack([cy + s * u + c * v, cx + c * u - s * v])
    pa = np.clip(ndimage.map_coordinates(A.a, co, order=3, mode='constant', cval=0.0), 0, 1)
    pf = np.stack([ndimage.map_coordinates(A.F[..., k] * A.a, co, order=3, mode='constant', cval=0.0) for k in range(3)], -1)
    A.last_body = ndimage.map_coordinates(A.comp.astype(np.float64), co, order=1, mode='constant', cval=0.0)   # moved opaque body only
    lay = np.clip(B * (1 - pa[..., None]) + np.clip(pf, 0, None), 0, 1)
    sink = max(0.0, dy / (A.P['bob'] * A.z)) if on else 0.0
    if lip and sink > 0:
        sil = pa > 0.5
        dd = ndimage.distance_transform_edt(~sil)
        lipm = (dd > 0) & (dd <= 1.2 * A.z) & A.pool & ~A.hot & ~A.others
        lab = lab_of(lay)
        Ln = np.minimum(lab[..., 0] + 4.0 * sink, np.maximum(A.still_max, lab[..., 0]))    # capped at the still max within 6 px; hotspots skipped
        lab[..., 0] = np.where(lipm, Ln, lab[..., 0])
        lay = np.where(lipm[..., None], rgb_safe(lab), lay)
    f = A.feather[..., None] if plate is None else np.where(A.hole, 1.0, 0.0)[..., None]
    out = np.where(A.hole[..., None], under * (1 - f) + lay * f, under)
    return out, pa


# =============================================================== 3 plants: per-stem roots/phases, rigid caps/orbs
def segment_plants(A, kind):
    core = A.core
    H, W_ = core.shape
    yy = np.arange(H)[:, None] * np.ones((1, W_))
    lbl, n = ndimage.label(core, np.ones((3, 3)))
    bottoms = ndimage.maximum(yy, lbl, range(1, n + 1)) if n else []
    gb = max(bottoms) if n else 0
    # anchor clusters: the bottom 2 rows of every component that reaches within 10 px of the group's lowest root
    anch = np.zeros_like(core)
    riders = []
    for j, b in zip(range(1, n + 1), bottoms):
        if kind == 'vertical' and b < gb - 10:
            riders.append(j); continue
        anch |= (lbl == j) & (yy >= b - 1)
    al, na = ndimage.label(ndimage.binary_dilation(anch, np.ones((1, 2))) & core, np.ones((3, 3)))
    base_off = np.zeros(1)
    if kind == 'vertical':
        best = (0, None)
        for r in range(int(gb) - 12, int(gb) - 2):
            rl, rn = ndimage.label(core[r])
            if rn > best[0]:
                best = (rn, r)
        if best[1] is not None and best[0] > na:
            r = best[1]
            rl, rn = ndimage.label(core[r])
            al = np.zeros(core.shape, int); al[r] = rl; na = rn
    
    stem_id = np.zeros(core.shape, int); geo = np.full(core.shape, np.inf)
    cost = np.where(core, 1.0, 1e6)
    for i in range(1, na + 1):
        g, _ = MCP_Geometric(cost, fully_connected=True).find_costs(list(zip(*np.nonzero(al == i))))
        better = core & (g < geo)
        geo = np.where(better, g, geo); stem_id = np.where(better, i, stem_id)
    anchored = core & np.isfinite(geo) & (geo < 1e5)
    if kind == 'vertical' and na and (al > 0).any():
        r = int(np.nonzero((al > 0).any(1))[0][0])
        geo = np.where(anchored, geo + (gb - r), geo)                      # distance from the ground = seed height + geodesic above it
        below = core & (yy > r)
        geo = np.where(below, gb - yy, geo)
    # rigid pieces: caps (fA/fB) or orbs (fE) = the thick parts (opening removes stems/tendrils)
    rad = 2 if kind == 'vertical' else 3
    thick = ndimage.binary_opening(core, disk(rad)) & anchored
    pl, npc = ndimage.label(thick, np.ones((3, 3)))
    h_stem = np.ones(na + 1)
    for i in range(1, na + 1):
        m = anchored & (stem_id == i)
        h_stem[i] = max(float(geo[m].max()) if m.any() else 1.0, 4.0)
    pieces = []
    for p in range(1, npc + 1):
        m = pl == p
        if m.sum() < (8 if kind == 'vertical' else 30):
            continue
        ids, cnt = np.unique(stem_id[m], return_counts=True)
        sid = int(ids[np.argmax(cnt)])
        gmin = float(geo[m].min())
        pieces.append((m, sid, gmin))
        if kind == 'vertical':
            h_stem[sid] = min(h_stem[sid], max(gmin, 4.0)) if h_stem[sid] > 0 else max(gmin, 4.0)
    s = np.zeros(core.shape); ph = np.zeros(core.shape)
    phases = {i: 1.6 * (((i * PHI) % 1.0) - 0.5) for i in range(1, na + 1)}            # per-stem phase spread over 1.6 rad
    hs = h_stem if kind == 'vertical' else np.maximum(h_stem, 30.0)          # fE: each tendril/spine normalised by its own length (>= 30 px)
    for i in range(1, na + 1):
        m = anchored & (stem_id == i)
        s = np.where(m, np.clip(geo / hs[i], 0, 1), s); ph = np.where(m, phases[i], ph)
    for m, sid, gmin in pieces:                                                       # rigid: the value at the attachment point
        s = np.where(m, min(1.0, gmin / hs[sid]), s); ph = np.where(m, phases[sid], ph)
    # riders (floating caps with a stem too faint to segment): rigid, carried by the nearest anchored pixel's value
    if riders:
        _, (iy, ix) = ndimage.distance_transform_edt(~anchored, return_indices=True)
        for j in riders:
            m = lbl == j
            k = np.argmax(np.where(m, -yy, -1e9))
            ry, rx = np.unravel_index(np.argmax(np.where(m, yy, -1)), m.shape)
            s = np.where(m, s[iy[ry, rx], ix[ry, rx]], s); ph = np.where(m, ph[iy[ry, rx], ix[ry, rx]], ph)
    # extend to the ROI (nearest segmented pixel) so the soft edge rides with its piece
    seg = anchored | np.isin(lbl, riders)
    _, (iy, ix) = ndimage.distance_transform_edt(~seg, return_indices=True)
    A.s = s[iy, ix]; A.phi = ph[iy, ix]
    A.stem_id = np.where(seg, stem_id, 0)[iy, ix] * 1
    A.pieces = [(m, sid) for m, sid, _ in pieces]
    A.n_stems = na; A.phases = phases; A.anchors = anch & core
    A.seg = seg


def build_fungus2(name, P, I, lab, M, W_under=None):
    A = R1['build_fungus'](name, P, I, lab, M, W_under)
    segment_plants(A, P['mode'])
    return A


def fungus_disp2(A, t_ms, amp=None):
    P = A.P
    w = 2 * np.pi * t_ms / P['period']
    amp = P['amp'] if amp is None else amp
    dx = amp * A.s ** 2 * np.sin(w + P['phase'] + A.phi - P['lag'] * A.s)
    dy = -dx ** 2 / (2 * max(A.h, 1.0))
    return dx, dy


def render_fungus2(A, t_ms, under, amp=None, plate=None):
    dx, dy = fungus_disp2(A, t_ms, amp)
    H, W_ = A.a.shape
    yy, xx = np.mgrid[0:H, 0:W_].astype(np.float64)
    ex, ey = dx.copy(), dy.copy()
    for _ in range(2):                                   # d(p) = D(p - d(p)): the displacement of the piece that lands on p
        co = np.stack([yy - ey, xx - ex])
        ex = ndimage.map_coordinates(dx, co, order=0, mode='nearest'); ey = ndimage.map_coordinates(dy, co, order=0, mode='nearest')
    co = np.stack([yy - ey, xx - ex])
    pa = ndimage.map_coordinates(A.a, co, order=1, mode='constant', cval=0.0)
    pf = np.stack([ndimage.map_coordinates(A.F[..., c] * A.a, co, order=1, mode='constant', cval=0.0) for c in range(3)], -1)
    return under * (1 - pa[..., None]) + pf, pa


# =============================================================== 5 steam: rising, curling, thinning puffs
PL2 = dict(spawn_ms=800.0, life_ms=6400.0, v0=8.0, decel=0.02, curl_amp=0.11, curl_period=5300.0, curl_k=11.0, a0=0.80, sig0=(2.4, 1.8),
           sig_k=(0.14, 0.08), base=(1330.0, 92.0), lean=0.06, edge_fade=4.0)
_NOISE = None


def noise_tile():
    global _NOISE
    if _NOISE is None:
        rng = np.random.default_rng(11)
        n = ndimage.gaussian_filter(rng.standard_normal((96, 96)), 2.2, mode='wrap')
        _NOISE = (n - n.min()) / (n.max() - n.min())
    return _NOISE


def plume_alpha2(A, t_ms, on=True):
    if not on:
        t_ms = 0.0
    P = PL2
    yy, xx = A.yy, A.xx
    X0, Y0, X1, Y1 = A.roi
    trans = np.ones(yy.shape)
    nt = noise_tile()
    first = int(math.floor((t_ms - P['life_ms']) / P['spawn_ms'])) - 1
    last = int(math.floor(t_ms / P['spawn_ms']))
    for i in range(first, last + 1):
        ts = i * P['spawn_ms']
        age = (t_ms - ts) / 1000.0
        if age < 0 or age * 1000 > P['life_ms']:
            continue
        life = P['life_ms'] / 1000.0
        h = P['v0'] * (age - 0.5 * P['decel'] * age * age)
        cx = P['base'][0] + P['lean'] * h + P['curl_amp'] * h * math.sin(2 * math.pi * ts / P['curl_period'] + h / P['curl_k'])
        cy = P['base'][1] - 2.0 - h
        sx, sy = P['sig0'][0] + P['sig_k'][0] * h, P['sig0'][1] + P['sig_k'][1] * h
        amp = P['a0'] * smoothstep(0.0, 0.5, age) * (1 - age / life) ** 1.3
        g = np.exp(-((xx - cx) ** 2 / (2 * sx ** 2) + (yy - cy) ** 2 / (2 * sy ** 2)))
        ox, oy = int((i * 37) % 96), int((i * 53) % 96)
        tex = nt[(np.round(yy - cy).astype(int) + oy) % 96, (np.round(xx - cx).astype(int) + ox) % 96]
        a = np.clip(amp * g * (0.25 + 1.5 * tex), 0, 0.9)
        trans *= 1 - a
    al = 1 - trans
    e = P['edge_fade']
    al *= smoothstep(Y0, Y0 + e + 6, yy) * smoothstep(X0, X0 + e, xx) * smoothstep(X1 - 1, X1 - 1 - e, xx) * smoothstep(Y1 - 1, Y1 - 1 - e, yy)
    return al, A.S2[None, None, :] * al[..., None]


def build_plume_site2(I, lab, M):
    A = R1['build_plume_site'](I, lab, M)
    A.S2 = np.quantile(A.Fp[A.al > 0.3], 0.8, axis=0)                   # the lit steam colour of the bake (80th percentile), not its dark median
    return A


def render_plume_site2(A, t_ms, board_win, plume_on=True, fungus_on=True, plate=None):
    Wp = A.W if plate is None else plate
    al, pp = plume_alpha2(A, t_ms, plume_on)
    support = A.hole | (al > 0.004)
    under = np.where(support[..., None], Wp * (1 - al[..., None]) + pp, board_win)
    fB = A.fB
    X0, Y0 = A.roi[0], A.roi[1]
    fx0, fy0, fx1, fy1 = fB.roi
    sub = under[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0]
    comp, pa = render_fungus2(fB, t_ms, sub, amp=None if fungus_on else 0.0)
    under[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = np.where(fB.hole[..., None], comp, sub)
    return under, al


# =============================================================== the r2 stack with honest bookkeeping
class Cave2(R1['Cave']):
    def __init__(self, view):
        super().__init__(view)
        self.hot = HOT[view]
        self.Ls = Lstill(view)

    def apply(self, board_u8, t_ms, on=None, plates=None):
        on = on or {}
        plates = plates or {}
        out = board_u8.astype(np.float64) / 255
        own = {k: np.zeros(out.shape[:2], bool) for k in ('rock', 'rock_opaque', 'erupt', 'plume', 'fungi')}
        for name, A in self.rocks.items():
            x0, y0, x1, y1 = A.roi
            w, pa = C.render_rock(A, t_ms, out[y0:y1, x0:x1], on=on.get(name, True), plate=plates.get(name))
            out[y0:y1, x0:x1] = w
            own['rock'][y0:y1, x0:x1] |= A.hole
            own['rock_opaque'][y0:y1, x0:x1] |= A.last_body > 0.5
        before = out.copy()
        C.render_eruption(out, self.view, t_ms, self.lab, on=on.get('E1', True))
        own['erupt'] |= np.abs(out - before).max(-1) > 0
        if self.plume is not None:
            A = self.plume
            x0, y0, x1, y1 = A.roi
            w, al = C.render_plume_site(A, t_ms, out[y0:y1, x0:x1], plume_on=on.get('P1', True), fungus_on=on.get('fB', True), plate=plates.get('P1'))
            out[y0:y1, x0:x1] = w
            own['plume'][y0:y1, x0:x1] |= A.hole | (al > 0.004)
            fx0, fy0, fx1, fy1 = A.fB.roi
            own['fungi'][fy0:fy1, fx0:fx1] |= A.fB.hole
        for name, A in self.fungi.items():
            x0, y0, x1, y1 = A.roi
            under = np.where(A.hole[..., None], plates.get(name, A.B), out[y0:y1, x0:x1])
            comp, pa = C.render_fungus(A, t_ms, under, amp=None if on.get(name, True) else 0.0)
            out[y0:y1, x0:x1] = np.where(A.hole[..., None], comp, out[y0:y1, x0:x1])
            own['fungi'][y0:y1, x0:x1] |= A.hole
        # final guard on source hotspot pixels (not under an opaque rock): L* <= still + 0.9. Counted, never silent.
        ownu = own['rock'] | own['erupt'] | own['plume'] | own['fungi']
        gm = self.hot & ownu & ~own['rock_opaque']
        self.guard = {'px': 0, 'max_excess': 0.0}
        if gm.any():
            ys, xs = np.nonzero(gm)
            lab = lab_of(out[ys, xs][None])[0]
            ex = lab[:, 0] - (self.Ls[ys, xs] + 0.9)
            bad = ex > 0
            if bad.any():
                self.guard = {'px': int(bad.sum()), 'max_excess': round(float(ex.max()), 3)}
                lab[bad, 0] = self.Ls[ys, xs][bad] + 0.9
                out[ys[bad], xs[bad]] = rgb_safe(lab[bad][None])[0]
        return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), own


def install():
    apply_params()
    C.render_eruption = render_eruption2
    C.build_rock, C.render_rock = build_rock2, render_rock2
    C.build_fungus, C.fungus_disp, C.render_fungus = build_fungus2, fungus_disp2, render_fungus2
    C.build_plume_site, C.plume_alpha, C.render_plume_site = build_plume_site2, plume_alpha2, render_plume_site2
    C.Cave = Cave2


if __name__ == '__main__':
    args = list(sys.argv[1:])
    view = None
    if '--view' in args:
        i = args.index('--view'); view = args[i + 1]; del args[i:i + 2]
    try:
        for s in args:
            stop_check(s)
            if s == 'site':
                stage_site(); continue
            install()
            spec = importlib.util.spec_from_file_location('cave_r2_stages', WORK / 'cave_r2_stages.py')
            m = importlib.util.module_from_spec(spec); sys.modules['cave2'] = sys.modules[__name__]; spec.loader.exec_module(m)
            m.run(s, view)
    except C.Stop as e:
        print('STOPPED:', e); sys.exit(3)

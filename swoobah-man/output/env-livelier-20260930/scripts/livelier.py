"""livelier.py -- the ONE stronger-motion variant, as in-memory patches on the frozen isolated-r3 stack (codotty, 2026-09-30).

    I3 = lv_common.load_candidate(); import livelier; livelier.install_livelier(I3)      (only in the variant process)

Changes (see DELTA.md): fE bend (per-stem amp/lag, gust waveform, delayed rigid pieces with rotation), R-c heavy two-sided
tilt, R-a burst-driven heavy nudge, E1 ballistic arcs (same event/cores/brightness), P1 animated original bake + rising
puffs. Everything else is the isolated-r3 code path, untouched.
"""
import os, sys
sys.dont_write_bytecode = True
import math, json
import numpy as np
from scipy import ndimage
from pathlib import Path

LV = Path(__file__).resolve().parents[1]

# ------------------------------------------------------------------ parameters (single source; copied into manifest.json)
FE = dict(amp_orb=5.6, amp_other_scale=1.3, lag_orb=0.9, harm2=0.22, harm2_phase=-0.6, delay_ms_per_400px=110.0, delay_clip=(0.3, 1.2),
          rot_gain=0.9, rot_cap_deg=8.0, hole_amp=6.6, root_y=660.0, map_sigma=2.5)
RC = dict(deg=(6.0, -3.5), sink=2.0, half_ms=6000.0, rest0=0.06, rise_end=0.40, hold_end=0.50, ret_end=0.93, ring_px=6.0)
RA = dict(burst_ms=2550.0, deg=6.0, sink=1.4, attack=450.0, hold=150.0, recover=2400.0, cap_deg=8.0, lip_bob=2.8)
SP = dict(k=1.5, g=45.0, angles=[-16, -5, 7, 17], v0=[112.0, 126.0, 118.0, 104.0], life=[1650.0, 1900.0, 1750.0, 1550.0], hold=0.55,
          site=(1142.0, 403.0))   # family B of probe2 (A_wide did not fit the pool anywhere); site 10.6 px from r2 (1149, 411), same pool
ST = dict(roi=(1296, 8, 1364, 110), vent_y=94.0, curl_amp=3.2, curl_h=(6.0, 44.0), curl_lambda=46.0, curl_T=4600.0, sway_amp=1.0,
          sway_T=9000.0, dens=0.14, dens_h=(8.0, 16.0), dens_v=9.0, dens_scale=0.7,
          puff_every=1300.0, puff_life=6500.0, puff_h0=30.0, puff_v=9.0, puff_dec=0.30, puff_a0=0.50, puff_sig0=(4.5, 3.6),
          puff_sigk=(0.16, 0.10), puff_amax=0.85, edge=4.0, walk_clear=(2.0, 4.0))


def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def smoother(x):
    x = min(1.0, max(0.0, x))
    return x * x * x * (x * (6 * x - 15) + 10)


_NORM = None


def gust(th):
    global _NORM
    if _NORM is None:
        g = np.linspace(0, 2 * np.pi, 4001)
        _NORM = float(np.abs(np.sin(g) + FE['harm2'] * np.sin(2 * g + FE['harm2_phase'])).max())
    return (np.sin(th) + FE['harm2'] * np.sin(2 * th + FE['harm2_phase'])) / _NORM


# ================================================================== plants: fE
def prep_fE(A):
    """per-stem amp/lag maps (smoothed across stem seams), piece pivots/delays. Pure function of the frozen fE assets."""
    big = [sid for m, sid in A.pieces if m.sum() > 300]
    orb_stem = max(set(big), key=big.count) if big else -1
    amp = np.where(A.stem_id == orb_stem, FE['amp_orb'], A.P['amp0'] * FE['amp_other_scale'])
    lag = np.where(A.stem_id == orb_stem, FE['lag_orb'], A.P['lag'])
    A.amp_map = ndimage.gaussian_filter(amp, FE['map_sigma'], mode='nearest')
    A.lag_map = ndimage.gaussian_filter(lag, FE['map_sigma'], mode='nearest')
    A.orb_stem = orb_stem
    A.piece_meta = []
    for q, (m, sid) in enumerate(A.pieces):
        ys, xs = np.nonzero(m)
        py = float(ys.max())
        px = float(xs[ys >= py - 2].mean())
        delay = FE['delay_ms_per_400px'] * float(np.clip(m.sum() / 400.0, *FE['delay_clip']))
        r = max(FE['root_y'] - (py + A.roi[1]), 20.0)
        A.piece_meta.append(dict(q=q, pivot=(px, py), delay=delay, r=r, px=int(m.sum()), stem=int(sid)))
    H, W_ = A.a.shape
    A.gy, A.gx = np.mgrid[0:H, 0:W_].astype(np.float64)


def disp_fE(A, t_ms, amp_on=True):
    P = A.P
    w = 2 * np.pi * t_ms / P['period']
    if not amp_on:
        z = np.zeros(A.a.shape)
        return z, z
    dx = A.amp_map * A.s ** 2 * gust(w + P['phase'] + A.phi - A.lag_map * A.s)
    dy = -dx ** 2 / (2 * max(A.h, 1.0))
    return dx, dy


def render_fE(A, t_ms, under, amp=None, plate=None):
    on = not (amp is not None and amp == 0.0)
    dx, dy = disp_fE(A, t_ms, on)
    yy, xx = A.gy, A.gx
    wsum = np.zeros(A.a.shape)
    for w, m in A.piece_w:
        wsum += w
    wrest = np.clip(1 - wsum, 0, 1)
    ex, ey = dx.copy(), dy.copy()
    for _ in range(2):
        co = np.stack([yy - ey, xx - ex])
        ex = ndimage.map_coordinates(dx, co, order=0, mode='nearest'); ey = ndimage.map_coordinates(dy, co, order=0, mode='nearest')
    co = np.stack([yy - ey, xx - ex])
    ar = A.a * wrest
    pa = ndimage.map_coordinates(ar, co, order=1, mode='constant', cval=0.0)
    pf = np.stack([ndimage.map_coordinates(A.F[..., c] * ar, co, order=1, mode='constant', cval=0.0) for c in range(3)], -1)
    A.last_piece = []
    for (w, m), pm in zip(A.piece_w, A.piece_meta):
        ys, xs = np.nonzero(m)
        ddx, ddy = disp_fE(A, t_ms - pm['delay'], on)                  # the rigid piece follows its attachment LATER (inertia)
        sx, sy = float(ddx[ys, xs].mean()), float(ddy[ys, xs].mean())
        th = float(np.clip(FE['rot_gain'] * 2.0 * sx / pm['r'], -math.radians(FE['rot_cap_deg']), math.radians(FE['rot_cap_deg'])))
        px, py = pm['pivot']
        u, v = xx - (px + sx), yy - (py + sy)
        c, s = math.cos(th), math.sin(th)
        ci = np.stack([py - s * u + c * v, px + c * u + s * v])         # inverse rigid map (rotate about pivot, then translate)
        aw = A.a * w
        pa += ndimage.map_coordinates(aw, ci, order=1, mode='constant', cval=0.0)
        pf += np.stack([ndimage.map_coordinates(A.F[..., k] * aw, ci, order=1, mode='constant', cval=0.0) for k in range(3)], -1)
        A.last_piece.append((sx, sy, math.degrees(th)))
    sc = 1.0 / np.maximum(1.0, pa)
    pa = pa * sc; pf = pf * sc[..., None]
    return under * (1 - pa[..., None]) + pf, pa


# ================================================================== stones
def pose_Rc(t_ms):
    u = (t_ms % (2 * RC['half_ms'])) / RC['half_ms']
    half = int(u); f = u - half
    if f < RC['rest0']:
        p = 0.0
    elif f < RC['rise_end']:
        p = smoother((f - RC['rest0']) / (RC['rise_end'] - RC['rest0']))
    elif f < RC['hold_end']:
        p = 1.0
    elif f < RC['ret_end']:
        p = 1.0 - smoother((f - RC['hold_end']) / (RC['ret_end'] - RC['hold_end']))
    else:
        p = 0.0
    return RC['sink'] * p, math.radians(RC['deg'][half]) * p


def nudge_Ra(t_ms):
    tau = t_ms - RA['burst_ms']
    if tau < 0:
        return 0.0
    if tau < RA['attack']:
        x = tau / RA['attack']; return 1 - (1 - x) ** 3
    if tau < RA['attack'] + RA['hold']:
        return 1.0
    x = (tau - RA['attack'] - RA['hold']) / RA['recover']
    return 1.0 - smoother(x) if x < 1 else 0.0


# ================================================================== sparks
def spark_list_L(E):
    EV = _C.EV
    return [dict(i=i, a=math.radians(ang), v0=float(v0), t_launch=EV['swell'] + EV['tension'] + i * EV['stagger'], life=float(life))
            for i, (ang, v0, life) in enumerate(zip(SP['angles'], SP['v0'], SP['life']))]


def spark_env_L(sp, tau):
    v = tau / sp['life']
    if v < 0 or v >= 1:
        return 0.0
    if v < SP['hold']:
        return 1.0
    return (1 - (v - SP['hold']) / (1 - SP['hold'])) ** 2


def spark_pos_L(sp, tau_s, z):
    k, g = SP['k'], SP['g']
    q = (1 - math.exp(-k * tau_s)) / k
    vx0, vy0 = sp['v0'] * math.sin(sp['a']), sp['v0'] * math.cos(sp['a'])
    up = (vy0 + g / k) * q - g * tau_s / k
    return vx0 * q * z, -up * z


def path_pts(E=None, step_ms=1.0):
    pts = []
    for sp in spark_list_L(E):
        for tau in np.arange(0, sp['life'] + 1, step_ms):
            ox, oy = spark_pos_L(sp, tau / 1000.0, 1.0)
            pts.append((sp['i'], tau, ox, oy - 2.0))
    return np.array(pts)


def erupt_window_L(view, E):
    z = _C.Z[view]
    x, y = _C.M1.to_view(view, *E['xy'])
    p = path_pts(E, 10.0)
    rf = _X.footprint_r() + 2
    rr = _X.ring_r() + 2
    x0 = int(math.floor(x + min(p[:, 2].min() * z - rf, -rr)))
    x1 = int(math.ceil(x + max(p[:, 2].max() * z + rf, rr))) + 1
    y0 = int(math.floor(y + min(p[:, 3].min() * z - rf, -rr)))
    y1 = int(math.ceil(y + max(p[:, 3].max() * z + rf, rr))) + 1
    return x0, y0, x1, y1


# ================================================================== steam
def build_steam(Pm):
    X0, Y0, X1, Y1 = Pm.roi
    yy, xx = Pm.yy, Pm.xx
    rows = np.arange(Pm.al.shape[0])
    wsum = Pm.al.sum(1)
    ok = wsum > 1.0
    cxr = (Pm.al * xx).sum(1)[ok] / wsum[ok]
    yr = (rows + Y0)[ok]
    sel = (yr >= 50) & (yr <= 92)
    b, a = np.polyfit(yr[sel], cxr[sel], 1)
    Pm.st_centre = (float(a), float(b))                                  # x = a + b y (bake centre-line, extrapolated upward)
    Pm.st_h = ST['vent_y'] - yy
    Pm.st_col = (0.5 * (Pm.S + Pm.S2))
    Pm.st_pf = Pm.Fp * Pm.al[..., None]
    M = _C.masks('desktop')
    walk = M['route'] | M['lane'] | M['pellets']
    d = ndimage.distance_transform_edt(~walk)[Y0:Y1, X0:X1]
    Pm.st_walk = smoothstep(ST['walk_clear'][0], ST['walk_clear'][1], d)
    e = ST['edge']
    Pm.st_edge = smoothstep(X0, X0 + e, xx) * smoothstep(X1 - 1, X1 - 1 - e, xx) * smoothstep(Y0, Y0 + e + 2, yy)
    Pm.st_nt = _X.noise_tile()


def lat_of(h, t_ms):
    P = ST
    return (P['curl_amp'] * smoothstep(P['curl_h'][0], P['curl_h'][1], h) * np.sin(2 * np.pi * (h / P['curl_lambda'] - t_ms / P['curl_T']))
            + P['sway_amp'] * smoothstep(10.0, 50.0, h) * np.sin(2 * np.pi * t_ms / P['sway_T']))


def puff_states(t_ms):
    P = ST
    out = []
    first = int(math.floor((t_ms - P['puff_life']) / P['puff_every'])) - 1
    for i in range(first, int(math.floor(t_ms / P['puff_every'])) + 1):
        age = (t_ms - i * P['puff_every']) / 1000.0
        if age < 0 or age * 1000 > P['puff_life']:
            continue
        hh = P['puff_h0'] + P['puff_v'] * age - P['puff_dec'] * age * age
        life = P['puff_life'] / 1000.0
        amp = P['puff_a0'] * float(smoothstep(0.0, 0.8, age)) * (1 - float(smoothstep(0.5, 1.0, age / life)))
        out.append(dict(i=i, age=age, h=hh, amp=amp, jit=1.5 * math.sin(2.4 * i + 0.7)))
    return out


def steam_alpha(Pm, t_ms):
    X0, Y0, X1, Y1 = Pm.roi
    yy, xx, h = Pm.yy, Pm.xx, Pm.st_h
    lat = lat_of(h, t_ms)
    ci = np.stack([yy - Y0, xx - X0 - lat])
    al = ndimage.map_coordinates(Pm.al, ci, order=1, mode='constant', cval=0.0)
    pp = np.stack([ndimage.map_coordinates(Pm.st_pf[..., c], ci, order=1, mode='constant', cval=0.0) for c in range(3)], -1)
    s = ST['dens_scale']
    n = ndimage.map_coordinates(Pm.st_nt, np.stack([(yy + ST['dens_v'] * t_ms / 1000.0) * s, (xx - lat) * s]), order=1, mode='grid-wrap')
    D = 1.0 - ST['dens'] * smoothstep(ST['dens_h'][0], ST['dens_h'][1], h) * (1.0 - n)
    al = al * D; pp = pp * D[..., None]
    a_c, b_c = Pm.st_centre
    col = Pm.st_col
    Pm.last_puffs = []
    for p in puff_states(t_ms):
        cy = ST['vent_y'] - p['h']
        cx = a_c + b_c * cy + float(lat_of(np.array(p['h']), t_ms)) + p['jit']
        dh = max(p['h'] - ST['puff_h0'], 0.0)
        sx, sy = ST['puff_sig0'][0] + ST['puff_sigk'][0] * dh, ST['puff_sig0'][1] + ST['puff_sigk'][1] * dh
        g = np.exp(-((xx - cx) ** 2 / (2 * sx ** 2) + (yy - cy) ** 2 / (2 * sy ** 2)))
        ox, oy = (p['i'] * 37) % 96, (p['i'] * 53) % 96
        tex = ndimage.map_coordinates(Pm.st_nt, np.stack([yy - cy + oy, xx - cx + ox]), order=1, mode='grid-wrap')   # texture rides WITH the puff
        a = np.clip(p['amp'] * g * (0.6 + 0.8 * tex), 0, ST['puff_amax'])
        pp = pp * (1 - a[..., None]) + col[None, None, :] * a[..., None]
        al = al + a * (1 - al)
        Pm.last_puffs.append((round(cx, 2), round(cy, 2), round(p['amp'], 3)))
    k = Pm.st_edge * Pm.st_walk
    return al * k, pp * k[..., None]


def render_plume_site_L(A, t_ms, board_win, plume_on=True, fungus_on=True, plate=None):
    Wp = A.W if plate is None else plate
    if plume_on:
        al, pp = steam_alpha(A, t_ms)
    else:
        al, pp = A.al, A.Fp * A.al[..., None]
    base = np.where(A.hole[..., None], Wp, board_win)
    under = base * (1 - al[..., None]) + pp
    fB = A.fB
    X0, Y0 = A.roi[0], A.roi[1]
    fx0, fy0, fx1, fy1 = fB.roi
    sub = under[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0]
    comp, pa = _X.render_fungus2(fB, t_ms, sub, amp=None if fungus_on else 0.0)
    under[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = np.where(fB.hole[..., None], comp, sub)
    return under, al


# ================================================================== install
_C = _X = _I3 = None
_R = {}


def install_livelier(I3):
    global _C, _X, _I3
    _I3, _C, _X = I3, I3.C, I3.X
    C, X = _C, _X
    _R.update(rock_pose=C.rock_pose, render_fungus=C.render_fungus)
    base_pose = _R['rock_pose']

    def rock_pose_L(A, t_ms, on=True):
        if not on:
            return 0.0, 0.0
        if A.name == 'R-c':
            return pose_Rc(t_ms)
        if A.name == 'R-a':
            P0 = dict(A.P); A.P = A.P0
            try:
                dy0, th0 = base_pose(A, t_ms, on)
            finally:
                A.P = P0
            r = nudge_Ra(t_ms)
            th = th0 + math.radians(RA['deg']) * r
            cap = math.radians(RA['cap_deg'])
            return dy0 + RA['sink'] * r, float(np.clip(th, -cap, cap))
        return base_pose(A, t_ms, on)

    def render_fungus_L(A, t_ms, under, amp=None, plate=None):
        if getattr(A, 'name', '') == 'fE' and hasattr(A, 'amp_map'):
            return render_fE(A, t_ms, under, amp, plate)
        return _R['render_fungus'](A, t_ms, under, amp, plate)

    C.rock_pose = rock_pose_L
    C.render_fungus = render_fungus_L
    C.spark_list, C.spark_env, C.spark_pos = spark_list_L, spark_env_L, spark_pos_L
    C.erupt_window = erupt_window_L
    C.ERUPT[0]['xy'] = tuple(SP['site'])
    C.render_plume_site = render_plume_site_L
    C.PLUME['roi'] = ST['roi']                                   # site window grows upward/right; bake/plate/fB rebuilt identically
    Base = C.Cave

    class CaveL(Base):
        def __init__(self, view):
            fe = C.FUNGI['fE']
            fe.setdefault('amp0', fe['amp'])
            fe['amp'] = FE['hole_amp']                               # only the hole radius (ceil(amp)+2) uses this in the build
            try:
                super().__init__(view)
            finally:
                fe['amp'] = fe['amp0']
            M = self.M
            for name, P in list(C.ROCKS.items()):
                if name not in self.rocks:
                    continue
                if name == 'R-c':
                    ring0 = X.RING_PX; X.RING_PX = RC['ring_px']
                    try:
                        self.rocks[name] = X.build_rock2(name, dict(P, bob=RC['sink']), view, self.I, self.lab, M)
                    finally:
                        X.RING_PX = ring0
                elif name == 'R-a':
                    A = X.build_rock2(name, dict(P, bob=RA['lip_bob']), view, self.I, self.lab, M)
                    A.P0 = dict(P)
                    self.rocks[name] = A
            if 'fE' in self.fungi:
                A = self.fungi['fE']; A.name = 'fE'
                prep_fE(A)
            if self.plume is not None:
                build_steam(self.plume)

    C.Cave = CaveL
    return CaveL


def params():
    return {'fE': FE, 'R-c': RC, 'R-a': RA, 'sparks': SP, 'steam': ST}

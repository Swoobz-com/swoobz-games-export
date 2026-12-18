"""warmth.py -- rough warm-living-cave candidate on top of the frozen livelier stack (codotty, 2026-09-30).

install_warm(I3): livelier.install_livelier(I3) (read-only import from env-livelier-20260930/scripts) + in-memory patches:
  E1 x2      the same source event twice (t0 1500 and 7800 ms, identical verified trajectories), R-a nudged by each burst
  sparks     FOREGROUND pass: the eruption surface (dome/rim/burst/crater) is drawn and hotspot-protected as BACKGROUND first;
             sparks are composited AFTER Cave3's hotspot guard, occluded only by the solid moved R-a body; thin dark edge on bright lava
  fB         route-adjacent plant group: amp x1.6, lag 0.8, delayed rigid caps with rotation (same renderer as livelier fE)
Warm light (separate, one strength parameter WARMTH): local amber bounce from the lava pools onto stone / plants / lower halves of
characters, multiplicative in linear light (dark form shadows stay dark), highlight- and near-black-protected, dL* capped.
Static part may touch lanes; the time-varying part (slow local lava variation + event response) is zero on lanes/route/dots and cast.
"""
import os, sys
sys.dont_write_bytecode = True
import math
import numpy as np
from scipy import ndimage
from pathlib import Path

WM = Path(__file__).resolve().parents[1]
LIVE_SCRIPTS = WM.parent / 'env-livelier-20260930' / 'scripts'
sys.path.insert(0, str(LIVE_SCRIPTS))
import livelier as LVm                                            # noqa: E402  (read-only reuse)

WARMTH = 1.0                                                      # THE strength parameter (0 = off, 1 = candidate)
LIGHT = dict(src_L=(38.0, 78.0), sig=(6.0, 22.0), mix=(0.55, 0.45), norm_q=0.95, recv_px=(0.5, 2.5), gain_board=1.5, gain_cast=1.1,
             tint_lin=(1.0, 0.42, 0.10), hl_L=(62.0, 88.0), dark_L=(3.0, 18.0), cap_board_dL=12.0, cap_cast_dL=8.0,
             var_amp=0.10, var_scale=0.035, var_speed=0.00009, cast_lower=(0.32, 0.92),
             ev_sigma=15.0, ev_amp=0.9, ev_rise_ms=70.0, ev_tau_ms=380.0, ev_len_ms=1300.0, walk_clear=(1.0, 4.0))
EVENTS = [1500.0, 7800.0]                                         # E1 t0 (ms); burst = t0 + swell 900 + tension 150
FB = dict(amp=4.5, lag=0.8, hole_amp=5.5, delay_ms=170.0, root_y=142.0)
SPARK_EDGE = dict(dL=-9.0, r=2.4, w=0.7, bgL=(-12.0, 2.0))
_C = _X = _I3 = None
_SPARKS = []


def sm(e0, e1, x):
    t = np.clip((np.asarray(x, dtype=np.float64) - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def bursts():
    EV = _C.EV
    return [t0 + EV['swell'] + EV['tension'] for t0 in EVENTS]


def nudge_multi(t_ms):
    r = 0.0
    for b in bursts():
        LVm.RA['burst_ms'] = b
        r = max(r, _nudge1(t_ms))
    LVm.RA['burst_ms'] = bursts()[0]
    return r


_nudge1 = LVm.nudge_Ra


# ------------------------------------------------------------------ fB (route-adjacent) with the livelier rigid-cap renderer
def prep_fB(A):
    A.name = 'fB'
    A.amp_map = ndimage.gaussian_filter(np.full(A.a.shape, FB['amp']), 1.0)
    A.lag_map = np.full(A.a.shape, FB['lag'])
    A.orb_stem = -1
    A.piece_meta = []
    for q, (m, sid) in enumerate(A.pieces):
        ys, xs = np.nonzero(m)
        py = float(ys.max()); px = float(xs[ys >= py - 2].mean())
        A.piece_meta.append(dict(q=q, pivot=(px, py), delay=FB['delay_ms'], r=max(FB['root_y'] - (py + A.roi[1]), 8.0), px=int(m.sum()), stem=int(sid)))
    H, W_ = A.a.shape
    A.gy, A.gx = np.mgrid[0:H, 0:W_].astype(np.float64)


# ------------------------------------------------------------------ eruption: background only (sparks deferred to the foreground pass)
def render_eruption_bg(out, view, t_ms, lab_still, on=True):
    C, X = _C, _X
    _SPARKS.clear()
    if not on:
        return []
    z = C.Z[view]
    hot = X.HOT[view]
    EV2 = X.EV2
    for E in C.ERUPT:
        st = C.eruption_state(E, t_ms)
        if st is None:
            continue
        x, y = C.M1.to_view(view, *E['xy'])
        key = (view, E['site'], 'r2')
        if key not in C.SURR:
            yy, xx = np.mgrid[int(y - 14 * z):int(y + 14 * z), int(x - 14 * z):int(x + 14 * z)]
            d = np.hypot(xx - x, yy - y)
            ring = (d >= 8 * z) & (d <= 12 * z)
            C.SURR[key] = float(np.median(lab_still[yy[ring], xx[ring], 0]))
        Lcap = min(C.SURR[key] + EV2['L_add'], EV2['L_cap'])
        x0, y0, x1, y1 = C.erupt_window(view, E)
        x0, y0 = max(0, x0), max(0, y0)
        win = out[y0:y1, x0:x1]
        lab0 = C.lab_of(win); lab = lab0.copy()
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float64)
        d = np.hypot(xx - x, yy - y)
        dL = np.zeros(win.shape[:2])
        if st['bubble']:
            rr, e = st['bubble']; rr *= z
            dL += EV2['dome'] * e * np.exp(-(d ** 2) / (2 * (0.6 * rr) ** 2)) + EV2['rim'] * e * np.exp(-((d - rr) ** 2) / (2 * (0.45 * z) ** 2)) \
                + EV2['hl'] * e * np.exp(-((xx - x + 0.3 * rr) ** 2 + (yy - y + 0.35 * rr) ** 2) / (2 * (0.28 * rr + 0.3 * z) ** 2))
        if st['burst']:
            v = 1 - st['burst'][1]
            rr = (EV2['burst_r'][0] + (EV2['burst_r'][1] - EV2['burst_r'][0]) * v) * z
            dL += EV2['burst_dL'] * (1 - v) ** 1.5 * np.exp(-((d - rr) ** 2) / (2 * (0.7 * z) ** 2))
        if st['settle'] is not None:
            dL += EV2['crater'] * st['settle'] * np.exp(-(d ** 2) / (2 * (1.6 * z) ** 2))
        Lb = lab[..., 0] + dL
        lab[..., 0] = np.where(dL > 0, np.minimum(Lb, np.maximum(Lcap, lab0[..., 0])), Lb)
        hw = hot[y0:y1, x0:x1]
        lab = np.where(hw[..., None], lab0, lab)                      # BACKGROUND lava surface: source hotspots protected here
        ch = np.abs(lab0 - lab).max(-1) > 0.02
        out[y0:y1, x0:x1] = np.where(ch[..., None], C.rgb_safe(lab), win)
        for sp, tau, env, hue in st['sparks']:
            ox, oy = C.spark_pos(sp, tau / 1000.0, z)
            _SPARKS.append(dict(E=E['site'], i=sp['i'], cx=x + ox, cy=y + oy - 2.0 * z, env=env, hue=hue, Lcap=Lcap, t=t_ms))
    return []


def draw_sparks_fg(out8, cave, view='desktop'):
    """FOREGROUND sparks after the background hotspot guard. Occluder = the solid moved R-a body only (in front of the site)."""
    C, X = _C, _X
    EV2 = X.EV2
    rec = []
    own = np.zeros(out8.shape[:2], bool)
    if not _SPARKS:
        return out8, own, rec
    occ = np.zeros(out8.shape[:2], bool)
    R = cave.rocks.get('R-a')
    if R is not None and hasattr(R, 'last_body'):
        x0, y0, x1, y1 = R.roi
        occ[y0:y1, x0:x1] = R.last_body > 0.5
    E = C.ERUPT[0]
    wx0, wy0, wx1, wy1 = C.erupt_window(view, E)
    wx0, wy0 = max(0, wx0), max(0, wy0)
    win8 = out8[wy0:wy1, wx0:wx1]
    win = win8.astype(np.float64) / 255
    lab0 = C.lab_of(win); lab = lab0.copy()
    yy, xx = np.mgrid[wy0:wy1, wx0:wx1].astype(np.float64)
    hot = X.HOT[view][wy0:wy1, wx0:wx1]
    oc = occ[wy0:wy1, wx0:wx1]
    for s in _SPARKS:
        d2 = (xx - s['cx']) ** 2 + (yy - s['cy']) ** 2
        al = s['env'] * np.clip(np.exp(-d2 / (2 * EV2['sigma'] ** 2)) + EV2['glow_a'] * np.exp(-d2 / (2 * EV2['glow_sigma'] ** 2)), 0, 1)
        al = np.where(oc, 0.0, al)
        # thin dark edge only where the lava behind is as bright as the core (silhouette on the hot streak), never on the core
        bgL = lab[..., 0]
        rim = s['env'] * np.exp(-((np.sqrt(d2) - SPARK_EDGE['r']) ** 2) / (2 * SPARK_EDGE['w'] ** 2)) * sm(s['Lcap'] + SPARK_EDGE['bgL'][0], s['Lcap'] + SPARK_EDGE['bgL'][1], bgL)
        rim = np.where(oc, 0.0, rim) * (1 - np.clip(al, 0, 1))
        lab[..., 0] = lab[..., 0] + SPARK_EDGE['dL'] * rim
        h = math.radians(s['hue'])
        tgt = np.array([s['Lcap'], EV2['chroma'] * math.cos(h), EV2['chroma'] * math.sin(h)])
        lab = lab * (1 - al[..., None]) + tgt[None, None, :] * al[..., None]
        core = d2 <= (1.5 * EV2['sigma']) ** 2
        rec.append(dict(E=s['E'], i=s['i'], cx=round(s['cx'], 2), cy=round(s['cy'], 2), env=round(s['env'], 3), core_px=int(core.sum()),
                        core_on_hot=int((core & hot).sum()), core_occluded=int((core & oc).sum())))
    ch = np.abs(lab0 - lab).max(-1) > 0.02
    new = np.where(ch[..., None], C.rgb_safe(lab), win)
    new8 = (np.clip(new, 0, 1) * 255 + 0.5).astype(np.uint8)
    out8 = out8.copy(); out8[wy0:wy1, wx0:wx1] = np.where(ch[..., None], new8, win8)
    own[wy0:wy1, wx0:wx1] = ch
    for r_, (s) in zip(rec, _SPARKS):
        m = ((xx - s['cx']) ** 2 + (yy - s['cy']) ** 2) <= (1.5 * EV2['sigma']) ** 2
        r_['core_emitted_mean_dRGB'] = round(float(np.abs(new8[m].astype(int) - win8[m]).max(-1).mean()), 2) if m.any() and s['env'] > 0 else 0.0
    return out8, own, rec


# ------------------------------------------------------------------ warm light
class Warm:
    def __init__(self, cave):
        C = _C
        M = cave.M
        self.pool = M['pool'].astype(bool)
        Ls = cave.lab[..., 0]
        E = self.pool * sm(LIGHT['src_L'][0], LIGHT['src_L'][1], Ls)
        W = LIGHT['mix'][0] * ndimage.gaussian_filter(E, LIGHT['sig'][0]) + LIGHT['mix'][1] * ndimage.gaussian_filter(E, LIGHT['sig'][1])
        dpool = ndimage.distance_transform_edt(~self.pool)
        ring = (dpool > 0) & (dpool <= 3)
        W = np.clip(W / max(float(np.quantile(W[ring], LIGHT['norm_q'])), 1e-6), 0, 1)
        self.W = W
        self.recv = sm(LIGHT['recv_px'][0], LIGHT['recv_px'][1], dpool)          # 0 on lava itself: lava is never re-lit/redrawn
        walk = M['route'] | M['lane'] | M['pellets']
        self.walk_free = sm(LIGHT['walk_clear'][0], LIGHT['walk_clear'][1], ndimage.distance_transform_edt(~walk))
        self.tint = np.array(LIGHT['tint_lin'])
        H, W_ = W.shape
        self.yy, self.xx = np.mgrid[0:H, 0:W_].astype(np.float64)
        self.nt = _X.noise_tile()
        self.site = C.ERUPT[0]['xy']
        self.ev_field = np.exp(-((self.xx - self.site[0]) ** 2 + (self.yy - (self.site[1] + 10)) ** 2) / (2 * LIGHT['ev_sigma'] ** 2))
        self.static_gain = WARMTH * LIGHT['gain_board'] * self.W * self.recv
        self.support = self.static_gain > 1e-4

    def event_level(self, t_ms):
        lv = 0.0
        for b in bursts():
            u = t_ms - b
            if 0 <= u <= LIGHT['ev_len_ms']:
                lv = max(lv, (1 - math.exp(-u / LIGHT['ev_rise_ms'])) * math.exp(-u / LIGHT['ev_tau_ms']))
        return lv

    def gain(self, t_ms, dynamic=True):
        g = self.static_gain
        if not dynamic:
            return g
        s = LIGHT['var_scale']; v = LIGHT['var_speed'] * t_ms
        n = ndimage.map_coordinates(self.nt, np.stack([self.yy * s * 1.0 + v * 37, self.xx * s + v * 23]), order=1, mode='grid-wrap')
        var = LIGHT['var_amp'] * (2 * n - 1)
        ev = LIGHT['ev_amp'] * WARMTH * self.event_level(t_ms) * self.ev_field * self.recv
        return g * (1 + var * self.walk_free) + ev * self.walk_free

    @staticmethod
    def lin(u8):
        c = u8.astype(np.float32) / 255
        return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

    @staticmethod
    def srgb8(l):
        l = np.clip(l, 0, 1)
        c = np.where(l <= 0.0031308, 12.92 * l, 1.055 * np.power(l, 1 / 2.4) - 0.055)
        return (c * 255 + 0.5).astype(np.uint8)

    @staticmethod
    def Lof(lin):
        Y = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
        return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)

    def apply(self, u8, G, cap):
        m = G > 1e-4
        if not m.any():
            return u8
        ys, xs = np.nonzero(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        sub = u8[y0:y1, x0:x1]; g = G[y0:y1, x0:x1]
        li = self.lin(sub)
        L0 = self.Lof(li)
        prot = (1 - sm(LIGHT['hl_L'][0], LIGHT['hl_L'][1], L0)) * sm(LIGHT['dark_L'][0], LIGHT['dark_L'][1], L0)
        lo = li * (1 + (g * prot)[..., None] * self.tint[None, None, :])
        L1 = self.Lof(lo)
        dL = L1 - L0
        k = np.where(dL > cap, cap / np.maximum(dL, 1e-6), 1.0)
        lo = li + (lo - li) * k[..., None]
        out = u8.copy()
        o = self.srgb8(lo)
        out[y0:y1, x0:x1] = np.where((g > 1e-4)[..., None], o, sub)
        return out

    def board(self, u8, t_ms, dynamic=True):
        return self.apply(u8, self.gain(t_ms, dynamic), LIGHT['cap_board_dL'])

    def cast(self, img8, ov):
        """lower halves of the figures, by the static lava proximity field at each pixel; faces/visors protected by the lower ramp
        and the highlight protection; one strength parameter."""
        shadow, ring, layers = ov
        H, W_ = img8.shape[:2]
        G = np.zeros((H, W_))
        for rgb, a, (dx, dy) in layers:
            h, w = a.shape
            ya, xa, yb, xb = max(0, dy), max(0, dx), min(H, dy + h), min(W_, dx + w)
            if yb <= ya or xb <= xa:
                continue
            yr = (np.arange(ya, yb) - dy) / max(h, 1)
            low = sm(LIGHT['cast_lower'][0], LIGHT['cast_lower'][1], yr)[:, None]
            G[ya:yb, xa:xb] = np.maximum(G[ya:yb, xa:xb], a[ya - dy:yb - dy, xa - dx:xb - dx] * low)
        G = WARMTH * LIGHT['gain_cast'] * self.W * G
        self.last_cast_gain = G
        return self.apply(img8, G, LIGHT['cap_cast_dL'])


# ------------------------------------------------------------------ install
def install_warm(I3):
    global _C, _X, _I3
    CaveL = LVm.install_livelier(I3)
    _I3, _C, _X = I3, I3.C, I3.X
    C, X = _C, _X
    E0 = C.ERUPT[0]
    C.ERUPT[:] = [E0] + [dict(E0, site='E1b', t0=t) for t in EVENTS[1:]]
    E0['t0'] = EVENTS[0]
    LVm.nudge_Ra = nudge_multi
    C.render_eruption = render_eruption_bg
    rf3 = X.render_fungus2

    def rf2(A, t_ms, under, amp=None, plate=None):
        if getattr(A, 'name', '') == 'fB' and hasattr(A, 'amp_map'):
            return LVm.render_fE(A, t_ms, under, amp, plate)
        return rf3(A, t_ms, under, amp, plate)
    X.render_fungus2 = rf2

    class CaveW(CaveL):
        def __init__(self, view):
            fb = C.FUNGI['fB']
            fb.setdefault('amp0', fb['amp'])
            fb['amp'] = FB['hole_amp']
            try:
                super().__init__(view)
            finally:
                fb['amp'] = fb['amp0']
            if self.plume is not None:
                prep_fB(self.plume.fB)
            self.last_sparks = []

        def apply(self, board_u8, t_ms, on=None, plates=None):
            out8, own = super().apply(board_u8, t_ms, on, plates)      # background + Cave3 hotspot guard (sparks NOT drawn yet)
            out8, own_s, rec = draw_sparks_fg(out8, self, self.view)
            own = dict(own); own['spark'] = own_s
            self.last_sparks = rec
            return out8, own

    C.Cave = CaveW
    return CaveW


def params():
    return {'WARMTH': WARMTH, 'LIGHT': LIGHT, 'EVENTS_t0_ms': EVENTS, 'fB': FB, 'SPARK_EDGE': SPARK_EDGE, 'livelier': LVm.params()}

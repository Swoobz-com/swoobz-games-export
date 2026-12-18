"""ROUGH MOVING PROOF v1: key tables (v1 + the v2 changes of KEY-POSES-THIEF-CYAN-v2.md §3/§4) and the clip samplers.

Everything is evaluated in Python as Spine LOCAL CHANNELS per bone: [tx, ty, rot, sx, sy] (translate/rotate offsets from
setup, scale multiplier), so in-betweening, trails, overlays and the baked (c) mixes are plain arithmetic here. script.py
turns every distinct frame into a single-key Spine animation; render_frames.mjs draws it with the S46 r4 rasterizer.

Units: thief = board px (rig units, H 55); cyan = board px of the v1 44.4-tall figure (x2 = rig units), scaled at export.
"""
import json, math, copy
from pathlib import Path
import thief_poses_v1 as TP

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
SM = CAST.parents[1]

# ============================================================================================ easing + key sampler
def ease(kind, u):
    u = min(1.0, max(0.0, u))
    if kind == 'linear': return u
    if kind == 'in': return u * u
    if kind == 'out': return 1 - (1 - u) * (1 - u)
    if kind == 'inout': return u * u * (3 - 2 * u)
    if kind == 'step': return 0.0 if u < 1.0 else 1.0
    raise ValueError(kind)


ID = (0.0, 0.0, 0.0, 1.0, 1.0)


def ch_get(ch, b):
    return ch.get(b, ID)


def ch_lerp(a, b, u, bones=None):
    out = {}
    for k in (bones if bones is not None else set(a) | set(b)):
        p, q = ch_get(a, k), ch_get(b, k)
        out[k] = tuple(p[i] + (q[i] - p[i]) * u for i in range(5))
    return out


def ch_add(base, ov, kx=1.0):
    """overlay: translate/rotate add, scale multiplies (1 + kx (s-1))."""
    out = dict(base)
    for k, o in ov.items():
        b = ch_get(base, k)
        out[k] = (b[0] + kx * o[0], b[1] + kx * o[1], b[2] + kx * o[2], b[3] * (1 + kx * (o[3] - 1)), b[4] * (1 + kx * (o[4] - 1)))
    return out


def ch_sub(a, b):
    """delta a - b (scale as ratio) so that ch_add(b, delta) == a."""
    out = {}
    for k in set(a) | set(b):
        p, q = ch_get(a, k), ch_get(b, k)
        out[k] = (p[0] - q[0], p[1] - q[1], p[2] - q[2], p[3] / q[3] if q[3] else 1.0, p[4] / q[4] if q[4] else 1.0)
    return out


def sample(keys, f, trails=None, loop=None):
    """keys: [(frame, channels, ease_into_this_key)], sorted. Per-bone trail (frames) delays that bone's curve.
    One-shots clamp outside the key range; loops wrap (the last key must equal the first, one period later)."""
    bones = set()
    for _, c, _ in keys:
        bones |= set(c)
    out = {}
    trails = trails or {}
    for b in bones:
        t = f - trails.get(b, 0.0)
        if loop:
            t0 = keys[0][0]
            t = t0 + ((t - t0) % loop)
        if t <= keys[0][0]:
            out[b] = ch_get(keys[0][1], b); continue
        if t >= keys[-1][0]:
            out[b] = ch_get(keys[-1][1], b); continue
        for i in range(1, len(keys)):
            if t <= keys[i][0] + 1e-9:
                f0, c0, _ = keys[i - 1]
                f1, c1, e = keys[i]
                u = ease(e, (t - f0) / (f1 - f0)) if f1 > f0 else 1.0
                p, q = ch_get(c0, b), ch_get(c1, b)
                out[b] = tuple(p[j] + (q[j] - p[j]) * u for j in range(5))
                break
    return out


# ============================================================================================ THIEF tables (v2)
PARTS = TP.PARTS
BONES_V = {'F': list(PARTS), 'S': list(PARTS), 'B': [p for p in PARTS if p != 'visor']}
LOG_V2 = []          # every v2 change applied, for the record


def cp(P):
    return {v: {p: dict(d) for p, d in P.get(v, {}).items()} for v in 'FSB'}


def setv(P, view, part, **kw):
    P[view].setdefault(part, {}).update(kw)
    return P


def to_ch_thief(Pv, view):
    """one view's part dict -> channels (build_thief convention: side authored facing screen-left, Spine tx = -tf x)."""
    ch = {}
    for part in BONES_V[view]:
        d = Pv.get(part, {})
        t = d.get('t', (0.0, 0.0)); r = d.get('r', 0.0); s = d.get('s', (1.0, 1.0))
        if part == 'visor':
            t = d.get('v', (0.0, 0.0)); s = (1.0, d.get('h', 1.0))
        tx = -t[0] if view == 'S' else t[0]
        ch[f'{view}_{part}'] = (tx, t[1], r, s[0], s[1])
    return ch


def ov_ch_thief(Ov, view):
    """overlay part dict -> overlay channels (only the parts present)."""
    ch = {}
    for part, d in Ov.items():
        t = d.get('t', (0.0, 0.0)); r = d.get('r', 0.0); s = d.get('s', (1.0, 1.0))
        tx = -t[0] if view == 'S' else t[0]
        ch[f'{view}_{part}'] = (tx, t[1], r, s[0], s[1])
    return ch


# ---- hip-rest akimbo: v2 §3.3 I1 stub-R -15/+15 -> -20/+20, carried through every hip-rest key (else it breathes 5 deg)
HIP = {}
for name in ('I1', 'Ip', 'I2', 'A1', 'A3', 'B1', 'B2', 'B3'):
    P = cp(getattr(TP, name))
    setv(P, 'F', 'stub-R', r=-20.0); setv(P, 'B', 'stub-R', r=20.0)
    HIP[name] = P
LOG_V2.append('I1 akimbo stub-R F -15 -> -20, B +15 -> +20 (v2 §3.3), carried to Ip/I2/A1/A3/B1/B2/B3 (the same held hand-on-hip)')
I1, Ip, I2, A1, A3, B1, B3 = (HIP[n] for n in ('I1', 'Ip', 'I2', 'A1', 'A3', 'B1', 'B3'))
A2a, A2b = cp(TP.A2a), cp(TP.A2b)

# ---- break B, v2 §3.4 "hide in the hood"
B2 = HIP['B2']
setv(B2, 'F', 'hood', t=(0.0, -2.0), r=-3.0); setv(B2, 'S', 'hood', t=(0.0, -2.0), r=5.0); setv(B2, 'B', 'hood', t=(0.0, -2.0), r=3.0)
setv(B2, 'F', 'visor', v=(1.0, -2.5), h=0.55); setv(B2, 'S', 'visor', v=(0.0, -0.4), h=0.5)
B2['F']['stub-L'] = {'r': 112.0, 't': (-1.0, 2.0)}; B2['S']['stub-L'] = {'r': -132.0, 't': (0.0, 1.5)}; B2['B']['stub-L'] = {'r': -112.0, 't': (1.0, 2.0)}
B2b = cp(B2); setv(B2b, 'F', 'visor', v=(2.0, -2.5))                    # moving hold end (f22): the eyes slide, peeking
B3 = cp(B3)                                                              # v1 B3 (hood t 0,+0.8) kept
LOG_V2.append('break B: B2 hood t 0,-2.0 (F r-3 / S rf+5 / B r+3), visor F v+1.0,-2.5 h0.55 (moving hold x -> +2.0 by f22, squint 0.35 f17-f19 stepped), S v0,-0.4 h0.5, stub-L F r+112 t-1,+2 / S rf-132 tf0,+1.5 / B r-112 t+1,+2; stub-L above cloak f4-f26 (front/back), above hood (side)')

# ---- walk, v2 §3.1 arm swing + §3.2 dip -> squash about the base
W1, W2, W3, W4 = cp(TP.W1), cp(TP.W2), cp(TP.W3), cp(TP.W4)
for P, sgn in ((W1, 1), (W3, -1)):
    for v in 'FSB':
        b = P[v]['body']; tx = b.get('t', (0.0, 0.0))[0]
        b['t'] = (tx, 0.0); b['s'] = (1.01, 0.985)
# stubs: the arm opposite the stepping cloak half swings forward (front: bigger + out; back: the reverse; side: near stub)
W1['F']['stub-L'] = {'r': 10.0, 's': (1.10, 1.10)}; W1['F']['stub-R'] = {'r': 2.0, 's': (0.92, 0.92)}
W3['F']['stub-R'] = {'r': -10.0, 's': (1.10, 1.10)}; W3['F']['stub-L'] = {'r': -2.0, 's': (0.92, 0.92)}
W1['B']['stub-L'] = {'r': -2.0, 's': (0.92, 0.92)}; W1['B']['stub-R'] = {'r': 10.0, 's': (1.10, 1.10)}
W3['B']['stub-L'] = {'r': -10.0, 's': (1.10, 1.10)}; W3['B']['stub-R'] = {'r': 2.0, 's': (0.92, 0.92)}
for P in (W2, W4):
    for v in 'FB':
        P[v]['stub-L'] = {'r': 0.0}; P[v]['stub-R'] = {'r': 0.0}
    P['S']['stub-L'] = {'r': 0.0}
W1['S']['stub-L'] = {'r': -20.0}; W3['S']['stub-L'] = {'r': 20.0}          # side near stub: the "own" +-20 (tip +-18 at f0/f8 with the 1 f trail)
LOG_V2.append('walk: W1/W3 body t y -0.8 -> 0 with s 1.01,0.985 (squash about the base, §3.2); stubs = alternating foreshortened arm swing (§3.1): front +-10 s1.10 / +-2 s0.92, back mirrored, side near stub own +-20 at f1/f9')
# "own" extremes of the trailing parts (v1 A2.4), placed at the trailed key frame
OWN = {('W1', 'F', 'hood'): 2.5, ('W1', 'S', 'hood'): 1.5, ('W1', 'B', 'hood'): -2.5,
       ('W3', 'F', 'hood'): -2.5, ('W3', 'S', 'hood'): 1.5, ('W3', 'B', 'hood'): 2.5,
       ('W1', 'F', 'hood-tip'): 2.0, ('W1', 'S', 'hood-tip'): -2.5, ('W1', 'B', 'hood-tip'): -2.0,
       ('W3', 'F', 'hood-tip'): -2.0, ('W3', 'S', 'hood-tip'): -2.5, ('W3', 'B', 'hood-tip'): 2.0,
       ('W1', 'F', 'cloak-R-hem'): -3.0, ('W1', 'S', 'cloak-R-hem'): -3.0, ('W1', 'B', 'cloak-R-hem'): 3.0,
       ('W3', 'F', 'cloak-L-hem'): 3.0, ('W3', 'S', 'cloak-R-hem'): 3.0, ('W3', 'B', 'cloak-L-hem'): -3.0,
       ('W1', 'S', 'cloak-L-hem'): 3.0, ('W3', 'S', 'cloak-L-hem'): -3.0}
for (k, v, part), val in OWN.items():
    setv({'W1': W1, 'W3': W3}[k], v, part, r=val)

# ---- start / stop / turn / celebrate
S1o, S2o = cp(TP.S1o), cp(TP.S2o)
S2o['B']['cloak-R'] = {'r': -3.0}; S2o['B']['cloak-R-hem'] = {'r': -2.0}; S2o['B']['cloak-L'] = {'r': 3.0}; S2o['B']['cloak-L-hem'] = {'r': 2.0}
LOG_V2.append('S2 back cloaks -1.5/-1, +1.5/+1 -> -3/-2, +3/+2 (§3.3)')
X1, X2, X3 = cp(TP.X1), cp(TP.X2), cp(TP.X3)
setv(X1, 'F', 'hood', t=(0.0, -2.3)); setv(X1, 'B', 'hood', t=(0.0, -1.8))
X1['S']['body'] = {'t': (0.0, 0.0), 's': (1.02, 0.96), 'r': -3.0}
setv(X2, 'S', 'hood', r=9.0); setv(X2, 'S', 'cloak-L', r=-10.0); setv(X2, 'S', 'cloak-R', r=-10.0)
LOG_V2.append('X1 hood F t0,-2.3 / B t0,-1.8; X1 side body t0,-0.5 -> s1.02,0.96; X2 side hood rf+9, near+far cloak rf-10 (§3.2/§3.3)')
Q1o, Q2o = cp(TP.Q1o), cp(TP.Q2o)
Q1o['B']['cloak-R'] = {'r': -8.0}; Q1o['B']['cloak-L'] = {'r': -8.0}; Q2o['B']['cloak-R'] = {'r': 3.2}; Q2o['B']['cloak-L'] = {'r': 3.2}
LOG_V2.append('Q1 back cloaks -6/-6 -> -8/-8, Q2 +2.5 -> +3.2 (§3.3)')
K1, SPIN, K2, K3 = cp(TP.K1), cp(TP.SPIN), cp(TP.K2), cp(TP.K3)
for v in 'FB':
    K1[v]['body'] = {'s': (1.06, 0.94 - 0.5 / 55.0), 't': (0.0, 0.0)}
setv(K3, 'F', 'stub-R', r=-26.0)
LOG_V2.append('K1 body t y -0.5 moved into s y (§3.2); K3 front stub-R -20 -> -26 (§3.3)')

Q0_SIDE_TO_D = {'v': (0.0, -0.4), 'h': 0.5}


def P2ch(P, view):
    return to_ch_thief(P[view], view)


def O2ch(O, view):
    return ov_ch_thief(O[view], view)


def lean_lift(ch, view):
    """§3.2 rule 2: the side lean pivots on the supporting hem corner: body t y += 12 sin|rf| (on the composed pose)."""
    if view != 'S':
        return ch
    b = ch_get(ch, 'S_body')
    out = dict(ch)
    out['S_body'] = (b[0], b[1] + 12.0 * math.sin(math.radians(abs(b[2]))), b[2], b[3], b[4])
    return out


# --- thief clips (frames @24 unless noted) ------------------------------------------------------------------------
def thief_idle(n, view):
    keys = [(0, P2ch(I1, view), 'linear'), (7, P2ch(Ip, view), 'in'), (13, P2ch(I2, view), 'out'),
            (20, P2ch(Ip, view), 'in'), (27, P2ch(I1, view), 'out')]
    tr = {f'{view}_hood': 3, f'{view}_hood-tip': 4, f'{view}_cloak-R-hem': 4, f'{view}_stub-L': 3}
    return sample(keys, n % 27, tr, loop=27)


def thief_walk(wf, view):
    """wf = walk frame 0..15 (floor(phase*16), engine rule)."""
    keys = [(0, P2ch(W1, view), 'linear'), (4, P2ch(W2, view), 'in'), (8, P2ch(W3, view), 'out'),
            (12, P2ch(W4, view), 'in'), (16, P2ch(W1, view), 'out')]
    tr = {}
    for p in ('stub-R', 'stub-L'): tr[f'{view}_{p}'] = 1
    tr[f'{view}_hood'] = 2; tr[f'{view}_hood-tip'] = 3; tr[f'{view}_cloak-R-hem'] = 3; tr[f'{view}_cloak-L-hem'] = 3
    return sample(keys, wf % 16, tr, loop=16)


def walk_bucket_pose(wf, view):
    """(c) T6 variant source: the nearest of the four walk keys W1..W4 (phase buckets)."""
    k = int(round(wf / 4.0)) % 4
    return ['W1', 'W2', 'W3', 'W4'][k], thief_walk(4 * k, view)


def start_overlay(n, view):
    zero = {}
    keys = [(0, O2ch(S1o, view), 'linear'), (3, O2ch(S2o, view), 'out'), (4, zero, 'out')]
    return sample(keys, n)


def turn_overlay(n, view):
    keys = [(0, O2ch(Q1o, view), 'linear'), (3, O2ch(Q2o, view), 'out'), (5, {}, 'out')]
    return sample(keys, n)


def thief_stop(n, view):
    keys = [(0, P2ch(X1, view), 'linear'), (2, P2ch(X2, view), 'out'), (4, P2ch(X3, view), 'in'), (6, P2ch(I1, view), 'out')]
    tr = {f'{view}_hood': 1, f'{view}_cloak-R-hem': 2, f'{view}_cloak-L-hem': 2, f'{view}_stub-R': 1, f'{view}_stub-L': 1}
    return sample(keys, n, tr)


SOFT_T = ('hood-tip', 'cloak-R', 'cloak-R-hem', 'cloak-L', 'cloak-L-hem', 'stub-R', 'stub-L')
MIXW = {0: 0.5, 1: 0.8}                   # v2 §5: weights of the NEW pose on frames 0 / 1 / 2 = 0.5 / 0.8 / 1.0


def soft_mix(frm, to, n, view):
    """(c): the soft bones start from `frm` and reach `to` with weights 0.5/0.8/1.0; response bones (body, hood, visor) = `to`."""
    w = MIXW.get(n, 1.0)
    out = dict(to)
    for p in SOFT_T:
        b = f'{view}_{p}'
        if b in frm or b in to:
            out[b] = ch_lerp(frm, to, w, [b])[b]
    return out


def breakA(n, view):
    A2h = cp(A2a); setv(A2h, 'F', 'hood', r=-7.0); setv(A2h, 'F', 'visor', v=(3.0, 0.8))
    keys = [(0, P2ch(I1, view), 'linear'), (2, P2ch(A1, view), 'inout'), (6, P2ch(A2a, view), 'out'), (12, P2ch(A2h, view), 'linear'),
            (17, P2ch(A2b, view), 'inout'), (23, P2ch(A2b, view), 'linear'), (26, P2ch(A3, view), 'in'), (30, P2ch(I1, view), 'out')]
    tr = {f'{view}_hood-tip': 2, f'{view}_cloak-R-hem': 3, f'{view}_cloak-L-hem': 3, f'{view}_stub-L': 1}
    return sample(keys, n, tr)


def breakB(n, view):
    keys = [(0, P2ch(I1, view), 'linear'), (7, P2ch(B1, view), 'out'), (12, P2ch(B2, view), 'in'), (22, P2ch(B2b, view), 'linear'),
            (26, P2ch(B3, view), 'out'), (30, P2ch(I1, view), 'out')]
    tr = {f'{view}_cloak-L-hem': 2, f'{view}_hood-tip': 3}
    ch = sample(keys, n, tr)
    if view == 'F' and 17 <= n <= 18:           # the squint, stepped
        v = ch['F_visor']; ch['F_visor'] = (v[0], v[1], v[2], v[3], 0.35)
    draw = BREAKB_DRAW[view] if 4 <= n < 26 else []
    return ch, draw


BREAKB_DRAW = {'F': [('F_stub-L', 'F_cloak-L')], 'B': [('B_stub-L', 'B_cloak')], 'S': [('S_stub-L', 'S_hood')]}

CELE_VIEWS = {'D': ['F'] * 5 + ['S'] * 3 + ['B'] * 7 + ['SR'] + ['F'] * 14,
              'L': ['S'] * 8 + ['B'] * 7 + ['SR'] + ['F'] * 14}


def celebrate(n, E='D'):
    """one clip per ENTRY facing E (D or L here). Returns (view, flip, channels). View schedule per v1 A2.8; the per-view
    keys are stitched at bake time (Part F 5). Frame 0 is the clip's own entry pose I1 in view E (the (a) cut lands on it)."""
    vw = CELE_VIEWS[E][min(n, 29)]
    view = 'S' if vw == 'SR' else vw
    flip = vw == 'SR'
    if n <= 4:
        keys = [(0, P2ch(I1, view), 'linear'), (3, P2ch(K1, view), 'out'), (4, P2ch(K1, view), 'linear')]
        return view, flip, sample(keys, n)
    if view == 'S':
        return view, flip, P2ch(SPIN, 'S')
    if view == 'B':
        K2b = cp(K2); setv(K2b, 'B', 'cloak-R', r=15.0); setv(K2b, 'B', 'hood-tip', r=-7.0)
        keys = [(8, P2ch(SPIN, 'B'), 'linear'), (11, P2ch(K2, 'B'), 'in'), (15, P2ch(K2b, 'B'), 'linear')]
        return view, flip, sample(keys, n)
    # front K3 hold + settle
    K3a = cp(K3); K3b = cp(K3); setv(K3b, 'F', 'hood', r=-9.0)
    K3s = cp(K3); setv(K3s, 'F', 'visor', v=(3.0, 0.5), h=0.35)
    keys_main = [(16, P2ch(K3, 'F'), 'linear'), (22, P2ch(K3s, 'F'), 'out'), (25, P2ch(cp_with(K3s, 'F', 'hood', r=-9.0), 'F'), 'linear'),
                 (26, P2ch(cp_with(K3s, 'F', 'hood', r=-9.0), 'F'), 'linear'),
                 (28, P2ch(cp_with(cp_with(I1, 'F', 'hood', r=-2.5), 'F', 'visor', v=(2.5, 0.0), h=1.0), 'F'), 'out'),
                 (30, P2ch(I1, 'F'), 'out')]
    ch = sample(keys_main, n)
    # cloak-R second swing +4 -> -2 (f20) -> 0 (f24), hem lags 3 f
    if n < 26:
        cr = sample([(16, {'F_cloak-R': (0, 0, 4.0, 1, 1)}, 'linear'), (20, {'F_cloak-R': (0, 0, -2.0, 1, 1)}, 'inout'),
                     (24, {'F_cloak-R': (0, 0, 0.0, 1, 1)}, 'inout')], n)
        c = ch['F_cloak-R']; ch['F_cloak-R'] = (c[0], c[1], cr['F_cloak-R'][2], c[3], c[4])
    return view, flip, ch


def cp_with(P, view, part, **kw):
    Q = cp(P); setv(Q, view, part, **kw); return Q


# ============================================================================================ CYAN
S46 = json.loads((SM / 'output' / 'spine-s46' / 'cyan' / 'cyan.json').read_text())
IDLE = S46['animations']['idle']
CBONE = {b['name']: b for b in S46['bones']}
PUP_SETUP = {'L': (CBONE['pupil-L']['x'], CBONE['pupil-L']['y']), 'R': (CBONE['pupil-R']['x'], CBONE['pupil-R']['y'])}
EYE_A, EYE_B, WHITE_CY, PUP_R, PUP_M = 10.0, 8.8, 0.86, 3.0, 0.5       # plates-v2 geometry (rig units), margin 0.5
SIDE_SX, SIDE_EYE_X, SIDE_PUP_X = 0.93, 3.5, 6.0


def _at(tl, t):
    v = tl[0]
    for k in tl:
        if k['time'] <= t + 1e-9:
            v = k
    return v


def base_sample(frame):
    """S46 idle at a 30 fps frame (stepped bake): bone values + per-skin deform."""
    t = (frame % 51) / 30.0
    b = {}
    for bn, tls in IDLE['bones'].items():
        for kind, tl in tls.items():
            k = _at(tl, t)
            b[(bn, kind)] = {kk: vv for kk, vv in k.items() if kk in ('x', 'y', 'value')}
    return b


def pupil_target(p, ps, view):
    """p = (x, y) fraction of the pupil's free travel inside the white (+y up, +x screen-right in F, forward in S).
    Returns the pupil-bone LOCAL offset from setup (eye space), identical for both eyes."""
    px, py = p
    r = math.hypot(px, py)
    if r > 1.0:
        px, py = px / r, py / r
    if view == 'S':
        ax = EYE_A * SIDE_SX - PUP_R * ps - PUP_M; cx = SIDE_EYE_X; att = SIDE_PUP_X
    else:
        ax = EYE_A - PUP_R * ps - PUP_M; cx = 0.0; att = 0.0
    ay = EYE_B - PUP_R * ps - PUP_M
    tx, ty = cx + px * ax - att, WHITE_CY + py * ay
    return {'L': (tx - PUP_SETUP['L'][0], ty - PUP_SETUP['L'][1]), 'R': (tx - PUP_SETUP['R'][0], ty - PUP_SETUP['R'][1])}


def to_ch_cyan(p, view, base=None):
    """pose params (board px of the v1 figure; side in the forward frame) -> channels. base = S46 idle frame or None."""
    side = view == 'S'
    bv = base_sample(base) if base is not None else {}

    def bget(bn, kind, key, dflt=0.0):
        return bv.get((bn, kind), {}).get(key, dflt)
    ch = {}
    hx, hy = p.get('hover', (None, None))
    hx = bget('hover', 'translate', 'x') if hx is None else 2 * hx
    hy = bget('hover', 'translate', 'y') if hy is None else 2 * hy
    ch['hover'] = (hx, hy, 0.0, 1.0, 1.0)
    r = p.get('lean', 0.0)
    ch['lean'] = (0.0, 0.0, -r if side else r, 1.0, 1.0)
    sx, sy = p.get('body', (1.0, 1.0))
    ch['body'] = (0.0, 0.0, 0.0, sx, sy)
    wx = p.get('wave_t', None)
    wx = bget('wave-root', 'translatex', 'value') if wx is None else 2 * wx
    ws = p.get('wave_s', (1.0, 1.0))
    ch['wave-root'] = (wx, 0.0, 0.0, ws[0], ws[1])
    fxv, fyv = p.get('face', (None, 1.0))
    if isinstance(fxv, tuple):
        fxv = bget('face', 'translatex', 'value') + 2 * fxv[1]
    elif fxv is None:
        fxv = bget('face', 'translatex', 'value')
    else:
        fxv = 2 * fxv
    fsx = p.get('face_sx', None)
    fsx = bget('face', 'scalex', 'value', 1.0) if fsx is None else fsx
    ch['face'] = (fxv, 2 * fyv, 0.0, fsx, 1.0)
    # expression (v2 §4.1)
    lid = p.get('lid', 0.15); tilt = p.get('tilt', 0.0); pp = p.get('p', (0.0, 0.4)); ps = p.get('ps', 1.0)
    eye = p.get('eye', 1.0)
    esx, esy = (eye, eye) if not isinstance(eye, tuple) else eye
    tgt = pupil_target(pp, ps, view)
    for s_ in 'LR':
        ch[f'lid-{s_}'] = (0.0, 0.0, tilt if s_ == 'L' else -tilt, 1.0, lid)
        ch[f'eye-{s_}'] = (0.0, 0.0, 0.0, esx, esy)
        ch[f'pupil-{s_}'] = (tgt[s_][0], tgt[s_][1], 0.0, ps, ps)
    ms = p.get('mouth', None)
    if ms is None:
        ms = (bget('mouth', 'scale', 'x', 1.0), bget('mouth', 'scale', 'y', 1.0))
    ch['mouth'] = (0.0, 0.0, 0.0, ms[0], ms[1])
    hl = p.get('hl', 0.0)
    ch['highlight'] = (bget('highlight', 'translatex', 'value') + 2 * hl, 0.0, 0.0, 1.0, 1.0)
    h6 = p.get('hem6', None)
    for k in range(1, 7):
        bn = f'hem-{k}'
        if h6 is None:
            x = bget(bn, 'translate', 'x'); y = bget(bn, 'translate', 'y')
        else:
            # chain rule "hem-k = (k/6) x hem-6" is a WORLD displacement; the bones form a parent->child chain, so each LOCAL
            # translate is hem-6/6 (the v1 board builder keyed k/6 locally = 3.5x the spec at hem-6; fixed here, deviation D8)
            x, y = 2 * h6[0] / 6, 2 * h6[1] / 6
        ch[bn] = (x, y, 0.0, 1.0, 1.0)
    return ch


def V(d, view):
    """per-view param selection: values may be {'F':..,'S':..,'B':..}."""
    out = {}
    for k, v in d.items():
        if isinstance(v, dict):
            if view in v:
                out[k] = v[view]
        else:
            out[k] = v
    return out


HEM_TRAIL = {f'hem-{k}': 0.6 * k for k in range(1, 7)}          # chain rule: 20 ms per band -> hem-6 120 ms
TRAVEL = {'F': (0.0, -1.0), 'S': (1.0, 0.0), 'B': (0.0, 0.0)}   # pupil travel direction per view (front travels D, side travels R)


def trav(view, k):
    t = TRAVEL[view]
    return (t[0] * k, t[1] * k)


def idle_lid(n):
    return 0.15 + 0.05 * math.cos(2 * math.pi * ((n % 51) - 6) / 25.5)


def idle_params(n, blink_at=None):
    lid = idle_lid(n)
    if blink_at is not None:                   # blink 0 -> 1 -> 0 over 5 f, stepped close
        k = n - blink_at
        if 0 <= k < 5:
            lid = [1.0, 1.0, 0.6, 0.3, lid][k]
    return {'face': (None, 1.0), 'lid': lid, 'tilt': 0.0, 'p': (0.0, 0.4), 'ps': 1.0, 'eye': 1.0}


def cyan_idle(n, view, blink_at=None):
    return to_ch_cyan(idle_params(n, blink_at), view, base=n % 51), n % 51


PERK_KEYS = [  # (frame, params-over-base, ease) ; values ADD to the base C-frames (v1 A4.3) with the v2 expression
    (6, None, 'linear'),
    (9, dict(body=(1.03, 0.97), hover=(None, -0.3), face=(None, 0.6), lid=0.45, tilt=0.0, p=(0.0, -0.2), ps=0.90, eye=0.97, hem6=(0.0, 0.4), mouth=(1.0, 1.0)), 'in'),
    (11, dict(body=(1.03, 0.97), hover=(None, -0.3), face=(None, 0.6), lid=0.45, tilt=0.0, p=(0.0, -0.2), ps=0.90, eye=0.97, hem6=(0.0, 0.4), mouth=(1.0, 1.0)), 'linear'),
    (12, dict(body=(0.97, 1.04), hover=(None, 0.8), face=(None, 3.0), lid=0.0, tilt=6.0, p=(0.0, 0.6), ps=1.15, eye=1.08, hem6=(0.0, -0.5), mouth=(1.1, 1.2)), 'out'),
    (14, dict(body=(0.97, 1.04), hover=(None, 0.8), face=(None, 3.6), lid=0.0, tilt=6.0, p=(0.0, 0.6), ps=1.15, eye=1.08, hem6=(0.0, -1.5), mouth=(1.1, 1.2)), 'out'),
    (22, dict(body=(0.97, 1.04), hover=(None, 0.8), face=(None, 3.0), lid=0.0, tilt=6.0, p=(0.0, 0.6), ps=1.15, eye=1.08, hem6=(0.0, -1.0), mouth=(1.1, 1.2)), 'linear'),
    (24, dict(body=(1.0, 1.0), hover=(None, 0.0), face=(None, 1.2), lid=0.12, tilt=3.0, p=(0.0, 0.4), ps=1.05, eye=1.0, hem6=(0.0, 0.5), mouth=(1.0, 1.0)), 'out'),
    (26, None, 'out'),
]


def cyan_perk(n, view):
    """perk insert (26 f) over the idle base: channels = base(n) + interpolated delta."""
    if n >= 26 or n < 6:
        return cyan_idle(n, view)
    keys = []
    for f, prm, e in PERK_KEYS:
        base = cyan_idle(f, view)[0]
        keys.append((f, {} if prm is None else ch_sub(to_ch_cyan(V(prm, view), view, base=f), base), e))
    d = sample(keys, n)
    b, bf = cyan_idle(n, view)
    ch = ch_add(b, d)
    if n == 11:                                    # lids snap open at f11.5 (stepped): f11 still P1
        pass
    return ch, bf


SCAN_KEYS = [
    (0, None, 'linear'),
    (3, dict(face=(None, 0.6), lid=0.35, tilt=-4.0, p=(0.0, 0.0), ps=0.90, eye=1.0), 'inout'),
    (5, dict(face={'F': (('base+', -2.0), 1.0), 'S': (0.0, 0.2)}, lid=0.05, tilt=4.0, p={'F': (-0.9, 0.1), 'S': (0.0, -0.9)}, ps=1.0, eye=1.03,
             lean={'F': 4.0, 'S': 3.0, 'B': 4.0}, hl={'F': 0.6, 'S': 0.0, 'B': -1.0}), 'out'),
    (17, dict(face={'F': (('base+', -2.0), 1.0), 'S': (0.0, 0.2)}, lid=0.05, tilt=4.0, p={'F': (-0.9, 0.1), 'S': (0.0, -0.9)}, ps=1.0, eye=1.03,
              lean={'F': 4.0, 'S': 3.0, 'B': 4.0}, hl={'F': 0.6, 'S': 0.0, 'B': -1.0}), 'linear'),
]


def cyan_scan(n, view):
    keys = []
    for f, prm, e in SCAN_KEYS:
        base = cyan_idle(f, view)[0]
        keys.append((f, {} if prm is None else ch_sub(to_ch_cyan(V(prm, view), view, base=f), base), e))
    d = sample(keys, n)
    b, bf = cyan_idle(n, view)
    return ch_add(b, d), bf


def float_params(fk, view):
    """float key F0..F3 (v1 A4.4 absolute) + v2 expression."""
    tab = {'F0': (1.25, (1, 1), 1.0, 0.0), 'F1': (-0.75, (1.05, 0.95), 1.8, 1.0), 'F2': (0.25, (0.952, 1.05), 0.5, 0.8), 'F3': (1.75, (1, 1), 0.6, -1.0)}
    hov, body, fy, h6y = tab[fk]
    eye = {'F0': 1.0, 'F2': 1.0, 'F1': (1.03, 0.95), 'F3': (0.98, 1.04)}[fk]
    return dict(hover=(0.0, hov), body=body, lid=0.08, tilt=2.0, p=trav(view, 0.6), ps=1.05, eye=eye,
                face={'F': (0.0, fy), 'S': (0.8, fy), 'B': (0.0, fy)}, lean={'S': 4.0},
                hem6={'F': (0.0, h6y), 'S': (-1.0, h6y), 'B': (0.0, h6y - 0.5)})


def float_keys(view):
    return [(0, to_ch_cyan(V(float_params('F0', view), view), view), 'linear'), (4, to_ch_cyan(V(float_params('F1', view), view), view), 'in'),
            (6, to_ch_cyan(V(float_params('F2', view), view), view), 'out'), (8, to_ch_cyan(V(float_params('F3', view), view), view), 'out'),
            (12, to_ch_cyan(V(float_params('F0', view), view), view), 'out')]


def cyan_float(ff, view):
    """ff = float frame (floor(phase*12), may be fractional for a variant bake)."""
    tr = dict(HEM_TRAIL); tr['face'] = 1.5
    return sample(float_keys(view), ff % 12, tr, loop=12)


def cyan_start(n, view, handoff_phase):
    T1 = dict(body={'F': (0.926, 1.08), 'S': (1.08, 0.926), 'B': (0.926, 1.08)}, lean={'S': 6.0}, face={'F': (0.0, 0.0), 'S': (1.0, 1.0)},
              lid=0.0, tilt=0.0, p=trav(view, 0.9), ps=1.10, eye=1.06, hem6=(0.0, 0.0))
    T2 = dict(body={'F': (0.95, 1.05), 'S': (1.05, 0.95), 'B': (0.95, 1.05)}, lean={'S': 5.0}, face={'F': (0.0, -0.5), 'S': (1.0, 1.0)},
              lid=0.05, tilt=0.0, p=trav(view, 0.9), ps=1.10, eye=1.03, wave_s=(1.08, 1.0),
              hem6={'F': (0.0, 0.8), 'S': (-2.5, 0.0), 'B': (0.0, 0.8)})
    T3 = cyan_float(handoff_phase * 12, view)     # hand-off = the float at the phase the start ends on (deviation D6)
    keys = [(0, to_ch_cyan(V(T1, view), view), 'linear'), (2, to_ch_cyan(V(T2, view), view), 'out'), (5, T3, 'out')]
    return sample(keys, n, HEM_TRAIL)


def cyan_stop(n, view):
    B1p = dict(body=(1.06, 0.94), lean={'S': -5.0}, face={'F': (0.0, 0.0), 'S': (1.0, 1.0)}, lid=0.40, tilt=-5.0, p=trav(view, 1.0), ps=0.95,
               hem6={'F': (0.0, -1.0), 'S': (1.5, 0.0), 'B': (0.0, 0.8)})
    B2p = dict(body=(1.03, 0.97), lean={'S': -3.0}, face={'F': (0.0, -1.0), 'S': (1.0, 1.0)}, lid=0.20, tilt=0.0, p=trav(view, 1.0), ps=1.0,
               wave_s=(1.06, 1.0), hem6={'F': (0.0, -2.0), 'S': (2.5, 0.0), 'B': (0.0, 0.8)})
    B3p = dict(body=(0.98, 1.02), lean={'S': 1.0}, face={'F': (0.0, 1.5), 'S': (-0.8, 1.0)}, lid=0.05, tilt=5.0, p=(0.0, 0.5), ps=1.10, eye=1.04,
               hem6={'F': (0.0, 0.8), 'S': (-1.0, 0.0), 'B': (0.0, -0.8)})
    C1 = cyan_idle(0, view)[0]
    keys = [(0, to_ch_cyan(V(B1p, view), view), 'linear'), (2, to_ch_cyan(V(B2p, view), view), 'out'), (4, to_ch_cyan(V(B3p, view), view), 'in'),
            (6, C1, 'out')]
    return sample(keys, n, HEM_TRAIL), (0 if n >= 6 else None)


def cyan_turn(n, view, mode, entry_phase, exit_phase):
    """7 f @30. mode 'a' = v1 cut (no hover; ends on F0); 'c' = T11 hover carry: hover follows the float (track 0) and the
    last key is the float pose at the exit phase (the (c) bake knows its variant's phase)."""
    N1 = dict(lid=0.05, tilt=0.0, p=trav(view, 1.0), ps=1.0, eye=1.0, wave_s={'S': (1.06, 1.0)},
              hem6={'F': (-2.0, 0.0), 'S': (0.0, 0.0), 'B': (-2.0, 0.0)}, face={'F': (0.0, 1.0), 'S': (0.8, 1.0)})
    N2 = dict(lid=0.15, tilt=0.0, p=trav(view, 0.8), ps=1.0, eye=(1.02, 0.92), body=(1.08, 0.92), wave_s={'S': (1.10, 1.0)},
              hem6={'F': (2.0, 0.0), 'S': (0.0, 0.0), 'B': (2.0, 0.0)}, face={'F': (0.0, 0.5), 'S': (0.8, 1.0)})
    N3 = dict(lid=0.08, tilt=2.0, p=trav(view, 0.6), ps=1.05, eye=1.0, body=(0.96, 1.04), lean={'S': 4.0},
              hem6={'F': (-1.0, 0.0), 'S': (-1.0, 0.0), 'B': (-1.0, 0.0)}, face={'F': (0.0, 1.0), 'S': (0.8, 1.0)})
    end = cyan_float(0, view) if mode == 'a' else cyan_float(exit_phase * 12, view)
    keys = [(0, to_ch_cyan(V(N1, view), view), 'linear'), (2, to_ch_cyan(V(N2, view), view), 'in'), (4, to_ch_cyan(V(N3, view), view), 'out'),
            (7, end, 'out')]
    ch = sample(keys, n, HEM_TRAIL)
    if mode == 'c':
        ph = entry_phase + n / 30.0 * 3.6 / 1.5         # the float phase keeps running on distance through the turn
        fl = cyan_float(math.floor((ph % 1.0) * 12), view)
        ch['hover'] = fl['hover']
    return ch


def cyan_taunt(n, view):
    """38 cells over 1250 ms (frame n = 0..37), thief to screen-right."""
    LOCK = (0.8, 0.0)
    U1 = dict(body=(1.08, 0.92), hover=(0.0, -0.5), face={'F': (1.0, 0.5), 'S': (1.0, 1.0)}, lid=0.50, tilt=-4.0, p=LOCK, ps=1.0, eye=1.0,
              lean={'S': 3.0, 'B': -4.0}, hem6=(0.0, 0.8), mouth=(1.1, 1.1))
    HOP = lambda hov, fy, h6: dict(body=(0.93, 1.08), hover=(0.0, hov), face={'F': (1.5, fy), 'S': (0.5, fy)}, lid=0.0, tilt=6.0, p=(0.9, 0.0),
                                   ps=1.15, eye=1.08, lean={'S': 3.0, 'B': -4.0}, hem6=(0.0, h6), mouth=(1.1, 1.2))
    LAND = lambda sy, hov, fy, h6: dict(HOP(hov, fy, h6), body=(2 - sy, sy))
    # side hops: face tf +1.0 -> +0.5 (eye 1.08 put the forward eye 0.38 px2 outside the dome; plates-v2 residual 4) - deviation D9
    U2 = dict(body=(1.0, 1.0), hover=(0.0, 1.0), face={'F': (1.5, 1.0), 'S': (1.0, 1.2)}, lid=0.0, tilt=8.0, p=(0.9, 0.0), ps=1.20, eye=1.10,
              lean={'F': -3.0, 'S': 3.0, 'B': -4.0}, hem6=(-0.8, -0.5), mouth=(1.2, 1.3), hl=0.4)
    U2e = dict(U2, face={'F': (1.7, 1.2), 'S': (1.0, 1.2)}, p=(0.9, 0.15), ps=1.15)
    U3 = dict(body=(1.05, 0.95), hover=(0.0, 0.5), face=(0.0, 1.0), lid=0.12, tilt=2.0, p=trav(view, 0.6), ps=1.05, eye=1.0,
              hem6=(0.0, 0.5), mouth=(1.0, 1.0))
    c = lambda d: to_ch_cyan(V(d, view), view)
    U1open = dict(U1, lid=0.0)
    keys = [(0, cyan_float(0, view), 'linear'), (3, c(U1), 'in'), (4, c(U1), 'linear'), (4.5, c(U1open), 'step'),
            (6, c(HOP(3.0, 1.2, -1.5)), 'out'), (10, c(LAND(0.94, 0.0, 1.2, -1.5)), 'in'),
            (15, c(HOP(3.5, 1.4, -1.8)), 'out'), (20, c(LAND(0.96, 0.3, 1.4, -1.8)), 'in'), (21, c(U2), 'out'),
            (33, c(U2e), 'linear'), (35, c(U3), 'in'), (38, cyan_float(0, view), 'out')]
    return sample(keys, n, HEM_TRAIL)

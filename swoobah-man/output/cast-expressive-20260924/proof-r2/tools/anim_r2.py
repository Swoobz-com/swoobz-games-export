"""PROOF ROUND 2 (rigotty, 2026-09-24): the KEY-POSES v3 deltas over proof-v1's anim.py (v1 + v2 tables, copied unchanged).

Everything v3 does not change is taken from anim.py as it was rendered in proof-v1. This file adds:
  * thief SIDE walk v3 §1.1 (attitude rf +6, hood nod, hood-tip flick on the new separable S_hood-tip, near/far cloak trail,
    near arm +-28 with a +-1.0 shoulder slide; per-part lags in walk frames; front/back walk = v2, unchanged);
  * look-ahead variants v3 §1.2 (LA-S-cam, LA-S-up, LA-F-L/R, LA-F-U = LA-F-R, LA-B-L/R) as head-only channel/attachment deltas;
  * thief stop v3 §3.1 (9 f @24, X4 re-swing, per-part key times, ease-out into I1 at f9);
  * thief celebrate v3 §3.2 (one clip for every entry facing: front K0 take on f0, 83 ms back view, 708 ms grin hold);
  * cyan mouth system v3 §2.1-2.2 (smile / o / grin attachments, mouth scale 1 except ONE ramp in taunt U2) and the §2.3
    expression rows (scan SC1, perk P1, stop B1-B3, taunt U1).
A pose is (channels, attachments); attachments = {slot: name or None} (None = hidden).
"""
import math
import anim as A
from anim import cp, setv, P2ch, O2ch, sample, ch_lerp, ch_add, ch_get, ease

LOG_V3 = []

# ============================================================================================ THIEF · side walk (v3 §1.1)
# forward frame (rf/tf), values relative to the parent, body rf absolute. Keys at wf 0/4/8/12 (W1..W4).
BODY_RF, HOOD_ADD = 4.0, 2.0
SW = {  # part: (W1, W2, W3, W4) as spec dicts
    # v3 §1.1 ground rule APPLIED (deviation R2-D2): with body rf +6 the rear hem corner sat 2.9-5.0 game px off the ground (diagnostic
    # <= 3) and the front corner dug 1.9 px under it; the spec's remedy = move up to 2 deg from body rf to hood rf, axis kept ~9 deg.
    'body': ({'r': BODY_RF, 's': (1.01, 0.985)}, {'r': BODY_RF, 't': (0.0, 0.8)}, {'r': BODY_RF, 's': (1.01, 0.985)}, {'r': BODY_RF, 't': (0.0, 0.8)}),
    'hood': ({'r': 4.5 + HOOD_ADD}, {'r': 2.0 + HOOD_ADD}, {'r': 4.5 + HOOD_ADD}, {'r': 2.0 + HOOD_ADD}),
    'hood-tip': ({'r': -24.0}, {'r': -14.0}, {'r': -24.0}, {'r': -14.0}),
    'cloak-L': ({'r': 12.0}, {'r': 4.0}, {'r': -4.0}, {'r': 4.0}),
    'cloak-L-hem': ({'r': 4.0}, {'r': 2.0}, {'r': 0.0}, {'r': 2.0}),
    'cloak-R': ({'r': -1.0}, {'r': 4.0}, {'r': 9.0}, {'r': 4.0}),
    'cloak-R-hem': ({'r': 0.0}, {'r': 2.0}, {'r': 4.0}, {'r': 2.0}),
    'stub-L': ({'r': -28.0, 't': (1.0, 0.0)}, {'r': 0.0}, {'r': 28.0, 't': (-1.0, 0.0)}, {'r': 0.0}),
    'visor': ({'h': 0.8}, {'h': 0.8}, {'h': 0.8}, {'h': 0.8}),
}
SW_LAG = {'body': 0, 'hood': 1, 'hood-tip': 3, 'cloak-L': 2, 'cloak-R': 2, 'cloak-L-hem': 3, 'cloak-R-hem': 3, 'stub-L': 1, 'visor': 0}
# easing: 2x/cycle parts (every key is an extreme): decelerate into passing, accelerate into contact (a landing);
#         1x/cycle parts (extremes at W1/W3): accelerate through passing, settle into the extremes.
SW_2X = {'body', 'hood', 'hood-tip', 'visor'}
LOG_V3.append('side walk v3 §1.1: body rf +6 (squash W1/W3, tf 0,+0.8 W2/W4), hood rf 4.5/2.0 lag 1, hood-tip rf -24/-14 lag 3 (separable S_hood-tip), '
              'near cloak-L +12/+4/-4/+4 lag 2 (hem +4/+2/0/+2 lag 3), far cloak-R -1/+4/+9/+4 lag 2 (hem 0/+2/+4/+2 lag 3), near stub-L rf -28 tf +1.0 / 0 / '
              '+28 tf -1.0 / 0 lag 1, visor h 0.8; lean lift 12 sin|rf| on the composed pose')


def _side_walk_keys(part):
    W = SW[part]
    ch = [A.to_ch_thief({part: d}, 'S') if part != 'visor' else {'S_visor': (0.0, 0.0, 0.0, 1.0, d['h'])} for d in W]
    ch = [{f'S_{part}': c[f'S_{part}']} for c in ch]
    if part in SW_2X:
        e_pass, e_cont = 'out', 'in'
    else:
        e_pass, e_cont = 'in', 'out'
    return [(0, ch[0], 'linear'), (4, ch[1], e_pass), (8, ch[2], e_cont), (12, ch[3], e_pass), (16, ch[0], e_cont)]


_SWK = {p: _side_walk_keys(p) for p in SW}


import os, json as _json
from pathlib import Path as _P
_GF = _P(__file__).resolve().parent.parent / 'build' / 'side-walk-ground.json'
GROUND_S = {int(k): v for k, v in _json.loads(_GF.read_text()).items()} if (_GF.exists() and not os.environ.get('SIDE_GROUND_OFF')) else None


def side_walk(wf):
    out = {f'S_{p}': A.ID for p in A.BONES_V['S']}
    for p, keys in _SWK.items():
        out.update(sample(keys, wf % 16, {f'S_{p}': SW_LAG[p]}, loop=16))
    if GROUND_S is not None:                           # R2-D4: symmetric baked ground lift (solve_side_ground.py)
        g = GROUND_S[wf % 16]
        b = out['S_body']; out['S_body'] = (b[0], b[1] + g['lift_board_px'], b[2], b[3], b[4])
        for c in ('cloak-R', 'cloak-R-hem', 'cloak-L', 'cloak-L-hem'):
            v = out[f'S_{c}']; out[f'S_{c}'] = (v[0], v[1], v[2] * g['cloak_rot_scale'], v[3], v[4])
    return out


def thief_walk(wf, view):
    if view == 'S':
        return side_walk(wf)
    return A.thief_walk(wf, view)                     # front / back: v2 §3.1, unchanged


def walk_bucket_pose(wf, view):
    k = int(round(wf / 4.0)) % 4
    return ['W1', 'W2', 'W3', 'W4'][k], thief_walk(4 * k, view)


# ============================================================================================ THIEF · look-ahead (v3 §1.2)
def la_variant(view, cur_dir, want):
    """variant name for a head turn while walking in `cur_dir` (view) toward `want`."""
    if view == 'S':
        if want == 'U':
            return 'LA-S-up'
        return 'LA-S-cam'                             # side -> D and side -> reverse
    if view == 'F':
        return {'L': 'LA-F-L', 'R': 'LA-F-R', 'U': 'LA-F-U'}.get(want)
    if view == 'B':
        return {'L': 'LA-B-L', 'R': 'LA-B-R'}.get(want)
    return None


def la_apply(ch, att, variant):
    """head-only delta over a walk pose. Returns (channels, attachments)."""
    ch = dict(ch); att = dict(att)
    if variant == 'LA-S-cam':
        att.update({'S_hood': 'hood-34', 'S_visor': 'visor-34', 'S_visor-clip': 'visor-clip-34', 'S_hood-tip': None})
        v = ch_get(ch, 'S_visor'); ch['S_visor'] = (v[0], v[1], v[2], 1.0, 1.0)     # deviation R2-D3: no 0.8 squint on the 3/4 eye
    elif variant == 'LA-S-up':
        h = ch_get(ch, 'S_hood'); ch['S_hood'] = (h[0], h[1], h[2] - 5.0, h[3], h[4])
        ch['S_visor'] = A.to_ch_thief({'visor': {'v': (0.0, 1.8), 'h': 0.8}}, 'S')['S_visor']
    elif variant in ('LA-F-L', 'LA-F-R', 'LA-F-U'):
        left = variant == 'LA-F-L'
        suf = '-left' if left else ''
        att.update({'F_hood': 'hood-34' + suf, 'F_visor': 'visor-34' + suf, 'F_visor-clip': 'visor-clip-34' + suf})
        h = ch_get(ch, 'F_hood')
        ch['F_hood'] = (h[0] + (-1.0 if left else 1.0), h[1], h[2] + (2.0 if left else -2.0), h[3], h[4])
    elif variant in ('LA-B-L', 'LA-B-R'):
        sg = -1.0 if variant == 'LA-B-L' else 1.0     # screen direction of the want
        h = ch_get(ch, 'B_hood'); ch['B_hood'] = (h[0] + 1.5 * sg, h[1], h[2] - 3.0 * sg, h[3], h[4])
        t = ch_get(ch, 'B_hood-tip'); ch['B_hood-tip'] = (t[0], t[1], t[2] + 3.0 * sg, t[3], t[4])   # swings opposite (no lag: unused in this proof)
    return ch, att


HEAD_BONES = {'F': ('F_hood', 'F_hood-tip', 'F_visor'), 'S': ('S_hood', 'S_hood-tip', 'S_visor'), 'B': ('B_hood', 'B_hood-tip')}
HEAD_SLOTS = ('F_hood', 'F_visor', 'F_visor-clip', 'S_hood', 'S_hood-tip', 'S_visor', 'S_visor-clip', 'B_hood')
LOG_V3.append('look-ahead v3 §1.2: baked head-only variants; LA-S-cam = hood-34/visor-34/visor-clip-34 + S_hood-tip hidden (visor h 1.0, R2-D3); '
              'LA-F-L/R = hood-34[-left]/visor-34[-left]/visor-clip-34[-left] + hood t -/+1.0, r +/-2; LA-F-U = LA-F-R; LA-S-up hood rf -5, visor v 0,+1.8 h 0.8')

# ============================================================================================ THIEF · stop 9 f (v3 §3.1)
SOFT_T = A.SOFT_T


def thief_stop(n, view):
    I1c, X1c, X2c, X3c = P2ch(A.I1, view), P2ch(A.X1, view), P2ch(A.X2, view), P2ch(A.X3, view)
    X4c = ch_lerp(I1c, X2c, 0.3)                     # X4 = I1 + 0.3 (X2 - I1)
    grp = {'body': 'resp_b', 'visor': 'resp_b', 'hood': 'resp_h', 'stub-R': 'stub', 'stub-L': 'stub',
           'cloak-R': 'collar', 'cloak-L': 'collar', 'cloak-R-hem': 'hem', 'cloak-L-hem': 'hem', 'hood-tip': 'hem'}
    KT = {'resp_b': [(0, X1c, 'linear'), (2, X2c, 'out'), (5, X3c, 'inout'), (7, I1c, 'out'), (9, I1c, 'linear')],
          'resp_h': [(0, X1c, 'linear'), (2, X2c, 'out'), (5, X3c, 'inout'), (7, X4c, 'inout'), (9, I1c, 'out')],
          'stub': [(0, X1c, 'linear'), (1, X1c, 'linear'), (3, X2c, 'out'), (6, X3c, 'inout'), (8, I1c, 'out'), (9, I1c, 'linear')],
          'collar': [(0, X1c, 'linear'), (1, X1c, 'linear'), (3, X2c, 'out'), (6, X3c, 'inout'), (8, X4c, 'inout'), (9, I1c, 'out')],
          'hem': [(0, X1c, 'linear'), (2, X1c, 'linear'), (4, X2c, 'out'), (7, X3c, 'inout'), (9, I1c, 'out')]}
    out = {}
    for part in A.BONES_V[view]:
        b = f'{view}_{part}'
        keys = [(f, {b: ch_get(c, b)}, e) for f, c, e in KT[grp[part]]]
        out.update(sample(keys, n))
    return out


MIXW = A.MIXW


def soft_mix(frm, to, n, view):
    return A.soft_mix(frm, to, n, view)


LOG_V3.append('stop v3 §3.1: 9 f @24; key frames per group: body/visor X1 0, X2 2, X3 5, I1 7; hood X1 0, X2 2, X3 5, X4 7, I1 9; stubs X2 3, X3 6, I1 8; '
              'collars X2 3, X3 6, X4 8, I1 9; hems + hood-tip X2 4, X3 7, I1 9; X4 = I1 + 0.3 (X2 - I1); ease-out into I1; T6 (c) mix as v2 incl. collars')

# ============================================================================================ THIEF · celebrate (v3 §3.2)
K0 = cp({})
for v in 'FSB':
    K0.setdefault(v, {})
K0['F'] = {'body': {'s': (1.08, 0.92)}, 'hood': {'t': (0.0, -0.8)}, 'hood-tip': {'r': -3.0}, 'visor': {'v': (0.0, 0.0), 'h': 0.45},
           'cloak-R': {'r': -5.0}, 'cloak-L': {'r': 5.0}, 'cloak-R-hem': {'r': -3.0}, 'cloak-L-hem': {'r': 3.0},
           'stub-R': {'r': -38.0, 's': (1.10, 1.10)}, 'stub-L': {'r': 38.0, 's': (1.10, 1.10)}}
K0h = cp(K0); K0h['F']['body'] = {'s': (1.07, 0.93)}                       # f1 moving hold
K0b = cp(K0)
K0b['F'] = {'body': {'s': (0.96, 1.05)}, 'hood': {'t': (0.0, 0.8)}, 'hood-tip': {'r': 2.0}, 'visor': {'v': (0.0, 0.0), 'h': 0.6},
            'cloak-R': {'r': -2.0}, 'cloak-L': {'r': 2.0}, 'cloak-R-hem': {'r': 0.0}, 'cloak-L-hem': {'r': 0.0},
            'stub-R': {'r': -20.0, 's': (1.05, 1.05)}, 'stub-L': {'r': 20.0, 's': (1.05, 1.05)}}
CELE_VIEW = ['F', 'F', 'F', 'S', 'S', 'B', 'B', 'SR'] + ['F'] * 22       # 30 f @24


def _k3(hood_r=None, visor=None, cloak_r=None, hem_r=None):
    K = cp(A.K3)
    if hood_r is not None: setv(K, 'F', 'hood', r=hood_r)
    if visor is not None: setv(K, 'F', 'visor', v=visor[0], h=visor[1])
    if cloak_r is not None: setv(K, 'F', 'cloak-R', r=cloak_r)
    if hem_r is not None: setv(K, 'F', 'cloak-R-hem', r=hem_r)
    return K


def celebrate(n):
    """ONE clip for every entry facing (RG-C5). Returns (view, flip, channels)."""
    n = min(n, 29)
    vw = CELE_VIEW[n]
    view = 'S' if vw == 'SR' else vw
    flip = vw == 'SR'
    if n == 0:
        return 'F', False, P2ch(K0, 'F')
    if n == 1:
        return 'F', False, P2ch(K0h, 'F')
    if n == 2:
        return 'F', False, P2ch(K0b, 'F')
    if view == 'S' and not flip:
        return 'S', False, P2ch(A.SPIN, 'S')
    if view == 'B':
        K2b = cp(A.K2); setv(K2b, 'B', 'cloak-R', r=15.0); setv(K2b, 'B', 'hood-tip', r=-7.0)
        return 'B', False, P2ch(A.K2 if n == 5 else K2b, 'B')
    if flip:
        SP = cp(A.SPIN); setv(SP, 'S', 'cloak-R', r=12.0); setv(SP, 'S', 'cloak-L', r=12.0)
        return 'S', True, P2ch(SP, 'S')
    # front K3 hold f8-f25 + settle f25-f30
    hood = sample([(8, {'h': (0, 0, -10.0, 1, 1)}, 'linear'), (10, {'h': (0, 0, -8.0, 1, 1)}, 'out'), (24, {'h': (0, 0, -9.0, 1, 1)}, 'inout'),
                   (25, {'h': (0, 0, -9.0, 1, 1)}, 'linear'), (28, {'h': (0, 0, -2.5, 1, 1)}, 'out'), (30, {'h': (0, 0, -3.8, 1, 1)}, 'out')], n)['h'][2]
    vk = sample([(8, {'v': (3.0, 0.5, 0, 1, 0.45)}, 'linear'), (14, {'v': (3.0, 0.5, 0, 1, 0.35)}, 'inout'), (18, {'v': (3.0, 0.5, 0, 1, 0.35)}, 'linear'),
                 (21, {'v': (3.8, 0.5, 0, 1, 0.35)}, 'inout'), (25, {'v': (3.8, 0.5, 0, 1, 0.35)}, 'linear'),
                 (28, {'v': (2.5, 0.0, 0, 1, 1.0)}, 'out'), (30, {'v': (2.5, 0.0, 0, 1, 1.0)}, 'out')], n)['v']
    cr_keys = [(8, {'c': (0, 0, 4.0, 1, 1)}, 'linear'), (12, {'c': (0, 0, -2.0, 1, 1)}, 'inout'), (16, {'c': (0, 0, 0.0, 1, 1)}, 'inout')]
    cr = sample(cr_keys, n)['c'][2]
    hem = 3.0 + (sample(cr_keys, n - 3)['c'][2] - 4.0)                      # hem lags the second swing by 3 f
    K = _k3(hood_r=hood, visor=((vk[0], vk[1]), vk[4]), cloak_r=cr, hem_r=hem)
    ch = P2ch(K, 'F')
    if n > 25:                                                               # settle: body, cloaks, stubs K3 -> I1 over f25-f30
        u = ease('out', (n - 25) / 5.0)
        I1c = P2ch(A.I1, 'F')
        rest = [b for b in ch if b not in ('F_hood', 'F_visor')]
        ch.update(ch_lerp(ch, I1c, u, rest))
    return 'F', False, ch


LOG_V3.append('celebrate v3 §3.2: one clip; f0 front K0 take, f1 K0 moving hold s 1.07,0.93, f2 K0b pop, f3-f4 side L SPIN, f5 back K2 flare, f6 K2 moving hold '
              '(cloak-R +15, hood-tip -7), f7 side R SPIN cloaks rf +12, f8-f25 front K3 grin hold (hood -10 f8 -> -8 f10 -> -9 f24; visor h 0.45 -> 0.35 f14, '
              'v x 3.0 -> 3.8 f18-f21; cloak-R +4 f8 -> -2 f12 -> 0 f16, hem lags 3 f), settle f25-f30 (hood -2.5 f28, visor h 1.0 v 2.5 f28) -> I1')

# ============================================================================================ CYAN (v3 §2)
# §2.3 expression rows over the v2 keys (mutating the copied tables in place; values ADD to the base as v1 A4.3)
for f, prm, e in A.SCAN_KEYS:
    if f == 3:
        prm.update(lid=0.20, tilt=0.0)
for f, prm, e in A.PERK_KEYS:
    if prm is not None and f in (9, 11):
        prm.update(lid=0.25, tilt=2.0)
LOG_V3.append('cyan §2.3: scan SC1 lid 0.35 -> 0.20, tilt -4 -> 0; perk P1 lid 0.45 -> 0.25, tilt 0 -> +2')

MOUTH_SLOT = 'mouth'


def mouth_state(kind, n):
    """(attachment, scale) by clip and clip frame (cyan frames @30; taunt frames 38 per 1250 ms)."""
    if kind == 'perk':
        if 12 <= n <= 14:
            return 'mouth-o', 1.0                     # f11.5 -> f14.5 (3 f = 100 ms)
        if 15 <= n <= 23:
            return 'mouth-grin', 1.0                  # f14.5 -> f24 (9 f = 300 ms held)
        return 'mouth-smile', 1.0
    if kind == 'taunt':
        if n < 35:
            s = 1.0 if n < 21 else (1.0 + 0.06 * min(1.0, (n - 21) / 12.0))   # ONE monotonic ramp f21-f33 (M2), held to the swap
            return 'mouth-grin', s
        return 'mouth-smile', 1.0
    return 'mouth-smile', 1.0


def with_mouth(ch, view, kind, n):
    """M2: mouth scale 1,1 everywhere (the v1 idle mouth breath and the v1 perk/taunt mouth scales are withdrawn)."""
    name, s = mouth_state(kind, n)
    ch = dict(ch)
    ch['mouth'] = (0.0, 0.0, 0.0, s, s)
    att = {MOUTH_SLOT: name} if view in 'FS' else {}
    return ch, att


def cyan_stop(n, view):
    B1p = dict(body=(1.06, 0.94), lean={'S': -5.0}, face={'F': (0.0, 0.0), 'S': (1.0, 1.0)}, lid=0.0, tilt=4.0, p=A.trav(view, 1.0), ps=0.90,
               eye=1.08, hem6={'F': (0.0, -1.0), 'S': (1.5, 0.0), 'B': (0.0, 0.8)})
    B2p = dict(body=(1.03, 0.97), lean={'S': -3.0}, face={'F': (0.0, -1.0), 'S': (1.0, 1.0)}, lid=0.05, tilt=3.0, p=A.trav(view, 1.0), ps=1.0,
               eye=1.05, wave_s=(1.06, 1.0), hem6={'F': (0.0, -2.0), 'S': (2.5, 0.0), 'B': (0.0, 0.8)})
    B3p = dict(body=(0.98, 1.02), lean={'S': 1.0}, face={'F': (0.0, 1.5), 'S': (-0.8, 1.0)}, lid=0.05, tilt=5.0, p=(0.0, 0.5), ps=1.10, eye=1.04,
               hem6={'F': (0.0, 0.8), 'S': (-1.0, 0.0), 'B': (0.0, -0.8)})
    C1 = A.cyan_idle(0, view)[0]
    c = lambda d: A.to_ch_cyan(A.V(d, view), view)
    keys = [(0, c(B1p), 'linear'), (2, c(B2p), 'out'), (4, c(B3p), 'in'), (6, C1, 'out')]
    return sample(keys, n, A.HEM_TRAIL), (0 if n >= 6 else None)


LOG_V3.append('cyan stop §2.3: B1 lid 0, tilt +4, ps 0.90, eye 1.08 (wide alert); B2 lid 0.05, tilt +3, eye 1.05; B3 lid 0.05, tilt +5 (as v2); body squash kept')


def cyan_taunt(n, view):
    LOCK = (0.8, 0.0)
    U1 = dict(body=(1.08, 0.92), hover=(0.0, -0.5), face={'F': (1.0, 0.5), 'S': (1.0, 1.0)}, lid=0.20, tilt=6.0, p=LOCK, ps=1.05, eye=(1.00, 0.92),
              lean={'S': 3.0, 'B': -4.0}, hem6=(0.0, 0.8))
    HOP = lambda hov, fy, h6: dict(body=(0.93, 1.08), hover=(0.0, hov), face={'F': (1.5, fy), 'S': (0.5, fy)}, lid=0.0, tilt=6.0, p=(0.9, 0.0),
                                   ps=1.15, eye=1.08, lean={'S': 3.0, 'B': -4.0}, hem6=(0.0, h6))
    LAND = lambda sy, hov, fy, h6: dict(HOP(hov, fy, h6), body=(2 - sy, sy))
    U2 = dict(body=(1.0, 1.0), hover=(0.0, 1.0), face={'F': (1.5, 1.0), 'S': (1.0, 1.2)}, lid=0.0, tilt=8.0, p=(0.9, 0.0), ps=1.20, eye=1.10,
              lean={'F': -3.0, 'S': 3.0, 'B': -4.0}, hem6=(-0.8, -0.5), hl=0.4)
    U2e = dict(U2, face={'F': (1.7, 1.2), 'S': (1.0, 1.2)}, p=(0.9, 0.15), ps=1.15)
    U3 = dict(body=(1.05, 0.95), hover=(0.0, 0.5), face=(0.0, 1.0), lid=0.12, tilt=2.0, p=A.trav(view, 0.6), ps=1.05, eye=1.0, hem6=(0.0, 0.5))
    c = lambda d: A.to_ch_cyan(A.V(d, view), view)
    U1open = dict(U1, lid=0.0)
    keys = [(0, A.cyan_float(0, view), 'linear'), (3, c(U1), 'in'), (4, c(U1), 'linear'), (4.5, c(U1open), 'step'),
            (6, c(HOP(3.0, 1.2, -1.5)), 'out'), (10, c(LAND(0.94, 0.0, 1.2, -1.5)), 'in'),
            (15, c(HOP(3.5, 1.4, -1.8)), 'out'), (20, c(LAND(0.96, 0.3, 1.4, -1.8)), 'in'), (21, c(U2), 'out'),
            (33, c(U2e), 'linear'), (35, c(U3), 'in'), (38, A.cyan_float(0, view), 'out')]
    return sample(keys, n, A.HEM_TRAIL)


LOG_V3.append('cyan taunt §2.3: U1 lid 0.50 -> 0.20, tilt -4 -> +6, ps 1.05, eye 1.00,0.92 (cheek squint), grin; hops and U2 as v2 (v1 mouth scale keys removed; '
              'U2 f21-f33 mouth 1.00 -> 1.06 one ramp, held to the smile swap at f35)')

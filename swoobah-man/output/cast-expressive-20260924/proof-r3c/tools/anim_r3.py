"""PROOF ROUND 3c (rigotty, 2026-09-26): = r3b + ONE key: R12 the side turn near-stub Q2 key rf -3 -> -0.5 (TURN_Q2_NEAR_EASE 1.0 -> 3.5;
  build/q2-sweep.json). Nothing else changed.
PROOF ROUND 3b (rigotty, 2026-09-25): r3's v4 deltas + the R3B rulings that touch keys:
  R1  far arm dropped: no S_stub-R key in any side table (the side walk, overlays and every composed pose carry NO S_stub-R channel);
  R4  turn Q2 key of the near stub eased by TURN_Q2_NEAR_EASE deg (rf -4 -> -3): the turn f2 sample moves 0.89 deg back, so the near arm stays
      inside the front edge on 'turn f2 + walk wf3' (A7 graze);
  R5  cyan SIDE taunt U2 / U2e eye (face bone) CYAN_SIDE_TAUNT_EYE_IN rig units inward (face x 2.0 -> 1.3 rig units; solved, see the constant);
  R10 pose-level cut-edge fixes (see R10_* below).
Round-3 header follows.
PROOF ROUND 3 (rigotty, 2026-09-25): the KEY-POSES v4 deltas. Base = proof-r2 anim_r2.py (v3 deltas, copied here verbatim where
v4 does not change them) over proof-v1's anim.py (v1 + v2 tables, unchanged copy).

v4 changes applied here:
  * side walk §1.1: hood-tip flick r -5 / +5 / -5 / +5 (lag 3) about the v4 plate's painted -20 deg axis (v3's -24 / -14 withdrawn);
  * side walk §1.2: near stub-L W1 rf ARM['near_rf'] tf ARM['near_tf_px'] s (1, ARM['near_s']) / W3 rf +28 tf -1.0 px;
                    far stub-R (new slot) W1 rf +20 tf -1.0 px (hidden) / W3 rf ARM['far_rf'] tf ARM['far_tf_px'] s (1, ARM['far_s']);
                    both lag 1 wf, eases as R2-D5; tf in GAME px (x 55/45 -> rig units);
                    ARM defaults = the spec keys; tools/solve_arms.py may override them INSIDE the A10 bounds (build/arm-keys.json);
  * side walk §1.5 (a) DRAPE: the v3 collar / hem angles of both cloaks are carried on pseudo-channels '<bone>~drape' and realised at
    export (write_rigs.py) as a WORLD-horizontal shear of the cloak / hem bone (every hem vertex moves horizontally only);
    §1.5 (a') the 12 sin|rf| lean lift is NOT applied to walk-sampled poses (they get ONE constant L_walk at export);
  * LA-S-cam §1.4 (D-6): S_hood -> hood-34-notip, S_visor -> visor-34, S_visor-clip -> visor-clip-34, S_hood-tip STAYS shown;
  * far stub hidden (rf 0, tf 0) in idle / stop targets / celebrate / start + turn overlays (§1.2);
  * hood-tip envelope (plateotty P1: every tip key <= +5 deg vs setup): stop X2 side tip +6 -> +5, composed side poses capped at +5;
  * cyan perk grin §2.2: grin held at scale 1.10 on perk f15-f24 (stepped on / off with the swap), smile from f25.
A pose is (channels, attachments); attachments = {slot: name or None} (None = hidden).
"""
import math, json
from pathlib import Path
import anim as A
from anim import cp, setv, P2ch, O2ch, sample, ch_lerp, ch_add, ch_get, ease

LOG_V4 = []
G2R = 55.0 / 45.0                                   # rig units per game px (thief)
ARM_SPEC = {'near_rf': -45.0, 'near_tf_px': 2.8, 'near_s': 1.15, 'near_back_rf': 28.0, 'near_back_tf_px': -1.0,
            'far_rf': -40.0, 'far_tf_px': 2.4, 'far_s': 1.10, 'far_back_rf': 20.0, 'far_back_tf_px': -1.0,
            'tip_c': 0.0}                            # tip flick = tip_c -/+ 5 (spec: 0); tip_c may only move DOWN (<= 0) to hold B1 (see solve_arms.py)
A10 = {'near_rf': (-50.0, 32.0), 'near_tf_px': (-3.2, 3.2), 'near_s': (1.0, 1.15), 'far_rf': (-45.0, 25.0), 'far_tf_px': (-2.8, 2.8),
       'far_s': (1.0, 1.10), 'tip_c': (-10.0, 0.0)}
_AF = Path(__file__).resolve().parent.parent / 'build' / 'arm-keys.json'
ARM = dict(ARM_SPEC)
if _AF.exists():
    ARM.update(json.loads(_AF.read_text())['keys'])
for k, (lo, hi) in A10.items():
    assert lo - 1e-9 <= ARM[k] <= hi + 1e-9, f'A10: {k} = {ARM[k]} outside [{lo}, {hi}]'
for k in ('near_back_rf', 'far_back_rf'):
    lo, hi = A10['near_rf' if k.startswith('near') else 'far_rf']
    assert lo <= ARM[k] <= hi
for k in ('near_back_tf_px', 'far_back_tf_px'):
    lo, hi = A10['near_tf_px' if k.startswith('near') else 'far_tf_px']
    assert lo <= ARM[k] <= hi

TIP_MAX = 5.0                                        # plateotty P1 envelope: S_hood-tip rotation <= +5 deg vs setup, every clip
TIP_CAPPED = []

# ============================================================================================ THIEF · side walk (v4 §1.0-§1.2, §1.5 a)
BODY_RF, HOOD_ADD = 4.0, 2.0                          # R2-D2 kept (body rf +4, hood +2)
DRAPE = ('cloak-L', 'cloak-L-hem', 'cloak-R', 'cloak-R-hem')
def build_sw():
    return {
        'body': ({'r': BODY_RF, 's': (1.01, 0.985)}, {'r': BODY_RF, 't': (0.0, 0.8)}, {'r': BODY_RF, 's': (1.01, 0.985)}, {'r': BODY_RF, 't': (0.0, 0.8)}),
        'hood': ({'r': 4.5 + HOOD_ADD}, {'r': 2.0 + HOOD_ADD}, {'r': 4.5 + HOOD_ADD}, {'r': 2.0 + HOOD_ADD}),
        'hood-tip': tuple({'r': ARM['tip_c'] + d} for d in (-5.0, 5.0, -5.0, 5.0)),                        # v4 §1.1 flick +-5
        'cloak-L': ({'r': 12.0}, {'r': 4.0}, {'r': -4.0}, {'r': 4.0}),                                   # realised as DRAPE (§1.5 a)
        'cloak-L-hem': ({'r': 4.0}, {'r': 2.0}, {'r': 0.0}, {'r': 2.0}),
        'cloak-R': ({'r': -1.0}, {'r': 4.0}, {'r': 9.0}, {'r': 4.0}),
        'cloak-R-hem': ({'r': 0.0}, {'r': 2.0}, {'r': 4.0}, {'r': 2.0}),
        'stub-L': ({'r': ARM['near_rf'], 't': (ARM['near_tf_px'] * G2R, 0.0), 's': (1.0, ARM['near_s'])}, {'r': 0.0},
                   {'r': ARM['near_back_rf'], 't': (ARM['near_back_tf_px'] * G2R, 0.0)}, {'r': 0.0}),
        'visor': ({'h': 0.8}, {'h': 0.8}, {'h': 0.8}, {'h': 0.8}),
    }


SW = build_sw()
SW_LAG = {'body': 0, 'hood': 1, 'hood-tip': 3, 'cloak-L': 2, 'cloak-R': 2, 'cloak-L-hem': 3, 'cloak-R-hem': 3, 'stub-L': 1, 'stub-R': 1, 'visor': 0}
SW_2X = {'body', 'hood', 'hood-tip', 'visor'}
LOG_V4.append(f'side walk v4: body rf +4 (R2-D2) squash W1/W3, tf 0,+0.8 W2/W4; hood 6.5/4.0 lag 1; hood-tip {ARM["tip_c"]}-/+5 lag 3 (v4 §1.1); '
              f'near stub-L W1 rf {ARM["near_rf"]} tf {ARM["near_tf_px"]} px s 1,{ARM["near_s"]} / W3 rf {ARM["near_back_rf"]} tf {ARM["near_back_tf_px"]} px; '
              f'(lag 1); far stub-R: NO keys (R3b R1, near arm only); cloaks + hems: v3 angles as a world-horizontal DRAPE (lags 2 / 3); visor h 0.8; lean lift = ONE L_walk at export')


def chan_name(part):
    return f'S_{part}~drape' if part in DRAPE else f'S_{part}'


def _side_walk_keys(part):
    W = SW[part]
    if part == 'visor':
        ch = [{'S_visor': (0.0, 0.0, 0.0, 1.0, d['h'])} for d in W]
    else:
        ch = [{chan_name(part): A.to_ch_thief({part: d}, 'S')[f'S_{part}']} for d in W]
    e_pass, e_cont = ('out', 'in') if part in SW_2X else ('in', 'out')
    return [(0, ch[0], 'linear'), (4, ch[1], e_pass), (8, ch[2], e_cont), (12, ch[3], e_pass), (16, ch[0], e_cont)]


_SWK = {p: _side_walk_keys(p) for p in SW}


def set_keys(over):
    """solver hook (solve_arms.py): override ARM values inside the A10 / tip bounds and rebuild the side-walk key tables."""
    global SW, _SWK
    for k, v in over.items():
        lo, hi = A10.get(k, (-1e9, 1e9))
        assert lo - 1e-9 <= v <= hi + 1e-9, (k, v)
        ARM[k] = v
    SW = build_sw()
    _SWK = {p: _side_walk_keys(p) for p in SW}


def side_walk(wf):
    out = {f'S_{p}': A.ID for p in A.BONES_V['S']}
    for p, keys in _SWK.items():
        out.update(sample(keys, wf % 16, {chan_name(p): SW_LAG[p]}, loop=16))
    return out


def thief_walk(wf, view):
    if view == 'S':
        return side_walk(wf)
    return A.thief_walk(wf, view)                     # front / back: v2 §3.1, unchanged


def walk_bucket_pose(wf, view):
    k = int(round(wf / 4.0)) % 4
    return ['W1', 'W2', 'W3', 'W4'][k], thief_walk(4 * k, view)


def far0(ch):
    """§1.2: the far stub stays at rf 0 · tf 0 (hidden) outside the side walk."""
    if 'S_stub-R' in ch:
        ch = dict(ch); ch['S_stub-R'] = A.ID
    return ch


def start_overlay(n, view):
    o = A.start_overlay(n, view); o.pop('S_stub-R', None); return o


import os
TURN_Q2_NEAR_EASE = 1.0                              # R4: deg added to the side near-stub Q2 key (rf -4 -> -3)
_SWEEP = os.environ.get('R3C_Q2_SWEEP')              # R3c sweep only (tools/sweep_q2.py); the shipped value is the constant below
TURN_Q2_NEAR_EASE = float(_SWEEP) if _SWEEP else 3.5 # R3c R12: rf -4 -> -0.5 (build/q2-sweep.json: -1 leaves a 1 hi-res px f3 graze; no value passes every pose)


def turn_overlay(n, view):
    if view == 'S':
        Q2 = cp(A.Q2o); d = dict(Q2['S']['stub-L']); d['r'] = d['r'] + TURN_Q2_NEAR_EASE; Q2['S']['stub-L'] = d
        o = sample([(0, O2ch(A.Q1o, 'S'), 'linear'), (3, O2ch(Q2, 'S'), 'out'), (5, {}, 'out')], n)
    else:
        o = A.turn_overlay(n, view)
    o.pop('S_stub-R', None); return o


LOG_V4.append(f'R3c R12 (r3b R4 -3): side turn overlay, near stub Q2 key rf -4 -> {-4 + TURN_Q2_NEAR_EASE:+.1f} (turn f2 sample '
              f'{A.turn_overlay(2, "S")["S_stub-L"][2]:+.2f} -> {turn_overlay(2, "S")["S_stub-L"][2]:+.2f} deg); the rule A7 is unchanged')


def drop_far(ch):
    """R3b R1: the far stub has no slot and no keys; every side pose drops the S_stub-R channel."""
    if 'S_stub-R' in ch:
        ch = dict(ch); ch.pop('S_stub-R')
    return ch


def thief_idle(n, view):
    return far0(A.thief_idle(n, view))


def cap_tip(ch, tag=''):
    t = ch.get('S_hood-tip')
    if t is not None and t[2] > TIP_MAX + 1e-9:
        TIP_CAPPED.append((tag, round(t[2], 3)))
        ch = dict(ch); ch['S_hood-tip'] = (t[0], t[1], TIP_MAX, t[3], t[4])
    return ch


# ============================================================================================ THIEF · look-ahead (v4 §1.4)
def la_variant(view, cur_dir, want):
    if view == 'S':
        if want == 'U':
            return 'LA-S-up'
        return 'LA-S-cam'
    if view == 'F':
        return {'L': 'LA-F-L', 'R': 'LA-F-R', 'U': 'LA-F-U'}.get(want)
    if view == 'B':
        return {'L': 'LA-B-L', 'R': 'LA-B-R'}.get(want)
    return None


def la_apply(ch, att, variant):
    """head-only delta over a walk pose. Returns (channels, attachments)."""
    ch = dict(ch); att = dict(att)
    if variant == 'LA-S-cam':                        # v4 D-6: tipless 3/4 hood, the tip slot stays shown and keeps flicking
        att.update({'S_hood': 'hood-34-notip', 'S_visor': 'visor-34', 'S_visor-clip': 'visor-clip-34'})
        v = ch_get(ch, 'S_visor'); ch['S_visor'] = (v[0], v[1], v[2], 1.0, 1.0)     # R2-D3 kept: no 0.8 squint on the 3/4 eye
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
        sg = -1.0 if variant == 'LA-B-L' else 1.0
        h = ch_get(ch, 'B_hood'); ch['B_hood'] = (h[0] + 1.5 * sg, h[1], h[2] - 3.0 * sg, h[3], h[4])
        t = ch_get(ch, 'B_hood-tip'); ch['B_hood-tip'] = (t[0], t[1], t[2] + 3.0 * sg, t[3], t[4])
    return ch, att


HEAD_BONES = {'F': ('F_hood', 'F_hood-tip', 'F_visor'), 'S': ('S_hood', 'S_hood-tip', 'S_visor'), 'B': ('B_hood', 'B_hood-tip')}
HEAD_SLOTS = ('F_hood', 'F_visor', 'F_visor-clip', 'S_hood', 'S_hood-tip', 'S_visor', 'S_visor-clip', 'B_hood')
LA_ATTS = {'hood-34', 'hood-34-left', 'hood-34-notip', 'visor-34', 'visor-34-left', 'visor-clip-34', 'visor-clip-34-left'}
LOG_V4.append('look-ahead v4 §1.4: k_LA = max(k_want, k_turn - 8, k_free), plays only if k_turn - k_LA >= 2 (lead 2..8 frames); '
              'LA-S-cam = hood-34-notip / visor-34 / visor-clip-34 with S_hood-tip SHOWN (D-6), visor h 1.0 (R2-D3); other variants as R2')

# ============================================================================================ THIEF · stop 9 f (v3 §3.1, far stub 0)
TIP_STOP_X2 = 4.0
X2S = cp(A.X2); setv(X2S, 'S', 'hood-tip', r=TIP_STOP_X2)             # deviation R3-D3: X2 side tip +6 -> +4 (see BUILD-LOG)
LOG_V4.append(f'stop: X2 side hood-tip +6 -> {TIP_STOP_X2:+.0f} (plateotty P1 envelope <= +5 deg; +5 still exposed 10.01 px2 > the B2 bound at stop f4, '
              'because the stop hood is at rf +9, outside the plate sweep); far stub target rf 0 in every stop key (hidden at rest)')


def thief_stop(n, view):
    I1c, X1c, X2c, X3c = (far0(P2ch(P, view)) for P in (A.I1, A.X1, X2S, A.X3))
    X4c = ch_lerp(I1c, X2c, 0.3)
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
SOFT_T = A.SOFT_T


def soft_mix(frm, to, n, view):
    """(c): the soft bones start from `frm` and reach `to` with weights 0.5/0.8/1.0; response bones = `to`. R3: the drape pseudo-channels
    of the soft cloak bones are soft too (they fade from the walk bucket's drape to 0 = the stop's rotation), so the cloak does not jump."""
    w = MIXW.get(n, 1.0)
    out = dict(to)
    for p in SOFT_T:
        for b in (f'{view}_{p}', f'{view}_{p}~drape'):
            if b in frm or b in to:
                out[b] = ch_lerp(frm, to, w, [b])[b]
    return out


# ============================================================================================ THIEF · celebrate (v3 §3.2, far stub 0)
K0 = cp({})
for v in 'FSB':
    K0.setdefault(v, {})
K0['F'] = {'body': {'s': (1.08, 0.92)}, 'hood': {'t': (0.0, -0.8)}, 'hood-tip': {'r': -3.0}, 'visor': {'v': (0.0, 0.0), 'h': 0.45},
           'cloak-R': {'r': -5.0}, 'cloak-L': {'r': 5.0}, 'cloak-R-hem': {'r': -3.0}, 'cloak-L-hem': {'r': 3.0},
           'stub-R': {'r': -38.0, 's': (1.10, 1.10)}, 'stub-L': {'r': 38.0, 's': (1.10, 1.10)}}
K0h = cp(K0); K0h['F']['body'] = {'s': (1.07, 0.93)}
K0b = cp(K0)
K0b['F'] = {'body': {'s': (0.96, 1.05)}, 'hood': {'t': (0.0, 0.8)}, 'hood-tip': {'r': 2.0}, 'visor': {'v': (0.0, 0.0), 'h': 0.6},
            'cloak-R': {'r': -2.0}, 'cloak-L': {'r': 2.0}, 'cloak-R-hem': {'r': 0.0}, 'cloak-L-hem': {'r': 0.0},
            'stub-R': {'r': -20.0, 's': (1.05, 1.05)}, 'stub-L': {'r': 20.0, 's': (1.05, 1.05)}}
CELE_VIEW = ['F', 'F', 'F', 'S', 'S', 'B', 'B', 'SR'] + ['F'] * 22


def _k3(hood_r=None, visor=None, cloak_r=None, hem_r=None):
    K = cp(A.K3)
    if hood_r is not None: setv(K, 'F', 'hood', r=hood_r)
    if visor is not None: setv(K, 'F', 'visor', v=visor[0], h=visor[1])
    if cloak_r is not None: setv(K, 'F', 'cloak-R', r=cloak_r)
    if hem_r is not None: setv(K, 'F', 'cloak-R-hem', r=hem_r)
    return K


def celebrate(n):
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
        return 'S', False, far0(P2ch(A.SPIN, 'S'))
    if view == 'B':
        K2b = cp(A.K2); setv(K2b, 'B', 'cloak-R', r=15.0); setv(K2b, 'B', 'hood-tip', r=-7.0)
        return 'B', False, P2ch(A.K2 if n == 5 else K2b, 'B')
    if flip:
        SP = cp(A.SPIN); setv(SP, 'S', 'cloak-R', r=12.0); setv(SP, 'S', 'cloak-L', r=12.0)
        return 'S', True, far0(P2ch(SP, 'S'))
    hood = sample([(8, {'h': (0, 0, -10.0, 1, 1)}, 'linear'), (10, {'h': (0, 0, -8.0, 1, 1)}, 'out'), (24, {'h': (0, 0, -9.0, 1, 1)}, 'inout'),
                   (25, {'h': (0, 0, -9.0, 1, 1)}, 'linear'), (28, {'h': (0, 0, -2.5, 1, 1)}, 'out'), (30, {'h': (0, 0, -3.8, 1, 1)}, 'out')], n)['h'][2]
    vk = sample([(8, {'v': (3.0, 0.5, 0, 1, 0.45)}, 'linear'), (14, {'v': (3.0, 0.5, 0, 1, 0.35)}, 'inout'), (18, {'v': (3.0, 0.5, 0, 1, 0.35)}, 'linear'),
                 (21, {'v': (3.8, 0.5, 0, 1, 0.35)}, 'inout'), (25, {'v': (3.8, 0.5, 0, 1, 0.35)}, 'linear'),
                 (28, {'v': (2.5, 0.0, 0, 1, 1.0)}, 'out'), (30, {'v': (2.5, 0.0, 0, 1, 1.0)}, 'out')], n)['v']
    cr_keys = [(8, {'c': (0, 0, 4.0, 1, 1)}, 'linear'), (12, {'c': (0, 0, -2.0, 1, 1)}, 'inout'), (16, {'c': (0, 0, 0.0, 1, 1)}, 'inout')]
    cr = sample(cr_keys, n)['c'][2]
    hem = 3.0 + (sample(cr_keys, n - 3)['c'][2] - 4.0)
    K = _k3(hood_r=hood, visor=((vk[0], vk[1]), vk[4]), cloak_r=cr, hem_r=hem)
    ch = P2ch(K, 'F')
    if n > 25:
        u = ease('out', (n - 25) / 5.0)
        I1c = P2ch(A.I1, 'F')
        rest = [b for b in ch if b not in ('F_hood', 'F_visor')]
        ch.update(ch_lerp(ch, I1c, u, rest))
    return 'F', False, ch


LOG_V4.append('celebrate: v3 §3.2 unchanged (one clip); side SPIN / side R poses keep the far stub at rf 0')

# ============================================================================================ CYAN (v3 §2 + v4 §2.2)
for f, prm, e in A.SCAN_KEYS:
    if f == 3:
        prm.update(lid=0.20, tilt=0.0)
for f, prm, e in A.PERK_KEYS:
    if prm is not None and f in (9, 11):
        prm.update(lid=0.25, tilt=2.0)

MOUTH_SLOT = 'mouth'
PERK_GRIN_S = 1.10


def mouth_state(kind, n):
    """(attachment, scale) by clip and clip frame (cyan frames @30; taunt frames 38 per 1250 ms)."""
    if kind == 'perk':
        if 12 <= n <= 14:
            return 'mouth-o', 1.0                     # P2 snap, 3 f = 100 ms (M4)
        if 15 <= n <= 24:
            return 'mouth-grin', PERK_GRIN_S          # v4 §2.2: P2 hold f15-f24 = 10 f = 333 ms, s 1.10 stepped on/off with the swap
        return 'mouth-smile', 1.0
    if kind == 'taunt':
        if n < 35:
            s = 1.0 if n < 21 else (1.0 + 0.06 * min(1.0, (n - 21) / 12.0))   # ONE monotonic ramp f21-f33 (M2), held to the swap
            return 'mouth-grin', s
        return 'mouth-smile', 1.0
    return 'mouth-smile', 1.0


LOG_V4.append('cyan §2.2: perk grin f15-f24 at mouth scale 1.10 held (stepped on at f15 with the o -> grin swap, off at f25 with grin -> smile); '
              'taunt grin 1.00 + one ramp to 1.06 (unchanged); calm smile 1.00 everywhere')


def with_mouth(ch, view, kind, n):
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


CYAN_SIDE_TAUNT_EYE_IN = 0.7                         # R5: rig units inward on the side U2 / U2e keys (ruling ~0.4; solved: 0.4 -> 0.146, 0.5 -> 0.062, 0.6 -> 0.007, 0.7 -> 0 px2)
LOG_V4.append(f'R3b R5: cyan side taunt U2 / U2e face x {CYAN_SIDE_TAUNT_EYE_IN} rig units inward (2.0 -> {2.0 - CYAN_SIDE_TAUNT_EYE_IN}); front / back unchanged')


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
    if view == 'S':                                    # R3b R5: the side U2 hold eye inward (face bone x in board px = rig / 2)
        U2 = dict(U2, face={'F': U2['face']['F'], 'S': (U2['face']['S'][0] - CYAN_SIDE_TAUNT_EYE_IN / 2, U2['face']['S'][1])})
        U2e = dict(U2e, face={'F': U2e['face']['F'], 'S': (U2e['face']['S'][0] - CYAN_SIDE_TAUNT_EYE_IN / 2, U2e['face']['S'][1])})
    U3 = dict(body=(1.05, 0.95), hover=(0.0, 0.5), face=(0.0, 1.0), lid=0.12, tilt=2.0, p=A.trav(view, 0.6), ps=1.05, eye=1.0, hem6=(0.0, 0.5))
    c = lambda d: A.to_ch_cyan(A.V(d, view), view)
    U1open = dict(U1, lid=0.0)
    keys = [(0, A.cyan_float(0, view), 'linear'), (3, c(U1), 'in'), (4, c(U1), 'linear'), (4.5, c(U1open), 'step'),
            (6, c(HOP(3.0, 1.2, -1.5)), 'out'), (10, c(LAND(0.94, 0.0, 1.2, -1.5)), 'in'),
            (15, c(HOP(3.5, 1.4, -1.8)), 'out'), (20, c(LAND(0.96, 0.3, 1.4, -1.8)), 'in'), (21, c(U2), 'out'),
            (33, c(U2e), 'linear'), (35, c(U3), 'in'), (38, A.cyan_float(0, view), 'out')]
    return sample(keys, n, A.HEM_TRAIL)

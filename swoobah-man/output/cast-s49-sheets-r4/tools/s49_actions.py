# -*- coding: utf-8 -*-
"""S49 r4 - spec v5.1 DELTA (KEY-POSES-THIEF-CYAN-v5.1-DELTA.md, md5 c4bde996...) on top of r3, plus the X1 key route (plateotty plates-v5
keytest: hit stubs mirrored (dr, dx, dy) = (0, -0.5, 0) on f1-f15, weight 0.5 at f1 / f15, through TWEAK[('hit', 'F')]['all']):
  D1  hit FRONT f5-f12: stub-R / stub-L / hood t only -> f4 anchor (= the r3 f4 sample), f7 CL (stubs -+158, t +-1,+3; hood t 0,-2.0, inout),
      f10 CLe (stubs -+164; hood t 0,-1.4, linear), then the v5 H2 keys (stubs f13, main f12). V51['hit'] holds the solved r (within +-6 deg).
  D2  idle_break_b FRONT stub-L: B1 f7 r +155 t -1,+4, B2 f12 / B2b f22 r +158 t -1,+2 (V51['bB']); the r3 R3-9 front ty -0.5 bump is dropped.
  D4  move_hit visor h F 0.35 -> 0.55, S 0.40 -> 0.55; move_hit SIDE carries the pseudo-channel 'S_body~drapebody' = the move cell's body
      channel, so the r4 writer (s49_r4.entry) realises the side drape (cloak / hem shear) on the MOVE body: the json cloak / hem bones then
      equal move's exactly (H-6 as written; gateotty R1 option b).
  D3  is an engine rule (0 cells): s49_sim rule (a).
r3 header: S49 r3 - the NEW ACTIONS of KEY-POSES-THIEF-CYAN-v5-NEW-ACTIONS.md (md5 2922d17c96898a90023a4db9627bf11a) as key tables in Python, on
the round-3c generator (proof-r3c/tools anim.py / anim_r3.py / script_r3.py, imported read-only through s49_label), plus the D4 key fix.

Every function returns the pose CHANNELS (and draw order / attachments) of ONE cell; the caller turns it into a pose id with the proof's own
script_r3.tpose / cpose (same md5 pose-record scheme, same tip cap, same far-arm drop, same lean lift), so a new cell that equals an existing
pose (idle f0, the move cell, the float cell) gets the SAME pose id and the SAME sheet pixels.

Thief (frames @24 unless named):
  idle_break_a  F / S / B, 30 f   v5 §2   (v1 A2.2 via anim.breakA keys; front peeks on the 3/4 heads; smirk; entry / exit = idle f0 channels)
  idle_break_b  F / S,     30 f   v5 §3   (anim.breakB keys; stub-L drawn above cloak-L (F) / above the hood (S) on f4-f25)
  move_in_from_b F / S, 13 cells @60 v5 §3 T4 (c)
  hit           F,         30 f   v5 §4.2
  move_hit      F / S / B, 16 wf  v5 §4.3
  caught        F,         12 f   v5 §5 (OPTIONAL, proof lane only - orchestrator D2)
Cyan (frames @30):
  strike        F / S / B, 15 f   v5 §6 (S / B f0-f4 = copies of their f5)
  spook         F / S / B, 29 f   v5 §7 (f28 = the float cell ff4 of the view, exactly)
D4 (orchestrator 2026-09-26): the LA-F-L front wf4 cell only - a HEAD-only key (the LA identity rule: the look-ahead may change head bones only).

Declared resolutions of spec-internal conflicts (listed in BAKE-LOG):
  R3-1  A-1 / B-1 / H-2 need break f0 == idle f0 byte-identical. The r3c idle f0 is NOT the I1 table (its trailed bones sit 3-4 f back in
        the loop), so every new thief record keys its entry / exit on the idle f0 CHANNELS (thief_idle(0, view)) instead of I1.
  R3-2  H-6 wants move_hit == move on EVERY channel except the visor at wf 0 / 8, but the §4.3 hood-tip row says "the hood delta delayed
        2 wf", which is non-zero at wf 0 / 8. The tip delta uses a delayed bump that is zero at the contacts: g(u) = 27/4 u^2 (1 - u),
        peak at u = 2/3 (1.33 wf after the hood's), x 0.7 of the hood amplitude.
  R3-3  B-5 asks for exactly one squint dip in break B; anim.breakB squints in the FRONT only. The side gets the same stepped squint
        (f17-f18, h x 0.35 / 0.55 of its B2 opening) so both views carry the one dip the row asks for.
  R3-4  move_in_from_b uses anim_r3.soft_mix (the r3c version of the v2 soft_mix: it also fades the side drape pseudo-channels), so the
        side cloak does not jump; body / hood / visor are the move_in cell (B-6).
  R3-5  spook: the side keeps the float lean rf +4 through the clip (the spec keys no lean; the entry is a float and the exit is the float).
        strike: K2h (the first travel-view cell) uses the float's side face x +0.8 (the spec's K2h face 0,+0.4 is front-only; K3 S is +0.8).
  R3-7  C-14 / S-5 / P-7 (top <= 55.4 game px, the cyan cell never grows): the spec's height estimates (N1 top 53.4, K1 53.2) are low on
        the r3c rig; the rendered N1 hold and K1 touch the cell's top row. HOVER_CAP (solved by s49_cap.py, the smallest cap that keeps every
        cell's alpha >= 128 top <= 55.4 px and no alpha on the cell border) is subtracted from the spook N1 / N1h hover and the strike K1 hover.
  R3-6  spook f24-f28 / strike f10-f14: the hem chain is blended from its trailed curve to the untrailed one so the last cell is the float
        cell exactly (P-2, S-3); every earlier hem sample keeps the 20 ms / band chain.
"""
import math
import s49_label as LB

A, R, S = LB.A, LB.R, LB.S
cp, setv, P2ch, sample, ch_lerp, ch_get, ease = A.cp, A.setv, A.P2ch, A.sample, A.ch_lerp, A.ch_get, A.ease

LOOK_R = {'F_hood': 'hood-34', 'F_visor': 'visor-34', 'F_visor-clip': 'visor-clip-34'}
LOOK_L = {'F_hood': 'hood-34-left', 'F_visor': 'visor-34-left', 'F_visor-clip': 'visor-clip-34-left'}


def idle0(view):
    return R.thief_idle(0, view)


def end_blend(ch, keys, n, tr, n0=26, n1=29):
    """R3-8: the trailed bones reach the untrailed curve by the last cell (n1), linearly from n0, so the exit cell matches the entry pose of
    the next clip (A-2 / B-1: f29 vs idle f0 <= 0.5 px); earlier cells keep their trails."""
    if n < n0 or not tr:
        return ch
    un = sample(keys, n)
    w = min(1.0, (n - n0) / float(n1 - n0))
    ch = dict(ch)
    for b in tr:
        if b in ch and b in un:
            ch[b] = ch_lerp({b: ch[b]}, {b: un[b]}, w, [b])[b]
    return ch


def _vis(ch, view, h=None, dv=(0.0, 0.0), v=None):
    b = f'{view}_visor'
    c = ch_get(ch, b)
    x, y = (v if v is not None else (c[0] + dv[0], c[1] + dv[1]))
    ch[b] = (x, y, c[2], 1.0, c[4] if h is None else h)
    return ch


# ============================================================================================ THIEF · idle-break A (v5 §2)
def _breakA_tables(view):
    if view == 'F':
        a2a = cp(A.A2a); setv(a2a, 'F', 'hood', t=(1.0, 0.0), r=-6.0); setv(a2a, 'F', 'visor', v=(0.5, 0.3), h=0.8)
        a2h = cp(a2a); setv(a2h, 'F', 'hood', r=-7.0)
        a2b = cp(A.A2b); setv(a2b, 'F', 'hood', t=(-1.0, 0.0), r=6.0); setv(a2b, 'F', 'visor', v=(-0.5, 0.3), h=0.8)
        a2e = cp(a2b); setv(a2e, 'F', 'hood', r=7.0)
    else:                                         # side / back: the v1 values (anim.breakA's A2h change is front-only)
        a2a, a2h, a2b, a2e = A.A2a, A.A2a, A.A2b, A.A2b
    return a2a, a2h, a2b, a2e


def breakA(n, view):
    """-> (channels, draw, attachments). Keys as anim.breakA (eases, trails); entry / exit = idle f0 channels (R3-1)."""
    a2a, a2h, a2b, a2e = _breakA_tables(view)
    I0 = idle0(view)
    keys = [(0, I0, 'linear'), (2, P2ch(A.A1, view), 'inout'), (6, P2ch(a2a, view), 'out'), (12, P2ch(a2h, view), 'linear'),
            (17, P2ch(a2b, view), 'inout'), (23, P2ch(a2e, view), 'linear'), (26, P2ch(A.A3, view), 'in'), (30, I0, 'out')]
    tr = {f'{view}_hood-tip': 2, f'{view}_cloak-R-hem': 3, f'{view}_cloak-L-hem': 3, f'{view}_stub-L': 1}
    ch = end_blend(sample(keys, n, tr), keys, n, tr)
    ch = tweak_stub(ch, 'bA', view, n)
    att = {}
    if view == 'F':
        if n >= 18:                               # the smirk: h 0.8 -> 0.45 ease-in f18 -> f20, held to f23; then A3 0.9 (f26), idle (f30)
            h = sample([(18, {'h': (0, 0, 0, 1, 0.8)}, 'linear'), (20, {'h': (0, 0, 0, 1, 0.45)}, 'in'), (23, {'h': (0, 0, 0, 1, 0.45)}, 'linear'),
                        (26, {'h': (0, 0, 0, 1, 0.9)}, 'in'), (30, {'h': (0, 0, 0, 1, ch_get(I0, 'F_visor')[4])}, 'out')], n)['h'][4]
            ch = _vis(dict(ch), 'F', h=h)
        if 5 <= n <= 12:
            att = dict(LOOK_R)
        elif 16 <= n <= 23:
            att = dict(LOOK_L)
    return ch, (), att


# ============================================================================================ THIEF · idle-break B (v5 §3)
SIDE_SQUINT = 0.5 * 0.35 / 0.55                   # R3-3


V51 = {'hit': {'CL': 158.0, 'CLe': 164.0, 'dR': 0.0, 'dL': 0.0, 'ease_cl': 'inout'}, 'bB': {'B1': 155.0, 'B2': 158.0}, 'on': True}   # r4: v5.1 values (solved by s49_r4.solve51)


def _bB_tables():
    """v5.1 D2: the FRONT stub-L r of B1 / B2 / B2b (translates as v5); side / back unchanged."""
    b1, b2, b2b = A.B1, A.B2, A.B2b
    if V51['on']:
        b1 = cp(A.B1); setv(b1, 'F', 'stub-L', r=V51['bB']['B1'], t=(-1.0, 4.0))
        b2 = cp(A.B2); setv(b2, 'F', 'stub-L', r=V51['bB']['B2'], t=(-1.0, 2.0))
        b2b = cp(A.B2b); setv(b2b, 'F', 'stub-L', r=V51['bB']['B2'], t=(-1.0, 2.0))
    return b1, b2, b2b


def breakB(n, view):
    I0 = idle0(view)
    B1, B2, B2b = _bB_tables()
    keys = [(0, I0, 'linear'), (7, P2ch(B1, view), 'out'), (12, P2ch(B2, view), 'in'), (22, P2ch(B2b, view), 'linear'),
            (26, P2ch(A.B3, view), 'out'), (30, I0, 'out')]
    tr = {f'{view}_cloak-L-hem': 2, f'{view}_hood-tip': 3}
    ch = end_blend(dict(sample(keys, n, tr)), keys, n, tr)
    ch = tweak_stub(ch, 'bB', view, n)
    if 17 <= n <= 18:                             # the squint, stepped (front 0.35 as anim.breakB; side R3-3)
        _vis(ch, view, h=0.35 if view == 'F' else SIDE_SQUINT)
    draw = A.BREAKB_DRAW[view] if 4 <= n < 26 else ()
    return ch, tuple(draw), {}


TWEAK = {}                                        # R3-9 key fixes solved by s49_fix.py: {(clip, view): {'n': {n: (dr, dtx, dty)}}}


def tweak_stub(ch, clip, view, n, part='stub-L'):
    tw = TWEAK.get((clip, view), {}).get(n)
    if not tw:
        return ch
    b = f'{view}_{part}'
    c = ch_get(ch, b)
    dtx = -tw[1] if view == 'S' else tw[1]                    # side: forward-frame tf (Spine tx = -tf)
    ch = dict(ch)
    ch[b] = (c[0] + dtx, c[1] + tw[2], c[2] + tw[0], c[3], c[4])
    return ch


START_SEQ = [(int(0.4 * j), int(0.48 * (j + 1))) for j in range(13)]      # the move_in 60 fps sequence (s49_plan.start_seq)


def move_in_cell(j, view):
    n, wf = START_SEQ[j]
    return A.ch_add(R.thief_walk(wf, view), R.start_overlay(n, view)), (), {}


def move_in_from_b(j, view):
    """T4 (c): body / hood / visor = the move_in cell; the soft bones start from B2 (weights 0.5 / 0.8 / 1.0 on start n 0 / 1 / 2 @24);
    stub-L above cloak-L / hood until n 2 (R3-4)."""
    n, wf = START_SEQ[j]
    to = A.ch_add(R.thief_walk(wf, view), R.start_overlay(n, view))
    if n >= 2:
        return to, (), {}
    return R.soft_mix(P2ch(_bB_tables()[1], view), to, n, view), tuple(A.BREAKB_DRAW[view]), {}      # r4: from the v5.1 B2 (D2)


# ============================================================================================ THIEF · hit (v5 §4.2, FRONT)
def _P(**parts):
    return {'F': {k.replace('_', '-'): v for k, v in parts.items()}, 'S': {}, 'B': {}}


H0 = _P(body={'s': (1.03, 0.97)}, hood={'t': (0.0, -0.8)}, visor={'v': (0.0, -0.5), 'h': 0.40},
        cloak_R={'r': -2.0}, cloak_R_hem={'r': -1.0}, cloak_L={'r': 2.0}, cloak_L_hem={'r': 1.0}, stub_R={'r': -60.0}, stub_L={'r': 60.0})
H1 = _P(body={'s': (1.07, 0.93)}, hood={'t': (0.0, -1.5), 'r': 3.0}, visor={'v': (-0.5, -1.2), 'h': 0.30},
        cloak_R={'t': (0.0, -0.5), 'r': -5.0}, cloak_R_hem={'r': -4.0}, cloak_L={'r': 5.0}, cloak_L_hem={'r': 4.0},
        stub_R={'r': -115.0, 't': (1.0, 3.0)}, stub_L={'r': 115.0, 't': (-1.0, 3.0)})
H1e = cp(H1); setv(H1e, 'F', 'body', s=(1.06, 0.94)); setv(H1e, 'F', 'hood', t=(0.0, -1.3)); setv(H1e, 'F', 'stub-R', r=-118.0); setv(H1e, 'F', 'stub-L', r=118.0)
H2 = _P(body={'s': (0.99, 1.01)}, hood={'t': (0.0, -0.8), 'r': 8.0}, visor={'v': (-1.5, -0.6), 'h': 0.50},
        cloak_R={'r': -1.0}, cloak_R_hem={'r': 1.0}, cloak_L={'r': 2.0}, cloak_L_hem={'r': -1.0}, stub_R={'r': -70.0}, stub_L={'r': 70.0})
H3 = _P(body={'r': -0.5}, hood={'t': (0.0, -0.4), 'r': -8.0}, visor={'v': (1.0, -0.3), 'h': 0.65},
        cloak_R={'r': -2.0}, cloak_R_hem={'r': -3.0}, cloak_L={'r': 1.0}, cloak_L_hem={'r': 3.0}, stub_R={'r': -28.0}, stub_L={'r': 10.0})
H4 = _P(body={'t': (-0.5, 0.0), 'r': -0.6}, hood={'t': (0.0, -0.2), 'r': 5.0}, visor={'v': (-0.8, 0.0), 'h': 0.80},
        cloak_R={'r': -1.0}, cloak_R_hem={'r': -1.5}, cloak_L={'r': 1.5}, cloak_L_hem={'r': 1.5}, stub_R={'r': -22.0}, stub_L={'r': 4.0})
H5 = _P(body={'t': (-1.0, -0.3), 'r': -1.0, 's': (1.01, 0.985)}, hood={'r': -4.5}, visor={'v': (2.5, 0.0), 'h': 0.90},
        cloak_R={'t': (0.0, -1.0), 'r': -1.0}, cloak_R_hem={'r': -1.8}, cloak_L={'r': 1.0}, stub_R={'r': -20.0}, stub_L={'r': 2.5})
HIT_DRAW = (('F_stub-R', 'F_cloak-R'), ('F_stub-L', 'F_cloak-L'))           # both stubs above both cloaks (offsets +2 / +2)
HIT_TIP_BUMP = [(0, {'b': (0, 0, 0.0, 1, 1)}, 'linear'), (3, {'b': (0, 0, 4.0, 1, 1)}, 'out'), (10, {'b': (0, 0, 4.0, 1, 1)}, 'linear'),
                (12, {'b': (0, 0, 0.0, 1, 1)}, 'inout')]


def hit(n):
    """30 f FRONT. Body / hood / visor on the main keys; cloaks + hems 2 f late ("own f5"); stubs 1 f late from f10; the tip = the hood
    rotation 2 f late x 0.75 + a +4 flick on H1; f30 = idle f0 channels (R3-1)."""
    v = 'F'
    I0 = idle0(v)
    main = [(0, P2ch(H0, v), 'linear'), (3, P2ch(H1, v), 'out'), (10, P2ch(H1e, v), 'linear'), (12, P2ch(H2, v), 'inout'),
            (16, P2ch(H3, v), 'inout'), (21, P2ch(H4, v), 'inout'), (25, P2ch(H5, v), 'inout'), (30, I0, 'out')]
    ch = dict(sample(main, n))
    for part in ('cloak-R', 'cloak-R-hem', 'cloak-L', 'cloak-L-hem'):
        b = f'F_{part}'
        ch[b] = sample([(f, {b: ch_get(c, b)}, e) for f, c, e in main], n, {b: 2.0})[b]
    stub_keys = [(0, P2ch(H0, v), 'linear'), (3, P2ch(H1, v), 'out'), (10, P2ch(H1e, v), 'linear'), (13, P2ch(H2, v), 'inout'),
                 (17, P2ch(H3, v), 'inout'), (22, P2ch(H4, v), 'inout'), (26, P2ch(H5, v), 'inout'), (30, I0, 'out')]
    for part in ('stub-R', 'stub-L'):
        b = f'F_{part}'
        ch[b] = sample([(f, {b: ch_get(c, b)}, e) for f, c, e in stub_keys], n)[b]
    hood_r = lambda k: sample([(f, {'F_hood': ch_get(c, 'F_hood')}, e) for f, c, e in main], k)['F_hood'][2]
    tip0 = ch_get(I0, 'F_hood-tip')
    tip = 0.75 * hood_r(n - 2) + sample(HIT_TIP_BUMP, n)['b'][2]
    if n > 25:                                   # settle onto the idle tip with the body (f25 -> f30 ease-out)
        u = ease('out', (n - 25) / 5.0)
        tip = tip + (tip0[2] - tip) * u
    ch['F_hood-tip'] = (tip0[0], tip0[1], tip, tip0[3], tip0[4])
    if V51['on'] and 5 <= n <= 12:                # r4 v5.1 D1: the clutch (stubs + hood t only; f0-f4 / f13-f29 keep the r3 channels)
        ch = hit_clutch(ch, n, stub_keys, main)
    hw = TWEAK.get(('hit', 'F'), {}).get('all')
    hwt = TWEAK.get(('hit', 'F'), {}).get('w')        # r4: optional per-frame weights of the X1 route (s49_r4 ROUTE_W); None = the r3 taper
    if hw and 1 <= n <= 15 and (hwt is None or hwt.get(n, 0.0) > 0):   # R3-9: both stubs, mirrored, while drawn above the cloaks
        k = (0.5 if n in (1, 15) else 1.0) if hwt is None else hwt[n]
        for part, sg in (('stub-R', 1.0), ('stub-L', -1.0)):
            c = ch_get(ch, f'F_{part}')
            ch[f'F_{part}'] = (c[0] + sg * hw[1] * k, c[1] + hw[2] * k, c[2] + sg * hw[0] * k, c[3], c[4])
    rel = HIT_REL.get(n)
    if rel:                                       # r4 RESUME (s49_fix5): the release frames f11-f12, mirrored like the route (R: +, L: -)
        for part, sg in (('stub-R', 1.0), ('stub-L', -1.0)):
            c = ch_get(ch, f'F_{part}')
            ch[f'F_{part}'] = (c[0] + sg * rel[1], c[1] + rel[2], c[2] + sg * rel[0], c[3], c[4])
    draw = HIT_DRAW if n < 16 else ()            # stubs back below the cloaks at f15.5
    return ch, draw, {}


HIT_REL = {}                                      # r4 RESUME: {n: (dr, dx, dy)} on the clutch release (solved by s49_fix5 -> build/fix5.json); {} = the r4 run


def hit_clutch(ch, n, stub_keys, main):
    """v5.1 D1. stubs: f4 anchor (the r3 stub track at f4, linear) -> f7 CL (inout) -> f10 CLe (linear) -> f13 H2 (inout, the v5 key);
    hood t: f4 anchor (the r3 main track) -> f7 (0, -2.0) (inout) -> f10 (0, -1.4) (linear) -> f12 H2 (inout); hood r stays the r3 track."""
    v = 'F'
    ch = dict(ch)
    hp = V51['hit']
    for part, sg, d in (('stub-R', -1.0, hp['dR']), ('stub-L', 1.0, hp['dL'])):
        b = f'F_{part}'
        trk = [(f, {b: ch_get(c, b)}, e) for f, c, e in stub_keys]
        a4 = sample(trk, 4)[b]
        h1 = ch_get(P2ch(H1, v), b)
        cl = (h1[0], h1[1], sg * (hp['CL'] + d), h1[3], h1[4])
        cle = (h1[0], h1[1], sg * (hp['CLe'] + d), h1[3], h1[4])
        h2 = ch_get(P2ch(H2, v), b)
        ch[b] = sample([(4, {b: a4}, 'linear'), (7, {b: cl}, hp.get('ease_cl', 'inout')), (10, {b: cle}, 'linear'), (13, {b: h2}, hp.get('ease_rel', 'inout'))], n)[b]
    hb = 'F_hood'
    trk = [(f, {hb: ch_get(c, hb)}, e) for f, c, e in main]
    a4 = sample(trk, 4)[hb]
    h2 = ch_get(P2ch(H2, v), hb)
    tk = sample([(4, {'t': (a4[0], a4[1], 0, 1, 1)}, 'linear'), (7, {'t': (0.0, -2.0, 0, 1, 1)}, hp.get('ease_cl', 'inout')), (10, {'t': (0.0, -1.4, 0, 1, 1)}, 'linear'),
                 (12, {'t': (h2[0], h2[1], 0, 1, 1)}, 'inout')], n)['t']
    c = ch_get(ch, hb)
    ch[hb] = (tk[0], tk[1], c[2], c[3], c[4])
    return ch


# ============================================================================================ THIEF · move_hit (v5 §4.3)
HOOD_AMP = {'F': 7.0, 'S': -6.0, 'B': -7.0}
TIPF = {'F': 0.7, 'S': 0.7, 'B': 0.7}             # spec x 0.7; the side value may be lowered by s49_fix (X8 tip P <= 5.0)
HOOD_DY = {'F': -1.5, 'S': -1.2, 'B': -1.5}
VISOR_HIT = {'F': (0.55, -0.6), 'S': (0.55, -0.3)}          # r4 v5.1 D4: h 0.35 / 0.40 -> 0.55 (v offsets unchanged)


def move_hit(wf, view):
    """a delta on the move cell at the same wf: stride-synced head shake (zero at wf 0 / 8), slit visor (constant), squash about the base;
    cloaks, hems, stubs, drape and lift = move (H-6)."""
    ch = dict(R.thief_walk(wf, view))
    if view == 'S' and V51['on']:                 # r4 v5.1 D4: realise the side drape on the MOVE body (s49_r4.entry) -> cloaks / hems = move
        ch['S_body~drapebody'] = ch_get(ch, 'S_body')
    u = (wf % 8) / 8.0
    e = math.sin(math.pi * u)
    s = 1.0 if wf < 8 else -1.0
    g = 6.75 * u * u * (1.0 - u)                 # R3-2: the tip's delayed bump (world), zero at the contacts; local = bump - the hood's own
    h = ch_get(ch, f'{view}_hood')
    ch[f'{view}_hood'] = (h[0], h[1] + HOOD_DY[view] * e, h[2] + HOOD_AMP[view] * s * e, h[3], h[4])
    t = ch_get(ch, f'{view}_hood-tip')
    ch[f'{view}_hood-tip'] = (t[0], t[1], t[2] + HOOD_AMP[view] * s * (TIPF[view] * g - e), t[3], t[4])   # R3-2: WORLD tip = the delayed bump x TIPF
    b = ch_get(ch, f'{view}_body')
    ch[f'{view}_body'] = (b[0], b[1], b[2], b[3] * (1 + 0.03 * e), b[4] * (1 - 0.03 * e))
    if view in VISOR_HIT:
        hh, dy = VISOR_HIT[view]
        _vis(ch, view, h=hh, dv=(0.0, dy))
    return ch, (), {}


# ============================================================================================ THIEF · caught (v5 §5, OPTIONAL)
C0 = _P(body={'s': (0.96, 1.04)}, hood={'t': (0.0, 1.0)}, hood_tip={'r': -4.0}, visor={'v': (0.0, 0.5), 'h': 0.60},
        cloak_R={'r': -1.0}, cloak_L={'r': 1.0}, stub_R={'r': -150.0, 't': (1.0, 3.0)}, stub_L={'r': 150.0, 't': (-1.0, 3.0)})
C1 = _P(body={'s': (1.09, 0.92)}, hood={'t': (0.0, -2.0)}, hood_tip={'r': 5.0}, visor={'v': (0.0, -1.0), 'h': 0.35},
        cloak_R={'t': (0.0, -0.5), 'r': -5.0}, cloak_R_hem={'r': -4.0}, cloak_L={'r': 5.0}, cloak_L_hem={'r': 4.0},
        stub_R={'r': -145.0, 't': (1.0, 3.0)}, stub_L={'r': 145.0, 't': (-1.0, 3.0)})
C2 = cp(C1); setv(C2, 'F', 'body', s=(1.10, 0.91)); setv(C2, 'F', 'hood', t=(0.0, -2.4)); setv(C2, 'F', 'hood-tip', r=3.0)
setv(C2, 'F', 'visor', h=0.30); setv(C2, 'F', 'stub-R', r=-142.0); setv(C2, 'F', 'stub-L', r=142.0)


def caught(n):
    v = 'F'
    keys = [(0, P2ch(C0, v), 'linear'), (2, P2ch(C1, v), 'in'), (11, P2ch(C2, v), 'linear')]
    ch = dict(sample(keys, n, {'F_cloak-R-hem': 2.0, 'F_cloak-L-hem': 2.0}))
    cw = TWEAK.get(('caught', 'F'), {}).get('all')
    if cw:                                        # R3-9: both stubs, mirrored (R: +dr / +dx, L: -dr / -dx)
        for part, sg in (('stub-R', 1.0), ('stub-L', -1.0)):
            c = ch_get(ch, f'F_{part}')
            ch[f'F_{part}'] = (c[0] + sg * cw[1], c[1] + cw[2], c[2] + sg * cw[0], c[3], c[4])
    return ch, HIT_DRAW, {}


# ============================================================================================ D4 · LA-F-L front wf4 (head-only key)
D4 = {'hood_dx': 0.0, 'hood_dr': 0.0}          # set by the D4 solver (s49_d4.py) before any pose id is made; 0 = the r2 pose


def la_cell(wf, view, var):
    ch, att = R.la_apply(R.thief_walk(wf, view), {}, var)
    if view == 'F' and var == 'LA-F-L' and wf == 4 and (D4['hood_dx'] or D4['hood_dr']):
        h = ch_get(ch, 'F_hood')
        ch = dict(ch)
        ch['F_hood'] = (h[0] + D4['hood_dx'], h[1], h[2] + D4['hood_dr'], h[3], h[4])
    return ch, att


# ============================================================================================ CYAN · strike (v5 §6)
C_ID = {'F': 'front', 'S': 'side', 'B': 'back'}
HOVER_CAP = {'spook': 0.0, 'strike': 0.0}        # R3-7, set by s49_cap.solve() before any pose id is made
FACE_CAP = {'F': 3.4, 'S': 3.4, 'S_x': 0.6}      # R3-10 (spec P-7 fallback, face part): spook pop face peak per view + the side face x, set by s49_cap.solve()
EXPR = ('lid-L', 'lid-R', 'eye-L', 'eye-R', 'pupil-L', 'pupil-R')
HEM = tuple(f'hem-{k}' for k in range(1, 7))


def cch(prm, view):
    return A.to_ch_cyan(A.V(prm, view), view)


def ff_at(t_ms):
    """the float frame the tail follows: phase from the departure at 180 ms, 3.6 c/s over 1.5 tiles."""
    return 12.0 * (t_ms - 180.0) / (1500.0 / 3.6)


def strike_keys(view):
    lean = {'S': 4.0}
    K0 = dict(body=(1.08, 0.92), hover=(0.0, 0.0), face=(0.0, 0.5), lid=0.0, tilt=6.0, p=(0.0, 0.9), ps=1.10, eye=1.08, wave_s=(1.0, 1.0), hem6=(0.0, 0.8))
    K1 = dict(body=(0.94, 1.07), hover=(0.0, 5.0 - HOVER_CAP['strike']), face=(0.0, 0.6), lid=0.0, tilt=6.0, p=(0.0, -0.5), ps=1.10, eye=1.06, wave_s=(1.0, 1.0), hem6=(0.0, -1.2))
    K2 = dict(body=(0.92, 1.10), hover=(0.0, 3.5 - HOVER_CAP['strike']), face=(0.0, 0.0), lid=0.0, tilt=4.0, p=(0.0, -1.0), ps=1.15, eye=1.08, wave_s=(0.94, 1.0), hem6=(0.0, -2.0))
    K2h = dict(body=(0.95, 1.06), hover=(0.0, 3.0), face={'F': (0.0, 0.4), 'S': (0.8, 0.4), 'B': (0.0, 0.4)}, lid=0.0, tilt=4.0,
               p={'F': (0.0, -0.9), 'S': (0.4, -0.8), 'B': (0.0, -0.9)}, ps=1.10, eye=1.06, wave_s=(0.97, 1.0), hem6=(0.0, -1.2), lean=lean)
    K3 = dict(body=(0.95, 1.06), hover=(0.0, 4.5), face={'F': (0.0, 1.2), 'S': (0.8, 1.2), 'B': (0.0, 1.2)}, lid=0.05, tilt=5.0,
              p=A.trav(view, 0.9), ps=1.10, eye=1.04, wave_s=(1.0, 1.0), hem6={'F': (0.0, -1.2), 'S': (-1.5, 0.0), 'B': (0.0, -1.2)}, lean=lean)
    fl = A.cyan_float(ff_at(10 * 1000 / 30), view)
    K4 = dict(fl)
    ex = cch(dict(lid=0.08, tilt=3.0, p=A.trav(view, 0.8), ps=1.08, eye=1.0), view)
    for b in ('lid-L', 'lid-R', 'pupil-L', 'pupil-R'):
        K4[b] = ex[b]                            # the eye (white) scale stays the float's ("eye: float")
    return [(0, cch(K0, view), 'linear'), (1, cch(K1, view), 'out'), (2, cch(K2, view), 'in'), (5, cch(K2h, view), 'linear'),
            (7, cch(K3, view), 'out'), (10, K4, 'in')]


def strike(n, view):
    """-> (channels, mouth name, mouth scale). S / B f0-f4 = their own f5 (never reachable; index alignment only)."""
    if view != 'F' and n < 5:
        n = 5
    keys = strike_keys(view)
    trailed = dict(sample(keys, n, A.HEM_TRAIL))
    if n <= 10:
        ch = trailed
    else:                                        # the tail: the float at its distance phase; the expression eases to the float's by f14
        K4 = keys[-1][1]
        fl = A.cyan_float(ff_at(n * 1000 / 30), view)
        ch = dict(fl)
        ch.update(ch_lerp(K4, fl, ease('inout', (n - 10) / 4.0), list(EXPR)))
        w = (n - 10) / 4.0                       # R3-6: the hem chain goes from its trailed curve to the float's hem by f14
        for b in HEM:
            ch[b] = ch_lerp({b: trailed[b]}, {b: fl[b]}, w, [b])[b]
    mouth = 'mouth-o' if 2 <= n <= 4 else 'mouth-smile'
    return ch, mouth, 1.0


# ============================================================================================ CYAN · spook (v5 §7)
def spook_keys(view):
    lean = {'S': 4.0}                            # R3-5
    fk = min(1.0, FACE_CAP.get(view, 3.4) / 3.4) # R3-10: the pop face (3.0 / 3.4 overshoot / 3.2 hold) scaled so its peak <= FACE_CAP[view]
    sx = FACE_CAP['S_x']                         # R3-10: the side face x on the spook keys N0-N3 (spec 0.6; P-7 bound 0.65)
    pN0 = {'F': (0.0, 0.6), 'S': (0.6, 0.6), 'B': (0.0, 0.6)}
    N0 = dict(body=(1.05, 0.95), hover=(0.0, -0.5), face={'F': (0.0, 0.5), 'S': (sx, 0.5), 'B': (0.0, 0.5)}, lid=0.0, tilt=6.0, p=pN0, ps=1.20,
              eye=1.10, wave_s=(1.0, 1.0), hem6=(0.0, 0.6), lean=lean)
    N1 = dict(body=(0.90, 1.12), hover=(0.0, 3.0 - HOVER_CAP['spook']), face={'F': (0.0, 3.0 * fk), 'S': (sx, 3.0 * fk), 'B': (0.0, 3.0 * fk)}, lid=0.0, tilt=8.0, p=pN0, ps=1.20,
              eye=1.10, wave_s=(1.08, 1.0), hem6=(0.0, -1.5), lean=lean)
    N1o = dict(N1, face={'F': (0.0, 3.4 * fk), 'S': (sx, 3.4 * fk), 'B': (0.0, 3.4 * fk)})              # the face overshoot at f5
    N1h = dict(body=(0.91, 1.11), hover=(0.0, 3.3 - HOVER_CAP['spook']), face={'F': (0.0, 3.2 * fk), 'S': (sx, 3.2 * fk), 'B': (0.0, 3.2 * fk)}, lid=0.0, tilt=8.0, p=pN0, ps=1.20,
               eye=1.10, wave_s=(1.06, 1.0), hem6=(0.0, -1.0), lean=lean)
    N2 = dict(body=(1.07, 0.93), hover=(0.0, -0.5), face={'F': (0.0, 1.8), 'S': (sx, 1.8), 'B': (0.0, 1.8)}, lid=0.05, tilt=6.0, p=pN0, ps=1.15,
              eye=1.06, wave_s=(1.04, 1.0), hem6=(0.0, 0.6), lean=lean)
    N3 = dict(body=(0.95, 1.06), hover=(0.0, 2.0), face={'F': (0.0, 1.2), 'S': (sx, 1.2), 'B': (0.0, 1.2)}, lid=0.0, tilt=6.0, p=pN0, ps=1.15,
              eye=1.08, wave_s=(1.0, 1.0), hem6=(0.0, -1.2), lean=lean)
    N4 = A.cyan_float(4, view)
    main = [(0, cch(N0, view), 'linear'), (4, cch(N1, view), 'out'), (9, cch(N1h, view), 'linear'), (13, cch(N2, view), 'in'),
            (20, cch(N3, view), 'out'), (28, N4, 'in')]
    face = [(0, cch(N0, view), 'linear'), (4, cch(N1, view), 'out'), (5, cch(N1o, view), 'out'), (9, cch(N1h, view), 'inout'),
            (13, cch(N2, view), 'in'), (20, cch(N3, view), 'out'), (28, N4, 'in')]
    return main, face, N4, cch(N3, view)


def spook(n, view):
    main, face, N4, N3c = spook_keys(view)
    ch = dict(sample(main, n, A.HEM_TRAIL))
    ch['face'] = sample(face, n)['face']
    # the pupils hold the N0 gaze (up / forward-up) to f24, then ease to the float's travel lead by f28
    for b in ('pupil-L', 'pupil-R'):
        if n >= 20:
            ch[b] = sample([(20, {b: ch_get(N3c, b)}, 'linear'), (24, {b: ch_get(N3c, b)}, 'linear'), (28, {b: ch_get(N4, b)}, 'inout')], n)[b]
    if n >= 20:                                  # R3-6: hem chain -> untrailed by f28 (f28 == the float cell ff4)
        un = sample(main, n)
        w = (n - 20) / 8.0
        for b in HEM:
            ch[b] = ch_lerp({b: ch[b]}, {b: un[b]}, w, [b])[b]
    if n >= 28:
        ch = dict(N4)
    if 3 <= n <= 5:
        return ch, 'mouth-o', 1.0
    if 6 <= n <= 24:
        return ch, 'mouth-grin', 1.10
    return ch, 'mouth-smile', 1.0


def cyan_pose(view, ch, mouth, scale):
    """script_r3.cpose with an explicit mouth (same record scheme as with_mouth: mouth bone scale + the mouth attachment in F / S)."""
    ch = dict(ch)
    ch['mouth'] = (0.0, 0.0, 0.0, scale, scale)
    att = {'mouth': mouth} if view in 'FS' else {}
    return S.STORE.add('cyan', S.SKIN[view], ch, (), None, att), att.get('mouth')


def thief_pose(view, ch, draw, att, ground='lean', gen=None):
    return S.tpose(view, ch, draw, att, ground, gen)

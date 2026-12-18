"""THIEF key poses, transcribed from KEY-POSES-THIEF-CYAN.md Part A2 (spec cell text, parsed by parse_cell).

Every row is PART: (front, side, back). Side cells use the spec's FORWARD frame (tf/rf); the builder converts
them (thief side authored facing screen-left: Spine r = +rf, Spine tx = -tf x). '-' / '.' = setup.
Names are the spec's ANATOMICAL names (cloak-R = the thief's right = screen-left in front, screen-right in back).

Changes against the spec text are marked  # CHANGE <id>  and listed in CHANGES below.
"""
import re

PARTS = ['body', 'hood', 'hood-tip', 'visor', 'cloak-R', 'cloak-R-hem', 'cloak-L', 'cloak-L-hem', 'stub-R', 'stub-L']
_NUM = r'[+\-]?\d+(?:\.\d+)?'
_TOK = re.compile(r'^\s*(tf|rf|t|r|s|v|h)\s+(' + _NUM + r')(?:\s*,\s*(' + _NUM + r'))?')


def parse_cell(text):
    """spec cell -> dict(t=(x,y), r=deg, s=(x,y), v=(x,y), h=frac, fwd=bool). Comments in () and [] are dropped."""
    if text is None:
        return {}
    s = text.replace('−', '-').replace('–', '-').replace('**', '')
    s = re.sub(r'\([^)]*\)', ' ', s)
    s = re.sub(r'\[[^\]]*\]', ' ', s)
    s = re.sub(r'\b(far|near)\b', ' ', s)
    out = {}
    for tok in s.split('·'):
        m = _TOK.match(tok)
        if not m:
            continue
        k, a, b = m.group(1), float(m.group(2)), m.group(3)
        b = float(b) if b is not None else None
        if k in ('t', 'tf'):
            out['t'] = (a, b if b is not None else 0.0)
            if k == 'tf':
                out['fwd'] = True
        elif k in ('r', 'rf'):
            out['r'] = a
            if k == 'rf':
                out['fwd'] = True
        elif k == 's':
            out['s'] = (a, b if b is not None else a)
        elif k == 'v':
            out['v'] = (a, b if b is not None else 0.0)
        elif k == 'h':
            out['h'] = a
    return out


def P(**rows):
    """rows: part_name_with_underscores=(front, side, back) -> {view: {part: dict}}"""
    views = {'F': {}, 'S': {}, 'B': {}}
    for k, cells in rows.items():
        part = k.replace('_', '-')
        assert part in PARTS, part
        for view, cell in zip('FSB', cells):
            d = parse_cell(cell)
            if d:
                views[view][part] = d
    return views


# ---------------------------------------------------------------- A2.1 IDLE (24 fps)
I1 = P(body=('t -1.0,-0.3 · r -1.0 · s 1.01,0.985', 'tf -0.8,-0.3 · rf -1.5 · s 1.01,0.985', 't +1.0,-0.3 · r +1.0 · s 1.01,0.985'),
       hood=('r -3.8', 'rf -2.9', 'r +3.8'), hood_tip=('r -2.8', 'rf -3.8', 'r +2.8'),
       visor=('v +2.5,0 · h 1.0', 'v 0,+0.8 · h 0.75', None),
       cloak_R=('t 0,-1.0 · r -1.0', None, 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.8', None, 'r +1.8'),
       cloak_L=('r +1.0', 'rf +2', 'r -1.0'), cloak_L_hem=(None, 'rf +1', None),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +2.5', 'rf +20', 'r -2.5'))
Ip = P(body=('t -0.8,+0.1 · r -0.8 · s 1,1', 'tf -0.65,+0.1 · rf -1.25', 't +0.8,+0.1 · r +0.8'),
       hood=('r -3.0', 'rf -2.3', 'r +3.0'), hood_tip=('r -2.2', 'rf -3.0', 'r +2.2'),
       visor=('v +2.5,+0.2 · h 1.0', 'v 0,+1.0 · h 0.75', None),
       cloak_R=('t 0,-1.0 · r -1.0', None, 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.5', None, 'r +1.5'),
       cloak_L=('r +0.8', 'rf +1.6', 'r -0.8'), cloak_L_hem=(None, 'rf +0.8', None),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +1.5', 'rf +20', 'r -1.5'))
I2 = P(body=('t -0.6,+0.5 · r -0.6 · s 0.99,1.02', 'tf -0.5,+0.5 · rf -1.0 · s 0.99,1.02', 't +0.6,+0.5 · r +0.6 · s 0.99,1.02'),
       hood=('r -2.2', 'rf -1.6', 'r +2.2'), hood_tip=('r -1.3', 'rf -2.1', 'r +1.3'),
       visor=('v +2.5,+0.4 · h 1.0', 'v 0,+1.2 · h 0.75', None),
       cloak_R=('t 0,-1.0 · r -1.0', None, 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.2', None, 'r +1.2'),
       cloak_L=('r +0.5', 'rf +1.2', 'r -0.5'), cloak_L_hem=(None, 'rf +0.6', None),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +0.3', 'rf +20', 'r -0.3'))

# ---------------------------------------------------------------- A2.2 IDLE-BREAK A
A1 = P(body=('t -0.6,-0.6 · r -0.2 · s 1.02,0.97', 'tf -0.4,-0.6 · rf -0.5 · s 1.02,0.97', 't +0.6,-0.6 · r +0.2 · s 1.02,0.97'),
       hood=('r -2.5', 'rf -1.5', 'r +2.5'), hood_tip=('r -2.0', 'rf -2.5', 'r +2.0'),
       visor=('v +1.5,0 · h 0.8', 'v 0,+0.5 · h 0.7', None),
       cloak_R=('t 0,-1.0 · r -1.0', None, 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.5', None, 'r +1.5'),
       cloak_L=('r +1.0', 'rf +1.5', 'r -1.0'), cloak_L_hem=(None, 'rf +1.0', None),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +3', 'rf +20', 'r -3'))
# CHANGE A2-back: the spec's back cells for A2a/A2b repeat the FRONT screen image (same signs), while every other back
# pose is the anatomical mirror of front. With the spec's back A3 (+5.5, continuing back I1 +3.8) the catch after the
# spec's back A2b (+6.0) is a ~0.3 px no-op, contradicting the spec's own check (A3 B Δ 7.9). Back A2a/A2b are keyed
# as the anatomical mirror of front (negate r and t.x; the same limbs as front do the same thing).
A2a = P(body=('t -0.5,+0.3 · r -2.0 · s 0.99,1.015', 'tf -0.5,+0.3 · rf -2.5', 't +0.5,+0.3 · r +2.0 · s 0.99,1.015'),  # CHANGE A2-back
        hood=('r -6.0', 'rf -7', 'r +6.0'), hood_tip=('r -3.0', 'rf -3', 'r +3.0'),
        visor=('v +3.0,+0.5 · h 0.8', 'v 0,+1.5 · h 0.6', None),
        cloak_R=('r -2', 'rf -3', 'r +2'), cloak_R_hem=('r -2', 'rf -2', 'r +2'),
        cloak_L=('t 0,-0.5 · r -2', 'rf -3', 't 0,-0.5 · r +2'), cloak_L_hem=('r -2', 'rf -2', 'r +2'),
        stub_R=('r -20', None, 'r +20'), stub_L=('r -5', 'rf +25', 'r +5'))
A2b = P(body=('t +0.5,+0.3 · r +2.0 · s 0.99,1.015', 'tf +0.5,+0.3 · rf +3.0', 't -0.5,+0.3 · r -2.0 · s 0.99,1.015'),  # CHANGE A2-back
        hood=('r +6.0', 'rf +5', 'r -6.0'), hood_tip=('r +3.0', 'rf -3', 'r -3.0'),
        visor=('v -3.0,+0.5 · h 0.8', 'v 0,-0.4 · h 0.6', None),
        cloak_R=('t 0,-0.5 · r +2', 'rf +3', 't 0,-0.5 · r -2'), cloak_R_hem=('r +2', 'rf +2', 'r -2'),
        cloak_L=('r +2', 'rf +3', 'r -2'), cloak_L_hem=('r +2', 'rf +2', 'r -2'),
        stub_R=('r +5', None, 'r -5'), stub_L=('r +20', 'rf -10', 'r -20'))
A3 = P(body=('t -1.2,-0.5 · r -1.2 · s 1.015,0.98', 'tf -0.9,-0.4 · rf -1.8', 't +1.2,-0.5 · r +1.2 · s 1.015,0.98'),
       hood=('r -5.5', 'rf -4.0', 'r +5.5'), hood_tip=('r -3.0', 'rf -4.5', 'r +3.0'),
       visor=('v +2.5,0 · h 0.9', 'v 0,+0.8 · h 0.75', None),
       cloak_R=('t 0,-1.0 · r -1.0', 'rf -1', 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.0', None, 'r +1.0'),
       cloak_L=('r -1.5', 'rf -1.5', 'r +1.5'), cloak_L_hem=('r -1.0', 'rf -1.5', 'r +1.0'),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +6', 'rf +20', 'r -6'))

# ---------------------------------------------------------------- A2.3 IDLE-BREAK B (stub-L drawn above cloak-L f4-f26)
B1 = P(body=('t -0.5,0 · r -1.0', 'tf -0.3,0 · rf +1', 't +0.5,0 · r +1.0'),
       hood=('r -2.0', 'rf +3', 'r +2.0'), hood_tip=('r -1.5', 'rf -2', 'r +1.5'),
       visor=('v +2.5,+1.0 · h 0.9', 'v 0,+0.8 · h 0.75', None),
       cloak_R=('t 0,-1.0 · r -1.0', None, 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.0', None, 'r +1.0'),
       cloak_L=('t 0,+1.0 · r -3', 'tf 0,+1.0 · rf -2', 't 0,+1.0 · r +3'), cloak_L_hem=('r -2', 'rf -1.5', 'r +2'),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +120 · t -1,+4', 'rf -140 · tf 0,+3', 'r -120 · t +1,+4'))
B2 = P(body=('t -0.5,-0.5 · r -1.0 · s 1.01,0.99', 'tf 0,-0.5 · rf +1', 't +0.5,-0.5 · r +1.0 · s 1.01,0.99'),
       hood=('t 0,-3.5 · r -3', 't 0,-3.5 · rf +5', 't 0,-3.5 · r +3'), hood_tip=('r -4', 'rf +2', 'r +4'),
       visor=('v +2.0,+3.5 · h 1.0', 'v 0,+3.5 · h 1.0', None),
       cloak_R=('t 0,-1.0 · r -1.0', None, 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.0', None, 'r +1.0'),
       cloak_L=('t 0,+0.5 · r -2', 'tf 0,+0.5 · rf -1', 't 0,+0.5 · r +2'), cloak_L_hem=('r -1', 'rf -1', 'r +1'),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +110 · t -1,+1', 'rf -130 · tf 0,+0.5', 'r -110 · t +1,+1'))
B3 = P(body=('t -1.0,-0.3 · r -1.0', 'tf -0.8,-0.3 · rf -1.5', 't +1.0,-0.3 · r +1.0'),
       hood=('t 0,+0.8 · r -4.5', 't 0,+0.8 · rf -3.5', 't 0,+0.8 · r +4.5'), hood_tip=('r -4', 'rf -5', 'r +4'),
       visor=('v +2.5,0 · h 1.0', 'v 0,+0.8 · h 0.75', None),
       cloak_R=('t 0,-1.0 · r -1.0', None, 't 0,-1.0 · r +1.0'), cloak_R_hem=('r -1.5', None, 'r +1.5'),
       cloak_L=('r +2', 'rf +2', 'r -2'), cloak_L_hem=('r +2', 'rf +2', 'r -2'),
       stub_R=('r -15', 'rf +20', 'r +15'), stub_L=('r +10', 'rf +25', 'r -10'))

# ---------------------------------------------------------------- A2.4 MOVE (16 f per cycle)
W1 = P(body=('t +1.0,-0.8 · r -1.0', 'tf 0,-0.8 · rf +3', 't -1.0,-0.8 · r +1.0'),
       hood=('r +1.2', 'rf +0.8', 'r -1.2'), hood_tip=('r +1.0', 'rf -1.5', 'r -1.0'),
       visor=('v -0.6,-2.5 · h 1.0', 'h 0.8', None),
       cloak_R=('r -6', 'rf -6', 'r +6'), cloak_R_hem=('r -1', 'rf -1', 'r +1'),
       cloak_L=('r 0', 'rf +6', 'r 0'), cloak_L_hem=('r +0.5', 'rf +1', 'r -0.5'),
       stub_R=('r +6', 'rf +12', 'r -6'), stub_L=('r +6', 'rf -12', 'r -6'))
W2 = P(body=('t 0,+0.8 · r 0', 'tf 0,+0.8 · rf +3', 't 0,+0.8 · r 0'),
       hood=('r +1.8', 'rf +0.5', 'r -1.8'), hood_tip=('r +2.0', 'rf -1.0', 'r -2.0'),
       visor=('v 0,-2.5', 'h 0.8', None),
       cloak_R=('r -3', 'rf 0', 'r +3'), cloak_R_hem=('r -2.5', 'rf -2.5', 'r +2.5'),
       cloak_L=('r +3', 'rf 0', 'r -3'), cloak_L_hem=('r +0.5', 'rf +2.5', 'r -0.5'),
       stub_R=('r +2', 'rf +3', 'r -2'), stub_L=('r +2', 'rf -3', 'r -2'))
W3 = P(body=('t -1.0,-0.8 · r +1.0', 'tf 0,-0.8 · rf +3', 't +1.0,-0.8 · r -1.0'),
       hood=('r -1.2', 'rf +0.8', 'r +1.2'), hood_tip=('r -1.0', 'rf -1.5', 'r +1.0'),
       visor=('v +0.6,-2.5', 'h 0.8', None),
       cloak_R=('r 0', 'rf +6', 'r 0'), cloak_R_hem=('r -0.5', 'rf +1', 'r +0.5'),
       cloak_L=('r +6', 'rf -6', 'r -6'), cloak_L_hem=('r +1', 'rf -1', 'r -1'),
       stub_R=('r -6', 'rf -12', 'r +6'), stub_L=('r -6', 'rf +12', 'r +6'))
W4 = P(body=('t 0,+0.8', 'tf 0,+0.8 · rf +3', 't 0,+0.8'),
       hood=('r -1.8', 'rf +0.5', 'r +1.8'), hood_tip=('r -2.0', 'rf -1.0', 'r +2.0'),
       visor=('v 0,-2.5', 'h 0.8', None),
       # CHANGE W4-back: spec back cloaks 'r -3 / r +3' copy the front screen image (both halves tuck IN), unlike
       # back W2 (flare out) and every other back W4 row (mirrored). Keyed as the mirror: cloak-R +3, cloak-L -3.
       cloak_R=('r -3', 'rf 0', 'r +3'), cloak_R_hem=('r -0.5', 'rf +2.5', 'r +0.5'),
       cloak_L=('r +3', 'rf 0', 'r -3'), cloak_L_hem=('r +2.5', 'rf -2.5', 'r -2.5'),
       stub_R=('r -2', 'rf -3', 'r +2'), stub_L=('r -2', 'rf +3', 'r +2'))

# ---------------------------------------------------------------- A2.5 START (OVERLAY on the walk: W1 at f0, walk f3 at f3)
S1o = P(body=('s 1.02,0.95 · t 0,-0.4', 'rf +3', 's 1.02,0.95 · t 0,-0.4'),
        hood=('t 0,+0.6', 'rf -5', 't 0,+0.6'), hood_tip=(None, 'rf -5', 't 0,-0.6'),
        cloak_R=('r +2', 'rf +4', 'r +2'), cloak_R_hem=('r +2', 'rf +2', 'r +2'),
        cloak_L=('r -2', 'rf +4', 'r -2'), cloak_L_hem=('r -2', 'rf +2', 'r -2'),
        stub_R=('r +6', 'rf +15', 'r +6'), stub_L=('r -6', 'rf +15', 'r -6'))
S2o = P(body=('s 1.01,0.98 · t 0,-0.2', 'rf +2', 's 1.01,0.98 · t 0,-0.2'),
        hood=('t 0,-0.8', 'rf +2', 't 0,-0.8'), hood_tip=('r 0', 'rf +1', 't 0,+0.3'),
        cloak_R=('r -1.5', 'rf -2', 'r -1.5'), cloak_R_hem=('r -1', 'rf -1', 'r -1'),
        cloak_L=('r +1.5', 'rf -2', 'r +1.5'), cloak_L_hem=('r +1', 'rf -1', 'r +1'),
        stub_R=('r -3', 'rf -5', 'r -3'), stub_L=('r +3', 'rf -5', 'r +3'))

# ---------------------------------------------------------------- A2.6 STOP (absolute)
X1 = P(body=('s 1.02,0.97', 'tf 0,-0.5 · rf -3', 's 1.02,0.97'),
       hood=('t 0,-1.5', 'rf +4', 't 0,-1.0'), hood_tip=(None, 'rf +4', 'r 0 · t 0,-0.3'),
       visor=('v 0,-2.5 · h 1.0', 'h 0.8', None),
       cloak_R=('r -2 · t 0,-0.5', 'rf -6', 'r -1.5'), cloak_R_hem=('r -1', 'rf -2', 'r -1'),
       cloak_L=('r +2 · t 0,-0.5', 'rf -6', 'r +1.5'), cloak_L_hem=('r +1', 'rf -2', 'r +1'),
       stub_R=('r -10', 'rf -15', 'r -10'), stub_L=('r +10', 'rf -15', 'r +10'))
X2 = P(body=('s 1.02,0.97', 'tf 0,-0.3 · rf -2', 's 1.02,0.97'),
       hood=('t 0,-2.5', 'rf +7', 't 0,-2.5'), hood_tip=('r 0', 'rf +6', 't 0,-0.5'),
       visor=('v 0,-3.0 · h 0.8', 'h 0.6', None),
       cloak_R=('r -6', 'rf -8', 'r -5'), cloak_R_hem=('r -3', 'rf -3', 'r -3'),
       cloak_L=('r +6', 'rf -8', 'r +5'), cloak_L_hem=('r +3', 'rf -3', 'r +3'),
       stub_R=('r -14', 'rf -20', 'r -10'), stub_L=('r +14', 'rf -20', 'r +10'))
X3 = P(body=('s 0.99,1.015', 'tf -0.5,0 · rf -1', 's 0.99,1.015'),
       hood=('t 0,+0.8', 'rf -3', 't 0,+0.8'), hood_tip=('r -2', 'rf -4', 'r +2'),
       visor=('v +2.5,0 · h 1.0', 'h 0.75', None),
       cloak_R=('r +2', 'rf +3', 'r +2'), cloak_R_hem=('r +1', 'rf +1', 'r +1'),
       cloak_L=('r -2', 'rf +3', 'r -2'), cloak_L_hem=('r -1', 'rf +1', 'r -1'),
       stub_R=('r -12', 'rf +8', 'r +12'), stub_L=('r +4', 'rf +8', 'r -4'))

# ---------------------------------------------------------------- A2.7 TURN
# Q0 = visor lead drawn over the OLD view's walk W1 (visor replaces the walk's visor keys).
Q0 = {'F': {'front->L': {'v': (-3.0, -1.0), 'h': 1.0}, 'front->U': {'v': (0.0, 1.0), 'h': 0.6}},
      'S': {'side->D': {'v': (0.0, -0.4), 'h': 0.5}, 'side->U': {'v': (0.0, 1.8), 'h': 0.8}, 'side->rev': {'v': (0.0, 0.0), 'h': 0.4}},
      'B': {}}
# Q1/Q2 OVERLAYS on the NEW view's walk from phase 0 (Q1 over W1 at f0, Q2 over walk f3). F = T-a, S = T-b, B = T-c.
Q1o = P(body=('t -0.5,0', None, 't -0.5,0'), hood=('r +3', 'rf -2', 'r +3'), hood_tip=('r +3', 'rf -4', 'r +3'),
        cloak_R=('r -6', 'rf -5', 'r -6'), cloak_R_hem=('r -3', 'rf -2', 'r -3'),
        cloak_L=('r -6', 'rf +5', 'r -6'), cloak_L_hem=('r -3', 'rf +2', 'r -3'),
        stub_R=('r -10', 'rf -10', 'r -10'), stub_L=('r -10', 'rf +10', 'r -10'))
Q2o = P(body=('t +0.2,0', None, 't +0.2,0'), hood=('r -1.5', 'rf +1', 'r -1.5'), hood_tip=('r -1.5', 'rf +2', 'r -1.5'),
        cloak_R=('r +2.5', 'rf +2', 'r +2.5'), cloak_R_hem=('r +1.5', 'rf +1', 'r +1.5'),
        cloak_L=('r +2.5', 'rf -2', 'r +2.5'), cloak_L_hem=('r +1.5', 'rf -1', 'r +1.5'),
        stub_R=('r +4', 'rf +4', 'r +4'), stub_L=('r +4', 'rf -4', 'r +4'))
# reversal variants (Q2 = -0.4 x Q1 on the same rows)
TeQ1o = P(hood=(None, 'rf -2', None), hood_tip=(None, 'rf -6', None),
          cloak_R=(None, 'rf +8', None), cloak_R_hem=(None, 'rf +3', None),
          cloak_L=(None, 'rf +8', None), cloak_L_hem=(None, 'rf +3', None),
          stub_R=(None, 'rf +15', None), stub_L=(None, 'rf +15', None))
TfQ1o = P(hood=('t 0,+1.0', None, 't 0,-1.0'),
          cloak_R=('r +4', None, 'r +5'), cloak_R_hem=(None, None, 'r +2'),
          cloak_L=('r -4', None, 'r -5'), cloak_L_hem=(None, None, 'r -2'),
          stub_R=('r +6', None, 'r +8'), stub_L=('r -6', None, 'r -8'))

# ---------------------------------------------------------------- A2.8 CELEBRATE
K1 = P(body=('s 1.06,0.94 · t 0,-0.5', 's 1.05,0.95 · rf -2', 's 1.06,0.94 · t 0,-0.5'),
       hood=('t 0,-0.5', 'rf +3', 't 0,-0.5'), hood_tip=(None, 'rf -3', 'r -4'),
       visor=('h 0.45 · v 0,0', 'h 0.45', None),
       cloak_R=('r -3', 'rf +3', 'r +3'), cloak_R_hem=('r -2', 'rf +2', 'r +2'),
       cloak_L=('r +3', 'rf +3', 'r -3'), cloak_L_hem=('r +2', 'rf +2', 'r -2'),
       stub_R=('r +10', 'rf +12', 'r -10'), stub_L=('r -10', 'rf +12', 'r +10'))
SPIN = P(body=(None, 's 0.97,1.03', 's 0.98,1.02'), hood=(None, 'rf -3', None), hood_tip=(None, 'rf -8', None),
         visor=(None, 'h 0.45', None),
         cloak_R=(None, 'rf +10', 'r +12'), cloak_R_hem=(None, 'rf +6', None),
         cloak_L=(None, 'rf +10', None), cloak_L_hem=(None, 'rf +6', None),
         stub_R=(None, 'rf +30', 'r +25'), stub_L=(None, 'rf +30', None))
K2 = P(body=(None, None, 's 0.98,1.02 · t 0,+0.5'), hood=(None, None, 'r -3'), hood_tip=(None, None, 'r -6'),
       cloak_R=(None, None, 'r +18'), cloak_R_hem=(None, None, 'r +8'),
       cloak_L=(None, None, 'r -2'), cloak_L_hem=(None, None, 'r -1'),
       stub_R=(None, None, 'r +35'), stub_L=(None, None, 'r -15'))
K3 = P(body=('t -0.5,0 · r -2.0', None, None), hood=('r -8', None, None), hood_tip=('r -4', None, None),
       visor=('v +3.0,+0.5 · h 0.45', None, None),
       cloak_R=('r +4', None, None), cloak_R_hem=('r +3', None, None),
       cloak_L=('r +1', None, None),
       stub_R=('r -20', None, None), stub_L=('r +8', None, None))

CHANGES = []  # filled by the builder (part, view, from -> to, why)

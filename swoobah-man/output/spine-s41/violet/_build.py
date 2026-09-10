import json, math, os

# ===========================================================================
# ONE FIGURE VARIABLE, ONE CAST CONFIG.  Violet is this line plus its own
# parts.json -- nothing else in this script is figure-specific: the brows, the
# darts and the jerk switch on from the config (has_brows / dart / jerk).
# Every number the config defines is READ from it; no such number is a literal
# here.  Schema: output/spine-s41/README-CAST-CONFIG.md
#
# S44 (the smoothness round, Tim): 60 keys/s, wave lag, eye drag, bob-reversal
# squash, eased darts/jerk, move_in / move_out.  Sheets bake at 30 fps / 2x.
# ===========================================================================
FIGURE = 'violet'

CAST = 'output/spine-s41'
ROOT = CAST + '/' + FIGURE
CFG = json.load(open(CAST + '/cast-config.json', encoding='utf-8'))

def _merge(dflt, over):
    out = dict(dflt)
    for k, v in over.items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = dict(out[k], **v)
        else:
            out[k] = v
    return out

F = _merge(CFG['defaults'], CFG['figures'][FIGURE])   # the figure effective config

def band(pair):
    """[lo, hi] -> (mean, amplitude), snapped so float noise cannot shift a round()."""
    lo, hi = pair
    return round((lo + hi) / 2.0, 12), round((hi - lo) / 2.0, 12)

P = json.load(open(ROOT + '/parts.json'))
S = P['scale_tile_to_rig']            # tile px -> rig px  (0.104046)

# ---------------------------------------------------------------------------
# THE BODY LAYER IS ONE VARIABLE (S41 fix 6).  BODY_ATT is the attachment
# `path`, i.e. images/<BODY_ATT>.png.  BODY_INPAINTED switches the side skin to
# the S38 "slide the whole face" recipe and lets `back` be body + wave + highlight.
# ---------------------------------------------------------------------------
BODY_ATT       = F['body']['attachment_path']
BODY_INPAINTED = F['body']['inpainted']

# ---------------------------------------------------------------------------
# AMPLITUDES AND THE HOVER (Tim's law, S44 numbers: hover 3 board px MEAN for
# every ghost, bob +-2 board px for a full ghost, cyan's approved half-bob stays)
#   * the hover is a MEAN, not a floor: t = 0 is the mean pose and the bob swings
#     the figure symmetrically about `hover_mean_rig_px`.  The HARD rule is the
#     other one: "niets onder de grondlijn" -- 0 rows below the ground line at
#     alpha >= 1 on every shipped sheet, gated on the RENDERED alpha.
#   * the wave has no number in the brief; for violet it is the knob that keeps
#     the trough (bob 4 + wave) above the lane -- see figures.violet.wave_amp_rig_px.
# ---------------------------------------------------------------------------
BOB   = F['bob_amp_rig_px']
WAVE  = F['wave_amp_rig_px']
OVER  = F['mesh']['grow_rig_px']     # mesh triangle growth (gotcha G)
HOVER = F['hover_mean_rig_px']
# THE IDLE BODY BREATH IS WIDTH-ONLY: `body` sits at the hem, so any scaleY moves
# the CROWN by rig_px*k and would ride on top of the bob (S41: 5 board px head-top
# travel for a bob of 3).  SQUASH_Y stays 0.  The S44 reversal squash is the ONE
# deliberate scaleY, on two cells per reversal, and its crown dip is reported
# separately from the head-top law.
SQUASH_X = F['squash']['x']
SQUASH_Y = F['squash']['y']

HAS_BROWS = bool(F.get('has_brows', False))
DART = F.get('dart')                 # violet: eye-bone darts
JERK = F.get('jerk')                 # violet: the 0.5 s jerk
CV   = F['curves']                   # S44 curve constants
WAVE_LAG = CV['wave_lag_ms'] / 1000.0
EYE_DRAG = CV['eye_drag_ms'] / 1000.0
SQ       = CV['bob_reversal_squash']
EASE     = CV['ease_out_bezier']     # normalised [x1, y1, x2, y2]
KPS      = F['keys_per_second']
FPS      = F['fps']

def piv(n):
    p = P['parts'][n]; return (p['pivot'][0] * S, p['pivot'][1] * S)
def wh(n):
    p = P['parts'][n]; return (p['w'] * S, p['h'] * S)
def toprig(n):
    return P['parts'][n]['y'] * S

eyeL, eyeR = piv('eye-L'), piv('eye-R')
puL,  puR  = piv('pupil-L'), piv('pupil-R')
mou,  hil  = piv('mouth'), piv('highlight')
if HAS_BROWS:
    brL, brR = piv('brow-L'), piv('brow-R')
lidT       = toprig('eyelid-L')
waveTop    = toprig('bottom-wave')
FACE_Y     = eyeL[1]
LEAN_Y     = F['lean']['pivot_rig_px']

W = {'root': (0.0, 0.0)}
bones = [{'name': 'root'}]
def B(name, parent, lx, ly, length=0):
    px, py = W[parent]
    W[name] = (px + lx, py + ly)
    b = {'name': name, 'parent': parent}
    if length: b['length'] = round(length, 3)
    if lx: b['x'] = round(lx, 3)
    if ly: b['y'] = round(ly, 3)
    bones.append(b)

B('hover', 'root', 0, HOVER, 6)
B('lean',  'hover', 0, LEAN_Y, 10)
B('body',  'lean', 0, -LEAN_Y, 50)
B('wave-root', 'body', 0, waveTop, 8)
CX = F['wave_control_x_rig_px']
for i, cx in enumerate(CX, 1):
    B('wave-%d' % i, 'wave-root', cx, -waveTop, 6)
B('face', 'body', 0, FACE_Y, 10)
B('eye-L', 'face', eyeL[0], 0, 8)
B('eye-R', 'face', eyeR[0], 0, 8)
B('pupil-L', 'eye-L', puL[0] - eyeL[0], puL[1] - eyeL[1], 4)
B('pupil-R', 'eye-R', puR[0] - eyeR[0], puR[1] - eyeR[1], 4)
# A figure whose eyes DART carries its lids on the EYE bones (a lid left on `face`
# would slide off its own eye within one frame); otherwise the lids hang off `face`.
if DART:
    B('lid-L', 'eye-L', 0, lidT - FACE_Y, 6)
    B('lid-R', 'eye-R', 0, lidT - FACE_Y, 6)
else:
    B('lid-L', 'face', eyeL[0], lidT - FACE_Y, 6)
    B('lid-R', 'face', eyeR[0], lidT - FACE_Y, 6)
if HAS_BROWS:
    # the brows are their own bones on `face`: they never dart, they LIFT (jerk, power)
    B('brow-L', 'face', brL[0], brL[1] - FACE_Y, 6)
    B('brow-R', 'face', brR[0], brR[1] - FACE_Y, 6)
B('mouth', 'face', mou[0], mou[1] - FACE_Y, 6)
B('highlight', 'body', hil[0], hil[1], 3)
BIDX = {b['name']: i for i, b in enumerate(bones)}

ORDER = ['body', 'bottom-wave', 'eye-L', 'eye-R', 'pupil-L', 'pupil-R',
         'mouth', 'highlight', 'eyelid-L', 'eyelid-R'] + (['brow-L', 'brow-R'] if HAS_BROWS else [])
SLOTBONE = {'body': 'body', 'bottom-wave': 'wave-root', 'eye-L': 'eye-L', 'eye-R': 'eye-R',
            'pupil-L': 'pupil-L', 'pupil-R': 'pupil-R', 'mouth': 'mouth',
            'highlight': 'highlight', 'eyelid-L': 'lid-L', 'eyelid-R': 'lid-R',
            'brow-L': 'brow-L', 'brow-R': 'brow-R'}
slots = []
for n in ORDER:
    s = {'name': n, 'bone': SLOTBONE[n]}
    if n not in ('eyelid-L', 'eyelid-R'):
        s['attachment'] = n
    slots.append(s)

# ---- bottom-wave: grid mesh weighted to wave-root + wave-1/2/3 -------------
wp = P['parts']['bottom-wave']
mx0, mx1 = wp['x'] * S, (wp['x'] + wp['w']) * S
my1, my0 = wp['y'] * S, (wp['y'] - wp['h']) * S
COLS, ROWS = F['mesh']['cols'], F['mesh']['rows']
# The MCP rasteriser clips PER TRIANGLE, so triangles that share an edge leave a
# 1-device-px anti-aliased hole along it.  Cells are therefore authored as
# INDEPENDENT triangles grown OVER rig px in BOTH position and uv (gotcha G).
uvs, verts, tris = [], [], []

def to_rig(u, v):
    return (mx0 + (mx1 - mx0) * u, my1 - (my1 - my0) * v)
def to_par(x, y):
    return ((x - mx0) / (mx1 - mx0), (my1 - y) / (my1 - my0))

def emit_vertex(u, v):
    x = mx0 + (mx1 - mx0) * u
    y = my1 - (my1 - my0) * v
    wx, wy = x, y + HOVER
    uvs.extend([round(u, 6), round(v, 6)])
    vc = min(max(v, 0.0), 1.0)
    t = vc * vc * (3 - 2 * vc)
    if x <= CX[0]:
        tent = [1.0, 0.0, 0.0]
    elif x <= CX[1]:
        a = (x - CX[0]) / (CX[1] - CX[0]); tent = [1 - a, a, 0.0]
    elif x <= CX[2]:
        a = (x - CX[1]) / (CX[2] - CX[1]); tent = [0.0, 1 - a, a]
    else:
        tent = [0.0, 0.0, 1.0]
    entries = [('wave-root', 1 - t)] + [('wave-%d' % (k + 1), t * tent[k]) for k in range(3)]
    entries = [(n, w) for n, w in entries if w > 1e-6]
    verts.append(len(entries))
    for n, w in entries:
        bx, by = W[n]
        verts.extend([BIDX[n], round(wx - bx, 4), round(wy - by, 4), round(w, 5)])

def emit_triangle(pars):
    global nv
    pts = [to_rig(u, v) for u, v in pars]
    cx = sum(p[0] for p in pts) / 3.0; cy = sum(p[1] for p in pts) / 3.0
    for (px, py) in pts:
        dx, dy = px - cx, py - cy
        L = math.hypot(dx, dy) or 1.0
        emit_vertex(*to_par(px + OVER * dx / L, py + OVER * dy / L))
    tris.extend([nv, nv + 1, nv + 2]); nv += 3

nv = 0
for j in range(ROWS):
    for i in range(COLS):
        u0, u1 = i / COLS, (i + 1) / COLS
        v0, v1 = j / ROWS, (j + 1) / ROWS
        emit_triangle([(u0, v0), (u0, v1), (u1, v0)])
        emit_triangle([(u1, v0), (u0, v1), (u1, v1)])
MESH = {'type': 'mesh', 'path': 'bottom-wave', 'uvs': uvs, 'triangles': tris,
        'vertices': verts, 'hull': 0,
        'width': round(wp['w'] * S, 3), 'height': round(wp['h'] * S, 3)}

# ---- skins ----------------------------------------------------------------
def region(name, bone, extra_x=0.0, scale=1.0, path=None):
    px, py = piv(name); w, h = wh(name); bx, by = W[bone]
    a = {'path': path or name,
         'x': round(px - bx + extra_x, 3), 'y': round(py + HOVER - by, 3),
         'width': round(w, 3), 'height': round(h, 3)}
    if scale != 1.0:
        a['scaleX'] = scale; a['scaleY'] = scale
    return a

FACE_PARTS = ['eye-L', 'eye-R', 'pupil-L', 'pupil-R', 'mouth', 'eyelid-L', 'eyelid-R'] \
             + (['brow-L', 'brow-R'] if HAS_BROWS else [])
SIDE_DROP_BROW = ('brow-L',) if (HAS_BROWS and F.get('side_drop_far_brow', True)) else ()
SIDE_DROP       = tuple(F['skin_side']['drop_far_eye_when_not_inpainted'])
SIDE_PUPIL_LEAD = F['skin_side']['pupil_lead_rig_px']
SIDE_HILITE     = F['skin_side']['highlight_lead_rig_px']
SIDE_FACE_SLIDE = F['skin_side']['face_slide_rig_px']   # MEASURED ceiling per figure

def build_skin(view):
    at = {'body': {'body': region('body', 'body', path=BODY_ATT)},
          'bottom-wave': {'bottom-wave': MESH}}
    if view == 'back':
        at['highlight'] = {'highlight': region('highlight', 'highlight')}
        return at
    for n in FACE_PARTS:
        if view == 'side' and not BODY_INPAINTED and n in SIDE_DROP:
            continue
        if view == 'side' and n in SIDE_DROP_BROW:
            continue
        if view == 'side' and BODY_INPAINTED:
            dx = SIDE_FACE_SLIDE + (SIDE_PUPIL_LEAD if n in ('pupil-L', 'pupil-R') else 0.0)
        else:
            dx = SIDE_PUPIL_LEAD if (view == 'side' and n == 'pupil-R') else 0.0
        at[n] = {n: region(n, SLOTBONE[n], extra_x=dx)}
    at['highlight'] = {'highlight': region('highlight', 'highlight',
                                           extra_x=SIDE_HILITE if view == 'side' else 0.0)}
    return at

skins = [{'name': 'default', 'attachments': {}},
         {'name': 'front', 'attachments': build_skin('front')},
         {'name': 'side',  'attachments': build_skin('side')},
         {'name': 'back',  'attachments': build_skin('back')}]

# ===========================================================================
# ANIMATIONS
# ===========================================================================
anims = {}
def keyset(anim, target, kind, timeline, keys):
    a = anims[anim].setdefault('bones' if kind == 'bone' else 'slots', {})
    a.setdefault(target, {})[timeline] = keys

def nkeys(dur):
    return int(round(dur * KPS))

def times(dur, n):
    return [round(k * dur / n, 6) for k in range(n + 1)]

def bez(t0, v0, t1, v1, e=None):
    """Spine 4.x JSON Bezier for a 1-value timeline: ABSOLUTE control points
    (cx = time, cy = value), from the normalised ease e = [x1, y1, x2, y2]."""
    e = e or EASE
    return [round(t0 + e[0] * (t1 - t0), 6), round(v0 + e[1] * (v1 - v0), 4),
            round(t0 + e[2] * (t1 - t0), 6), round(v0 + e[3] * (v1 - v0), 4)]

def bez2(t0, v0, t1, v1, e=None):
    """the same for a 2-value timeline (scale / translate): x's four numbers then y's."""
    return bez(t0, v0[0], t1, v1[0], e) + bez(t0, v0[1], t1, v1[1], e)

def eased(k, curve):
    k = dict(k); k['curve'] = curve; return k

# -- the bob (pure sinusoid) and the three lagged waves ------------------------
def bob_at(t, dur, cycles):
    return BOB * math.sin(2 * math.pi * cycles * t / dur)

def bob_keys(dur, n, cycles):
    return [{'time': t, 'value': round(bob_at(t, dur, cycles), 4)} for t in times(dur, n)]

def wave_at(t, dur, amp, cycles, ph_deg, lag):
    return amp * math.sin(2 * math.pi * cycles * (t - lag) / dur + math.radians(ph_deg))

def wave_keys(dur, n, amp, cycles, ph_deg, lag):
    """S44 wave lag: the whole hem ripple runs `lag` seconds behind the bob.  The
    three phases still sum to zero at every t, so the hem's mean is on the bob."""
    return [{'time': t, 'value': round(wave_at(t, dur, amp, cycles, ph_deg, lag), 4)} for t in times(dur, n)]

def wave_at_t0(dur, amp, cycles, lag):
    return [wave_at(0.0, dur, amp, cycles, ph, lag) for ph in F['wave_phases_deg']]

# -- eye drag: face.translateY = bob(t - d) - bob(t), t=0 value subtracted ----
def face_drag_keys(dur, n, cycles):
    d = EYE_DRAG
    c0 = bob_at(-d, dur, cycles) - bob_at(0.0, dur, cycles)
    return [{'time': t, 'value': round(bob_at(t - d, dur, cycles) - bob_at(t, dur, cycles) - c0, 4)}
            for t in times(dur, n)]

# -- bob-reversal squash: a bump in [0,1] on the `frames` cells nearest each
#    reversal (peaks AND troughs), one-cell smoothstep ramps either side --------
def reversal_times(dur, cycles):
    out = []
    for k in range(cycles):
        out.append((dur / cycles) * (0.25 + k)); out.append((dur / cycles) * (0.75 + k))
    return out

def squash_bump(dur, cycles, fps):
    cell = 1.0 / fps
    plateaus = []
    for r in reversal_times(dur, cycles):
        k0 = int(math.floor(r * fps + 1e-6))
        plateaus.append((k0 * cell, (k0 + SQ['frames'] - 1) * cell))
    def f(t):
        best = 0.0
        for (a, b) in plateaus:
            for shift in (-dur, 0.0, dur):          # the loop wraps
                aa, bb = a + shift, b + shift
                if aa - 1e-9 <= t <= bb + 1e-9:
                    v = 1.0
                elif aa - cell <= t < aa:
                    u = (t - (aa - cell)) / cell; v = u * u * (3 - 2 * u)
                elif bb < t <= bb + cell:
                    u = (bb + cell - t) / cell; v = u * u * (3 - 2 * u)
                else:
                    v = 0.0
                best = max(best, v)
        return best
    return f, plateaus

def body_scale_keys(dur, n, cycles, fps, breath):
    bump, _ = squash_bump(dur, cycles, fps)
    ks = []
    for t in times(dur, n):
        bx = 1 - SQUASH_X * math.sin(2 * math.pi * t / dur) if breath else 1.0
        by = 1 + SQUASH_Y * math.sin(2 * math.pi * t / dur) if breath else 1.0
        q = bump(t)
        ks.append({'time': t, 'x': round(bx * (1 + (SQ['scale_x'] - 1) * q), 4),
                              'y': round(by * (1 + (SQ['scale_y'] - 1) * q), 4)})
    return ks

# -- sparse eased pulse: base -> base+amp (rise), hold, -> base (settle) --------
def pulse_keys(dur, fps, at_times, amp, base, rise_cells, hold_cells, settle_cells):
    cell = 1.0 / fps
    ks = [{'time': 0.0, 'value': base}]
    for tj in at_times:
        t_r = tj - rise_cells * cell
        t_h = tj + hold_cells * cell
        t_s = t_h + settle_cells * cell
        ks.append(eased({'time': round(t_r, 6), 'value': base}, bez(t_r, base, tj, base + amp)))
        ks.append({'time': round(tj, 6), 'value': round(base + amp, 4)})
        ks.append(eased({'time': round(t_h, 6), 'value': round(base + amp, 4)}, bez(t_h, base + amp, t_s, base)))
        ks.append({'time': round(t_s, 6), 'value': base})
    ks.append({'time': round(dur, 6), 'value': base})
    out = []
    for k in ks:                                   # drop exact-time duplicates, keep the eased one
        if out and abs(out[-1]['time'] - k['time']) < 1e-9:
            if 'curve' in k: out[-1] = k
            continue
        out.append(k)
    return out

# -- violet's darts: hold -> eased 2-cell flick -> hold ... -> centre at the end
def dart_keys(dur):
    amp = DART['amp_rig_px']
    ramp = DART['ramp_cells'] / float(FPS['idle'])
    ts = [f * dur / F['idle_loop_s'] for f in DART['idle_times_s']]
    ks = [{'time': 0.0, 'value': 0.0}]
    prev = 0.0
    for i, tb in enumerate(ts):
        nxt = amp if i % 2 == 0 else -amp
        ks.append(eased({'time': round(tb, 6), 'value': prev}, bez(tb, prev, tb + ramp, nxt)))
        ks.append({'time': round(tb + ramp, 6), 'value': nxt})
        prev = nxt
    t_last = ks[-1]['time']
    ks[-1] = eased(ks[-1], bez(t_last, prev, dur, 0.0))    # one cell of room: a one-cell ease-out home
    ks.append({'time': round(dur, 6), 'value': 0.0})
    return ks

LID_IDLE_BASE, LID_IDLE_AMP = band(F['lids']['idle'])
LID_MOVE_BASE, LID_MOVE_AMP = band(F['lids']['move'])
LEAN, LEAN_COMP = F['lean']['side'], F['lean']['comp_ty']

# ---------------------------------------------------------------------------
# idle -- 1.000 s
# ---------------------------------------------------------------------------
anims['idle'] = {}
D, N = F['idle_loop_s'], nkeys(F['idle_loop_s'])
CYC = F['bob_cycles_per_idle']
keyset('idle', 'hover', 'bone', 'translatey', bob_keys(D, N, CYC))
for i, ph in enumerate(F['wave_phases_deg'], 1):
    keyset('idle', 'wave-%d' % i, 'bone', 'translatey', wave_keys(D, N, WAVE, F['wave_cycles']['idle'], ph, WAVE_LAG))
keyset('idle', 'face', 'bone', 'translatey', face_drag_keys(D, N, CYC))
keyset('idle', 'body', 'bone', 'scale', body_scale_keys(D, N, CYC, FPS['idle'], breath=True))
for lid in ('eyelid-L', 'eyelid-R'):
    keyset('idle', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
for b in ('lid-L', 'lid-R'):
    keyset('idle', b, 'bone', 'scaley',
           [{'time': t, 'value': round(LID_IDLE_BASE + LID_IDLE_AMP * math.sin(2 * math.pi * t), 4)}
            for t in times(D, N)])
keyset('idle', 'mouth', 'bone', 'scale',
       [{'time': t, 'x': round(1 + F['mouth_sigh']['x'] * math.sin(2 * math.pi * t), 4),
                    'y': round(1 + F['mouth_sigh']['y'] * math.sin(2 * math.pi * t), 4)} for t in times(D, N)])
if DART:
    for b in ('eye-L', 'eye-R'):
        keyset('idle', b, 'bone', 'translatex', dart_keys(D))
if JERK:
    # the hop: a sparse eased timeline on the `lean` bone (unkeyed in idle otherwise)
    hop = pulse_keys(D, FPS['idle'], JERK['idle_times_s'], JERK['hover_hop_rig_px'], 0.0,
                     JERK['rise_cells'], JERK['frames'] - 1, JERK['settle_cells'])
    keyset('idle', JERK['bone'], 'bone', 'translatey', hop)
    if HAS_BROWS:
        lift = pulse_keys(D, FPS['idle'], JERK['idle_times_s'], JERK['brow_lift_rig_px'], 0.0,
                          JERK['rise_cells'], JERK['frames'] - 1, JERK['settle_cells'])
        for b in ('brow-L', 'brow-R'):
            keyset('idle', b, 'bone', 'translatey', [dict(k) for k in lift])

# ---------------------------------------------------------------------------
# blink -- 0.120 s, track 1, THREE DISTINCT CELLS at 25 fps (unchanged)
# ---------------------------------------------------------------------------
anims['blink'] = {}
BLINK_S = F['lids']['blink_ms'] / 1000.0
BLINK_T = times(BLINK_S, 3)
BLINK_LID = [{'time': BLINK_T[i], 'value': v} for i, v in enumerate(F['lids']['blink'])]
BLINK_LID.append({'time': BLINK_T[3], 'value': F['lids']['blink_return']})
for lid, b in (('eyelid-L', 'lid-L'), ('eyelid-R', 'lid-R')):
    keyset('blink', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}, {'time': BLINK_S, 'name': None}])
    keyset('blink', b, 'bone', 'scaley', [dict(k) for k in BLINK_LID])

# ---------------------------------------------------------------------------
# move -- 0.800 s loop == 2 tiles of engine travel.  `move` carries the -6 deg
# lean (side skin); move-front / move-back are the same clip with no lean.
# ---------------------------------------------------------------------------
DM, NM = F['move_loop_s'], nkeys(F['move_loop_s'])
CYC_M = F.get('bob_cycles_per_move', 2 * F['bob_cycles_per_idle'])

def build_move(name, lean):
    anims[name] = {}
    keyset(name, 'hover', 'bone', 'translatey', bob_keys(DM, NM, CYC_M))
    for i, ph in enumerate(F['wave_phases_deg'], 1):
        keyset(name, 'wave-%d' % i, 'bone', 'translatey', wave_keys(DM, NM, WAVE, F['wave_cycles']['move'], ph, WAVE_LAG))
    keyset(name, 'face', 'bone', 'translatey', face_drag_keys(DM, NM, CYC_M))
    keyset(name, 'body', 'bone', 'scale', body_scale_keys(DM, NM, CYC_M, FPS['move'], breath=False))
    keyset(name, 'lean', 'bone', 'rotate',
           [{'time': 0, 'value': LEAN if lean else 0.0}, {'time': DM, 'value': LEAN if lean else 0.0}])
    keyset(name, 'lean', 'bone', 'translatey',
           [{'time': 0, 'value': LEAN_COMP if lean else 0.0}, {'time': DM, 'value': LEAN_COMP if lean else 0.0}])
    for lid in ('eyelid-L', 'eyelid-R'):
        keyset(name, lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
    for b in ('lid-L', 'lid-R'):
        keyset(name, b, 'bone', 'scaley',
               [{'time': t, 'value': round(LID_MOVE_BASE + LID_MOVE_AMP * math.sin(2 * math.pi * 2 * t / DM), 4)}
                for t in times(DM, NM)])
    if DART:
        for b in ('eye-L', 'eye-R'):
            keyset(name, b, 'bone', 'translatex', dart_keys(DM))

build_move('move', True)
build_move('move-front', False)
build_move('move-back', False)

# ---------------------------------------------------------------------------
# move_in / move_out -- S44, 3 cells @ 30 fps = 0.100 s, NOT loops, per skin.
# move_in : idle pose -> anticipation (cell 1) -> eased toward the move pose (end).
# move_out: move pose -> braking overshoot (cell 1) -> eased toward the idle pose.
# The wave bones blend between idle's and move's t=0 values so the lagged hem
# never pops at either handoff; lids stay on at their (shared) 0.50 base.
# ---------------------------------------------------------------------------
MI, MO = CV['move_in'], CV['move_out']
CELL_IO = 1.0 / FPS['move_in']
D_IN, D_OUT = MI['cells'] * CELL_IO, MO['cells'] * CELL_IO
W_IDLE0 = wave_at_t0(D, WAVE, F['wave_cycles']['idle'], WAVE_LAG)
W_MOVE0 = wave_at_t0(DM, WAVE, F['wave_cycles']['move'], WAVE_LAG)

def comp_for(angle_deg):
    """the lean comp scales with the angle (a 6 deg lean is paid 3.6 rig; 3 deg 1.8; 8 deg 4.8)"""
    return LEAN_COMP * abs(angle_deg) / abs(LEAN)

def build_move_in(name, lean):
    anims[name] = {}
    t1, tE = CELL_IO, D_IN
    if lean:
        back = MI['lean_back_deg']            # +3: away from travel (the side lean is -6, toward +x)
        keyset(name, 'lean', 'bone', 'rotate',
               [eased({'time': 0, 'value': 0.0}, bez(0, 0.0, t1, back)),
                eased({'time': round(t1, 6), 'value': back}, bez(t1, back, tE, LEAN)),
                {'time': round(tE, 6), 'value': LEAN}])
        keyset(name, 'lean', 'bone', 'translatey',
               [eased({'time': 0, 'value': 0.0}, bez(0, 0.0, t1, comp_for(back))),
                eased({'time': round(t1, 6), 'value': round(comp_for(back), 4)}, bez(t1, comp_for(back), tE, LEAN_COMP)),
                {'time': round(tE, 6), 'value': LEAN_COMP}])
    sq = (MI['scale_x'], MI['scale_y'])
    keyset(name, 'body', 'bone', 'scale',
           [eased({'time': 0, 'x': 1, 'y': 1}, bez2(0, (1, 1), t1, sq)),
            eased({'time': round(t1, 6), 'x': sq[0], 'y': sq[1]}, bez2(t1, sq, tE, (1, 1))),
            {'time': round(tE, 6), 'x': 1, 'y': 1}])
    for i in range(3):
        keyset(name, 'wave-%d' % (i + 1), 'bone', 'translatey',
               [{'time': 0, 'value': round(W_IDLE0[i], 4)}, {'time': round(tE, 6), 'value': round(W_MOVE0[i], 4)}])
    for lid in ('eyelid-L', 'eyelid-R'):
        keyset(name, lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
    for b in ('lid-L', 'lid-R'):
        keyset(name, b, 'bone', 'scaley', [{'time': 0, 'value': LID_IDLE_BASE}, {'time': round(tE, 6), 'value': LID_MOVE_BASE}])

def build_move_out(name, lean):
    anims[name] = {}
    t1, tE = CELL_IO, D_OUT
    if lean:
        over = LEAN + math.copysign(MO['overshoot_deg'], LEAN)   # 2 deg FURTHER forward: -6 -> -8
        keyset(name, 'lean', 'bone', 'rotate',
               [eased({'time': 0, 'value': LEAN}, bez(0, LEAN, t1, over)),
                eased({'time': round(t1, 6), 'value': round(over, 4)}, bez(t1, over, tE, 0.0)),
                {'time': round(tE, 6), 'value': 0.0}])
        keyset(name, 'lean', 'bone', 'translatey',
               [eased({'time': 0, 'value': LEAN_COMP}, bez(0, LEAN_COMP, t1, comp_for(over))),
                eased({'time': round(t1, 6), 'value': round(comp_for(over), 4)}, bez(t1, comp_for(over), tE, 0.0)),
                {'time': round(tE, 6), 'value': 0.0}])
    else:
        # front/back cannot show a Z-lean: the braking is the anticipation squash reused as a settle (flagged)
        sq = (MO['scale_x_frontback'], MO['scale_y_frontback'])
        keyset(name, 'body', 'bone', 'scale',
               [eased({'time': 0, 'x': 1, 'y': 1}, bez2(0, (1, 1), t1, sq)),
                eased({'time': round(t1, 6), 'x': sq[0], 'y': sq[1]}, bez2(t1, sq, tE, (1, 1))),
                {'time': round(tE, 6), 'x': 1, 'y': 1}])
    for i in range(3):
        keyset(name, 'wave-%d' % (i + 1), 'bone', 'translatey',
               [{'time': 0, 'value': round(W_MOVE0[i], 4)}, {'time': round(tE, 6), 'value': round(W_IDLE0[i], 4)}])
    for lid in ('eyelid-L', 'eyelid-R'):
        keyset(name, lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
    for b in ('lid-L', 'lid-R'):
        keyset(name, b, 'bone', 'scaley', [{'time': 0, 'value': LID_MOVE_BASE}, {'time': round(tE, 6), 'value': LID_IDLE_BASE}])

build_move_in('move_in', True)
build_move_in('move_in-front', False)
build_move_in('move_in-back', False)
build_move_out('move_out', True)
build_move_out('move_out-front', False)
build_move_out('move_out-back', False)

# ---------------------------------------------------------------------------
# turn -- 0.120 s (unchanged)
# ---------------------------------------------------------------------------
anims['turn'] = {}
TS, TSQ = F['turn']['s'], F['turn']['squash']
keyset('turn', 'body', 'bone', 'scale',
       [{'time': 0, 'x': 1, 'y': 1},
        {'time': round(TS / 2.0, 6), 'x': TSQ[0], 'y': TSQ[1]},
        {'time': TS, 'x': 1, 'y': 1}])

# ---------------------------------------------------------------------------
# power -- 0.400 s loop, EYES OPEN (unchanged: no lag, no drag, no squash)
# ---------------------------------------------------------------------------
anims['power'] = {}
PW = F['power']
DP, NP = PW['loop_s'], nkeys(PW['loop_s'])
keyset('power', 'hover', 'bone', 'translate',
       [{'time': t, 'x': round(PW['tremble_x_rig_px'] * math.sin(2 * math.pi * PW['hz'] * t), 4),
                    'y': round(PW['tremble_y_rig_px'] * math.sin(2 * math.pi * PW['hz'] * t
                                                                 + PW['tremble_y_phase_rad']), 4)}
        for t in times(DP, NP)])
for i, ph in enumerate(F['wave_phases_deg'], 1):
    keyset('power', 'wave-%d' % i, 'bone', 'translatey',
           wave_keys(DP, NP, F['wave_amp_power_rig_px'], F['wave_cycles']['power'], ph, 0.0))
for b in ('pupil-L', 'pupil-R'):
    keyset('power', b, 'bone', 'scale',
           [{'time': 0, 'x': PW['pupil'], 'y': PW['pupil']},
            {'time': DP, 'x': PW['pupil'], 'y': PW['pupil']}])
keyset('power', 'mouth', 'bone', 'scale',
       [{'time': 0, 'x': PW['mouth'][0], 'y': PW['mouth'][1]},
        {'time': DP, 'x': PW['mouth'][0], 'y': PW['mouth'][1]}])
for lid in ('eyelid-L', 'eyelid-R'):
    keyset('power', lid, 'slot', 'attachment', [{'time': 0, 'name': None}])
if HAS_BROWS:
    for b in ('brow-L', 'brow-R'):
        keyset('power', b, 'bone', 'translatey',
               [{'time': 0, 'value': F['power_brow_lift_rig_px']},
                {'time': DP, 'value': F['power_brow_lift_rig_px']}])

doc = {'skeleton': {'hash': '', 'spine': '4.2.43', 'x': 0, 'y': 0, 'width': 0, 'height': 0,
                    'images': './images/', 'audio': './audio/', 'fps': 30},
       'bones': bones, 'slots': slots, 'skins': skins, 'animations': anims}
json.dump(doc, open(ROOT + '/%s.json' % FIGURE, 'w'), indent=1)
print('bones', len(bones), 'slots', len(slots), 'mesh verts', len(uvs) // 2, 'tris', len(tris) // 3,
      'animations', len(anims))
print('%s: HOVER %.2f rig = %.1f board MEAN | bob +-%.1f (%d/idle, %d/move) | wave +-%.1f lag %d ms | eye drag %d ms | squash %.2f/%.2f x %d cells | keys/s %d'
      % (FIGURE, HOVER, HOVER / 2, BOB, CYC, CYC_M, WAVE, CV['wave_lag_ms'], CV['eye_drag_ms'],
         SQ['scale_x'], SQ['scale_y'], SQ['frames'], KPS))
_, _pl = squash_bump(D, CYC, FPS['idle'])
print('  idle reversal squash cells:', [(int(round(a * FPS['idle'])), int(round(b * FPS['idle']))) for a, b in _pl],
      '| move:', [(int(round(a * FPS['move'])), int(round(b * FPS['move']))) for a, b in squash_bump(DM, CYC_M, FPS['move'])[1]])
print('  eye-drag constant lift (face rides this much above its setup y over the loop): idle %.3f rig, move %.3f rig'
      % (-(bob_at(-EYE_DRAG, D, CYC)), -(bob_at(-EYE_DRAG, DM, CYC_M))))
print('  wave bones at t=0  idle %s  move %s  (sums %.4f / %.4f)'
      % ([round(v, 3) for v in W_IDLE0], [round(v, 3) for v in W_MOVE0], sum(W_IDLE0), sum(W_MOVE0)))

# ===========================================================================
# GEOMETRIC CLEARANCE PREDICTOR -- forward kinematics on the keys themselves
# (Bezier segments evaluated exactly), 401 samples per clip.  Reports the lowest
# world y of any drawn vertex per (animation, skin) = clearance above the lane.
# Conservative: it measures the mesh's grown skirt, the inked bottom sits above.
# ===========================================================================
PARENT = {b['name']: b.get('parent') for b in bones}

def _bezier_y(t, t0, v0, t1, v1, cp):
    cx1, cy1, cx2, cy2 = cp
    lo, hi = 0.0, 1.0
    for _ in range(40):
        s = (lo + hi) / 2.0
        x = (1 - s) ** 3 * t0 + 3 * (1 - s) ** 2 * s * cx1 + 3 * (1 - s) * s * s * cx2 + s ** 3 * t1
        if x < t: lo = s
        else: hi = s
    s = (lo + hi) / 2.0
    return (1 - s) ** 3 * v0 + 3 * (1 - s) ** 2 * s * cy1 + 3 * (1 - s) * s * s * cy2 + s ** 3 * v1

def sample(keys, field, default, vidx=0):
    def f(t):
        if not keys: return default
        if t <= keys[0]['time']: return keys[0].get(field, default)
        if t >= keys[-1]['time']: return keys[-1].get(field, default)
        for i in range(len(keys) - 1):
            a, b = keys[i], keys[i + 1]
            if a['time'] <= t <= b['time']:
                if b['time'] == a['time']: return b.get(field, default)
                va, vb = a.get(field, default), b.get(field, default)
                c = a.get('curve')
                if c == 'stepped': return va
                if isinstance(c, list):
                    return _bezier_y(t, a['time'], va, b['time'], vb, c[4 * vidx:4 * vidx + 4])
                u = (t - a['time']) / (b['time'] - a['time'])
                return va + u * (vb - va)
        return keys[-1].get(field, default)
    return f

def bone_world(anim, t):
    tl = anims[anim].get('bones', {})
    out = {}
    for b in bones:
        n = b['name']
        k = tl.get(n, {})
        tx = b.get('x', 0.0) + sample(k.get('translate', []), 'x', 0.0, 0)(t) \
             + sample(k.get('translatex', []), 'value', 0.0)(t)
        tyv = b.get('y', 0.0) + sample(k.get('translate', []), 'y', 0.0, 1)(t) \
              + sample(k.get('translatey', []), 'value', 0.0)(t)
        rot = sample(k.get('rotate', []), 'value', 0.0)(t)
        sx = sample(k.get('scale', []), 'x', 1.0, 0)(t)
        sy = sample(k.get('scale', []), 'y', 1.0, 1)(t) * sample(k.get('scaley', []), 'value', 1.0)(t)
        p = PARENT[n]
        if p is None:
            m = (1.0, 0.0, 0.0, 1.0); px = py = 0.0
        else:
            m, px, py = out[p]
        wx = m[0] * tx + m[1] * tyv + px
        wy = m[2] * tx + m[3] * tyv + py
        r = math.radians(rot)
        c, s = math.cos(r), math.sin(r)
        lm = (c * sx, -s * sy, s * sx, c * sy)
        nm = (m[0] * lm[0] + m[1] * lm[2], m[0] * lm[1] + m[1] * lm[3],
              m[2] * lm[0] + m[3] * lm[2], m[2] * lm[1] + m[3] * lm[3])
        out[n] = (nm, wx, wy)
    return out

def min_y(anim, skin, ts):
    at = [s for s in skins if s['name'] == skin][0]['attachments']
    lo = 1e9; lo_t = 0.0
    for t in ts:
        Wt = bone_world(anim, t)
        for slot in slots:
            n = slot['name']
            if 'attachment' not in slot or n not in at:
                continue
            a = at[n][slot['attachment']]
            if a.get('type') == 'mesh':
                v = a['vertices']; i = 0
                while i < len(v):
                    cnt = int(v[i]); i += 1; y = 0.0
                    for _ in range(cnt):
                        bi = int(v[i]); lx, ly, wt = v[i+1], v[i+2], v[i+3]; i += 4
                        m, px, py = Wt[bones[bi]['name']]
                        y += (m[2] * lx + m[3] * ly + py) * wt
                    if y < lo: lo, lo_t = y, t
            else:
                m, px, py = Wt[SLOTBONE[n]]
                hw, hh = a['width'] / 2.0, a['height'] / 2.0
                for cx2, cy2 in ((-hw, -hh), (hw, -hh), (-hw, hh), (hw, hh)):
                    y = m[2] * (a['x'] + cx2) + m[3] * (a['y'] + cy2) + py
                    if y < lo: lo, lo_t = y, t
    return lo, lo_t

DUR = {'idle': D, 'blink': BLINK_S, 'move': DM, 'move-front': DM, 'move-back': DM,
       'turn': TS, 'power': DP, 'move_in': D_IN, 'move_in-front': D_IN, 'move_in-back': D_IN,
       'move_out': D_OUT, 'move_out-front': D_OUT, 'move_out-back': D_OUT}
RENDER = [tuple(r) for r in F['render_matrix']]
print('')
print('predicted geometric clearance above the ground line (hard rule: > 0)')
worst = 1e9
for anim, skin in RENDER:
    d = DUR[anim]
    ts = [d * i / 400.0 for i in range(401)]
    m, mt = min_y(anim, skin, ts)
    worst = min(worst, m)
    print('  %-16s %-5s  %7.3f rig  = %6.3f board  at t=%.3f  %s'
          % (anim, skin, m, m / 2.0, mt, 'OK' if m > 0 else 'BELOW GROUND'))
print('  worst = %.3f rig px = %.3f board px' % (worst, worst / 2.0))

import json, math, os

# ===========================================================================
# ONE FIGURE VARIABLE, ONE CAST CONFIG.  Violet is this line plus its own
# parts.json -- nothing else in this script is cyan-specific.
# Every number the config defines is READ from it; no such number is a literal
# here.  Schema: output/spine-s41/README-CAST-CONFIG.md
# ===========================================================================
FIGURE = 'violet'

CAST = 'output/spine-s41'
ROOT = CAST + '/' + FIGURE
CFG = json.load(open(CAST + '/cast-config.json'))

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
# THE BODY LAYER IS ONE VARIABLE (S41 fix 6).
# BODY_ATT is the attachment `path`, i.e. images/<BODY_ATT>.png.  The default is
# the original cut.  When the inpainted body (sockets + mouth cavity painted out)
# passes its gate it is copied over images/body.png (original kept as
# images/body-orig.png) and BODY_INPAINTED is flipped to True, which switches the
# side skin back to the S38 "slide the whole face to the leading edge" recipe and
# lets `back` be a clean body + wave + highlight.
# ---------------------------------------------------------------------------
BODY_ATT       = F['body']['attachment_path']
BODY_INPAINTED = F['body']['inpainted']

# ---------------------------------------------------------------------------
# AMPLITUDES AND THE HOVER  (S41 fixes 1 + 2, Tim's law)
#   * the brief's bob of 3 px is BOARD px; cyan is half, so +-1.5 board px
#     = +-3.0 RIG px.  BOB is the rig-px amplitude.
#   * the wave keeps its 2.0 rig px (= 1 board px at the hem); the brief gives
#     the wave no number, so it was not scaled.
#   * the hover is a MEAN, not a floor: "ze zweven 3 px daarboven" with t = 0 at
#     the mean pose, so the `hover` bone's setup y is exactly 6.0 rig px and the
#     bob swings the figure symmetrically about it.  The HARD rule is the other
#     one: "niets onder de grondlijn" -- 0 rows below the ground line at
#     alpha >= 1 on every shipped sheet.  That is what _measure.py gates.
# ---------------------------------------------------------------------------
BOB   = F['bob_amp_rig_px']          # cyan 3.0 rig px = 1.5 board px (half a full ghost)
WAVE  = F['wave_amp_rig_px']         # rig px amplitude at the hem
OVER  = F['mesh']['grow_rig_px']     # mesh triangle growth (gotcha G)
HOVER = F['hover_mean_rig_px']       # rig px = 3 board px, the MEAN hover
# THE IDLE BODY SQUASH IS WIDTH-ONLY.  The `body` bone sits at the ground, so any
# scaleY multiplies the WHOLE 90 rig px of the figure and moves the CROWN by
# 90*k -- with k = 0.02 that was +-1.8 rig px landing IN PHASE with the bob, and
# the measured head-top travel on the shipped idle-front sheet came out
# [4,2,2,1,2,2,4,5,6,6,6,5] = 5 board px p-p against Tim's bob of 3.  The bob was
# never wrong; the squash was stacking on it.  SQUASH_Y = 0 makes the crown carry
# the bob and nothing else; the full +-2 % stays on X, where it costs the crown
# nothing and still reads as a breath (+-0.9 board px on the widest row).
# The other five ghosts inherit these two numbers.
SQUASH_X = F['squash']['x']     # body scaleX amplitude (the breath)
SQUASH_Y = F['squash']['y']     # body scaleY amplitude -- MUST stay 0 while `body` is at the ground

def piv(n):
    p = P['parts'][n]; return (p['pivot'][0] * S, p['pivot'][1] * S)
def wh(n):
    p = P['parts'][n]; return (p['w'] * S, p['h'] * S)
def toprig(n):
    return P['parts'][n]['y'] * S

eyeL, eyeR = piv('eye-L'), piv('eye-R')
puL,  puR  = piv('pupil-L'), piv('pupil-R')
mou,  hil  = piv('mouth'), piv('highlight')
brL,  brR  = piv('brow-L'), piv('brow-R')      # violet HAS brows (z10 / z11)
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
# VIOLET: the lids hang off the EYE bones, not off `face`, because violet's eyes
# DART horizontally and a lid left behind on `face` would slide off its own eye.
B('lid-L', 'eye-L', 0, lidT - FACE_Y, 6)
B('lid-R', 'eye-R', 0, lidT - FACE_Y, 6)
# the brows are their own bones on `face`: they never dart, they LIFT (jerk, power)
B('brow-L', 'face', brL[0], brL[1] - FACE_Y, 6)
B('brow-R', 'face', brR[0], brR[1] - FACE_Y, 6)
B('mouth', 'face', mou[0], mou[1] - FACE_Y, 6)
B('highlight', 'body', hil[0], hil[1], 3)
BIDX = {b['name']: i for i, b in enumerate(bones)}

ORDER = ['body', 'bottom-wave', 'eye-L', 'eye-R', 'pupil-L', 'pupil-R',
         'mouth', 'highlight', 'eyelid-L', 'eyelid-R', 'brow-L', 'brow-R']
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
# INDEPENDENT quads whose interior edges are grown OVER rig px in BOTH position
# and uv, so neighbours overlap with matching texture and no seam can open.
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
    """Independent triangle, grown OVER rig px about its centroid in BOTH position
    and uv, so it overlaps every neighbour with matching texture."""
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

FACE_PARTS = ['eye-L', 'eye-R', 'pupil-L', 'pupil-R', 'mouth', 'eyelid-L', 'eyelid-R',
               'brow-L', 'brow-R']
SIDE_DROP_BROW = ('brow-L',) if F.get('side_drop_far_brow', True) else ()
# With the ORIGINAL cut the S40R tile bakes the eye SOCKETS and the mouth CAVITY
# into the body layer, so the face cannot be slid sideways for the side skin - it
# would expose a second pair of sockets.  side is therefore built by DROPPING the
# far eye set (the bare socket reads as the far side of the head) and driving the
# near pupil to the leading edge.  With BODY_INPAINTED the S38 recipe returns:
# the WHOLE face slides toward the leading edge and nothing is dropped.
SIDE_DROP       = tuple(F['skin_side']['drop_far_eye_when_not_inpainted'])
SIDE_PUPIL_LEAD = F['skin_side']['pupil_lead_rig_px']
SIDE_HILITE     = F['skin_side']['highlight_lead_rig_px']
# Only used when BODY_INPAINTED.  MEASURED ceiling, not a guess: the tightest face
# part is eyelid-R, whose right edge sits 5.93 rig px inside the body's alpha edge,
# and the body's dark outline eats ~1.5 of that.  3.5 keeps >= 2.4 rig px of body
# (and the whole outline) outside the eye, so the silhouette never breaks.
SIDE_FACE_SLIDE = F['skin_side']['face_slide_rig_px']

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
            # whole face slides to the leading edge; BOTH pupils lead further, so the
            # ghost looks where it is going instead of straight at the camera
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

# ---- animations -----------------------------------------------------------
anims = {}
def keyset(anim, target, kind, timeline, keys):
    a = anims[anim].setdefault('bones' if kind == 'bone' else 'slots', {})
    a.setdefault(target, {})[timeline] = keys

def times(dur, n):
    return [round(k * dur / n, 6) for k in range(n + 1)]

def ty(dur, n, amp, cycles, phase_deg=0.0):
    ph = math.radians(phase_deg)
    return [{'time': t, 'value': round(amp * math.sin(2 * math.pi * cycles * t / dur + ph), 4)}
            for t in times(dur, n)]

# idle -- 1.000 s
anims['idle'] = {}
D, N = F['idle_loop_s'], F['keys_per_loop']

DART = F['dart']
JERK = F['jerk']

def stepped(keys):
    """mark every key but the last as a hold, so a dart SNAPS instead of easing."""
    for k in keys[:-1]:
        k['curve'] = 'stepped'
    return keys

def dart_keys(dur):
    """centre -> alternating sides at the scheduled beats -> centre at the loop end.
    t=0 is the centre, which is the mean pose the whole contract is measured from."""
    amp = DART['amp_rig_px']
    ts = [round(f * dur / F['idle_loop_s'], 6) for f in DART['idle_times_s']]
    ks = [{'time': 0, 'value': 0.0}]
    for i, t in enumerate(ts):
        ks.append({'time': t, 'value': amp if i % 2 == 0 else -amp})
    ks.append({'time': round(dur, 6), 'value': 0.0})
    return stepped(ks) if DART['stepped'] else ks

# the jerk is an UPWARD hop added ON TOP of the bob, on the bob's own key grid.
# idx -> offset, twice per loop (every 0.5 s), 2 rendered frames each.
def jerk_offsets(dur, n):
    off = {}
    for t0 in JERK['idle_times_s']:
        k0 = int(round(t0 / dur * n))
        off[k0] = JERK['hover_hop_rig_px']
        off[k0 + 1] = JERK['hover_hop_rig_px']
        off[k0 + 2] = JERK['hover_hop_rig_px'] / 2.0
    return off

def brow_offsets(dur, n):
    off = {}
    for t0 in JERK['idle_times_s']:
        k0 = int(round(t0 / dur * n))
        for k in (k0, k0 + 1, k0 + 2):
            off[k] = JERK['brow_lift_rig_px']
    return off

_bob = ty(D, N, BOB, F['bob_cycles_per_idle'])
_jerk = jerk_offsets(D, N)
for i, k in enumerate(_bob):
    if i in _jerk:
        k['value'] = round(k['value'] + _jerk[i], 4)
keyset('idle', 'hover', 'bone', 'translatey', _bob)

# the darts ride the EYE bones (they carry pupil AND lid) -- see cast-config
for b in ('eye-L', 'eye-R'):
    keyset('idle', b, 'bone', 'translatex', dart_keys(D))

_brow = brow_offsets(D, N)
for b in ('brow-L', 'brow-R'):
    keyset('idle', b, 'bone', 'translatey',
           [{'time': t, 'value': float(_brow.get(i, 0.0))} for i, t in enumerate(times(D, N))])
for i, ph in enumerate(F['wave_phases_deg'], 1):
    keyset('idle', 'wave-%d' % i, 'bone', 'translatey', ty(D, N, WAVE, F['wave_cycles']['idle'], ph))
keyset('idle', 'body', 'bone', 'scale',
       [{'time': t, 'x': round(1 - SQUASH_X * math.sin(2 * math.pi * t), 4),
                    'y': round(1 + SQUASH_Y * math.sin(2 * math.pi * t), 4)} for t in times(D, N)])
for lid in ('eyelid-L', 'eyelid-R'):
    keyset('idle', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
LID_IDLE_BASE, LID_IDLE_AMP = band(F['lids']['idle'])
for b in ('lid-L', 'lid-R'):
    keyset('idle', b, 'bone', 'scaley',
           [{'time': t, 'value': round(LID_IDLE_BASE + LID_IDLE_AMP * math.sin(2 * math.pi * t), 4)}
            for t in times(D, N)])
keyset('idle', 'mouth', 'bone', 'scale',
       [{'time': t, 'x': round(1 + F['mouth_sigh']['x'] * math.sin(2 * math.pi * t), 4),
                    'y': round(1 + F['mouth_sigh']['y'] * math.sin(2 * math.pi * t), 4)} for t in times(D, N)])

# blink -- 0.120 s, track 1, THREE DISTINCT CELLS at 25 fps (t = 0, 0.04, 0.08)
# The lid comes down from wherever idle's droop left it (base 0.50) and goes back.
# A real blink closes fast and opens slower, so the opening cell is still further
# closed than the closing cell -- which is also what makes the three cells differ.
anims['blink'] = {}
BLINK_S = F['lids']['blink_ms'] / 1000.0
BLINK_T = times(BLINK_S, 3)                          # the 3 cells land on the first three
BLINK_LID = [{'time': BLINK_T[i], 'value': v}        # closing / closed / opening
             for i, v in enumerate(F['lids']['blink'])]
BLINK_LID.append({'time': BLINK_T[3], 'value': F['lids']['blink_return']})   # back onto the droop
for lid, b in (('eyelid-L', 'lid-L'), ('eyelid-R', 'lid-R')):
    keyset('blink', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}, {'time': BLINK_S, 'name': None}])
    keyset('blink', b, 'bone', 'scaley', [dict(k) for k in BLINK_LID])

# move -- 0.800 s loop == 2 tiles of engine travel
# `move` carries the -6 deg lean and is rendered with the SIDE skin.
# `move-front` / `move-back` are the same clip with NO lean (Tim, S41 fix 5):
# front/back travel is into/out of the screen and a Z rotation cannot express it.
D, N = F['move_loop_s'], F['keys_per_loop']
LEAN, LEAN_COMP = F['lean']['side'], F['lean']['comp_ty']
# Spine +rot = CCW; the side skin faces +x, so lean is negative.
# LEAN_COMP lifts the leading hem corner back onto the hover line.
LID_MOVE_BASE, LID_MOVE_AMP = band(F['lids']['move'])

def build_move(name, lean):
    anims[name] = {}
    keyset(name, 'hover', 'bone', 'translatey',
           ty(D, N, BOB, F.get('bob_cycles_per_move', 2 * F['bob_cycles_per_idle'])))
    for b in ('eye-L', 'eye-R'):
        keyset(name, b, 'bone', 'translatex', dart_keys(D))
    for i, ph in enumerate(F['wave_phases_deg'], 1):
        keyset(name, 'wave-%d' % i, 'bone', 'translatey', ty(D, N, WAVE, F['wave_cycles']['move'], ph))
    keyset(name, 'lean', 'bone', 'rotate',
           [{'time': 0, 'value': LEAN if lean else 0.0}, {'time': D, 'value': LEAN if lean else 0.0}])
    keyset(name, 'lean', 'bone', 'translatey',
           [{'time': 0, 'value': LEAN_COMP if lean else 0.0}, {'time': D, 'value': LEAN_COMP if lean else 0.0}])
    for lid in ('eyelid-L', 'eyelid-R'):
        keyset(name, lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
    for b in ('lid-L', 'lid-R'):
        keyset(name, b, 'bone', 'scaley',
               [{'time': t, 'value': round(LID_MOVE_BASE + LID_MOVE_AMP * math.sin(2 * math.pi * 2 * t / D), 4)}
                for t in times(D, N)])

build_move('move', True)
build_move('move-front', False)
build_move('move-back', False)

# turn -- 0.120 s
anims['turn'] = {}
TS, TSQ = F['turn']['s'], F['turn']['squash']
keyset('turn', 'body', 'bone', 'scale',
       [{'time': 0, 'x': 1, 'y': 1},
        {'time': round(TS / 2.0, 6), 'x': TSQ[0], 'y': TSQ[1]},
        {'time': TS, 'x': 1, 'y': 1}])

# power -- 0.400 s loop.  EYES OPEN: the eyelid attachments are hidden outright
# (Tim, S41 fix 3) -- no droop, no lids, no lid bone keys at all.
anims['power'] = {}
PW = F['power']
D, N = PW['loop_s'], F['keys_per_loop']
keyset('power', 'hover', 'bone', 'translate',
       [{'time': t, 'x': round(PW['tremble_x_rig_px'] * math.sin(2 * math.pi * PW['hz'] * t), 4),
                    'y': round(PW['tremble_y_rig_px'] * math.sin(2 * math.pi * PW['hz'] * t
                                                                 + PW['tremble_y_phase_rad']), 4)}
        for t in times(D, N)])
for i, ph in enumerate(F['wave_phases_deg'], 1):
    keyset('power', 'wave-%d' % i, 'bone', 'translatey',
           ty(D, N, F['wave_amp_power_rig_px'], F['wave_cycles']['power'], ph))
for b in ('pupil-L', 'pupil-R'):
    keyset('power', b, 'bone', 'scale',
           [{'time': 0, 'x': PW['pupil'], 'y': PW['pupil']},
            {'time': D, 'x': PW['pupil'], 'y': PW['pupil']}])
keyset('power', 'mouth', 'bone', 'scale',
       [{'time': 0, 'x': PW['mouth'][0], 'y': PW['mouth'][1]},
        {'time': D, 'x': PW['mouth'][0], 'y': PW['mouth'][1]}])
for lid in ('eyelid-L', 'eyelid-R'):
    keyset('power', lid, 'slot', 'attachment', [{'time': 0, 'name': None}])
for b in ('brow-L', 'brow-R'):
    keyset('power', b, 'bone', 'translatey',
           [{'time': 0, 'value': F['power_brow_lift_rig_px']},
            {'time': D, 'value': F['power_brow_lift_rig_px']}])

doc = {'skeleton': {'hash': '', 'spine': '4.2.43', 'x': 0, 'y': 0, 'width': 0, 'height': 0,
                    'images': './images/', 'audio': './audio/', 'fps': 30},
       'bones': bones, 'slots': slots, 'skins': skins, 'animations': anims}
json.dump(doc, open(ROOT + '/%s.json' % FIGURE, 'w'), indent=1)
print('bones', len(bones), 'slots', len(slots), 'mesh verts', len(uvs) // 2, 'tris', len(tris) // 3)
print('%s: HOVER %.2f rig = %.1f board MEAN | bob +-%.1f | wave +-%.1f | squash x %.2f y %.2f'
      % (FIGURE, HOVER, HOVER / 2, BOB, WAVE, SQUASH_X, SQUASH_Y))

# ===========================================================================
# GEOMETRIC CLEARANCE PREDICTOR -- forward kinematics on the keys themselves, so
# LEAN_COMP is chosen analytically instead of by re-rendering.  It reports the
# lowest world y of any drawn vertex per (animation, skin) over 401 samples, i.e.
# the clearance above the ground line.  The HARD rule is that it stays > 0: the
# figure never draws below the lane.  It is a conservative bound -- it measures
# the mesh's transparent skirt, so the INKED bottom sits above it.
# ===========================================================================
BONE = {b['name']: b for b in bones}
PARENT = {b['name']: b.get('parent') for b in bones}

def sample(keys, field, default):
    def f(t):
        if not keys: return default
        if t <= keys[0]['time']: return keys[0].get(field, default)
        if t >= keys[-1]['time']: return keys[-1].get(field, default)
        for i in range(len(keys) - 1):
            a, b = keys[i], keys[i + 1]
            if a['time'] <= t <= b['time']:
                if b['time'] == a['time']: return b.get(field, default)
                u = (t - a['time']) / (b['time'] - a['time'])
                return a.get(field, default) + u * (b.get(field, default) - a.get(field, default))
        return keys[-1].get(field, default)
    return f

def bone_world(anim, t):
    tl = anims[anim].get('bones', {})
    out = {}
    for b in bones:
        n = b['name']
        k = tl.get(n, {})
        tx = b.get('x', 0.0) + sample(k.get('translate', []), 'x', 0.0)(t) + 0.0
        tyv = b.get('y', 0.0) + sample(k.get('translate', []), 'y', 0.0)(t) \
              + sample(k.get('translatey', []), 'value', 0.0)(t)
        rot = sample(k.get('rotate', []), 'value', 0.0)(t)
        sx = sample(k.get('scale', []), 'x', 1.0)(t)
        sy = sample(k.get('scale', []), 'y', 1.0)(t) * sample(k.get('scaley', []), 'value', 1.0)(t)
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
    at = dict((s['name'], s) for s in skins if s['name'] == skin)[skin]['attachments'] \
         if False else [s for s in skins if s['name'] == skin][0]['attachments']
    lo = 1e9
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
                    lo = min(lo, y)
            else:
                m, px, py = Wt[SLOTBONE[n]]
                hw, hh = a['width'] / 2.0, a['height'] / 2.0
                for cx2, cy2 in ((-hw, -hh), (hw, -hh), (-hw, hh), (hw, hh)):
                    lo = min(lo, m[2] * (a['x'] + cx2) + m[3] * (a['y'] + cy2) + py)
    return lo

# durations and the render matrix come from the config too -- nothing here is a literal
DUR = {'idle': F['idle_loop_s'], 'blink': BLINK_S, 'move': F['move_loop_s'],
       'move-front': F['move_loop_s'], 'move-back': F['move_loop_s'],
       'turn': F['turn']['s'], 'power': F['power']['loop_s']}
RENDER = [tuple(r) for r in F['render_matrix']]
print('')
print('predicted geometric clearance above the ground line (hard rule: > 0)')
worst = 1e9
for anim, skin in RENDER:
    d = DUR[anim]
    ts = [d * i / 400.0 for i in range(401)]
    m = min_y(anim, skin, ts)
    worst = min(worst, m)
    print('  %-16s %-5s  %7.3f rig  = %6.3f board  %s'
          % (anim, skin, m, m / 2.0, 'OK' if m > 0 else 'BELOW GROUND'))
print('  worst = %.3f rig px = %.3f board px' % (worst, worst / 2.0))

import json, math, os

ROOT = 'output/spine-s41/cyan'
P = json.load(open(ROOT + '/parts.json'))
S = P['scale_tile_to_rig']            # tile px -> rig px  (0.104046)
HOVER = 6.0                           # rig px = 3 board px

def piv(n):
    p = P['parts'][n]; return (p['pivot'][0] * S, p['pivot'][1] * S)
def wh(n):
    p = P['parts'][n]; return (p['w'] * S, p['h'] * S)
def toprig(n):
    return P['parts'][n]['y'] * S

eyeL, eyeR = piv('eye-L'), piv('eye-R')
puL,  puR  = piv('pupil-L'), piv('pupil-R')
mou,  hil  = piv('mouth'), piv('highlight')
lidT       = toprig('eyelid-L')
waveTop    = toprig('bottom-wave')
FACE_Y     = eyeL[1]
LEAN_Y     = 45.0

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
CX = [-24.66, 0.05, 24.70]
for i, cx in enumerate(CX, 1):
    B('wave-%d' % i, 'wave-root', cx, -waveTop, 6)
B('face', 'body', 0, FACE_Y, 10)
B('eye-L', 'face', eyeL[0], 0, 8)
B('eye-R', 'face', eyeR[0], 0, 8)
B('pupil-L', 'eye-L', puL[0] - eyeL[0], puL[1] - eyeL[1], 4)
B('pupil-R', 'eye-R', puR[0] - eyeR[0], puR[1] - eyeR[1], 4)
B('lid-L', 'face', eyeL[0], lidT - FACE_Y, 6)
B('lid-R', 'face', eyeR[0], lidT - FACE_Y, 6)
B('mouth', 'face', mou[0], mou[1] - FACE_Y, 6)
B('highlight', 'body', hil[0], hil[1], 3)
BIDX = {b['name']: i for i, b in enumerate(bones)}

ORDER = ['body', 'bottom-wave', 'eye-L', 'eye-R', 'pupil-L', 'pupil-R',
         'mouth', 'highlight', 'eyelid-L', 'eyelid-R']
SLOTBONE = {'body': 'body', 'bottom-wave': 'wave-root', 'eye-L': 'eye-L', 'eye-R': 'eye-R',
            'pupil-L': 'pupil-L', 'pupil-R': 'pupil-R', 'mouth': 'mouth',
            'highlight': 'highlight', 'eyelid-L': 'lid-L', 'eyelid-R': 'lid-R'}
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
COLS, ROWS = 12, 6
# The MCP rasteriser clips PER TRIANGLE, so triangles that share an edge leave a
# 1-device-px anti-aliased hole along it.  Cells are therefore authored as
# INDEPENDENT quads whose interior edges are grown 0.2 rig px in BOTH position and
# uv, so neighbours overlap with matching texture and no seam can open.
OVER = 0.25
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
def region(name, bone, extra_x=0.0, scale=1.0):
    px, py = piv(name); w, h = wh(name); bx, by = W[bone]
    a = {'path': name,
         'x': round(px - bx + extra_x, 3), 'y': round(py + HOVER - by, 3),
         'width': round(w, 3), 'height': round(h, 3)}
    if scale != 1.0:
        a['scaleX'] = scale; a['scaleY'] = scale
    return a

FACE_PARTS = ['eye-L', 'eye-R', 'pupil-L', 'pupil-R', 'mouth', 'eyelid-L', 'eyelid-R']
# The S40R tile bakes the eye SOCKETS and the mouth CAVITY into the body layer, so the
# face cannot be slid sideways for the side skin - it would expose a second pair of
# sockets.  side is therefore built by DROPPING the far eye set (the bare socket reads
# as the far side of the head) and driving the near pupil to the leading edge.
SIDE_DROP = ('eye-L', 'pupil-L', 'eyelid-L')
SIDE_PUPIL_LEAD = 2.5
SIDE_HILITE = 6.0

def build_skin(view):
    at = {'body': {'body': region('body', 'body')},
          'bottom-wave': {'bottom-wave': MESH}}
    if view == 'back':
        at['highlight'] = {'highlight': region('highlight', 'highlight')}
        return at
    for n in FACE_PARTS:
        if view == 'side' and n in SIDE_DROP:
            continue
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
D, N = 1.0, 24
keyset('idle', 'hover', 'bone', 'translatey', ty(D, N, 1.5, 1))
for i, ph in enumerate([120.0, 0.0, -120.0], 1):
    keyset('idle', 'wave-%d' % i, 'bone', 'translatey', ty(D, N, 2.0, 1, ph))
keyset('idle', 'body', 'bone', 'scale',
       [{'time': t, 'x': round(1 - 0.02 * math.sin(2 * math.pi * t), 4),
                    'y': round(1 + 0.02 * math.sin(2 * math.pi * t), 4)} for t in times(D, N)])
for lid in ('eyelid-L', 'eyelid-R'):
    keyset('idle', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
for b in ('lid-L', 'lid-R'):
    keyset('idle', b, 'bone', 'scaley',
           [{'time': t, 'value': round(0.50 + 0.10 * math.sin(2 * math.pi * t), 4)} for t in times(D, N)])
keyset('idle', 'mouth', 'bone', 'scale',
       [{'time': t, 'x': round(1 + 0.06 * math.sin(2 * math.pi * t), 4),
                    'y': round(1 + 0.18 * math.sin(2 * math.pi * t), 4)} for t in times(D, N)])

# blink -- 0.120 s, track 1
anims['blink'] = {}
for lid, b in (('eyelid-L', 'lid-L'), ('eyelid-R', 'lid-R')):
    keyset('blink', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}, {'time': 0.12, 'name': None}])
    keyset('blink', b, 'bone', 'scaley', [{'time': 0, 'value': 1.0}, {'time': 0.12, 'value': 1.0}])

# move -- 0.800 s loop == 2 tiles of engine travel
anims['move'] = {}
D, N = 0.8, 24
LEAN, LEAN_COMP = -6.0, 2.0   # Spine +rot = CCW; the side skin faces +x, so lean is negative
keyset('move', 'hover', 'bone', 'translatey', ty(D, N, 1.5, 2))
for i, ph in enumerate([120.0, 0.0, -120.0], 1):
    keyset('move', 'wave-%d' % i, 'bone', 'translatey', ty(D, N, 2.0, 3, ph))
keyset('move', 'lean', 'bone', 'rotate', [{'time': 0, 'value': LEAN}, {'time': D, 'value': LEAN}])
keyset('move', 'lean', 'bone', 'translatey', [{'time': 0, 'value': LEAN_COMP}, {'time': D, 'value': LEAN_COMP}])
for lid in ('eyelid-L', 'eyelid-R'):
    keyset('move', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
for b in ('lid-L', 'lid-R'):
    keyset('move', b, 'bone', 'scaley',
           [{'time': t, 'value': round(0.50 + 0.05 * math.sin(2 * math.pi * 2 * t / D), 4)} for t in times(D, N)])

# turn -- 0.120 s
anims['turn'] = {}
keyset('turn', 'body', 'bone', 'scale',
       [{'time': 0, 'x': 1, 'y': 1}, {'time': 0.06, 'x': 0.92, 'y': 1.06}, {'time': 0.12, 'x': 1, 'y': 1}])

# power -- 0.400 s loop
anims['power'] = {}
D, N = 0.4, 24
keyset('power', 'hover', 'bone', 'translate',
       [{'time': t, 'x': round(1.5 * math.sin(2 * math.pi * 10 * t), 4),
                    'y': round(0.8 * math.sin(2 * math.pi * 10 * t + 1.9), 4)} for t in times(D, N)])
for i, ph in enumerate([120.0, 0.0, -120.0], 1):
    keyset('power', 'wave-%d' % i, 'bone', 'translatey', ty(D, N, 1.5, 1, ph))
for b in ('pupil-L', 'pupil-R'):
    keyset('power', b, 'bone', 'scale', [{'time': 0, 'x': 0.6, 'y': 0.6}, {'time': D, 'x': 0.6, 'y': 0.6}])
keyset('power', 'mouth', 'bone', 'scale', [{'time': 0, 'x': 1.35, 'y': 1.45}, {'time': D, 'x': 1.35, 'y': 1.45}])
for lid in ('eyelid-L', 'eyelid-R'):
    keyset('power', lid, 'slot', 'attachment', [{'time': 0, 'name': lid}])
for b in ('lid-L', 'lid-R'):
    keyset('power', b, 'bone', 'scaley', [{'time': 0, 'value': 0.15}, {'time': D, 'value': 0.15}])

doc = {'skeleton': {'hash': '', 'spine': '4.2.43', 'x': 0, 'y': 0, 'width': 0, 'height': 0,
                    'images': './images/', 'audio': './audio/', 'fps': 30},
       'bones': bones, 'slots': slots, 'skins': skins, 'animations': anims}
json.dump(doc, open(ROOT + '/cyan.json', 'w'), indent=1)
print('bones', len(bones), 'slots', len(slots), 'mesh verts', len(uvs) // 2, 'tris', len(tris) // 3)
print('world', {k: (round(v[0], 2), round(v[1], 2)) for k, v in W.items()})

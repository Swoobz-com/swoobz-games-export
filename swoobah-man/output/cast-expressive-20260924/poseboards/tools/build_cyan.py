"""Build the CYAN key-pose rig: a COPY of the S46 20-bone rig (output/spine-s46/cyan/cyan.json, md5 57e08ebb...)
with one animation per (action, pose, view), keyed at t=0. Part A3/A4 of KEY-POSES-THIEF-CYAN.md.

Units: rig = 2 x board px. Spec tokens are board px -> x2 here. Translate keys are OFFSETS from setup (Spine 4.x).
'base' = the S46 idle (the spec: 'S46 motion bands unchanged') sampled at that pose's frame (its baked keys are stepped,
so the sample is the last key <= t), including the per-skin body / bottom-wave deform. The spec's overrides are written
on top. Side skin natively faces screen-right: Spine r = -rf, tx = +tf.
"""
import json, copy
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
SRC = ROOT.parents[1] / 'spine-s46' / 'cyan' / 'cyan.json'     # read-only; never written
OUT = ROOT / 'cyan'
import hashlib
assert hashlib.md5(SRC.read_bytes()).hexdigest() == '57e08ebb21b6fb83c622c5e2b8c37ee1', 'S46 cyan.json changed'
D = json.loads(SRC.read_text())
IDLE = D['animations']['idle']
BONE = {b['name']: b for b in D['bones']}
PUP_REST = {'L': (BONE['pupil-L']['x'], BONE['pupil-L']['y']), 'R': (BONE['pupil-R']['x'], BONE['pupil-R']['y'])}
FPS = 30.0
CHANGES = []


def at(tl, t):
    v = tl[0]
    for k in tl:
        if k['time'] <= t + 1e-9:
            v = k
    return v


def base_sample(frame, skin):
    t = frame / FPS
    b = {}
    for bn, tls in IDLE['bones'].items():
        for kind, tl in tls.items():
            k = at(tl, t)
            b[(bn, kind)] = {kk: vv for kk, vv in k.items() if kk in ('x', 'y', 'value')}
    deform = {}
    for sl, atts in IDLE['attachments'].get(skin, {}).items():
        for an, tl in atts.items():
            k = at(tl['deform'], t)
            deform[(sl, an)] = {kk: vv for kk, vv in k.items() if kk in ('vertices', 'offset')}
    return b, deform


C_PUP = {'F': ('abs', (0.9, 1.6), (-0.9, 1.6)), 'S': ('delta', (0.0, 1.2))}
FLOAT_PUP = {'F': ('abs', (0.9, -1.6), (-0.9, -1.6)), 'S': ('delta', (0.0, 0.0))}


def pose(views='FSB', base=None, **kw):
    """kw values: scalar/tuple for all views, or dict {'F':..,'S':..,'B':..}. Side values in the spec's forward frame."""
    out = {}
    for v in views:
        d = {'base': base}
        for k, val in kw.items():
            if isinstance(val, dict):
                if v in val:
                    d[k] = val[v]
            else:
                d[k] = val
        out[v] = d
    return out


def to_anim(p, view, skin):
    """p: pose dict for one view -> Spine animation dict (keys at t=0)."""
    side = view == 'S'
    bones = {}
    deform = {}
    base = p.get('base')
    bv = {}
    if base is not None:
        bv, deform = base_sample(base, skin)

    def bget(bn, kind, key, dflt=0.0):
        return bv.get((bn, kind), {}).get(key, dflt)

    def fx(x):  # forward-frame x -> Spine x in side (native faces right: +)
        return x

    # hover
    hx, hy = p.get('hover', (None, None))
    hx = bget('hover', 'translate', 'x') if hx is None else 2 * fx(hx)
    hy = bget('hover', 'translate', 'y') if hy is None else 2 * hy
    bones['hover'] = {'translate': [{'time': 0, 'x': hx, 'y': hy}]}
    # lean
    r = p.get('lean', 0.0)
    bones['lean'] = {'rotate': [{'time': 0, 'value': (-r if side else r)}]}
    # body scale
    sx, sy = p.get('body', (1.0, 1.0))
    bones['body'] = {'scale': [{'time': 0, 'x': sx, 'y': sy}]}
    # wave-root
    wx = p.get('wave_t', None)
    wx = bget('wave-root', 'translatex', 'value') if wx is None else 2 * wx
    ws = p.get('wave_s', (1.0, 1.0))
    bones['wave-root'] = {'translate': [{'time': 0, 'x': wx, 'y': 0}], 'scale': [{'time': 0, 'x': ws[0], 'y': ws[1]}]}
    # face
    if view in 'FS':
        fxv, fyv = p.get('face', (None, 1.0))
        if isinstance(fxv, tuple):          # ('base+', dx)
            fxv = bget('face', 'translatex', 'value') + 2 * fxv[1]
        elif fxv is None:
            fxv = bget('face', 'translatex', 'value')
        else:
            fxv = 2 * fxv
        fsx = p.get('face_sx', None)
        fsx = bget('face', 'scalex', 'value', 1.0) if fsx is None else fsx
        bones['face'] = {'translate': [{'time': 0, 'x': fxv, 'y': 2 * fyv}], 'scale': [{'time': 0, 'x': fsx, 'y': 1.0}]}
        # pupils
        pp = p.get('pupils', 'C')
        if pp == 'C':
            pp = C_PUP[view]
        elif pp == 'float':
            pp = FLOAT_PUP[view]
        for side_lr, idx in (('L', 1), ('R', 2)):
            rx, ry = PUP_REST[side_lr]
            if pp[0] == 'abs':
                px, py = pp[idx]
                ox, oy = 2 * px - rx, 2 * py - ry
            else:
                ox, oy = 2 * pp[1][0], 2 * pp[1][1]
            bones[f'pupil-{side_lr}'] = {'translate': [{'time': 0, 'x': round(ox, 4), 'y': round(oy, 4)}]}
        lid = p.get('lid', 0.14)
        eye = p.get('eye', 1.0)
        for s_ in 'LR':
            bones[f'lid-{s_}'] = {'scale': [{'time': 0, 'x': 1.0, 'y': lid}]}
            bones[f'eye-{s_}'] = {'scale': [{'time': 0, 'x': eye, 'y': eye}]}
        ms = p.get('mouth', None)
        if ms is None:
            ms = (bget('mouth', 'scale', 'x', 1.0), bget('mouth', 'scale', 'y', 1.0))
        bones['mouth'] = {'scale': [{'time': 0, 'x': ms[0], 'y': ms[1]}]}
    # highlight (offset from base)
    hl = p.get('hl', 0.0)
    hlx = bget('highlight', 'translatex', 'value') + 2 * hl
    bones['highlight'] = {'translate': [{'time': 0, 'x': hlx, 'y': 0}]}
    # hem chain
    h6 = p.get('hem6', None)
    for k in range(1, 7):
        bn = f'hem-{k}'
        if h6 is None:
            x = bget(bn, 'translate', 'x'); y = bget(bn, 'translate', 'y')
        else:
            x, y = 2 * (k / 6) * h6[0], 2 * (k / 6) * h6[1]
        bones[bn] = {'translate': [{'time': 0, 'x': round(x, 5), 'y': round(y, 5)}]}
    anim = {'bones': bones,
            'slots': {'eyelid-L': {'attachment': [{'time': 0, 'name': 'eyelid-L'}]},
                      'eyelid-R': {'attachment': [{'time': 0, 'name': 'eyelid-R'}]}}}
    if deform:
        att = {}
        for (sl, an), k in deform.items():
            e = {'time': 0}
            e.update(k)
            att.setdefault(sl, {})[an] = {'deform': [e]}
        anim['attachments'] = {skin: att}
    return anim


def build():
    L = []  # (action, pose, frame, label, pose-dict)
    def add(action, name, frame, label, p, note=''):
        L.append((action, name, frame, label, p, note))
    # A4.1 idle base
    for nm, f in (('C1', 0), ('C2', 13), ('C3', 26), ('C4', 38)):
        add('idle', nm, f, f'{nm} f{f}', pose(base=f, face=(None, 1.0), pupils='C', lid=0.14, mouth=(1.0, 1.0)))
    # A4.2 scan
    add('scan', 'SC1', 3, 'SC1 f3 anticip.', pose(base=3, face=(None, 0.6), lid=0.12,
        pupils={'F': ('abs', (0.9, 0.4), (-0.9, 0.4)), 'S': ('delta', (0.0, 0.0))}))
    add('scan', 'SC2a', 5, 'SC2a f5 look L', pose(base=5, lid=0.10,
        pupils={'F': ('abs', (-2.4, 0.4), (-2.6, 0.4)), 'S': ('delta', (0.0, -2.0))},
        face={'F': (('base+', -0.8), 1.0), 'S': (0.0, 0.2)}, lean={'F': 4.0, 'S': 3.0, 'B': 4.0},
        hl={'F': -0.3, 'S': 0.0, 'B': -1.0}))
    add('scan', 'SC2b', 22, 'SC2b f22 look R', pose(base=22, lid=0.10,
        pupils={'F': ('abs', (2.6, 0.4), (2.4, 0.4)), 'S': ('delta', (0.0, 1.25))},
        face={'F': (('base+', 0.8), 1.0), 'S': (0.0, 1.8)}, lean={'F': -4.0, 'S': -3.0, 'B': -4.0},
        hl={'F': 0.3, 'S': 0.0, 'B': 1.0}))
    add('scan', 'SC3', 40, 'SC3 f40 recover', pose(base=40, face=(None, 1.0), pupils='C', lid=0.14,
        lean={'F': 1.0, 'S': -0.8, 'B': 1.0}))
    # A4.3 perk
    add('perk', 'P1', 9, 'P1 f9 crouch', pose(base=9, body=(1.03, 0.97), hover=(None, -0.3), face=(None, 0.6), lid=0.14,
        pupils='C', hem6=(0.0, 0.4), mouth=(1.0, 1.0)))
    # Part F item 9 fallback (face +2.5, hover +0.5) was probed for side P2: eye-outside-dome 22 -> 19 px at 4x only, because
    # the crossing is at the FORWARD edge (x +13..+15), not the top. Not kept; spec values stand, crossing reported.
    add('perk', 'P2', 12, 'P2 f12 perk', pose(base=12, body=(0.97, 1.04), hover=(None, 0.8), face=(None, 3.0), lid=0.0, eye=1.06,
        pupils={'F': ('abs', (0.9, 1.65), (-0.9, 1.65)), 'S': ('delta', (0.0, 1.25))}, hem6=(0.0, -1.5), mouth=(1.1, 1.2)))
    add('perk', 'P3', 24, 'P3 f24 settle', pose(base=24, body=(1.0, 1.0), hover=(None, 0.0), face=(None, 1.2), lid=0.12,
        pupils='C', hem6=(0.0, 0.5), mouth=(1.0, 1.0)))
    # A4.4 float (absolute)
    def fl(hov, body, fy, h6y, extra=None):
        return pose(hover=(0.0, hov), body=body, lid=0.10, pupils='float',
                    face={'F': (0.0, fy), 'S': (0.8, fy)}, lean={'S': 4.0},
                    hem6={'F': (0.0, h6y), 'S': (-1.0, h6y), 'B': (0.0, h6y - 0.5)})
    FLOAT = {'F0': fl(1.25, (1, 1), 1.0, 0.0), 'F1': fl(-0.75, (1.05, 0.95), 1.8, 0.6),
             'F2': fl(0.25, (0.952, 1.05), 0.5, 0.8), 'F3': fl(1.75, (1, 1), 0.6, -0.6)}
    add('float', 'F0', 0, 'F0 f0 top', FLOAT['F0'])
    add('float', 'F1', 4, 'F1 f4 low', FLOAT['F1'])
    add('float', 'F2', 6, 'F2 f6 stretch', FLOAT['F2'])
    add('float', 'F3', 8, 'F3 f8 peak', FLOAT['F3'])
    # A4.5 start
    add('start', 'T1', 0, 'T1 f0 launch', pose(body={'F': (0.926, 1.08), 'S': (1.08, 0.926), 'B': (0.926, 1.08)}, lean={'S': 6.0},
        face={'F': (0.0, 0.0), 'S': (1.0, 1.0)}, pupils='float', lid=0.05, hem6=(0.0, 0.0)))
    add('start', 'T2', 2, 'T2 f2 hem whip', pose(body={'F': (0.95, 1.05), 'S': (1.05, 0.95), 'B': (0.95, 1.05)}, lean={'S': 5.0},
        face={'F': (0.0, -0.5), 'S': (1.0, 1.0)}, pupils='float', lid=0.05, hem6={'F': (0.0, 2.0), 'S': (-2.5, 0.0), 'B': (0.0, -2.0)}))
    add('start', 'T3', 4, 'T3 f4 = F0', FLOAT['F0'], note='hand-off = float F0')
    # A4.6 stop
    add('stop', 'B1', 0, 'B1 f0 brake', pose(body=(1.06, 0.94), lean={'S': -5.0}, face={'F': (0.0, 0.0), 'S': (1.0, 1.0)},
        pupils='float', lid=0.10, hem6={'F': (0.0, -1.0), 'S': (1.5, 0.0), 'B': (0.0, 1.5)}))
    add('stop', 'B2', 2, 'B2 f2 overshoot', pose(body=(1.03, 0.97), lean={'S': -3.0}, face={'F': (0.0, -1.0), 'S': (1.0, 1.0)},
        pupils='float', lid=0.10, hem6={'F': (0.0, -2.0), 'S': (2.5, 0.0), 'B': (0.0, 2.0)}))
    add('stop', 'B3', 4, 'B3 f4 bounce', pose(body=(0.98, 1.02), lean={'S': 1.0}, face={'F': (0.0, 1.5), 'S': (-0.8, 1.0)},
        pupils='C', lid=0.14, hem6={'F': (0.0, 0.8), 'S': (-1.0, 0.0), 'B': (0.0, -0.8)}))
    # A4.7 turn
    add('turn', 'N1', 0, 'N1 f0 eyes lead', pose(pupils='float', wave_s={'S': (1.06, 1.0)}, lid=0.10,
        hem6={'F': (-2.0, 0.0), 'S': (0.0, 0.0), 'B': (-2.0, 0.0)}, face={'F': (0.0, 1.0), 'S': (0.8, 1.0)}))
    add('turn', 'N2', 2, 'N2 f2 pivot', pose(pupils='float', body=(1.08, 0.92), wave_s={'S': (1.10, 1.0)}, lid=0.10,
        hem6={'F': (2.0, 0.0), 'S': (0.0, 0.0), 'B': (2.0, 0.0)}, face={'F': (0.0, 0.5), 'S': (0.8, 1.0)}))
    add('turn', 'N3', 4, 'N3 f4 rebound', pose(pupils='float', body=(0.96, 1.04), lean={'S': 4.0}, lid=0.10,
        hem6={'F': (-1.0, 0.0), 'S': (-1.0, 0.0), 'B': (-1.0, 0.0)}, face={'F': (0.0, 1.0), 'S': (0.8, 1.0)}))
    # A4.8 taunt (thief to screen-right)
    LOCK = {'F': ('abs', (2.6, 0.4), (2.4, 0.4)), 'S': ('delta', (0.0, 1.2))}
    LEAN_U1 = {'S': 3.0, 'B': -4.0}
    add('taunt', 'U1', 3, 'U1 f3 squash', pose(body=(1.08, 0.92), hover=(0.0, -0.5), face={'F': (1.0, 0.5), 'S': (1.0, 1.0)},
        pupils=LOCK, lid=0.0, eye=1.0, lean=LEAN_U1, hem6=(0.0, 0.8), mouth=(1.1, 1.1)))
    # CHANGE taunt-hop-side-face: the hop column gives face x +1.5 for all views; side face room forward is +1.0 (A3),
    # so the side hop keeps tf +1.0 (as U1/U2 side do).
    add('taunt', 'hop1', 6, 'hop apex f6', pose(body=(0.93, 1.08), hover=(0.0, 3.0), face={'F': (1.5, 1.2), 'S': (1.0, 1.2)},
        pupils=LOCK, lid=0.0, lean=LEAN_U1, hem6=(0.0, -1.5), mouth=(1.1, 1.2)))
    add('taunt', 'land1', 10, 'land f10', pose(body=(1.06, 0.94), hover=(0.0, 0.0), face={'F': (1.5, 1.2), 'S': (1.0, 1.2)},
        pupils=LOCK, lid=0.0, lean=LEAN_U1, hem6=(0.0, -1.5), mouth=(1.1, 1.2)), note='non-listed parts carried from the apex')
    add('taunt', 'hop2', 15, 'hop apex f15', pose(body=(0.93, 1.08), hover=(0.0, 3.5), face={'F': (1.5, 1.4), 'S': (1.0, 1.4)},
        pupils=LOCK, lid=0.0, lean=LEAN_U1, hem6=(0.0, -1.8), mouth=(1.1, 1.2)))
    add('taunt', 'land2', 20, 'land f20', pose(body=(1.04, 0.96), hover=(0.0, 0.3), face={'F': (1.5, 1.4), 'S': (1.0, 1.4)},
        pupils=LOCK, lid=0.0, lean=LEAN_U1, hem6=(0.0, -1.8), mouth=(1.1, 1.2)), note='non-listed parts carried from the apex')
    add('taunt', 'U2', 21, 'U2 f21 big eyes', pose(body=(1.0, 1.0), hover=(0.0, 1.0), face={'F': (1.5, 1.0), 'S': (1.0, 1.2)},
        pupils=LOCK, lid=0.0, eye=1.06, lean={'F': -3.0, 'S': 3.0, 'B': -4.0}, hem6=(-0.8, -0.5), mouth=(1.2, 1.3), hl=0.4))
    add('taunt', 'U3', 35, 'U3 f35 dip', pose(body=(1.05, 0.95), hover=(0.0, 0.5), face=(0.0, 1.0), pupils='float', lid=0.10,
        eye=1.0, hem6=(0.0, 0.5), mouth=(1.0, 1.0)))
    return L


def main():
    doc = copy.deepcopy(D)
    doc['skeleton']['images'] = './images/'
    L = build()
    manifest = [dict(anim='setup', action='setup', pose='rest', views='FSB', frame=None, label='S46 setup')]
    doc['animations']['setup'] = {'bones': {}}
    manifest.append(dict(anim='s46idle.f0', action='setup', pose='S46 idle f0', views='FSB', frame=0, label='S46 idle f0 (before)'))
    for action, name, frame, label, p, note in L:
        for view in 'FSB':
            skin = {'F': 'front', 'S': 'side', 'B': 'back'}[view]
            doc['animations'][f'{action}.{name}.{view}'] = to_anim(p[view], view, skin)
        manifest.append(dict(anim=f'{action}.{name}', action=action, pose=name, views='FSB', frame=frame, label=label, note=note))
    (OUT / 'cyan-poses.json').write_text(json.dumps(doc, indent=1), encoding='utf-8')
    (OUT / 'poses.json').write_text(json.dumps(manifest, indent=1), encoding='utf-8')
    ch = [dict(part='face', view='S', what='taunt hop apex/land face x', frm='+1.5 (hop column, all views)', to='tf +1.0',
               why='side face room forward is +1.0 (rig card A3); U1/U2 side already use +1.0')]
    (OUT / 'changes.json').write_text(json.dumps(ch, indent=1), encoding='utf-8')
    print('anims', len(doc['animations']))


if __name__ == '__main__':
    main()

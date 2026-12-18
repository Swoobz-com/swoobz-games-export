"""PROOF ROUND 3: pose store -> Spine json (one single-key animation p_<pid> per distinct pose, as R2), with the GROUND and DRAPE data
written INTO the keys (spec v4 §1.5; nothing is corrected at render time):
  * DRAPE (a): a '<bone>~drape' channel of angle t on a side cloak / hem bone is realised as a WORLD-horizontal shear:
        cloak world = Sh(tan t_c) . B . Lr_c,   hem world = Sh(tan t_c + tan t_h) . B . Lr_c . Lr_h,   Sh(u) = [[1, -u], [0, 1]]
    (B = body world linear map, Lr = the bone's own rotation / scale channels). The local matrix L = P^-1 Sh(tan t) P Lr (P = parent world
    linear map without its drape) is decomposed into Spine rotate / scale / shearY (shearX 0). Every hem vertex keeps its world y.
  * L_walk (a'): ONE body t y lift for every walk-sampled side pose (build/ground-walk.json);
  * per-pose (b): body t y lift (build/ground-solve.json, in 1/12 game px rows) and, where the 1.5-unit cap is not enough, cloak rotation
    (and drape) x 0.85^m;  the REST baseline (c) is a setup value in the structure (build_rigs.py).
usage: python write_rigs.py <tmp> [--doc <out.json> --variants <variants.json>]   (the second form writes a solver / control doc only)
  variants.json = {pid: [[tag, lift_rows, m, use_walk_lift], ...]} -> animations p_<pid>__<tag>
"""
import json, math, pickle, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
BUILD = PROOF / 'build'
ROW_RIG = (1.0 / 12.0) * 55.0 / 45.0                 # one 1/12-game-px row in thief rig units
CLOAK_BONES = ('cloak-L', 'cloak-L-hem', 'cloak-R', 'cloak-R-hem')


def jload(p, default):
    return json.loads(p.read_text()) if p.exists() else default


def R2(d):
    r = math.radians(d); return np.array([[math.cos(r), -math.sin(r)], [math.sin(r), math.cos(r)]])


def lin(c):
    """Spine local linear map of a (tx, ty, rot, sx, sy) channel with shear 0: R(rot) . diag(sx, sy)."""
    return R2(c[2]) @ np.diag([c[3], c[4]])


def decompose(L):
    a, b, c, d = L[0, 0], L[0, 1], L[1, 0], L[1, 1]
    r = math.degrees(math.atan2(c, a)); sx = math.hypot(a, c)
    phi = math.degrees(math.atan2(d, b)); sy = math.hypot(b, d)
    shy = (phi - r - 90.0 + 180.0) % 360.0 - 180.0
    return r, sx, sy, shy


def realise(ch, view, m=0):
    """channels (incl. '~drape' pseudo-channels) -> {bone: (tx, ty, rot, sx, sy, shy)}; m = cloak x0.85^m steps (ground solver)."""
    k = 0.85 ** m
    out = {}
    for b, c in ch.items():
        if '~' in b:
            continue
        c = list(c)
        if m and any(b == f'{view}_{p}' for p in CLOAK_BONES):
            c[2] *= k
        out[b] = (c[0], c[1], c[2], c[3], c[4], 0.0)
    dr = {b.split('~')[0]: v[2] * k for b, v in ch.items() if b.endswith('~drape')}
    if not dr or view != 'S':
        return out
    body = ch.get('S_body', (0, 0, 0, 1, 1))
    B = lin(body)
    for c in ('cloak-L', 'cloak-R'):
        cb, hb = f'S_{c}', f'S_{c}-hem'
        tc, th = dr.get(cb, 0.0), dr.get(hb, 0.0)
        Lrc = lin(out[cb][:5]); Lrh = lin(out[hb][:5])
        Sc = np.array([[1.0, -math.tan(math.radians(tc))], [0.0, 1.0]])
        Sh = np.array([[1.0, -math.tan(math.radians(th))], [0.0, 1.0]])
        Lc = np.linalg.inv(B) @ Sc @ B @ Lrc
        P = B @ Lrc
        Lh = np.linalg.inv(P) @ Sh @ P @ Lrh
        for bn, L in ((cb, Lc), (hb, Lh)):
            r, sx, sy, shy = decompose(L)
            t = out[bn]
            out[bn] = (t[0], t[1], r, sx, sy, shy)
    return out


def anim_entry(rec, rig, slot_index, lift_rig=0.0, m=0, idle=None):
    ch = dict(rec['ch'])
    view = {'front': 'F', 'side': 'S', 'back': 'B'}[rec['skin']]
    if rig == 'thief':
        bn = f'{view}_body'
        b = list(ch.get(bn, (0, 0, 0, 1, 1)))
        b[1] += lift_rig
        ch[bn] = tuple(b)
        bones_ch = realise(ch, view, m)
    else:
        bones_ch = {b: (c[0], c[1], c[2], c[3], c[4], 0.0) for b, c in ch.items()}
    bones = {}
    for b, (tx, ty, r, sx, sy, shy) in bones_ch.items():
        e = {'rotate': [{'time': 0, 'value': round(r, 5)}], 'translate': [{'time': 0, 'x': round(tx, 5), 'y': round(ty, 5)}],
             'scale': [{'time': 0, 'x': round(sx, 6), 'y': round(sy, 6)}]}
        if abs(shy) > 1e-7:
            e['shear'] = [{'time': 0, 'x': 0, 'y': round(shy, 5)}]
        bones[b] = e
    an = {'bones': bones}
    if rec['draw']:
        offs = [{'slot': a, 'offset': slot_index[b] - slot_index[a]} for a, b in rec['draw']]
        offs.sort(key=lambda o: slot_index[o['slot']])
        an['drawOrder'] = [{'time': 0, 'offsets': offs}]
    slots = {}
    for sl, nm in rec.get('att', {}).items():
        slots[sl] = {'attachment': [{'time': 0, 'name': nm}]}
    if rig == 'cyan':
        import anim as A
        slots['eyelid-L'] = {'attachment': [{'time': 0, 'name': 'eyelid-L'}]}
        slots['eyelid-R'] = {'attachment': [{'time': 0, 'name': 'eyelid-R'}]}
        if rec['deform'] is not None:
            t = (rec['deform'] % 51) / 30.0
            att = {}
            for sl, atts in idle['attachments'].get(rec['skin'], {}).items():
                for an_, tl in atts.items():
                    kk = A._at(tl['deform'], t)
                    e = {'time': 0}
                    e.update({x: y for x, y in kk.items() if x in ('vertices', 'offset')})
                    att.setdefault(sl, {})[an_] = {'deform': [e]}
            an['attachments'] = {rec['skin']: att}
    if slots:
        an['slots'] = slots
    return an


def ground_tables():
    walk = jload(BUILD / 'ground-walk.json', {'L_walk_rows': 0})
    solve = jload(BUILD / 'ground-solve.json', {'poses': {}})
    return walk, solve


def pose_ground(pid, rec, walk, solve):
    """(lift in rig units, m) as written into the pose's keys."""
    rows = walk['L_walk_rows'] if rec.get('ground') == 'walk' else 0
    s = solve['poses'].get(pid)
    if s:
        rows += s['lift_rows']
        return rows * ROW_RIG, s['m']
    return rows * ROW_RIG, 0


def write(tmp, doc_out=None, variants=None):
    st = pickle.load(open(Path(tmp) / 'store.pkl', 'rb'))
    walk, solve = ground_tables()
    import anim as A
    for rig in ('thief', 'cyan'):
        doc = json.loads((PROOF / 'rigs' / rig / f'{rig}-structure.json').read_text())
        slot_index = {s['name']: i for i, s in enumerate(doc['slots'])}
        anims = {'setup': {'bones': {}}}
        illus = set(st.get('illustration', {}).get(rig, []))
        extra = {}
        for pid, rec in st['poses'][rig].items():
            if pid in illus:
                if variants is None:
                    extra['p_' + pid] = anim_entry(rec, rig, slot_index, idle=A.IDLE)
                continue
            if rig == 'thief':
                lift, m = pose_ground(pid, rec, walk, solve)
                if variants is None:
                    anims['p_' + pid] = anim_entry(rec, rig, slot_index, lift, m)
                else:
                    for tag, rows, mm, use_walk in variants.get(pid, []):
                        base = walk['L_walk_rows'] if (use_walk and rec.get('ground') == 'walk') else 0
                        anims[f'p_{pid}__{tag}'] = anim_entry(rec, rig, slot_index, (base + rows) * ROW_RIG, mm)
            elif variants is None:
                anims['p_' + pid] = anim_entry(rec, rig, slot_index, idle=A.IDLE)
        doc['animations'] = anims
        if variants is None:
            (PROOF / 'rigs' / rig / f'{rig}-proof.json').write_text(json.dumps(doc), encoding='utf-8')
            if extra:                                   # face-card-only poses: export doc + these animations, scratch only
                d2 = dict(doc); d2['animations'] = dict(anims, **extra)
                (Path(tmp) / f'{rig}-illustration.json').write_text(json.dumps(d2), encoding='utf-8')
        elif rig == 'thief':
            Path(doc_out).write_text(json.dumps(doc), encoding='utf-8')
    if variants is None:
        print('wrote rigs; L_walk rows', walk['L_walk_rows'], 'solved poses', len(solve['poses']))


if __name__ == '__main__':
    tmp = sys.argv[1]
    if '--doc' in sys.argv:
        write(tmp, sys.argv[sys.argv.index('--doc') + 1], json.loads(Path(sys.argv[sys.argv.index('--variants') + 1]).read_text()))
    else:
        write(tmp)

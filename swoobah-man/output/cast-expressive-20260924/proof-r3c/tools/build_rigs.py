"""PROOF ROUND 3c (rigotty, 2026-09-25): = proof-r3b build_rigs.py + ONE plate: plates-v4c thief front/stub-L (sleeve underside rim painted,
  alpha / size / pivot byte-identical; ruling R11). The replaced file is asserted to be plateotty's md5_before and the alpha channel equal.
Round-3b header follows.
PROOF ROUND 3b (rigotty, 2026-09-25): proof-r3 build_rigs.py + the R3B repair wiring (ORCHESTRATOR-RULINGS-R3B R1 + plates-v4b):
  R1: the FAR ARM is dropped: no S_stub-R slot, no side/stub-R attachment or image (the bone stays, slotless and unkeyed, exactly as v3 / R2);
  plates-v4b: thief back/cloak, front/cloak-L, front/cloak-R, front/hood, side/cloak-L, side/cloak-R, side/stub-L and cyan mouth-grin(-side)
              are dropped in over the r3 images by the SAME export path (plateotty: names, sizes, UVs unchanged); every replaced file is asserted
              to be byte-equal to the source plateotty cut from (plates-v4b/gates.json sources_md5) before it is overwritten.
Round-3 header follows.
PROOF ROUND 3 (rigotty, 2026-09-25): build the two proof skeletons = proof-r2 build_rigs.py + the plates-v4 wiring (spec v4 §5).
R3 CHANGES (KEY-POSES-THIEF-CYAN-v4.md, plates-v4/thief/attachments.json):
  thief side: S_hood-tip region -> plates-v4 side/hood-tip (P1, longer tip, same bone setup);
              S_hood 'hood' mesh -> plates-v4 side/hood-notip (P3b, rim moved, same canvas + UVs); side 'hood-34' (with its painted tip)
              is REPLACED by 'hood-34-notip' (P2): the tip slot stays shown in the look-ahead (D-6);
              S_visor 'visor' -> plates-v4 side/visor (P3c) + S_visor-clip 'visor-clip' -> the v4 62-vertex polygon (P3a);
              NEW slot S_stub-R (far arm, plates-v4 side/stub-R = P4) drawn FIRST in the side skin (before S_body), on bone S_stub-R;
              side cloak-R -> plates-v4 (P5: filaments deleted + chest-band front edge eroded 1.0 px); side cloak-L -> plates-v4 (P6 speck).
  every view: optional uniform REST-BASELINE setup lift on F_body / S_body / B_body (spec v4 §1.5 (c)), read from
              build/ground-baseline.json (written by solve_ground.py; 0 when absent).
  cyan: unchanged vs R2 (the perk grin 1.10 is a key, not a plate).
Nothing outside proof-r3c/ is written. usage: python build_rigs.py [--l4-control <scratch dir>]
  --l4-control: ALSO writes <scratch dir>/ (the R3 structure with the R2 side/cloak-R plate) for the spec §1.6 L4 must-fail control.
"""
import json, shutil, hashlib, copy, sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
CAST = PROOF.parent
SM = CAST.parents[1]                                  # swoobah-man/
V2 = CAST / 'plates-v2'
TDIR = V2 / 'thief' / 'C-sunlit-form'
OUT_T = PROOF / 'rigs' / 'thief'
V3 = CAST / 'plates-v3'
V4 = CAST / 'plates-v4'
V4B = CAST / 'plates-v4b'
V4B_SRC = json.loads((V4B / 'gates.json').read_text())['sources_md5']
V4C = CAST / 'plates-v4c'
V4C_G = json.loads((V4C / 'gates.json').read_text())['plate']                  # R3c: front/stub-L only
ATT3 = json.loads((V3 / 'thief' / 'attachments.json').read_text())
ATT4 = json.loads((V4 / 'thief' / 'attachments.json').read_text())
MOU3 = json.loads((V3 / 'cyan' / 'mouths.json').read_text())
OUT_C = PROOF / 'rigs' / 'cyan'
BASE_F = PROOF / 'build' / 'ground-baseline.json'
SETUP_LIFT = json.loads(BASE_F.read_text())['setup_lift_rig'] if BASE_F.exists() else 0.0

# ------------------------------------------------------------------------------------------------ THIEF
PARTS = ['body', 'hood', 'hood-tip', 'visor', 'cloak-R', 'cloak-R-hem', 'cloak-L', 'cloak-L-hem', 'stub-R', 'stub-L']
K = 496.0 / 55.0
ROOT_Y = 504.0
PJ = json.loads((TDIR / 'parts.json').read_text())
VIEW_SRC = {'F': 'front', 'S': 'right', 'B': 'back'}
VIEW_OUT = {'F': 'front', 'S': 'side', 'B': 'back'}
FILE_MAP = {
    'F': {'body': 'body', 'hood': 'hood', 'visor': 'visor', 'cloak-R': 'cloak-L', 'cloak-L': 'cloak-R', 'stub-R': 'stub-L', 'stub-L': 'stub-R'},
    'S': {'body': 'body', 'hood': 'hood', 'visor': 'visor', 'cloak-R': 'cloak-L', 'cloak-L': 'cloak-R', 'stub-L': 'stub-R'},
    'B': {'body': 'body', 'hood': 'hood', 'stub-R': 'stub-L', 'stub-L': 'stub-R', 'cloak': None},
}
SPEC_PIV = {
    'F': {'hood': (0, 26), 'hood-tip': (0, 45), 'visor': (-1.3, 35.8), 'cloak-R': (-5, 26), 'cloak-R-hem': (-14, 8),
          'cloak-L': (5, 26), 'cloak-L-hem': (14, 8), 'stub-R': (-16, 20), 'stub-L': (16, 20)},
    'S': {'hood': (1, 27), 'hood-tip': (6, 45), 'visor': (-13, 36.5), 'cloak-R': (1, 27), 'cloak-R-hem': (0, 9),
          'cloak-L': (1, 27), 'cloak-L-hem': (0, 9), 'stub-R': (-4, 21), 'stub-L': (-4, 21)},
    'B': {'hood': (0, 26), 'hood-tip': (0, 45), 'cloak-R': (5, 26), 'cloak-R-hem': (14, 8),
          'cloak-L': (-5, 26), 'cloak-L-hem': (-14, 8), 'stub-R': (16, 20), 'stub-L': (-16, 20)},
}
PARENT = {'body': 'root', 'hood': 'body', 'hood-tip': 'hood', 'visor': 'hood', 'cloak-R': 'body', 'cloak-R-hem': 'cloak-R',
          'cloak-L': 'body', 'cloak-L-hem': 'cloak-L', 'stub-R': 'body', 'stub-L': 'body'}
BONES_V = {'F': list(PARTS), 'S': list(PARTS), 'B': [p for p in PARTS if p != 'visor']}
ORDER = {'F': ['body', 'stub-R', 'stub-L', 'cloak-R', 'cloak-L', 'hood', 'visor-clip', 'visor'],
         'S': ['body', 'cloak-R', 'cloak-L', 'stub-L', 'hood', 'hood-tip', 'visor-clip', 'visor'],     # R3b (R1): far stub slot removed (v3 order)
         'B': ['body', 'stub-R', 'stub-L', 'cloak', 'hood']}


def to_board(view, px, py):
    rx = PJ['views'][VIEW_SRC[view]]['root_plate_px'][0]
    return ((px - rx) / K, (ROOT_Y - py) / K)


PIV = {v: dict(d) for v, d in SPEC_PIV.items()}
for view in 'FSB':
    for spec_name in ('stub-R', 'stub-L'):
        f = FILE_MAP[view].get(spec_name)
        if f:
            pp = PJ['views'][VIEW_SRC[view]]['parts'][f]['pivot_plate_px']
            PIV[view][spec_name] = tuple(round(c, 2) for c in to_board(view, *pp))
_bt = ATT3['bones']['S_hood-tip']
assert ATT4['bones']['S_hood-tip']['unchanged'] == 'S_hood + (7.5317, 27.2637)'
PIV['S']['hood-tip'] = (round(PIV['S']['hood'][0] + _bt['x'], 4), round(PIV['S']['hood'][1] + _bt['y'], 4))
assert tuple(PIV['S']['stub-R']) == (-4, 21), PIV['S']['stub-R']       # plates-v4: S_stub-R bone unchanged, S_body + (-4, 21)


def world(view, part):
    return (0.0, 0.0) if part in ('body', 'root') else PIV[view][part]


def bname(view, part):
    return 'root' if part == 'root' else f'{view}_{part}'


def smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


BONE_INDEX = {}


def grid_mesh(view, bbox, nx, ny, weight_fn):
    x0, y0, w, h = bbox
    pts = [(i, j) for j in range(ny + 1) for i in range(nx + 1)]
    ring = [(i, 0) for i in range(nx + 1)] + [(nx, j) for j in range(1, ny + 1)] + \
           [(i, ny) for i in range(nx - 1, -1, -1)] + [(0, j) for j in range(ny - 1, 0, -1)]
    rs = set(ring)
    order = ring + [p for p in pts if p not in rs]
    idx = {p: n for n, p in enumerate(order)}
    uvs, verts = [], []
    for (i, j) in order:
        u, v = i / nx, j / ny
        uvs += [u, v]
        X, Y = to_board(view, x0 + u * w, y0 + v * h)
        infl = [(b, wt) for b, wt in weight_fn(X, Y) if wt > 1e-4]
        tot = sum(wt for _, wt in infl)
        verts.append(len(infl))
        for b, wt in infl:
            bx, by = world(view, b)
            verts += [BONE_INDEX[bname(view, b)], round(X - bx, 4), round(Y - by, 4), round(wt / tot, 5)]
    tris = []
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = idx[(i, j)], idx[(i + 1, j)], idx[(i + 1, j + 1)], idx[(i, j + 1)]
            tris += [a, b, c, a, c, d]
    return uvs, tris, verts, len(ring)


def region(view, fname, bbox, bone_part):
    x0, y0, w, h = bbox
    cx, cy = to_board(view, x0 + w / 2, y0 + h / 2)
    bx, by = world(view, bone_part)
    return {'path': f'{VIEW_OUT[view]}/{fname}', 'x': round(cx - bx, 4), 'y': round(cy - by, 4),
            'scaleX': round(1 / K, 6), 'scaleY': round(1 / K, 6), 'width': w, 'height': h}


def bleed(arr):
    from scipy import ndimage
    a = arr[..., 3]
    if (a == 0).any() and (a > 0).any():
        _, (iy, ix) = ndimage.distance_transform_edt(a == 0, return_indices=True)
        for c in range(3):
            arr[..., c] = np.where(a == 0, arr[..., c][iy, ix], arr[..., c])
    return arr


def clean(a):
    return {k: v for k, v in a.items() if k not in ('bbox_plate_px', 'note', 'type')} if a.get('type') != 'clipping' else \
        {k: v for k, v in a.items() if k != 'note'}


def build_thief(out_dir=OUT_T, cloak_r_plate=None):
    global BONE_INDEX
    img_out = out_dir / 'images'
    if img_out.exists():
        shutil.rmtree(img_out)
    for v in VIEW_OUT.values():
        (img_out / v).mkdir(parents=True, exist_ok=True)
    bbox, fmap = {}, []
    for view in 'FSB':
        parts = PJ['views'][VIEW_SRC[view]]['parts']
        for spec_name, f in FILE_MAP[view].items():
            if f is None:
                continue
            src = TDIR / VIEW_SRC[view] / f'{f}.png'
            shutil.copyfile(src, img_out / VIEW_OUT[view] / f'{spec_name}.png')
            bbox[(view, spec_name)] = parts[f]['bbox_plate_px']
            fmap.append(f'{VIEW_OUT[view]}/{spec_name}.png <- plates-v2/thief/C-sunlit-form/{VIEW_SRC[view]}/{f}.png')
    pb = PJ['views']['back']['parts']
    bl, br = pb['cloak-L']['bbox_plate_px'], pb['cloak-R']['bbox_plate_px']
    X0, Y0 = min(bl[0], br[0]), min(bl[1], br[1])
    X1, Y1 = max(bl[0] + bl[2], br[0] + br[2]), max(bl[1] + bl[3], br[1] + br[3])
    canvas = Image.new('RGBA', (X1 - X0, Y1 - Y0), (0, 0, 0, 0))
    for f, bb in (('cloak-L', bl), ('cloak-R', br)):
        im = Image.open(TDIR / 'back' / f'{f}.png').convert('RGBA')
        layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
        layer.paste(im, (bb[0] - X0, bb[1] - Y0))
        canvas = Image.alpha_composite(canvas, layer)
    Image.fromarray(bleed(np.array(canvas))).save(img_out / 'back' / 'cloak.png')
    bbox[('B', 'cloak')] = [X0, Y0, X1 - X0, Y1 - Y0]
    fmap.append('back/cloak.png <- composite of C-sunlit-form/back/cloak-R.png over cloak-L.png (rest composite, one mesh)')
    Image.new('RGBA', (4, 4), (0, 0, 0, 0)).save(img_out / 'bounds_anchor.png')
    # R2 plates-v3 pieces that v4 does not replace
    for f in ('side/visor-34', 'front/hood-34', 'front/hood-34-left', 'front/visor-34', 'front/visor-34-left'):
        shutil.copyfile(V3 / 'thief' / f'{f}.png', img_out / f'{f}.png')
        fmap.append(f'{f}.png <- plates-v3/thief/{f}.png (R2, unchanged)')
    # R3: plates-v4 (P1 P2 P3b P3c P4 P5 P6)
    for rel, note in ATT4['images'].items():
        if rel == 'side/stub-R.png':
            fmap.append(f'{rel}: NOT shipped (R3b ruling R1: far arm dropped, near arm only as v3)')
            continue
        shutil.copyfile(V4 / 'thief' / rel, img_out / rel)
        fmap.append(f'{rel} <- plates-v4/thief/{rel} ({note})')
    # R3b: plates-v4b drop-in (same export path); the file it replaces must be the one plateotty cut from
    for f in sorted((V4B / 'thief' / 'images').rglob('*.png')):
        rel = f.relative_to(V4B / 'thief' / 'images').as_posix()
        was = hashlib.md5((img_out / rel).read_bytes()).hexdigest()
        assert was == V4B_SRC[f'thief/{rel}'], f'plates-v4b source mismatch for {rel}: {was}'
        assert Image.open(f).size == Image.open(img_out / rel).size, rel
        shutil.copyfile(f, img_out / rel)
        fmap.append(f'{rel} <- plates-v4b/thief/images/{rel} (R3b repair plate; replaced md5 {was})')
    # R3c: plates-v4c drop-in (front/stub-L, rim painted); replaced file == plateotty md5_before, alpha channel and size identical
    rel = V4C_G['file'].split('images/', 1)[1]
    assert rel == 'front/stub-L.png', rel
    was = hashlib.md5((img_out / rel).read_bytes()).hexdigest()
    assert was == V4C_G['md5_before'], f'plates-v4c source mismatch for {rel}: {was}'
    new_p = V4C / 'thief' / 'images' / rel
    assert hashlib.md5(new_p.read_bytes()).hexdigest() == V4C_G['md5_after']
    a0, a1 = np.asarray(Image.open(img_out / rel).convert('RGBA'))[..., 3], np.asarray(Image.open(new_p).convert('RGBA'))[..., 3]
    assert a0.shape == a1.shape and (a0 == a1).all(), 'plates-v4c alpha differs'
    shutil.copyfile(new_p, img_out / rel)
    fmap.append(f'{rel} <- plates-v4c/thief/images/{rel} (R3c rim plate, alpha identical; replaced md5 {was})')
    if cloak_r_plate is not None:                       # L4 must-fail control only (scratch rig)
        shutil.copyfile(cloak_r_plate, img_out / 'side' / 'cloak-R.png')
        fmap.append(f'side/cloak-R.png <- {cloak_r_plate} (L4 CONTROL: the R2 plate)')
    assert Image.open(img_out / 'side' / 'hood-notip.png').size == (289, 266)

    bones = [{'name': 'root'}]
    for view in 'FSB':
        for part in BONES_V[view]:
            px, py = world(view, part)
            qx, qy = world(view, PARENT[part])
            b = {'name': bname(view, part), 'parent': bname(view, PARENT[part]), 'skin': True}
            if abs(px - qx) > 1e-9: b['x'] = round(px - qx, 4)
            if abs(py - qy) > 1e-9: b['y'] = round(py - qy, 4)
            if part == 'body' and SETUP_LIFT:
                b['y'] = round(SETUP_LIFT, 6)          # §1.5 (c) rest-baseline lift, identical for F / S / B
            bones.append(b)
    BONE_INDEX = {b['name']: n for n, b in enumerate(bones)}
    SLOT_BONE = {'visor-clip': 'hood', 'cloak': 'body', 'hood-tip': 'hood-tip'}
    slots = [{'name': 'bounds_anchor', 'bone': 'root', 'attachment': 'bounds_anchor'}]
    for view in 'FSB':
        for s in ORDER[view]:
            slots.append({'name': f'{view}_{s}', 'bone': bname(view, SLOT_BONE.get(s, s)), 'attachment': s})
    skins = [{'name': 'default', 'attachments': {'bounds_anchor': {'bounds_anchor': {
        'path': 'bounds_anchor', 'x': 0, 'y': 29, 'width': 4, 'height': 4, 'scaleX': 17.0, 'scaleY': 17.0}}}}]
    A4S = ATT4['skins']['side']
    for view in 'FSB':
        att = {f'{view}_body': {'body': region(view, 'body', bbox[(view, 'body')], 'body')}}
        for st in ('stub-R', 'stub-L'):
            if (view, st) in bbox:
                att[f'{view}_{st}'] = {st: region(view, st, bbox[(view, st)], st)}
        if view in 'FS':
            att[f'{view}_visor'] = {'visor': region(view, 'visor', bbox[(view, 'visor')], 'visor')}
            poly = PJ['views'][VIEW_SRC[view]]['visor_clip_polygon_plate_px']
            hx, hy = world(view, 'hood')
            vv = []
            for (px, py) in poly:
                X, Y = to_board(view, px, py)
                vv += [round(X - hx, 4), round(Y - hy, 4)]
            att[f'{view}_visor-clip'] = {'visor-clip': {'type': 'clipping', 'end': f'{view}_visor', 'vertexCount': len(poly),
                                                        'vertices': vv, 'color': 'ce3a3aff'}}
            # R2 look-ahead attachments (plates-v3 attachments.json, verbatim) minus the side hood-34 (replaced by hood-34-notip, D-6)
            for sl, atts in ATT3['skins'][VIEW_OUT[view]].items():
                for an, a in atts.items():
                    if sl == 'S_hood' and an in ('hood', 'hood-34'):
                        continue
                    if sl == 'S_hood-tip':
                        continue                       # replaced by the v4 tip below
                    a = {k: v for k, v in a.items() if k not in ('bbox_plate_px', 'note')}
                    att.setdefault(sl, {})[an] = a
            if view == 'S':                            # R3: plates-v4 (attachments.json, verbatim geometry)
                att['S_hood-tip'] = {'hood-tip': clean(A4S['S_hood-tip']['hood-tip'])}
                att.setdefault('S_hood', {})['hood-34-notip'] = clean(A4S['S_hood']['hood-34-notip'])
                att['S_visor']['visor'] = clean(A4S['S_visor']['visor'])
                att['S_visor-clip'] = {'visor-clip': clean(A4S['S_visor-clip']['visor-clip']),
                                       'visor-clip-34': att['S_visor-clip']['visor-clip-34']}
                assert att['S_visor-clip']['visor-clip']['vertexCount'] == 62

        def w_hood(X, Y):
            if view == 'S':                            # the tip is its own slot; all hood weight on S_hood
                return [('hood', 1.0)]
            t = smooth((Y - 44.0) / 11.0)
            return [('hood', 1 - t), ('hood-tip', t)]
        bb = bbox[(view, 'hood')]
        uvs, tris, verts, hull = grid_mesh(view, bb, 10, 12, w_hood)
        hpath = 'side/hood-notip' if view == 'S' else f'{VIEW_OUT[view]}/hood'
        att.setdefault(f'{view}_hood', {})['hood'] = {'type': 'mesh', 'path': hpath, 'uvs': uvs, 'triangles': tris,
                                                      'vertices': verts, 'hull': hull, 'width': bb[2], 'height': bb[3]}

        def hem_t(Y):
            return smooth((16.0 - Y) / 8.0)
        if view in 'FS':
            for c in ('cloak-R', 'cloak-L'):
                def w_cl(X, Y, c=c):
                    t = hem_t(Y)
                    return [(c, 1 - t), (c + '-hem', t)]
                bb = bbox[(view, c)]
                uvs, tris, verts, hull = grid_mesh(view, bb, 8, 10, w_cl)
                att[f'{view}_{c}'] = {c: {'type': 'mesh', 'path': f'{VIEW_OUT[view]}/{c}', 'uvs': uvs, 'triangles': tris,
                                          'vertices': verts, 'hull': hull, 'width': bb[2], 'height': bb[3]}}
        else:
            def w_back(X, Y):
                b = smooth((X + 4.0) / 8.0)
                t = hem_t(Y)
                return [('cloak-L', (1 - b) * (1 - t)), ('cloak-L-hem', (1 - b) * t), ('cloak-R', b * (1 - t)), ('cloak-R-hem', b * t)]
            bb = bbox[('B', 'cloak')]
            uvs, tris, verts, hull = grid_mesh('B', bb, 16, 12, w_back)
            att['B_cloak'] = {'cloak': {'type': 'mesh', 'path': 'back/cloak', 'uvs': uvs, 'triangles': tris,
                                        'vertices': verts, 'hull': hull, 'width': bb[2], 'height': bb[3]}}
        skins.append({'name': VIEW_OUT[view], 'bones': [bname(view, p) for p in BONES_V[view]], 'attachments': att})
    doc = {'skeleton': {'hash': '', 'spine': '4.2.43', 'x': -33, 'y': -4, 'width': 66, 'height': 68, 'images': './images/', 'fps': 24,
                        'note': 'proof-r3c production candidate (plates-v4 + plates-v4b + plates-v4c front/stub-L wiring, far arm dropped); rig units = spec board px (H 55); 45/55 game px per rig unit; '
                                '4.2.43 header for the r4 single-pass path; plates-v2 grade C; ground lift + drape + per-pose corrections live in the p_ keys'},
           'bones': bones, 'slots': slots, 'skins': skins, 'animations': {'setup': {'bones': {}}}}
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / 'thief-structure.json').write_text(json.dumps(doc, indent=1), encoding='utf-8')
    (out_dir / 'file-map.txt').write_text('\n'.join(fmap) + '\n', encoding='utf-8')
    (out_dir / 'pivots.json').write_text(json.dumps({v: {k: list(p) for k, p in d.items()} for v, d in PIV.items()}, indent=1))
    print('thief: bones', len(bones), 'slots', len(slots), 'setup lift', SETUP_LIFT)


# ------------------------------------------------------------------------------------------------ CYAN (= R2)
def build_cyan():
    src = SM / 'output' / 'spine-s46' / 'cyan' / 'cyan.json'
    assert hashlib.md5(src.read_bytes()).hexdigest() == '57e08ebb21b6fb83c622c5e2b8c37ee1', 'S46 cyan.json changed'
    D = json.loads(src.read_text())
    spec = json.loads((V2 / 'cyan' / 'cyan-plates-v2.json').read_text())
    doc = copy.deepcopy(D)
    doc['skeleton']['images'] = './images/'
    rc = spec['rig_changes_required']
    for b in rc['bones']:
        bd = next(q for q in doc['bones'] if q['name'] == b['name'])
        bd.update(b['set'])
    for s in rc['new_slots_in_draw_order']:
        i = next(n for n, q in enumerate(doc['slots']) if q['name'] == s['before'])
        slot = {'name': s['name'], 'bone': s['bone']}
        if s.get('attachment'):
            slot['attachment'] = s['attachment']
        doc['slots'].insert(i, slot)
    skins = {sk['name']: sk for sk in doc['skins']}
    for name, a in spec['attachments'].items():
        for skin, over in a['skins'].items():
            att = {k: a[k] for k in ('path', 'x', 'y', 'width', 'height')}
            att.update(over)
            skins[skin]['attachments'].setdefault(a['slot'], {})[name] = att
    for name, c in rc['clipping_attachments'].items():
        for skin, over in c['skins'].items():
            v = list(over.get('vertices', c['vertices']))
            skins[skin]['attachments'].setdefault(name, {})[name] = {'type': 'clipping', 'end': c['end'], 'vertexCount': c['vertexCount'], 'vertices': v}
    img = OUT_C / 'images'
    if img.exists():
        shutil.rmtree(img)
    img.mkdir(parents=True, exist_ok=True)
    s46img = CAST / 'poseboards' / 'cyan' / 'images'
    for f in s46img.iterdir():
        if f.suffix == '.png' and 'before' not in f.name and 'orig' not in f.name:
            shutil.copyfile(f, img / f.name)
    for f in (V2 / 'cyan' / 'images').iterdir():
        shutil.copyfile(f, img / f.name)
    for f in (V3 / 'cyan' / 'images').iterdir():
        shutil.copyfile(f, img / f.name)
    for f in sorted((V4B / 'cyan' / 'images').iterdir()):          # R3b ruling R2: the grin plates only (smile and o untouched)
        was = hashlib.md5((img / f.name).read_bytes()).hexdigest()
        assert was == V4B_SRC[f'cyan/{f.name}'], f'plates-v4b cyan source mismatch {f.name}'
        shutil.copyfile(f, img / f.name)
    for an, per in MOU3['attachments'].items():
        for skin in ('front', 'side'):
            a = per[skin]
            skins[skin]['attachments']['mouth'][an] = {k: a[k] for k in ('path', 'x', 'y', 'width', 'height')}
    doc['animations'] = {'setup': {'bones': {}}}
    (OUT_C / 'cyan-structure.json').write_text(json.dumps(doc, indent=1), encoding='utf-8')
    print('cyan: bones', len(doc['bones']), 'slots', [s['name'] for s in doc['slots']])


if __name__ == '__main__':
    build_thief()
    build_cyan()
    if '--l4-control' in sys.argv:
        build_thief(Path(sys.argv[sys.argv.index('--l4-control') + 1]), CAST / 'proof-r2' / 'rigs' / 'thief' / 'images' / 'side' / 'cloak-R.png')

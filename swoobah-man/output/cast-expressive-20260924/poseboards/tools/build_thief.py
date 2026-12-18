"""Build the THIEF key-pose skeleton (thief/thief-poses.json) from plateotty's cut + the Part A key tables.

Units: 1 rig unit = 1 spec board px (figure 55 tall, root at the base centre on the ground line, +y up).
Plates: 496 px figure (alpha>128 rows 8..503) -> k = 496/55 plate px per unit; root row = 504.
Per-view bone sets (F_/S_/B_, skin bones) so every view keeps the spec's own pivots; one animation per
(action, pose), keyed at t=0 for all three views. Right (game R) = horizontal flip of the side render.

Weighted meshes are written straight into the JSON (the Spine runtime supports them; only spine-mcp's tools lack
a weight writer): hood + hood-tip, cloak + hem, and ONE back cloak mesh on both collar bones and both hem bones.
"""
import json, math, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent                      # poseboards/
CAST = ROOT.parent                      # cast-expressive-20260924/
PARTS_DIR = CAST / 'thief-parts'
OUT = ROOT / 'thief'
sys.path.insert(0, str(HERE))
import thief_poses as TP

K = 496.0 / 55.0            # plate px per rig unit
ROOT_Y = 504.0
PJ = json.loads((PARTS_DIR / 'parts.json').read_text())

# spec anatomical name -> plateotty file, per view (plateotty names limbs by FRONT screen side; the mapping is global)
VIEW_SRC = {'F': 'front', 'S': 'right', 'B': 'back'}
FILE_MAP = {
    'F': {'body': 'body', 'hood': 'hood', 'visor': 'visor', 'cloak-R': 'cloak-L', 'cloak-L': 'cloak-R', 'stub-R': 'stub-L', 'stub-L': 'stub-R'},
    'S': {'body': 'body', 'hood': 'hood', 'visor': 'visor', 'cloak-R': 'cloak-L', 'cloak-L': 'cloak-R', 'stub-L': 'stub-R'},  # far stub-R: no pixels
    'B': {'body': 'body', 'hood': 'hood', 'stub-R': 'stub-L', 'stub-L': 'stub-R', 'cloak': None},  # cloak = composite of both halves
}

# spec pivots (board px). Side given in the forward frame -> Spine x = -x_f.
SPEC_PIV = {
    'F': {'hood': (0, 26), 'hood-tip': (0, 45), 'visor': (-1.3, 35.8), 'cloak-R': (-5, 26), 'cloak-R-hem': (-14, 8),
          'cloak-L': (5, 26), 'cloak-L-hem': (14, 8), 'stub-R': (-16, 20), 'stub-L': (16, 20)},
    'S': {'hood': (1, 27), 'hood-tip': (6, 45), 'visor': (-13, 36.5), 'cloak-R': (1, 27), 'cloak-R-hem': (0, 9),
          'cloak-L': (1, 27), 'cloak-L-hem': (0, 9), 'stub-R': (-4, 21), 'stub-L': (-4, 21)},
    'B': {'hood': (0, 26), 'hood-tip': (0, 45), 'cloak-R': (5, 26), 'cloak-R-hem': (14, 8),
          'cloak-L': (-5, 26), 'cloak-L-hem': (-14, 8), 'stub-R': (16, 20), 'stub-L': (-16, 20)},
}
CHANGES = []


def to_board(view, px, py):
    rx = PJ['views'][VIEW_SRC[view]]['root_plate_px'][0]
    return ((px - rx) / K, (ROOT_Y - py) / K)


# CHANGE pivots: stubs use plateotty's joint pivots (the socket + cap of the cut were built and gated around them;
# the spec's stub pivots sit ~3 px lower, so the stub's inpainted root would swing out at the tug's 110-140 deg).
PIV = {v: dict(d) for v, d in SPEC_PIV.items()}
for view in 'FSB':
    for spec_name in ('stub-R', 'stub-L'):
        f = FILE_MAP[view].get(spec_name)
        if not f:
            continue
        pp = PJ['views'][VIEW_SRC[view]]['parts'][f]['pivot_plate_px']
        new = tuple(round(c, 2) for c in to_board(view, *pp))
        CHANGES.append(dict(part=spec_name, view=view, what='pivot', frm=SPEC_PIV[view][spec_name], to=new,
                            why="plateotty's joint pivot (socket/cap of the cut built around it); spec pivot ~3 px lower would swing the inpainted root out at the 110-140 deg tug"))
        PIV[view][spec_name] = new

PARENT = {'body': 'root', 'hood': 'body', 'hood-tip': 'hood', 'visor': 'hood', 'cloak-R': 'body', 'cloak-R-hem': 'cloak-R',
          'cloak-L': 'body', 'cloak-L-hem': 'cloak-L', 'stub-R': 'body', 'stub-L': 'body'}
BONES_V = {'F': list(TP.PARTS), 'S': list(TP.PARTS), 'B': [p for p in TP.PARTS if p != 'visor']}


def world(view, part):
    return (0.0, 0.0) if part in ('body', 'root') else PIV[view][part]


def bname(view, part):
    return 'root' if part == 'root' else f'{view}_{part}'


def smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def grid_mesh(view, bbox, nx, ny, weight_fn):
    """bbox plate px (x,y,w,h). Returns uvs, triangles, weighted vertices (list), hull count. Boundary vertices first."""
    x0, y0, w, h = bbox
    pts = [(i, j) for j in range(ny + 1) for i in range(nx + 1)]
    ring = [(i, 0) for i in range(nx + 1)] + [(nx, j) for j in range(1, ny + 1)] + \
           [(i, ny) for i in range(nx - 1, -1, -1)] + [(0, j) for j in range(ny - 1, 0, -1)]
    inner = [p for p in pts if p not in set(ring)]
    order = ring + inner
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


def region(view, part, fname, bbox, bone_part):
    x0, y0, w, h = bbox
    cx, cy = to_board(view, x0 + w / 2, y0 + h / 2)
    bx, by = world(view, bone_part)
    return {'path': f'{VIEW_SRC_OUT[view]}/{fname}', 'x': round(cx - bx, 4), 'y': round(cy - by, 4),
            'scaleX': round(1 / K, 6), 'scaleY': round(1 / K, 6), 'width': w, 'height': h}


VIEW_SRC_OUT = {'F': 'front', 'S': 'side', 'B': 'back'}


def main():
    global BONE_INDEX
    img_out = OUT / 'images'
    for v in VIEW_SRC_OUT.values():
        (img_out / v).mkdir(parents=True, exist_ok=True)
    filemap_log = []
    bbox = {}
    for view in 'FSB':
        src_view = VIEW_SRC[view]
        parts = PJ['views'][src_view]['parts']
        for spec_name, f in FILE_MAP[view].items():
            if f is None:
                continue
            src = PARTS_DIR / 'images' / src_view / f'{f}.png'
            dst = img_out / VIEW_SRC_OUT[view] / f'{spec_name}.png'
            shutil.copyfile(src, dst)
            bbox[(view, spec_name)] = parts[f]['bbox_plate_px']
            filemap_log.append(f'{VIEW_SRC_OUT[view]}/{spec_name}.png <- thief-parts/images/{src_view}/{f}.png')
    # back cloak: ONE image = plateotty's cloak-R (screen-left, z4) over cloak-L (screen-right, z3), their rest composite
    pb = PJ['views']['back']['parts']
    bl, br = pb['cloak-L']['bbox_plate_px'], pb['cloak-R']['bbox_plate_px']
    X0, Y0 = min(bl[0], br[0]), min(bl[1], br[1])
    X1, Y1 = max(bl[0] + bl[2], br[0] + br[2]), max(bl[1] + bl[3], br[1] + br[3])
    canvas = Image.new('RGBA', (X1 - X0, Y1 - Y0), (0, 0, 0, 0))
    for f, bb in (('cloak-L', bl), ('cloak-R', br)):
        im = Image.open(PARTS_DIR / 'images' / 'back' / f'{f}.png').convert('RGBA')
        layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
        layer.paste(im, (bb[0] - X0, bb[1] - Y0))
        canvas = Image.alpha_composite(canvas, layer)
    arr = np.array(canvas)
    # back-cloak ears: trimming the composite's top-corner 'ears' (texels > 3 px above the hood rim) was probed and REJECTED:
    # they are the fill behind the hood's lower corners; without them a hood tilt opens a notch there. Kept as plateotty cut them.
    # bleed-fill transparent RGB with the nearest opaque colour (as plateotty did) so bilinear edges carry no black halo
    from scipy import ndimage
    a = arr[..., 3]
    if (a == 0).any():
        _, (iy, ix) = ndimage.distance_transform_edt(a == 0, return_indices=True)
        for c in range(3):
            ch = arr[..., c]
            arr[..., c] = np.where(a == 0, ch[iy, ix], ch)
    Image.fromarray(arr).save(img_out / 'back' / 'cloak.png')
    bbox[('B', 'cloak')] = [X0, Y0, X1 - X0, Y1 - Y0]
    filemap_log.append('back/cloak.png <- composite of thief-parts/images/back/cloak-R.png over cloak-L.png (rest composite, one mesh)')
    Image.new('RGBA', (4, 4), (0, 0, 0, 0)).save(img_out / 'bounds_anchor.png')

    # ---------------- rest cover in plate space -> hidden-at-rest texels per part (instrument) + stub clip line
    stub_clip_y = rest_cover_and_marks(bbox)

    # ---------------- bones
    bones = [{'name': 'root'}]
    for view in 'FSB':
        for part in BONES_V[view]:
            px, py = world(view, part)
            qx, qy = world(view, PARENT[part])
            b = {'name': bname(view, part), 'parent': bname(view, PARENT[part]), 'skin': True}
            if abs(px - qx) > 1e-9: b['x'] = round(px - qx, 4)
            if abs(py - qy) > 1e-9: b['y'] = round(py - qy, 4)
            bones.append(b)
    BONE_INDEX = {b['name']: n for n, b in enumerate(bones)}

    # ---------------- slots (bottom -> top)
    ORDER = {'F': ['body', 'stub-R', 'stub-L', 'cloak-R', 'cloak-L', 'hood', 'visor-clip', 'visor'],
             'S': ['body', 'cloak-R', 'cloak-L', 'stub-L', 'hood', 'visor-clip', 'visor'],
             'B': ['body', 'stub-R', 'stub-L', 'cloak', 'hood']}
    SLOT_BONE = {'visor-clip': 'hood', 'cloak': 'body'}
    slots = [{'name': 'bounds_anchor', 'bone': 'root', 'attachment': 'bounds_anchor'}]
    for view in 'FSB':
        for s in ORDER[view]:
            slots.append({'name': f'{view}_{s}', 'bone': bname(view, SLOT_BONE.get(s, s)), 'attachment': s})
    SLOT_INDEX = {s['name']: n for n, s in enumerate(slots)}

    # ---------------- skins
    skins = [{'name': 'default', 'attachments': {'bounds_anchor': {'bounds_anchor': {
        'path': 'bounds_anchor', 'x': 0, 'y': 29, 'width': 4, 'height': 4, 'scaleX': 17.0, 'scaleY': 17.0}}}}]
    for view in 'FSB':
        att = {}
        # body + stubs + visor: regions
        att[f'{view}_body'] = {'body': region(view, 'body', 'body', bbox[(view, 'body')], 'body')}
        for st in ('stub-R', 'stub-L'):
            if (view, st) in bbox:
                att[f'{view}_{st}'] = {st: region(view, st, st, bbox[(view, st)], st)}
        if view in 'FS':
            att[f'{view}_visor'] = {'visor': region(view, 'visor', 'visor', bbox[(view, 'visor')], 'visor')}
            poly = PJ['views'][VIEW_SRC[view]]['visor_clip_polygon_plate_px']
            hx, hy = world(view, 'hood')
            vv = []
            for (px, py) in poly:
                X, Y = to_board(view, px, py)
                vv += [round(X - hx, 4), round(Y - hy, 4)]
            att[f'{view}_visor-clip'] = {'visor-clip': {'type': 'clipping', 'end': f'{view}_visor',
                                                        'vertexCount': len(poly), 'vertices': vv, 'color': 'ce3a3aff'}}
        # (a stub clip line was probed and removed: the collar spike it targeted is the back cloak's fill, not a stub)
        # hood mesh: hood + hood-tip (top 10 px of the figure, smoothstep so the dome does not pinch)
        def w_hood(X, Y):
            t = smooth((Y - 44.0) / 11.0)
            return [('hood', 1 - t), ('hood-tip', t)]
        bb = bbox[(view, 'hood')]
        uvs, tris, verts, hull = grid_mesh(view, bb, 10, 12, w_hood)
        att[f'{view}_hood'] = {'hood': {'type': 'mesh', 'path': f'{VIEW_SRC_OUT[view]}/hood', 'uvs': uvs, 'triangles': tris,
                                        'vertices': verts, 'hull': hull, 'width': bb[2], 'height': bb[3]}}
        # cloaks
        def hem_t(Y):
            return smooth((16.0 - Y) / 8.0)   # 0 above y 16, 1 at/below the hem pivot line y 8 (lower ~40 %)
        if view in 'FS':
            for c in ('cloak-R', 'cloak-L'):
                def w_cl(X, Y, c=c):
                    t = hem_t(Y)
                    return [(c, 1 - t), (c + '-hem', t)]
                bb = bbox[(view, c)]
                uvs, tris, verts, hull = grid_mesh(view, bb, 8, 10, w_cl)
                att[f'{view}_{c}'] = {c: {'type': 'mesh', 'path': f'{VIEW_SRC_OUT[view]}/{c}', 'uvs': uvs, 'triangles': tris,
                                          'vertices': verts, 'hull': hull, 'width': bb[2], 'height': bb[3]}}
        else:
            def w_back(X, Y):
                b = smooth((X + 4.0) / 8.0)        # share of the screen-right half (spec cloak-R in back)
                t = hem_t(Y)
                return [('cloak-L', (1 - b) * (1 - t)), ('cloak-L-hem', (1 - b) * t), ('cloak-R', b * (1 - t)), ('cloak-R-hem', b * t)]
            bb = bbox[('B', 'cloak')]
            uvs, tris, verts, hull = grid_mesh('B', bb, 16, 12, w_back)
            att['B_cloak'] = {'cloak': {'type': 'mesh', 'path': 'back/cloak', 'uvs': uvs, 'triangles': tris,
                                        'vertices': verts, 'hull': hull, 'width': bb[2], 'height': bb[3]}}
        skins.append({'name': VIEW_SRC_OUT[view], 'bones': [bname(view, p) for p in BONES_V[view]], 'attachments': att})

    # ---------------- poses
    poses = build_poses()
    anims, manifest = {}, []
    for (action, pose, views, per_view, draw_up, meta) in poses:
        name = f'{action}.{pose}'
        bt = {}
        for view in 'FSB':
            vals = per_view.get(view)
            if vals is None:
                continue
            for part in BONES_V[view]:
                d = vals.get(part, {})
                tl = {}
                fwd = view == 'S'
                t = d.get('t', (0.0, 0.0))
                r = d.get('r', 0.0)
                s = d.get('s', (1.0, 1.0))
                if part == 'visor':
                    vx, vy = d.get('v', (0.0, 0.0))
                    t = (vx, vy)
                    s = (1.0, d.get('h', 1.0))
                tx = -t[0] if fwd else t[0]
                tl['rotate'] = [{'time': 0, 'value': round(r, 4)}]
                tl['translate'] = [{'time': 0, 'x': round(tx, 4), 'y': round(t[1], 4)}]
                tl['scale'] = [{'time': 0, 'x': round(s[0], 5), 'y': round(s[1], 5)}]
                bt[bname(view, part)] = tl
        anim = {'bones': bt}
        if draw_up:
            offs = []
            for slot, above in draw_up:
                i, j = SLOT_INDEX[slot], SLOT_INDEX[above]
                offs.append({'slot': slot, 'offset': j - i})
            offs.sort(key=lambda o: SLOT_INDEX[o['slot']])
            anim['drawOrder'] = [{'time': 0, 'offsets': offs}]

        anims[name] = anim
        manifest.append(dict(anim=name, action=action, pose=pose, views=views, **meta))
    anims['setup'] = {'bones': {}}
    manifest.insert(0, dict(anim='setup', action='setup', pose='rest', views='FSB', frame=None, label='setup (plate rest)'))

    doc = {'skeleton': {'hash': '', 'spine': '4.2.43', 'x': -33, 'y': -4, 'width': 66, 'height': 68, 'images': './images/', 'fps': 24,
                        'note': 'rig units = spec board px (H 55); 4.2.43 JSON header so the S46 r4 delivery rasterizer takes its seam-free single-pass path; no 4.3-only features used'},
           'bones': bones, 'slots': slots, 'skins': skins, 'animations': anims}
    (OUT / 'thief-poses.json').write_text(json.dumps(doc, indent=1), encoding='utf-8')
    (OUT / 'poses.json').write_text(json.dumps(manifest, indent=1), encoding='utf-8')
    (OUT / 'file-map.txt').write_text('\n'.join(filemap_log) + '\n', encoding='utf-8')
    allchanges = CHANGES + TP_CHANGES
    (OUT / 'changes.json').write_text(json.dumps(allchanges, indent=1), encoding='utf-8')
    print('bones', len(bones), 'slots', len(slots), 'anims', len(anims), 'changes', len(allchanges))


TP_CHANGES = [
    dict(part='stub-L', view='F/B', what='B1/B2 draw order', frm='stub-L above cloak-L f4-f26', to='stub-L stays under the cloak (and under the hood)',
         why="drawn above the cloak the stub shows plateotty's jagged socket top (cut to stay hidden); under the cloak the raised stub emerges from the shoulder and reads as a raised hand"),
    dict(part='stub-L (near)', view='S', what='B1/B2 draw order', frm='near stub under the hood (spec side order)', to='near stub above the hood',
         why='at rf -130/-140 the stub sits entirely under the hood (0 px visible); above it, the hand reaches the brim under the visor'),
    dict(part='body/hood/hood-tip/cloaks/hems/stubs', view='B', what='A2a + A2b back cells', frm='front screen image (same signs as front)',
         to='anatomical mirror of front (negate r and t.x)',
         why="with the spec's back A3 (+5.5, continuing back I1 +3.8) the recovery after back A2b (+6.0) was a ~0.3 px no-op; the spec's own check wants A3 B Δ 7.9 and every other back pose is the mirror"),
    dict(part='cloak-R / cloak-L', view='B', what='W4 rotation', frm='r -3 / r +3 (both halves tuck in)', to='r +3 / r -3 (both flare out)',
         why='back W4 was the front screen image; back W2, front W4 and the other back W4 rows are mirrored'),
    dict(part='stub-R (far)', view='S', what='slot', frm='far stub drawn behind', to='not built',
         why='no pixels in the side plate (plateotty did not invent it); estimated from the near stub geometry (not rendered), its tip stays ~9 px inside the side outline at rf +30'),
]


MARK = {'body': (255, 0, 255), 'stub': (0, 255, 255), 'cloak': (255, 255, 0), 'hood': (0, 0, 255)}


def rest_cover_and_marks(bbox):
    """Plate-space rest composite per view: texels of each part covered (alpha >= 0.5) by the layers ABOVE it at rest
    are 'hidden fills'. Writes thief/_instrument/images-marked/ (hidden texels painted a marker colour, alpha kept) and
    returns the stub clip line per view (highest rest-VISIBLE stub texel + 0.3 board px)."""
    orders = {'F': ['body', 'stub-R', 'stub-L', 'cloak-R', 'cloak-L', 'hood', 'visor'],
              'S': ['body', 'cloak-R', 'cloak-L', 'stub-L', 'hood', 'visor'],
              'B': ['body', 'stub-R', 'stub-L', 'cloak', 'hood']}
    mark_dir = OUT / '_instrument' / 'images-marked'
    clip, report = {}, {}
    for view, order in orders.items():
        src = PJ['views'][VIEW_SRC[view]]
        W, H = src['canvas']
        alphas = {}
        for part in order:
            im = np.array(Image.open(OUT / 'images' / VIEW_SRC_OUT[view] / f'{part}.png').convert('RGBA'))
            x0, y0, w, h = bbox[(view, part)]
            A = np.zeros((H, W)); A[y0:y0 + h, x0:x0 + w] = im[..., 3] / 255.0
            alphas[part] = (A, im, (x0, y0, w, h))
        cover = np.zeros((H, W))
        (mark_dir / VIEW_SRC_OUT[view]).mkdir(parents=True, exist_ok=True)
        top_vis = -1e9
        for part in reversed(order):
            A, im, (x0, y0, w, h) = alphas[part]
            hid = cover[y0:y0 + h, x0:x0 + w] >= 0.5
            out = im.copy()
            key = 'stub' if part.startswith('stub') else 'cloak' if part.startswith('cloak') else part
            if key in MARK:
                out[hid, :3] = MARK[key]
            Image.fromarray(out).save(mark_dir / VIEW_SRC_OUT[view] / f'{part}.png')
            report[f'{view}:{part}'] = int((hid & (im[..., 3] > 127)).sum())
            if part.startswith('stub'):
                vis = (~hid) & (im[..., 3] > 127)
                ys = np.nonzero(vis)[0]
                if len(ys):
                    top_vis = max(top_vis, to_board(view, 0, y0 + ys.min())[1])
            cover = cover + A * (1 - cover)
        if view in 'FB':
            clip[view] = top_vis + 0.3
    shutil.copyfile(OUT / 'images' / 'bounds_anchor.png', mark_dir / 'bounds_anchor.png')
    (OUT / '_instrument' / 'hidden-texels.json').write_text(json.dumps(dict(hidden_px=report, stub_clip_y=clip), indent=1))
    return clip


def ov(base, over, kx=1.0):
    """base (absolute) + overlay*kx: t,r,v add; s multiplies (1 + kx*(s-1))."""
    out = {}
    for view in 'FSB':
        b = base.get(view, {})
        o = over.get(view, {})
        vv = {}
        for part in set(b) | set(o):
            d = dict(b.get(part, {}))
            e = o.get(part, {})
            if 't' in e:
                t0 = d.get('t', (0.0, 0.0))
                d['t'] = (t0[0] + kx * e['t'][0], t0[1] + kx * e['t'][1])
            if 'r' in e:
                d['r'] = d.get('r', 0.0) + kx * e['r']
            if 's' in e:
                s0 = d.get('s', (1.0, 1.0))
                d['s'] = (s0[0] * (1 + kx * (e['s'][0] - 1)), s0[1] * (1 + kx * (e['s'][1] - 1)))
            vv[part] = d
        out[view] = vv
    return out


def lerp_pose(a, b, u):
    out = {}
    for view in 'FSB':
        va, vb = a.get(view, {}), b.get(view, {})
        vv = {}
        for part in set(va) | set(vb):
            da, db = va.get(part, {}), vb.get(part, {})
            d = {}
            for key, dflt in (('t', (0.0, 0.0)), ('s', (1.0, 1.0)), ('v', (0.0, 0.0))):
                if key in da or key in db:
                    p, q = da.get(key, dflt), db.get(key, dflt)
                    d[key] = (p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u)
            for key, dflt in (('r', 0.0), ('h', 1.0)):
                if key in da or key in db:
                    p, q = da.get(key, dflt), db.get(key, dflt)
                    d[key] = p + (q - p) * u
            vv[part] = d
        out[view] = vv
    return out


def with_visor(pose, view, vis):
    out = {k: {p: dict(d) for p, d in v.items()} for k, v in pose.items()}
    out[view]['visor'] = dict(vis)
    return out


def only(pose, views):
    return {v: pose[v] for v in views}


def build_poses():
    E3 = (3 / 4) ** 2   # walk f3 = W1 -> W2 at u 0.75 with ease-in (u^2), Part B 'ease-in to the passing poses'
    WALK3 = lerp_pose(TP.W1, TP.W2, E3)
    L = []

    def add(action, pose, p, frame, label, views='FSB', draw_up=None, **kw):
        L.append((action, pose, views, only(p, views), draw_up, dict(frame=frame, label=label, **kw)))
    add('idle', 'I1', TP.I1, 0, 'I1 f0 exhale')
    add('idle', 'Ip', TP.Ip, 7, 'Ip f7 passing')
    add('idle', 'I2', TP.I2, 13, 'I2 f13 inhale top')
    add('breakA', 'A1', TP.A1, 2, 'A1 f2 gather')
    add('breakA', 'A2a', TP.A2a, 6, 'A2a f6 peek R')
    add('breakA', 'A2b', TP.A2b, 17, 'A2b f17 peek L')
    add('breakA', 'A3', TP.A3, 26, 'A3 f26 catch')
    # CHANGE tug-draw-order: front/back keep the stub UNDER the cloak (drawn above, the cut's jagged socket shows);
    # side draws the near stub ABOVE the hood (under it the raised stub is 100 % hidden).
    tug = [('S_stub-L', 'S_hood')]
    add('breakB', 'B1', TP.B1, 7, 'B1 f7 reach', draw_up=tug)
    add('breakB', 'B2', TP.B2, 12, 'B2 f12 tug', draw_up=tug)
    add('breakB', 'B3', TP.B3, 26, 'B3 f26 release')
    add('move', 'W1', TP.W1, 0, 'W1 f0 E_R')
    add('move', 'W2', TP.W2, 4, 'W2 f4 pass')
    add('move', 'W3', TP.W3, 8, 'W3 f8 E_L')
    add('move', 'W4', TP.W4, 12, 'W4 f12 pass')
    add('start', 'S1', ov(TP.W1, TP.S1o), 0, 'S1 f0 launch', note='W1 + S1 overlay')
    add('start', 'S2', ov(WALK3, TP.S2o), 3, 'S2 f3 catch-up', note='walk f3 (W1->W2 ease-in u^2) + S2 overlay')
    add('start', 'S3', TP.W2, 4, 'S3 f4 = walk', note='overlay 0 = W2 hand-off')
    add('stop', 'X1', TP.X1, 0, 'X1 f0 brace')
    add('stop', 'X2', TP.X2, 2, 'X2 f2 overshoot')
    add('stop', 'X3', TP.X3, 4, 'X3 f4 back-swing')
    for vname, vis in TP.Q0['F'].items():
        add('turn', 'Q0-' + vname.split('>')[1], with_visor(TP.W1, 'F', vis), None, f'Q0 {vname}', views='F', note='old-view walk W1, visor lead')
    for vname, vis in TP.Q0['S'].items():
        add('turn', 'Q0s-' + vname.split('>')[1], with_visor(TP.W1, 'S', vis), None, f'Q0 {vname}', views='S', note='old-view walk W1, visor lead')
    add('turn', 'Q0-none', TP.W1, None, 'Q0 (no visor)', views='B', note='back: no visor from behind, walk W1 unchanged')
    add('turn', 'Q1', ov(TP.W1, TP.Q1o), 0, 'Q1 f0 turn cell', note='F T-a / S T-b / B T-c, o = screen-left / from D,U')
    add('turn', 'Q2', ov(WALK3, TP.Q2o), 3, 'Q2 f3 overshoot', note='walk f3 + Q2 overlay')
    add('turn', 'Te-Q1', ov(TP.W1, TP.TeQ1o), 0, 'T-e Q1 reversal', views='S')
    add('turn', 'Te-Q2', ov(WALK3, TP.TeQ1o, -0.4), 3, 'T-e Q2 (-0.4 Q1)', views='S')
    add('turn', 'Tf-Q1', ov(TP.W1, TP.TfQ1o), 0, 'T-f Q1 reversal', views='FB', note='front: U->D, back: D->U')
    add('turn', 'Tf-Q2', ov(WALK3, TP.TfQ1o, -0.4), 3, 'T-f Q2 (-0.4 Q1)', views='FB')
    add('celebrate', 'K1', TP.K1, 3, 'K1 f3 dip')
    add('celebrate', 'spin', TP.SPIN, 5, 'spin f5-7 (side) / ramp f8 (back)', views='SB')
    add('celebrate', 'K2', TP.K2, 11, 'K2 f11 flare (back only)', views='B')
    add('celebrate', 'K3', TP.K3, 16, 'K3 f16 side-eye (front only)', views='F')
    return L


if __name__ == '__main__':
    main()

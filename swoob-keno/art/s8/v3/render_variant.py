# S8 v3 raft variant renderer. Run INSIDE Blender (keno-models.blend) with a global V in {'a','b','c'}:
#   V='a'; exec(open(r'...\art\s8\v3\render_variant.py').read())
# Writes art/s8/v3/<V>/ : idle_full.png, idle_above.png, foam.png, break_full/NNN.png, break_above/NNN.png
import bpy, bmesh, mathutils, math, os, random

sc = bpy.context.scene
ZW = 0.07
ROOT = r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoob-keno\art\s8\v3"
OUT = os.path.join(ROOT, V)
logs = [bpy.data.objects[f'raft_log_{i}'] for i in range(5)]

# rest pose of record (captured once, before any variant was applied)
if 'S8_REST' not in bpy.data.scenes[0]:
    bpy.data.scenes[0]['S8_REST'] = {o.name: list(o.location) + list(o.rotation_euler) + list(o.scale) for o in logs}
REST = {k: list(v) for k, v in bpy.data.scenes[0]['S8_REST'].items()}


def params(v):
    r = random.Random({'a': 11, 'b': 23, 'c': 37}[v])
    return [dict(sxz=r.uniform(0.94, 1.05), sy=r.uniform(0.985, 1.015), dy=r.uniform(-0.004, 0.004),
                 roll=math.radians(r.uniform(-2.5, 2.5)), tint=r.uniform(0.25, 0.75)) for _ in range(5)]


P = params(V)
POSE = {}
for i, o in enumerate(logs):
    lx, ly, lz, rx, ry, rz, sx, sy, sz = REST[o.name]
    p = P[i]
    POSE[o.name] = ((lx, ly + p['dy'], lz * p['sxz']), (rx, ry + p['roll'], rz), (sx * p['sxz'], sy * p['sy'], sz * p['sxz']))
    o['logtint'] = p['tint']


# ---- hand-made details: every variant gets exactly ONE silhouette detail + ONE surface detail (equal weight)
#   a: loose rope end (log 4)      + knot (log 1)
#   b: log 2 sticks out 3 cm front + worn front edge (log 3)
#   c: log 0 sticks out 3 cm front + knot (log 3)
DETAILS = {'a': dict(rope=True, stick=None, knot=(1, 0.12), wear=None),
           'b': dict(rope=False, stick=2, knot=None, wear=3),
           'c': dict(rope=False, stick=0, knot=(3, -0.05), wear=None)}[V]
for i, o in enumerate(logs):
    o['knot_on'] = 1.0 if DETAILS['knot'] and DETAILS['knot'][0] == i else 0.0
    o['knot_y'] = DETAILS['knot'][1] if DETAILS['knot'] and DETAILS['knot'][0] == i else 0.0
    o['wear_on'] = 1.0 if DETAILS['wear'] == i else 0.0
if DETAILS['stick'] is not None:
    n = logs[DETAILS['stick']].name
    L0, R0, S0 = POSE[n]
    POSE[n] = ((L0[0], L0[1] - 0.03, L0[2]), R0, S0)
rope_end = bpy.data.objects['raft_rope_end']
rope_end.hide_render = not DETAILS['rope']


def set_pose(o, dloc=(0, 0, 0), drot=(0, 0, 0)):
    L, R, S = POSE[o.name]
    o.location = (L[0] + dloc[0], L[1] + dloc[1], L[2] + dloc[2])
    o.rotation_euler = (R[0] + drot[0], R[1] + drot[1], R[2] + drot[2])
    o.scale = S


for o in logs:
    set_pose(o)
bpy.context.view_layer.update()

# ---- foam loop for this variant's rest pose
co, ev = [], []
for ob in logs:
    mw = ob.matrix_world; inv = mw.inverted(); bm = bmesh.new(); bm.from_mesh(ob.data)
    p0 = inv @ mathutils.Vector((0, 0, ZW + 0.002))
    nn = (inv.to_3x3().transposed() @ mathutils.Vector((0, 0, 1))).normalized()
    res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=p0, plane_no=nn, dist=1e-6)
    cut = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    base = len(co); idx = {}
    for e in cut:
        ev.append([base + idx.setdefault(v.index, len(idx)) for v in e.verts])
    tmp = [None] * len(idx)
    for v in bm.verts:
        if v.index in idx:
            tmp[idx[v.index]] = (mw @ v.co)[:]
    co += tmp; bm.free()
# keep foam only at the FRONT (camera side, -Y): along the log ends, not as an outline down the sides
ymin = min(c[1] for c in co)
keep = [e for e in ev if co[e[0]][1] < ymin + 0.09 and co[e[1]][1] < ymin + 0.09]
fo = bpy.data.objects['raft_foam']; fo.data.clear_geometry(); fo.data.from_pydata(co, keep, [])


def only(names, holdouts=()):
    for ob in bpy.data.objects:
        if ob.type == 'MESH':
            ob.hide_render = ob.name not in names and ob.name not in holdouts
            ob.is_holdout = ob.name in holdouts


def render(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.filepath = path; bpy.ops.render.render(write_still=True)


LOGN = tuple(o.name for o in logs)
sc.camera = bpy.data.objects['S8_cam']
only(('raft_foam',), holdouts=('S8_water',) + LOGN); render(os.path.join(OUT, 'foam.png'))

# ---- break: f0 rest, f1 crack, f2..f6 drift/tilt/sink, f7 gone (same motion as v2)
var = [(1.0, 1.0, 0.9), (0.7, 1.2, 1.1), (0.3, 0.8, 1.0), (0.8, 1.1, 1.15), (1.0, 0.9, 0.95)]
for f in range(8):
    for i, o in enumerate(logs):
        k = i - 2; dv, tv, zv = var[i]; sgn = (1 if k > 0 else -1 if k < 0 else (1 if i % 2 else -1))
        if f == 0:
            dl, dr = (0, 0, 0), (0, 0, 0)
        elif f == 1:
            dl, dr = (k * 0.006, 0, -0.018), (0, 0, 0)
        else:
            u = (f - 1) / 6.0
            dx = sgn * (abs(k) * 0.012 + 0.018) * dv * (0.3 + 0.7 * u) * min(1, u * 1.6); dx = max(-0.059, min(0.059, dx))
            dz = -(0.018 + 0.50 * zv * u * u)
            dl = (dx, 0, dz)
            dr = (math.radians(3) * k, math.radians(15) * tv * sgn * min(1, u * 1.3), math.radians(4) * sgn * u)
        set_pose(o, dl, dr)
    only(LOGN); render(os.path.join(OUT, 'break_full', f'{f:03d}.png'))
    only(LOGN, holdouts=('S8_water',)); render(os.path.join(OUT, 'break_above', f'{f:03d}.png'))
for o in logs:
    set_pose(o)
bpy.data.objects['S8_water'].is_holdout = True
print('variant', V, 'done')

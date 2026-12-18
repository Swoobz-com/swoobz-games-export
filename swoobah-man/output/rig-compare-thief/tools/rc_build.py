"""rc_build.py -- V1 (Tripo H3.1) / V2 (Meshy 7.1) thief meshes, cleaned exactly like the shipped cast, HAND-RIGGED
(Meshy's auto-rig refused both: "Pose estimation failed ... humanoid character with clearly defined limbs"), keyed with
ONE shared walk + idle, and rendered through the game's own scene (output/blender/cast.blend: camera 35 deg south,
the S35/S37 light rig of record, 512 RGBA, EEVEE). cast.blend is opened read-only and NEVER saved over.

    blender -b output/blender/cast.blend --python output/rig-compare-thief/tools/rc_build.py -- <v1|v2> <walk|idle|save> [D,L,U]

Writes output/rig-compare-thief/render/<v>/<clip>/<DIR>/fNNN.png  (raw, no post; rc_post.py adds the game's post).
Adapted COPIES of tools/blender-glb-cast.py helpers (matte_only, uv_pick, recolor_texture, half_torus) live below;
tools/blender-cast.py is exec'd read-only for the look functions (apply_s35_look, _gloss, _rim_shader_s37, lights).
"""
import bpy, bmesh, math, os, sys
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
RC = os.path.join(SM, 'output', 'rig-compare-thief')
G = {'__name__': 'rc_cast', '__file__': os.path.join(SM, 'tools', 'blender-cast.py')}
_argv = sys.argv; sys.argv = sys.argv[:sys.argv.index('--')] if '--' in sys.argv else sys.argv
exec(open(G['__file__'], encoding='utf-8').read(), G)
sys.argv = _argv

VERS = {'v1': {'glb': 'v1_tripo_raw.glb', 'rot_z': -90.0},   # Tripo faces +X (probe views) -> turn to -Y
        'v2': {'glb': 'v2_meshy_raw.glb', 'rot_z': 0.0}}      # Meshy already faces -Y
WALK = (1, 12)      # 12 frames, t = (f-1)/12, loops (frame 13 == frame 1)  -- the game's walk contract
IDLE = (101, 27)    # 27 frames = one 0.9 Hz breath at 24 fps (26.7 -> 27), t = (f-101)/27, loops
DIR_ROT = G['DIR_ROT']
V0_EMIT = {}


# ------------------------------------------------------------------ copies of the glb-cast helpers
def base_image(body):
    for m in body.data.materials:
        if not (m and m.use_nodes): continue
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                l = n.inputs['Base Color'].links
                if l and l[0].from_node.type == 'TEX_IMAGE': return l[0].from_node.image
    return None


def matte_only(body, rough=0.85):
    for m in body.data.materials:
        if not (m and m.use_nodes): continue
        nt = m.node_tree
        for n in nt.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                for nm in ('Roughness', 'Metallic', 'Specular IOR Level'):
                    if nm in n.inputs:
                        for l in list(n.inputs[nm].links): nt.links.remove(l)
                n.inputs['Roughness'].default_value = rough; n.inputs['Metallic'].default_value = 0.0
                if 'Specular IOR Level' in n.inputs: n.inputs['Specular IOR Level'].default_value = 0.12


def uv_pick(body, pick):
    img = base_image(body); w, h = img.size
    px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    me = body.data
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    vi = np.empty(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    xi = np.clip((uv[:, 0] % 1.0 * w).astype(int), 0, w - 1); yi = np.clip((uv[:, 1] % 1.0 * h).astype(int), 0, h - 1)
    c = px[yi, xi]; sel = pick(c[:, 0], c[:, 1], c[:, 2])
    return co[vi[sel]]


def recolor_texture(body, pick, to):
    img = base_image(body)
    px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px)
    a = px.reshape(-1, 4); sel = pick(a[:, 0], a[:, 1], a[:, 2]); a[sel, :3] = to
    img.pixels.foreach_set(px); img.update(); img.pack()
    print('  base texture recoloured', int(sel.sum()), 'px')


def half_torus(name, major, minor):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=12)
    from mathutils import Matrix
    sm = bpy.context.active_object; sm.name = name; sm.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
    bm = bmesh.new(); bm.from_mesh(sm.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.02], context='VERTS'); bm.to_mesh(sm.data); bm.free()
    for p in sm.data.polygons: p.use_smooth = True
    return sm


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ build
def import_clean(v):
    """import -> join -> face -Y -> NO plinth cut (see below) -> height 2, base -0.8, centred -> smooth."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RC, 'gen', VERS[v]['glb']))
    new = [o for o in bpy.data.objects if o not in before]
    ms = [o for o in new if o.type == 'MESH']
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = 'rc%s_mesh' % v
    from mathutils import Matrix
    mw = ob.matrix_world.copy(); ob.parent = None; ob.data.transform(mw); ob.matrix_world = Matrix.Identity(4)   # no ops: transform_apply
    # silently no-ops in a -b session opened on cast.blend (measured: bbox unchanged after it)
    rz = float(os.environ.get('RC_ROTZ', VERS[v]['rot_z']))
    co = np.array([vv.co[:] for vv in ob.data.vertices]); print('  pre-rot bbox', co.min(0).round(3), co.max(0).round(3), 'obj rot', tuple(ob.rotation_euler))
    ob.data.transform(Matrix.Rotation(math.radians(rz), 4, 'Z'))
    co = np.array([vv.co[:] for vv in ob.data.vertices]); print('  post-rot', rz, 'bbox', co.min(0).round(3), co.max(0).round(3))
    # The shipped rule (import_glb: vertices with xy-radius > 1.25x the mid-height radius are plinth) is REPORTED,
    # not applied: on both multiview meshes it flags only the cloak's flared HEM (bottom 5-10 %, see gen/views_probe.png,
    # neither mesh has a plinth), so applying it would amputate the hem.
    zmin, zmax = co[:, 2].min(), co[:, 2].max(); h0 = zmax - zmin
    r = np.hypot(co[:, 0], co[:, 1]); rmid = r[np.abs(co[:, 2] - (zmin + 0.5 * h0)) < 0.08 * h0].max()
    fl = r > 1.25 * rmid
    print('  plinth rule flags', int(fl.sum()), 'verts, z <=', round(float((co[fl, 2].max() - zmin) / h0), 3), 'of height -> NOT cut (hem flare)')
    sc = 2.0 / h0
    ob.data.transform(Matrix.Scale(sc, 4))
    co = np.array([vv.co[:] for vv in ob.data.vertices])
    ob.data.transform(Matrix.Translation((-(co[:, 0].max() + co[:, 0].min()) / 2, -(co[:, 1].max() + co[:, 1].min()) / 2, -0.8 - co[:, 2].min())))
    co = np.array([vv.co[:] for vv in ob.data.vertices]); print('  normalised bbox', co.min(0).round(3), co.max(0).round(3))
    for p in ob.data.polygons: p.use_smooth = True
    return ob


BONES = {   # name: (head, tail, parent) in the normalised body (height 2, base z -0.8, front -Y)
    'root':   ((0, 0, -0.80), (0, 0, -0.50), None),
    'pelvis': ((0, 0, -0.50), (0, 0, 0.10), 'root'),
    'chest':  ((0, 0, 0.10), (0, 0, 0.42), 'pelvis'),
    'head':   ((0, 0, 0.42), (0, 0, 1.20), 'chest'),
    'hem_P':  ((0.28, 0, -0.10), (0.32, 0, -0.80), 'pelvis'),
    'hem_N':  ((-0.28, 0, -0.10), (-0.32, 0, -0.80), 'pelvis'),
    'arm_P':  ((0.40, 0, 0.02), (0.72, 0, -0.18), 'chest'),
    'arm_N':  ((-0.40, 0, 0.02), (-0.72, 0, -0.18), 'chest'),
}


def zone_weights(co):
    """Zone weights measured on the vertex coordinates (memory rig-fused-ai-mesh): legs do not exist, so the lower
    cloak is split into two HEM halves blended 50/50 across the centre line; the arm nubs are the outermost band of
    the mid-body; head above the neck blend; torso in between. Every vertex ends normalised (no orphans)."""
    z = co[:, 2]; h = (z + 0.8) / 2.0; x = co[:, 0]; y = co[:, 1]
    head = smoothstep(0.50, 0.62, h)
    hem = 1.0 - smoothstep(0.20, 0.40, h)
    side = smoothstep(-0.22, 0.22, x)                       # 0 = -x side, 1 = +x side, 0.5 on the centre line
    torso = 1.0 - head - hem
    chest = torso * smoothstep(0.38, 0.52, h)
    pelvis = torso - chest
    # arm nubs: the outer 0.14 of the silhouette in the band h 0.22..0.52, near the side plane (|y| small)
    bands = np.round(h * 40).astype(int); xmax = {}
    for b in np.unique(bands):
        s = bands == b; xmax[b] = (x[s].min(), x[s].max())
    xlo = np.array([xmax[b][0] for b in bands]); xhi = np.array([xmax[b][1] for b in bands])
    band = smoothstep(0.14, 0.28, h) * (1 - smoothstep(0.44, 0.60, h)) * (1 - smoothstep(0.14, 0.42, np.abs(y)))   # r2: soft (r1 crumpled the nub base)
    armP = band * smoothstep(xhi - 0.34, xhi - 0.04, x) * (x > 0)
    armN = band * smoothstep(-(xlo + 0.34), -(xlo + 0.04), -x) * (x < 0)
    keep = 1.0 - armP - armN
    W = {'head': head * keep, 'chest': chest * keep, 'pelvis': pelvis * keep,
         'hem_P': hem * side * keep, 'hem_N': hem * (1 - side) * keep, 'arm_P': armP, 'arm_N': armN}
    tot = sum(W.values()); tot[tot < 1e-6] = 1.0
    return {k: w / tot for k, w in W.items()}


def rig(v, body):
    root = bpy.data.objects.new('rc%s_root' % v, None); bpy.context.collection.objects.link(root)
    arm_d = bpy.data.armatures.new('rc%s_arm' % v); arm = bpy.data.objects.new('rc%s_arm' % v, arm_d)
    bpy.context.collection.objects.link(arm); arm.parent = root
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    for n, (hd, tl, par) in BONES.items():
        eb = arm_d.edit_bones.new(n); eb.head = hd; eb.tail = tl; eb.roll = 0.0
    for n, (hd, tl, par) in BONES.items():
        if par: arm_d.edit_bones[n].parent = arm_d.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    arm_d.bones['root'].use_deform = False
    co = np.array([vv.co[:] for vv in body.data.vertices])
    W = zone_weights(co)
    body.parent = arm
    for n, w in W.items():
        vg = body.vertex_groups.new(name=n)
        for val in np.unique(np.round(w, 3)):
            if val <= 0.0005: continue
            idx = np.where(np.round(w, 3) == val)[0].tolist()
            vg.add(idx, float(val), 'REPLACE')
    mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
    s = sum(W.values())
    print('  weights: unweighted %d, sum range %.3f..%.3f, per-zone verts > 0.5:' % (int((s < 0.5).sum()), s.min(), s.max()),
          {k: int((w > 0.5).sum()) for k, w in W.items()})
    for pb in arm.pose.bones: pb.rotation_mode = 'XYZ'
    return root, arm


def visor(v, body, arm):
    """The shipped rule, verbatim numbers: cyan texels -> L/R eye centroids -> texels painted dark -> emissive eye
    spheres + smile at the centroids (x*1.08, y-0.10, z+0.01) with the S37 face scales. FRONT texels only (y < 0):
    Tripo painted a second face on the BACK (Janus), which the centroid must not average in."""
    cy = lambda r_, g_, b_: (b_ > 0.25) & (g_ > 0.25) & (r_ < 0.5 * g_)
    pts = uv_pick(body, cy)
    front = pts[pts[:, 1] < 0]; back = pts[pts[:, 1] >= 0]
    print('  cyan texel loops: front', len(front), 'back', len(back), '(back > 0 = a painted face on the back)')
    L = front[front[:, 0] < 0].mean(0); R = front[front[:, 0] > 0].mean(0)
    recolor_texture(body, cy, (0.004, 0.004, 0.006))
    E = G['S37_E']
    v0m = bpy.data.objects['thiefglb_eye0'].data.materials[0]      # V0's eyes use 'thiefglb_visor.005' (#10e0e0), NOT
    sc_ = bpy.context.scene; V0_EMIT.clear()                        # 'thiefglb_visor' (#40e0e0) -- measured, r1 used the wrong one
    for f in range(WALK[0], WALK[0] + WALK[1] + 1):
        sc_.frame_set(f); V0_EMIT[f] = float(v0m.node_tree.nodes['EMIT'].inputs['Strength'].default_value)
    sc_.frame_set(1)
    print('  V0 visor strength per walk frame', [round(x, 3) for x in V0_EMIT.values()])
    vis = v0m.copy(); vis.name = 'rc%s_visor' % v
    if vis.node_tree.animation_data: vis.node_tree.animation_data_clear()
    parts = []
    for i, c in enumerate((L, R)):
        e = G['sphere']('rc%s_eye%d' % (v, i), 0.14, 24, 16, loc=(float(c[0]) * 1.08, float(c[1]) - 0.10, float(c[2]) + 0.01))
        e.scale = (E['thief_eye_scale'], 0.5, E['thief_eye_scale']); parts.append(e)
    mid = (L + R) / 2
    sm = half_torus('rc%s_smile' % v, 0.26, 0.045)
    sm.location = (float(mid[0]), float(mid[1]) - 0.08, float(mid[2]) - 0.14)
    sm.scale = (E['thief_smile_scale'], 0.5, 0.7 * E['thief_smile_scale']); parts.append(sm)
    for o in parts:
        o.data.materials.clear(); o.data.materials.append(vis)
        o.parent = arm
        vg = o.vertex_groups.new(name='head'); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
        md = o.modifiers.new('Armature', 'ARMATURE'); md.object = arm
    print('  eyes at', L.round(3), R.round(3))
    return vis, {'front_cyan_loops': int(len(front)), 'back_cyan_loops': int(len(back))}


def look(body):
    """The thief's S35 + S37 material treatment, same calls apply_s35_look/apply_s37_look make on thiefglb_mesh."""
    S35_E, S37_E = G['S35_E'], G['S37_E']
    matte_only(body)
    for m in body.data.materials:
        G['_gloss'](m, S35_E['t_rough'], None, S35_E['t_coat'], S35_E['t_coat_rough'])
        G['_rim_shader_s37'](m, G['S37_RIM_HEX'], S37_E['t_rimshade'], S37_E['t_rim_pow'], S37_E['t_rim_lo'])


# ------------------------------------------------------------------ the shared keys (identical for V1 and V2)
def K(arm, f, bone, rot=None, loc=None, scl=None):
    pb = arm.pose.bones[bone]
    if rot is not None:
        pb.rotation_euler = tuple(math.radians(a) for a in rot); pb.keyframe_insert('rotation_euler', frame=f)
    if loc is not None:
        pb.location = loc; pb.keyframe_insert('location', frame=f)
    if scl is not None:
        pb.scale = scl; pb.keyframe_insert('scale', frame=f)


def key_walk(arm, vis):
    a, n = WALK
    emit = vis.node_tree.nodes['EMIT'].inputs['Strength']
    for i in range(n + 1):
        f = a + i; t = i / n; ph = 2 * math.pi * t; s1, s2 = math.sin(ph), math.sin(2 * ph)
        beat = 0.5 - 0.5 * math.cos(2 * ph)                                  # two footfalls a cycle
        # bone-local axes: root/pelvis/chest/head point +Z, so local Y = world Z (twist), local X = world X (nod),
        # local Z = world -Y (roll about the facing axis)
        K(arm, f, 'root', rot=(0, 0, 3.0 * -s1), loc=(0.03 * s1, 0.07 * beat, 0))   # roll, sway, bob (local Y = up)
        K(arm, f, 'pelvis', rot=(0, 5.0 * s1, 0))                             # hips twist with the stride
        K(arm, f, 'chest', rot=(2.5 * beat, -4.0 * s1, 0))                    # counter-twist, lean on the beats
        K(arm, f, 'head', rot=(3.0 * math.sin(2 * ph - 1.0), 3.0 * math.sin(ph - 0.6), 0))   # lagged nod + turn
        K(arm, f, 'hem_P', rot=(12.0 * s1, 0, 0))                             # the "legs": cloak halves step
        K(arm, f, 'hem_N', rot=(-12.0 * s1, 0, 0))
        K(arm, f, 'arm_P', rot=(-10.0 * s1, 0, 0))                            # arm nubs counter-swing (r2: 15 -> 10)
        K(arm, f, 'arm_N', rot=(10.0 * s1, 0, 0))
        emit.default_value = V0_EMIT[f]; emit.keyframe_insert('default_value', frame=f)   # V0's own per-frame visor strength


def key_idle(arm, vis):
    a, n = IDLE
    emit = vis.node_tree.nodes['EMIT'].inputs['Strength']
    for i in range(n + 1):
        f = a + i; t = i / n; ph = 2 * math.pi * t; s = math.sin(ph)
        K(arm, f, 'root', rot=(0, 0, 0), loc=(0, 0.012 * s, 0))
        K(arm, f, 'pelvis', rot=(0, 0, 0))
        K(arm, f, 'chest', rot=(0, 0, 0), scl=(1 - 0.012 * s, 1 + 0.025 * s, 1 - 0.012 * s))   # the breath (local Y = up)
        K(arm, f, 'head', rot=(2.0 * math.sin(ph - 0.5), 1.5 * math.sin(ph - 1.2), 0))
        K(arm, f, 'hem_P', rot=(2.0 * math.sin(ph - 1.5), 0, 0))
        K(arm, f, 'hem_N', rot=(2.0 * math.sin(ph - 1.5), 0, 0))
        K(arm, f, 'arm_P', rot=(5.0 * math.sin(ph + 0.4), 0, 0))
        K(arm, f, 'arm_N', rot=(5.0 * math.sin(ph + 0.4), 0, 0))
        emit.default_value = V0_EMIT[WALK[0]]; emit.keyframe_insert('default_value', frame=f)   # V0 idle = walk f0 held


def build(v):
    G['apply_s35_look'](); G['s35_body_exposure']('thiefglb'); G['s37_body_exposure']('thiefglb')   # the thief's light
    body = import_clean(v)
    look(body)
    root, arm = rig(v, body)
    vis, face = visor(v, body, arm)
    key_walk(arm, vis); key_idle(arm, vis)
    mine = {root, arm, body} | set(arm.children_recursive)
    for o in bpy.data.objects:
        if o in mine or o.type in ('CAMERA',): continue
        if o.type == 'LIGHT' and o.parent is None: continue
        o.hide_render = True
        if o.name.endswith('_root'): o.delta_location = (99, 99, 0)    # parks parented lamps (warden glow) like render()
    for o in mine: o.hide_render = False
    return root, arm, body, face


def render(v, root, clip, dirs):
    a, n = WALK if clip == 'walk' else IDLE
    sc = bpy.context.scene
    for d in dirs.split(','):
        root.delta_rotation_euler = (0, 0, math.radians(DIR_ROT[d]))
        od = os.path.join(RC, 'render', v, clip, d); os.makedirs(od, exist_ok=True)
        for i in range(n):
            sc.frame_set(a + i); sc.render.filepath = os.path.join(od, 'f%03d.png' % i); bpy.ops.render.render(write_still=True)
        print('rendered', v, clip, d, n)


def render_v0(dirs):
    """V0 = the shipped thief, re-rendered into THIS folder exactly the way `blender-cast.py rewalk thiefglb D,U,L`
    does it (same keys: animate() with GLB_SPEC over WALK_FRAMES 12; same look + light calls; other roots parked),
    so all three versions pass through one scene state and one post. Nothing is written outside output/rig-compare-thief."""
    root = bpy.data.objects['thiefglb_root']
    G['animate'](root, dict(G['SPECS']['glb']), 12)
    sc = bpy.context.scene
    roots = {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}
    for k, o in roots.items():
        o.hide_render = (k != 'thiefglb')
        for c in o.children_recursive: c.hide_render = (k != 'thiefglb') or c.name.endswith('_cutter')
        o.delta_location = (0, 0, 0) if k == 'thiefglb' else (99, 99, 0)
    G['apply_s35_look'](); G['s35_body_exposure']('thiefglb'); G['s37_body_exposure']('thiefglb')
    for d in dirs.split(','):
        root.delta_rotation_euler = (0, 0, math.radians(DIR_ROT[d]))
        od = os.path.join(RC, 'render', 'v0', 'walk', d); os.makedirs(od, exist_ok=True)
        for f in range(1, 13):
            sc.frame_set(f); sc.render.filepath = os.path.join(od, 'f%03d.png' % (f - 1)); bpy.ops.render.render(write_still=True)
        print('rendered v0 walk', d, 12)


if ARGS and ARGS[0] == 'v0':
    render_v0(ARGS[2] if len(ARGS) > 2 else 'D,L,U')
elif ARGS:
    v, what = ARGS[0], ARGS[1]
    root, arm, body, face = build(v)
    import json
    json.dump(face, open(os.path.join(RC, 'rig', '%s_face.json' % v), 'w'))
    if what == 'save':
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RC, 'rig', 'rc_%s.blend' % v), copy=True)
        print('SAVED')
    elif what == 'probe':          # rest + walk extremes, D and L, small, for looking at deformation
        for f, tag in ((1, 'rest'), (4, 'walk_q'), (10, 'walk_3q'), (107, 'idle_peak')):
            for d in ('D', 'L'):
                root.delta_rotation_euler = (0, 0, math.radians(DIR_ROT[d]))
                bpy.context.scene.frame_set(f)
                bpy.context.scene.render.filepath = os.path.join(RC, 'rig', 'probe_%s_%s_%s.png' % (v, tag, d))
                bpy.ops.render.render(write_still=True)
    else:
        render(v, root, what, ARGS[2] if len(ARGS) > 2 else 'D,L,U')

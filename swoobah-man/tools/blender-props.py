"""blender-props.py -- THE ROPE (falls, then hangs) and THE PELLETS as Blender props in the cast's scene.

    python tools/blender-mcp.py run tools/blender-props.py            # live: builds rope + pellets, renders stills, saves cast.blend
    blender -b output/blender/cast.blend --python tools/blender-props.py -- render rope_drop 30
    blender -b output/blender/cast.blend --python tools/blender-props.py -- render rope_hang 30
    blender -b output/blender/cast.blend --python tools/blender-props.py -- render pellets 1

ROPE: a thick basalt rope (dark matte stone, big soft twist ridges — no braid frequency at 28 px, S28 lesson)
with EMISSIVE magma seams spiralling along it. Geometry: one Bezier path = straight shaft from above the frame
down to the landing square + a flat spiral coil on the square; the rope is a bevelled curve; the seams are a
thinner emissive curve offset along the same path. Two clips, 30 frames each, same camera as the cast:
  rope_drop  — the rope falls in from above (root z 4.5 -> 0, ease-in), the coil lands with a squash and settles
  rope_hang  — the landed pose sways (frame 31 == frame 1), the seams pulse
The coil centre is at the origin, so the engine's anchor (ROPE_ART_ANCHOR_*) = the coil centre in every frame.

PELLETS: dot = gold sphere (#ffd94a, matte, warm rim) radius 0.14 cell; power = 0.30 cell sphere + a soft
emissive ring. Rendered once each (the engine already levitates + shadows them), 96 px box, camera-matched.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector

SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
# keep the cast script's own `-- render` block from firing on OUR args: hide them during the exec
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if '--' in sys.argv: sys.argv = sys.argv[:sys.argv.index('--')]
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())

ROPE = {'stone': '#463a4c', 'stone_dark': '#1a1420', 'magma': '#ff4a10', 'gold': '#ffd94a', 'gold_dark': '#b8901c'}


def rope_path(name, coil_turns=2.3, coil_r=0.78, shaft_h=5.0, pts_per_turn=24):
    """Points along the rope: shaft (top, straight, slightly bowed) then a flat spiral coil at z~0."""
    pts = []
    n_shaft = 24
    for i in range(n_shaft):
        t = i / (n_shaft - 1)
        z = shaft_h * (1 - t) + 0.12
        x = 0.06 * math.sin(t * math.pi)            # a gentle bow
        pts.append((x, -0.35 * (1 - t) - 0.15, z))     # comes in from a little in front (-Y = toward camera)
    n_coil = int(coil_turns * pts_per_turn)
    for i in range(n_coil):
        a = 2 * math.pi * i / pts_per_turn
        r = coil_r * (1 - 0.30 * i / n_coil)         # spiral inward
        pts.append((r * math.cos(a + math.pi / 2), r * math.sin(a + math.pi / 2), 0.14 + 0.13 * math.sin(a * 0.5) ** 2 - 0.12 * i / n_coil))   # loops pile over each other
    return pts


def curve_from_points(name, pts, bevel_depth, resolution=12, mat=None):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    for p, (x, y, z) in zip(sp.points, pts): p.co = (x, y, z, 1.0)
    sp.use_endpoint_u = True; sp.order_u = 4
    cu.bevel_depth = bevel_depth; cu.bevel_resolution = 6; cu.resolution_u = resolution; cu.use_fill_caps = True
    ob = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(ob)
    if mat: ob.data.materials.append(mat)
    return ob


def build_rope():
    for o in [o for o in bpy.data.objects if o.name.startswith('rope')]: bpy.data.objects.remove(o, do_unlink=True)
    root = bpy.data.objects.new('rope_root', None); bpy.context.collection.objects.link(root)
    stone = mat_matte('rope_stone', ROPE['stone'], ROPE['stone_dark'], roughness=0.95, spec=0.05)
    magma = mat_emissive('rope_magma', ROPE['magma'], 5.0)
    pts = rope_path('rope')
    body = curve_from_points('rope_body', pts, 0.15, mat=stone)
    # twist ridges: a Displace along a procedural wave gives 3 soft ridges per turn, not a braid
    tex = bpy.data.textures.new('rope_twist', 'WOOD'); tex.wood_type = 'BANDNOISE'; tex.noise_basis_2 = 'SIN'; tex.noise_scale = 0.35; tex.turbulence = 2.0
    body_mesh = body  # curve object; displacement via modifier on the curve is not supported: convert to mesh
    bpy.context.view_layer.objects.active = body; body.select_set(True); bpy.ops.object.convert(target='MESH')
    body = bpy.context.active_object; body.name = 'rope_body'
    disp = body.modifiers.new('twist', 'DISPLACE'); disp.texture = tex; disp.strength = 0.05; disp.mid_level = 0.5; disp.texture_coords = 'LOCAL'
    subsurf(body, 1)
    for p in body.data.polygons: p.use_smooth = True
    # magma seams: two thin emissive curves wound around the body path
    for k in range(3):
        seam_pts = []
        for i, (x, y, z) in enumerate(pts):
            a = 2 * math.pi * (i / 4.0) + k * 2 * math.pi / 3
            seam_pts.append((x + 0.16 * math.cos(a), y + 0.16 * math.sin(a), z))
        curve_from_points('rope_seam%d' % k, seam_pts, 0.028, mat=magma)
    for o in [o for o in bpy.data.objects if o.name.startswith('rope_') and o != root]: o.parent = root
    return root, {'body': body, 'emit': magma}


def animate_rope(root, spec):
    sc = bpy.context.scene; emit = spec['emit'].node_tree.nodes['EMIT']
    # DROP: frames 1..30 — falls from z 4.5, lands at frame 14, squash, settles by 26
    for f in range(1, FRAMES + 1):
        t = (f - 1) / (FRAMES - 1)
        if f <= 14:
            q = (f - 1) / 13; z = 2.1 * (1 - q * q)          # ease-in fall (starts just above the tile: the coil is visible falling from frame 1)
            sq = 1.0
        else:
            u = (f - 14) / 16; z = 0.0
            sq = 1.0 + 0.22 * math.exp(-4 * u) * math.cos(2 * math.pi * 1.2 * u)   # landing squash that rings down
        root.location = (0, 0, z); root.scale = (sq, sq, 2 - sq)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('scale', frame=f)
        emit.inputs['Strength'].default_value = 5.0 * (1 + 0.8 * (1 if 14 <= f <= 18 else 0) * math.exp(-(f - 14) / 3))
        emit.inputs['Strength'].keyframe_insert('default_value', frame=f)
    # HANG: frames 41..71 — sway + seam pulse, frame 71 == frame 41
    for f in range(41, 41 + FRAMES + 1):
        ph = 2 * math.pi * (f - 41) / FRAMES
        root.location = (0.015 * math.sin(ph), 0, 0); root.rotation_euler = (0, math.radians(1.5) * math.sin(ph), 0); root.scale = (1, 1, 1)
        root.keyframe_insert('location', frame=f); root.keyframe_insert('rotation_euler', frame=f); root.keyframe_insert('scale', frame=f)
        emit.inputs['Strength'].default_value = 5.0 * (1 + 0.3 * (0.5 - 0.5 * math.cos(ph)))
        emit.inputs['Strength'].keyframe_insert('default_value', frame=f)
    sc.frame_set(1)


def build_pellets():
    for o in [o for o in bpy.data.objects if o.name.startswith('pellet')]: bpy.data.objects.remove(o, do_unlink=True)
    gold = mat_matte('pellet_gold', ROPE['gold'], ROPE['gold_dark'], roughness=0.6, spec=0.3)
    ring = mat_emissive('pellet_ring', ROPE['gold'], 2.5)
    out = {}
    for nm, r in (('pellet_dot', 0.28), ('pellet_power', 0.60)):
        root = bpy.data.objects.new(nm + '_root', None); bpy.context.collection.objects.link(root); root.delta_location = (99, 99, 0)
        s = sphere(nm + '_ball', r, 48, 32); s.data.materials.append(gold); s.parent = root
        if nm == 'pellet_power':
            bpy.ops.mesh.primitive_torus_add(major_radius=r + 0.16, minor_radius=0.035, major_segments=64, minor_segments=12)
            t = bpy.context.active_object; t.name = nm + '_ring'; t.rotation_euler = (math.radians(90 - 35), 0, 0)   # faces the camera
            for p in t.data.polygons: p.use_smooth = True
            t.data.materials.append(ring); t.parent = root
        out[nm] = root
    return out


COIL_TURNS, COIL_R, PTS_PER_TURN = 3.0, 0.82, 24   # whole turns: the spiral ends at the BACK (+Y), so the shaft rises behind the ring and the hole stays open to the camera
CONTACT_F, PILE_F = 10, 22          # the free end touches the ground at frame 10; the coil is fully laid by frame 22


def spiral_points():
    """The laid coil from the INSIDE out (s=0 = the rope's free end, which lands first), with a running arc length."""
    n = int(COIL_TURNS * PTS_PER_TURN); pts = []; L = [0.0]
    for i in range(n):
        a = 2 * math.pi * i / PTS_PER_TURN
        r = COIL_R * (0.58 + 0.42 * i / n)            # a RING coil with a HOLE: the board shows through the centre (the gate's dead core is 'a dark well'), the loops are dense from 0.42 R outward (the annulus)
        z = 0.10 + 0.05 * (i / n) + 0.02 * math.sin(a * 0.5) ** 2   # FLAT and THIN: at 35 degrees the near rim shifts up ~height*cos(35) on screen; the hole (0.32 cell) must stay open over the gate's 0.165-cell core: the loops stack upward (the S28 reference coil is a pile); seen from 35 degrees a flat spiral is squashed and the annulus shows the board
        # stretched 1.7x in DEPTH (Y): the camera sits at 35 degrees, so a circular coil projects as a flat ellipse and its hole
        # closes on screen; this ellipse projects ROUND, and the hole stays open over the gate's core sample
        pts.append(Vector((r * math.cos(a + math.pi / 2), 1.7 * r * math.sin(a + math.pi / 2), z)))
        if i: L.append(L[-1] + (pts[-1] - pts[-2]).length)
    return pts, L


def rope_path_frame(f, shaft_len=5.0):
    """Centreline at frame f. Before contact: straight vertical, free end descending. After: the landed length
    grows along the spiral; the vertical part stands on the point where the rope leaves the ground."""
    sp, L = spiral_points(); coil_len = L[-1]
    if f <= CONTACT_F:
        q = (f - 1) / (CONTACT_F - 1); zend = 2.6 * (1 - q * q)       # ease-in fall
        lam = 0.0
    else:
        zend = 0.0
        u = min(1.0, (f - CONTACT_F) / (PILE_F - CONTACT_F)); lam = coil_len * (u * u * (3 - 2 * u))   # smoothstep pile-up
    pts = []
    # landed part: spiral points with arc length < lam
    foot = Vector((0, 0, 0.12)); k = 0
    for i, p in enumerate(sp):
        if L[i] <= lam: pts.append((p.x, p.y, p.z)); foot = p; k = i
        else: break
    # vertical part from the foot upward, slightly buckling in the frames after contact
    n_v = 26; wob = 0.10 * max(0.0, 1 - abs(f - (CONTACT_F + 3)) / 6.0)
    for j in range(n_v):
        t = j / (n_v - 1); z = foot.z + zend + t * shaft_len
        bx = wob * math.sin(t * 9.0 + f * 0.7) * (1 - t)
        by = -0.15 * t
        pts.append((foot.x + bx + 0.06 * math.sin(t * math.pi), foot.y + by, z))
    return pts


def build_rope_frame(f):
    for o in [o for o in bpy.data.objects if o.name.startswith('rope')]: bpy.data.objects.remove(o, do_unlink=True)
    for m in [m for m in bpy.data.materials if m.name.startswith('rope_') and m.users == 0]: bpy.data.materials.remove(m)
    root = bpy.data.objects.new('rope_root', None); bpy.context.collection.objects.link(root)
    for nm in ('rope_stone', 'rope_magma'):
        old = bpy.data.materials.get(nm)
        if old and old.users == 0: bpy.data.materials.remove(old)
    stone = mat_matte('rope_stone_' + str(f), ROPE['stone'], ROPE['stone_dark'], roughness=0.95, spec=0.05)
    magma = mat_emissive('rope_magma_' + str(f), ROPE['magma'], 5.0)
    flare = 1 + 0.9 * math.exp(-max(0, f - CONTACT_F) / 3.0) * (1 if f >= CONTACT_F else 0)
    magma.node_tree.nodes['EMIT'].inputs['Strength'].default_value = 5.0 * flare
    pts = rope_path_frame(f)
    body = curve_from_points('rope_body', pts, 0.14, mat=stone)   # thick: the coil must be OPAQUE inside the rope's footprint (gate 7b samples the annulus; the engine's gold halo must not show through)
    tex = bpy.data.textures.get('rope_twist')
    if not tex:
        tex = bpy.data.textures.new('rope_twist', 'WOOD'); tex.wood_type = 'BANDNOISE'; tex.noise_basis_2 = 'SIN'; tex.noise_scale = 0.35; tex.turbulence = 2.0
    bpy.context.view_layer.objects.active = body; body.select_set(True); bpy.ops.object.convert(target='MESH')
    body = bpy.context.active_object; body.name = 'rope_body'
    disp = body.modifiers.new('twist', 'DISPLACE'); disp.texture = tex; disp.strength = 0.05; disp.mid_level = 0.5; disp.texture_coords = 'LOCAL'
    subsurf(body, 1)
    for p in body.data.polygons: p.use_smooth = True
    for k in range(3):
        seam_pts = []
        for i, (x, y, z) in enumerate(pts):
            a = 2 * math.pi * (i / 4.0) + k * 2 * math.pi / 3
            seam_pts.append((x + 0.145 * math.cos(a), y + 0.145 * math.sin(a), z))
        curve_from_points('rope_seam%d' % k, seam_pts, 0.022, mat=magma)
    for o in [o for o in bpy.data.objects if o.name.startswith('rope_') and o != root]: o.parent = root
    # landing squash on the laid coil (scale z on the root, rings down)
    if f > CONTACT_F:
        u = (f - CONTACT_F) / 16.0; sq = 1.0 + 0.16 * math.exp(-4 * u) * math.cos(2 * math.pi * 1.2 * u)
        root.scale = (sq, sq, 2 - sq)
    return root


def render_rope_physics(out_name, f0, f1, res=512):
    """DROP with real falling: geometry rebuilt per frame. HANG = the landed pose (f >= PILE_F) swaying."""
    sc = bpy.context.scene; sc.render.resolution_x = sc.render.resolution_y = res
    for k, o in {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}.items():
        if k != 'rope':
            o.hide_render = True
            for c in o.children_recursive: c.hide_render = True
            o.delta_location = (99, 99, 0)
    warm = bpy.data.objects['under_warm'].data; warm.energy = 650; warm.color = (1.0, 0.52, 0.22)
    od = os.path.join(OUT, out_name); os.makedirs(od, exist_ok=True)
    for i, f in enumerate(range(f0, f1 + 1)):
        if out_name.startswith('rope_hang'):
            root = build_rope_frame(PILE_F + 20)
            ph = 2 * math.pi * i / FRAMES
            root.location = (0.015 * math.sin(ph), 0, 0); root.rotation_euler = (0, math.radians(1.5) * math.sin(ph), 0)
            bpy.data.materials['rope_magma_' + str(PILE_F + 20)].node_tree.nodes['EMIT'].inputs['Strength'].default_value = 5.0 * (1 + 0.3 * (0.5 - 0.5 * math.cos(ph)))
        else:
            root = build_rope_frame(f)
        sc.render.filepath = os.path.join(od, 'f%03d.png' % i); bpy.ops.render.render(write_still=True)
    print('rendered', out_name, f1 - f0 + 1)


def render_prop(who, out_name, f0, f1, res=512):
    sc = bpy.context.scene; sc.render.resolution_x = sc.render.resolution_y = res
    roots = {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}
    for k, o in roots.items():
        o.hide_render = (k != who)
        for c in o.children_recursive: c.hide_render = (k != who) or c.name.endswith('_cutter')
        o.delta_location = (0, 0, 0) if k == who else (99, 99, 0)
    warm = bpy.data.objects['under_warm'].data; warm.energy = 650; warm.color = (1.0, 0.52, 0.22)
    od = os.path.join(OUT, out_name); os.makedirs(od, exist_ok=True)
    for i, f in enumerate(range(f0, f1 + 1)):
        sc.frame_set(f); sc.render.filepath = os.path.join(od, 'f%03d.png' % i); bpy.ops.render.render(write_still=True)
    print('rendered', out_name, f1 - f0 + 1)


if ARGS:
    a = ARGS
    if a[0] == 'render':
        n = int(a[2]) if len(a) > 2 else FRAMES
        if a[1] == 'rope_drop': render_rope_physics('rope_drop', 1, n)
        elif a[1] == 'rope_hang': render_rope_physics('rope_hang', 1, n)
        elif a[1] == 'pellets':
            render_prop('pellet_dot', 'pellet_dot', 1, 1, res=256); render_prop('pellet_power', 'pellet_power', 1, 1, res=256)
else:
    build_pellets()
    for f in (1, 6, 10, 12, 14, 17, 22, 30):
        render_rope_physics('rope_phys_f%02d' % f, f, f)
    bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 512
    from bpy_extras.object_utils import world_to_camera_view as w2c
    v = w2c(bpy.context.scene, bpy.context.scene.camera, Vector((0, 0, 0)))
    import json; json.dump({'origin_frac_x': round(v.x, 4), 'origin_frac_y_from_top': round(1 - v.y, 4), 'res': 512},
                           open(os.path.join(OUT, 'rope-anchor.json'), 'w'), indent=1)
    print('ORIGIN in frame: x', round(v.x, 4), 'y_from_top', round(1 - v.y, 4))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'cast.blend'))
    print('PROPS STILLS DONE')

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

ROPE = {'stone': '#7a5a58', 'stone_dark': '#2e1e24', 'magma': '#ff5010', 'gold': '#ffd94a', 'gold_dark': '#b8901c'}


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


#
# S37 . THE ROPE, REBUILT AS A ROPE
# Two judges read the shipped prop as a PADLOCK at its true size (docs/COHESION-S37-reviewer.md 4a,
# docs/COHESION-S37-taste.md change 5): a squarish plate, a round hole, four studs, a stub. Three
# causes, all of them geometry, none of them shading:
#   1  the coil was stretched 1.7x in DEPTH so that it would project ROUND -- i.e. a face-on circle
#      drawn on a 60 deg board. A coil lying on the floor is an ELLIPSE: build a circle, let the
#      camera foreshorten it, and take the board's plane OUT of the engine (ROPE_ART_PLANE_FOLLOW).
#   2  the shaft was a third of the prop's height, so nothing anywhere read as LENGTH.
#   3  the tube was smooth, so nothing at any size said "rope".
# The rebuild: a true circular coil whose loops NEST and stack in z (what a dropped rope does), a
# shaft 1.30 cells long that leaves the frame through the sheet's baked top fade, and a real
# 3-strand braid whose pitch measures 4.5 px ON SCREEN -- Tim's frequency law from S28 applied at
# the size the thing is drawn instead of the size it is rendered.
#
# THE RATIO THAT IS NOT FREE. _qa-xl-play.mjs samples this object at three fixed radii, in cells:
#   core     0    .. 0.165   must be the HOLE (7b: dead = a dark well, live = the engine's halo)
#   annulus  0.341.. 0.451   must be rope INK (1b contrast, 7a dead->live distance)
#   footprint          0.55  >= 60 % of it must change when the rope appears (1b coverage)
# The coil's ink is drawn 1.35 cells wide, so its outer ink radius is 0.675 cells and its INNER ink
# radius has to land between 0.287 (= 0.165 / sin 35 deg, so the foreshortened hole still clears the
# core) and 0.341 (so the annulus is never sampled inside the hole). That 19 % window is what fixes
# r_in/r_out/strand_off below: a coil that spirals outward, the way the S32 one did, widens the ink
# band until one end of the window is violated. These loops nest instead.
S37_ROPE = {
    # ── THE COIL. r/tube are NOT free: _qa-xl-play.mjs samples this object at fixed radii IN CELLS
    #    (core 0-0.165, ink annulus 0.341-0.451, footprint 0.55) and the engine draws the coil
    #    1.35 cells wide, so the outer ink radius is 0.675 cells and the INNER ink radius has to sit
    #    between 0.287 (= 0.165/sin35, so the foreshortened hole still clears 7b's core sample) and
    #    0.341 (so the annulus is never sampled inside the hole). That fixes (r-T)/(r+T) >= 0.452,
    #    which in turn CAPS the cord's on-screen thickness at 1.35 x T/(r+T) = 0.355 cells. At the
    #    desktop's 27.5 px/cell that is 9.8 px and there is no geometry that makes it more --
    #    a fatter cord closes the hole and 7b's dead core stops being a dark well.
    # ── AND THE COIL IS SMALL IN THE RENDER ON PURPOSE. This is the arithmetic that finally makes
    #    the thing read. The engine normalises the COIL to 1.35 cells, so the cord's length IN CELLS
    #    is (frame height above the anchor) / (coil ink width) x 1.35 -- shrink the coil in world and
    #    the cord gets longer on the board for free, while its THICKNESS does not change at all,
    #    because thickness is 1.35 x T/(r+T), a pure ratio. Take 1 built the coil at r+T = 0.795 and
    #    got a 1.79-cell cord: an 5:1 object that read as a chess pawn at 37 px
    #    (output/rope-s37/rope-board-scale.png, takes 1-2). At r+T = 0.535 the same cord is 2.6 cells
    #    long and still 9.4 px thick -- 8:1, which is a rope.
    'r_in': 0.385, 'r_out': 0.400,
    'tube_off': 0.063, 'tube_r': 0.072,   # composite tube 0.135; off < r so the cord is solid
    'z_in': 0.124, 'z_out': 0.293,        # 0.362 -> 0.440: the two turns now stack a full 1.3 tube
                                          # diameters, which is what makes the loop CROSS readably
                                          # as two strands instead of merging into one torus
    'turns': 2.0,                         # WHOLE turns: the free end lands at +Y and the shaft
                                          # leaves at +Y, i.e. BEHIND the ring, hole open to camera
    'pts_per_turn': 30,
    'strands': 3,                         # <= 5. S28: 20 strands at 15 px is noise, not braid
    'pitch': 0.163,                       # 0.310 -> 0.245: braid pitch measured AT THE ENGINE'S
                                          # DRAWN SIZE is now 5.8 px on desktop (was 7.6), the
                                          # 5-6 px the re-review asked for
    'seam_off': 0.129, 'seam_r': 0.030,   # rides the groove and pokes out of the 0.205 tube
    # ── THE HOOK. The re-review's fourth point: nothing said where the rope came FROM, so a bright
    #    stem going nowhere read as a stem going nowhere. There is now a forged basalt ring at the
    #    top of the frame with the cord threaded through it and folded back into a short tail. It is
    #    STATIC in every frame of both clips, including the drop -- the ring is what the rope is
    #    thrown from, so it is already there while the free end is still falling.
    'hook_z': 2.05, 'hook_ring_r': 0.152, 'hook_ring_t': 0.044,
    'hook_stud': 0.17, 'hook_stud_r': 0.034,
    'knot_z': 0.52, 'knot_r': 0.163, 'knot_t': 0.058,   # the lashing, BELOW the ring: `knot_z` is
                                                        # how far below the ring's centre it sits
    'sway': 0.055,                        # the hang loop's bow, zero at both ends of the cord
    'fall': 0.90,                         # how high the free end starts on drop frame 1
    'anchor_z': 0.209,                    # the ring's OWN centre height -- the anchor, not ground 0
}
# THE MATERIAL. The re-review: the dead rope is not lilac, it is desaturated WARM stone in the
# #5A4A48..#7a5a58 family (b* >= -2). The S37b build had pushed it violet on purpose -- that was
# buying 7a distance and a luminance inversion the `deadrope` control leaned on. Neither is needed
# any more: the live state is its own render, and the control's grip on 7b now comes from
# ROPE_LIVE_CORE deriving from ROPE_LIVE_FILL. So the stone can be the stone the plate paints.
ROPE_S37_MAT = {'fibre': '#6b5a55', 'fibre_dark': '#2c2321', 'seam': '#7e2c14', 'seam_emit': 1.8}
# THE LIVE PAIR -- the same geometry IGNITING, rendered, not painted.
# The re-review's second point: keep the fibre DARKER than the seam or ignition flattens the braid
# to one orange. So the live ramp is a deep ember and the seam is the only bright thing on the rope;
# tools/build-props.py measures the seam-vs-fibre contrast inside the gate's own ink annulus and
# prints it, and it has to clear 25 %.
ROPE_S37_LIVE = {
    'seam': '#ff9a4a', 'seam_emit': 13.0,
    # ⚠ THE LIVE FIBRE MUST OUT-LUMINANCE THE DEAD FIBRE, and that is not a preference -- it is
    # what the whole live/dead distinction is. The first pass read "keep the fibre darker than the
    # seam" as "make the fibre dark", and shipped #8e2f0c: DARKER than the dead rope's own annulus
    # (#835d47). An ignited rope came out inert-looking, and the gates said so before any eye did --
    # 7a 58.2 against a floor of 100, 7b 1.65x against 2.2x. The seam still has to be brighter than
    # the fibre or ignition flattens the braid, but "brighter than the fibre" and "brighter than the
    # DEAD rope" are two different comparisons and both have to hold at once.
    'fibre': '#fd8f35', 'fibre_dark': '#d16a22',   # lit ember. #e8782a landed 7a at 97.6 and
                                                   # lumLive/lumDead at 2.32, just under the
                                                   # 105/2.35 the arbitration asked for; this is
                                                   # that colour +8 %. NB the ramp is inverted (see
                                                   # build_rope_frame), so `fibre` is the LOWER,
                                                   # magma-lit end and `fibre_dark` the upper one.
    'glow_energy': 1320.0,
    'glow_col': (1.0, 0.48, 0.20),
    'glow_size': 0.55,
    'rim_mul': 1.6, 'rim_col': '#ff7a33',
}

CONTACT_F, PILE_F = 10, 22          # the free end touches the ground at frame 10; laid by frame 22


def _rope_centreline(f, sway_ph=None):
    """The centreline at frame f, from the FREE END (s=0) to the HOOK.

    Before contact the cord is one straight line from the falling free end up to the ring; after it,
    the landed length grows along the coil and the standing part runs from wherever the rope leaves
    the ground up to the ring, which never moves. `sway_ph` (radians) bows the standing part in the
    hang loop -- zero at the ground and zero at the ring, so nothing at either end can drift."""
    E = S37_ROPE
    n = int(E['turns'] * E['pts_per_turn'])
    sp, L = [], [0.0]
    for i in range(n + 1):
        u = i / n
        a = 2 * math.pi * E['turns'] * u
        r = E['r_in'] + (E['r_out'] - E['r_in']) * u + 0.018 * math.sin(3.0 * a)
        z = E['z_in'] + (E['z_out'] - E['z_in']) * u
        sp.append(Vector((r * math.cos(a + math.pi / 2), r * math.sin(a + math.pi / 2), z)))
        if i: L.append(L[-1] + (sp[-1] - sp[-2]).length)
    coil_len = L[-1]
    if f <= CONTACT_F:
        q = (f - 1) / max(1, CONTACT_F - 1)
        zend = E['fall'] * (1 - q * q); lam = 0.0
    else:
        zend = 0.0
        u = min(1.0, (f - CONTACT_F) / float(PILE_F - CONTACT_F))
        lam = coil_len * (u * u * (3 - 2 * u))
    pts, foot = [], Vector((sp[0].x, sp[0].y, sp[0].z))
    for i, p in enumerate(sp):
        if L[i] <= lam: pts.append(p.copy()); foot = p
        else: break
    # ── the STANDING PART: the ground (or the falling free end) up to the ring's hole ────────────
    base = Vector((foot.x, foot.y, foot.z + zend))
    # The cord ENDS inside the ring's hole. A bight folded back over the ring plus a hanging tail was
    # tried first and photographed (output/blender/rope_hang/D/f000.png, take 1): at the 37 px the
    # engine draws, three overlapping cord masses inside 40 px read as one blob, and the ring -- the
    # whole point of the anchor -- disappeared behind them. One cord, one ring, one lashing.
    top = Vector((0.0, 0.0, E['hook_z'] + 0.02))
    wob = 0.09 * max(0.0, 1 - abs(f - (CONTACT_F + 3)) / 6.0)
    swy = 0.0 if sway_ph is None else E['sway'] * math.sin(sway_ph)
    n_v = 54
    for j in range(1, n_v + 1):
        t = j / n_v
        p = base.lerp(top, t)
        bow = (wob * math.sin(t * 7.0 + f * 0.7) + swy) * math.sin(math.pi * t)
        pts.append(Vector((p.x + bow, p.y, p.z)))
    return pts


def _rope_frames(pts):
    """A PARALLEL-TRANSPORTED normal frame along the centreline: it carries no twist of its own, so
    the braid's twist is exactly `pitch` and nothing else -- a Frenet frame flips through the coil's
    inflection and ties a knot in the braid."""
    m = len(pts); ts = []
    for i in range(m):
        d = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        ts.append(d.normalized() if d.length > 1e-9 else Vector((0.0, 0.0, 1.0)))
    n0 = ts[0].cross(Vector((0.0, 0.0, 1.0)))
    if n0.length < 1e-6: n0 = ts[0].cross(Vector((0.0, 1.0, 0.0)))
    ns = [n0.normalized()]
    for i in range(1, m):
        v = ts[i - 1].rotation_difference(ts[i]) @ ns[-1]
        v = v - ts[i] * v.dot(ts[i])
        ns.append(v.normalized() if v.length > 1e-9 else ns[-1].copy())
    return ns, [ts[i].cross(ns[i]) for i in range(m)]


def _rope_arc(pts):
    L = [0.0]
    for i in range(1, len(pts)): L.append(L[-1] + (pts[i] - pts[i - 1]).length)
    return L


def _rope_wind(pts, ns, bs, L, off, phase, pitch):
    out = []
    for i, p in enumerate(pts):
        th = 2 * math.pi * L[i] / pitch + phase
        q = p + ns[i] * (off * math.cos(th)) + bs[i] * (off * math.sin(th))
        out.append((q.x, q.y, q.z))
    return out


def build_rope_frame(f, live=False, sway_ph=None):
    """One frame of the rope, built from scratch. Fresh materials every frame on purpose: a by-name
    lookup once picked up an older, lighter stone and shipped it (S32).

    `live` changes NOTHING geometric -- same centreline, same braid, same frame index, same squash,
    same `sway_ph`. It only lights the seam and the fibre. That is the contract the live sheets are
    built on: identical silhouette, identical alpha, so the engine can swap one for the other with
    the footprint unmoved."""
    E = S37_ROPE
    for o in [o for o in bpy.data.objects if o.name.startswith('rope')]: bpy.data.objects.remove(o, do_unlink=True)
    for m in [m for m in bpy.data.materials if m.name.startswith('rope_') and m.users == 0]: bpy.data.materials.remove(m)
    root = bpy.data.objects.new('rope_root', None); bpy.context.collection.objects.link(root)
    _M = ROPE_S37_LIVE if live else ROPE_S37_MAT
    # ⚠ THE RAMP IS INVERTED ON PURPOSE, and this is the single fix the taste re-review's sentence
    # was actually describing. `mat_matte(mid, dark)` paints `mid` at HIGH object-Z and `dark` at low
    # -- it was written for a character standing in a dark cave, where the crown is the lit part. On
    # a rope that is exactly backwards: the coil lies ON the magma-lit floor and the shaft climbs
    # AWAY from the only light in the world. Photographed at the engine's drawn size
    # (output/rope-s37/rope-board-scale.png, take 1) the shaft came out CREAM over a dark ring --
    # which is precisely "a gold coil with a bright vertical stem going nowhere", because a stem
    # brighter than the thing it feeds cannot read as the same object. Swapped, the cord is lit at
    # the floor and falls off upward, and the coil and the shaft read as one rope.
    stone = mat_matte('rope_stone_%d' % f, _M['fibre_dark'], _M['fibre'], roughness=0.92, spec=0.10)
    # THE HOOK IS BASALT IN BOTH STATES. The ROPE ignites; the ring it hangs from does not. That is
    # the whole reason the ring earns its place -- an unlit anchor at the top gives the ignited cord
    # something to be measured against, and it is the only cold thing in the live frame.
    hook_mat = mat_matte('rope_hookstone_%d' % f, ROPE_S37_MAT['fibre_dark'], ROPE_S37_MAT['fibre'],
                         roughness=0.94, spec=0.08)
    # The cast's own surface treatment, so the rope is shaded by the SAME rules as the thief -- with
    # ONE departure, and it is a material fact rather than a taste: the thief is glazed cloth
    # (t_rough 0.34, clearcoat 0.25/0.12) and a rope is spun basalt FIBRE. Under the S37 ember rig a
    # body of revolution catches that clearcoat along its whole length, and photographed on the real
    # plate (output/rope-s37/rope-on-board-2x.png, first take) the coil read as a chrome spring
    # rather than stone -- near-white crests at 40 px, which is all the eye gets. Roughness up, coat
    # nearly off. The RIM shader is untouched: that is what keeps it in the family.
    try:
        _gloss(stone, 0.72, None, 0.06, 0.30)
        # ... and the RIM at 0.42 of the thief's: a Fresnel rim on a body of REVOLUTION lights the
        # whole silhouette at once (the S35 finding, turned round). Measured on the sheet: at
        # t_rimshade 6.0 the ink's p95 was (252,184,141) -- a white-hot outline on every strand,
        # which is the pale-plastic read, not the ember.
        _rim_shader(stone,
                    ROPE_S37_LIVE['rim_col'] if live else '#ff9a52',
                    S37_E['t_rimshade'] * 0.42 * (ROPE_S37_LIVE['rim_mul'] if live else 1.0),
                    S37_E['t_rim_pow'], lo=S37_E['t_rim_lo'])
    except Exception as e:
        print('rope: cast shader treatment skipped:', e)
    ember = mat_emissive('rope_ember_%d' % f,
                         ROPE_S37_LIVE['seam'] if live else ROPE_S37_MAT['seam'],
                         ROPE_S37_LIVE['seam_emit'] if live else ROPE_S37_MAT['seam_emit'])
    try:
        _gloss(hook_mat, 0.80, None, 0.05, 0.35)
        _rim_shader(hook_mat, '#ff9a52', S37_E['t_rimshade'] * 0.42, S37_E['t_rim_pow'], lo=S37_E['t_rim_lo'])
    except Exception:
        pass
    pts = _rope_centreline(f, sway_ph)
    ns, bs = _rope_frames(pts); L = _rope_arc(pts)
    for k in range(E['strands']):
        curve_from_points('rope_strand%d' % k,
                          _rope_wind(pts, ns, bs, L, E['tube_off'], 2 * math.pi * k / E['strands'], E['pitch']),
                          E['tube_r'], mat=stone)
    # ── THE RING. A forged basalt torus at the top of the frame, axis along Y so it faces the
    #    camera square-on: at 37 px the strongest possible statement of "this hangs FROM something".
    #    Static in every frame of both clips -- the ring does not fall, the rope does.
    bpy.ops.mesh.primitive_torus_add(major_radius=E['hook_ring_r'], minor_radius=E['hook_ring_t'],
                                     major_segments=48, minor_segments=12,
                                     location=(0.0, 0.06, E['hook_z']))
    ring = bpy.context.active_object; ring.name = 'rope_hookring'
    ring.rotation_euler = (math.radians(90), 0, 0)
    for q in ring.data.polygons: q.use_smooth = True
    ring.data.materials.append(hook_mat)
    # the stud that bolts the ring to whatever is off-frame above. A ring floating on its own reads
    # as jewellery; two basalt pixels above it read as hardware.
    bpy.ops.mesh.primitive_cylinder_add(radius=E['hook_stud_r'], depth=E['hook_stud'], vertices=16,
                                        location=(0.0, 0.06, E['hook_z'] + E['hook_ring_r'] + E['hook_stud'] * 0.45))
    stud = bpy.context.active_object; stud.name = 'rope_hookstud'
    for q in stud.data.polygons: q.use_smooth = True
    stud.data.materials.append(hook_mat)
    # THE LASHING IS GONE. Tried as a second torus just under the ring; at the engine's 37 px that
    # stacked THREE ellipses on one 40 px prop (hook ring, lashing, coil) and the thing read as a
    # hookah. One ring at the top, one coil on the floor, one cord between them.
    #
    # the seam stops SHORT of both cut ends: `use_fill_caps` puts a disc on the end of every bevelled
    # curve, and an emissive disc on the rope's free end rendered as a lit fuse-tip in the DEAD state
    # (photographed on drop frames 0-6 of the first build). Trimmed by one braid pitch at each end.
    seam = _rope_wind(pts, ns, bs, L, E['seam_off'], math.pi / E['strands'], E['pitch'])
    trim = max(2, int(len(seam) * 0.06))
    curve_from_points('rope_seam0', seam[trim:-trim], E['seam_r'], mat=ember)
    # THE HOOK IS NOT PARENTED TO THE ROOT. The landing squash scales the root, and a ring bolted to
    # the ceiling does not squash when the rope hits the floor.
    STATIC = ('rope_hookring', 'rope_hookstud')
    for o in [o for o in bpy.data.objects
              if o.name.startswith('rope_') and o != root and o.name not in STATIC]:
        o.parent = root
    if f > CONTACT_F:
        u = (f - CONTACT_F) / 16.0
        sq = 1.0 + 0.16 * math.exp(-4 * u) * math.cos(2 * math.pi * 1.2 * u)
        root.scale = (sq, sq, 2 - sq)
    return root


def _rope_glow(live):
    """The live state's glow, as a LAMP and not as a painted disc. It sits inside the coil at
    z 0.10, so it lights the inner faces of the loops and the bottom of the shaft -- which is what
    'the fibre warmed by its own seam' physically is. It is switched off (energy 0) for the dead
    render rather than deleted, so the two renders differ by ONE scene value and nothing else."""
    o = bpy.data.objects.get('rope_glow')
    if o is None:
        l = bpy.data.lights.new('rope_glow', 'POINT')
        o = bpy.data.objects.new('rope_glow', l); bpy.context.collection.objects.link(o)
    o.location = (0.0, 0.0, 0.10)
    o.data.shadow_soft_size = ROPE_S37_LIVE['glow_size']   # unchanged between the two generations
    _L = S38_ROPE_LIVE if ROPE_GEN != 's37' else ROPE_S37_LIVE
    o.data.color = _L['glow_col']
    o.data.energy = _L['glow_energy'] if live else 0.0
    return o


def _rope_light():
    """The S37 cast rig, on the rope, by IMPORT and never by copy: one family or nothing. The rope is
    not a character, so it takes the `exp_other` exposure every non-ghost body takes."""
    try:
        apply_s35_look(); s35_body_exposure('rope'); s37_body_exposure('rope')
        # ROPE EXPOSURE, in the rig's own idiom. S37_E already carries a per-body scale for exactly
        # this reason (`w_keyscale` 0.10 -- the warden dims the key and the spec so obsidian stays
        # black glass). The rope needs the same move for the same kind of reason: `key_spec` is a
        # 0.5-size disk built to put ONE crisp blob on a character, and on a body of revolution
        # 3.6 units long it lays a white-hot line down the whole cord. The SUN, the ember rim and
        # the cool fill -- everything that says "this object is in this cave" -- are untouched.
        ks = bpy.data.objects.get('key_spec')
        if ks: ks.data.energy = S37_E['spec'] * 0.35
        return 's37'
    except Exception as e:
        print('rope: S37 rig unavailable, falling back to the scene lights:', e)
        return 'fallback'


def render_rope_physics(out_name, f0, f1, res=512, live=False):
    """DROP: geometry rebuilt per frame. HANG: the drop's LAST pose swaying, so drop f29 == hang f0
    exactly (the anchor law -- the clip handoff must not move the object)."""
    sc = bpy.context.scene; sc.render.resolution_x = sc.render.resolution_y = res
    for k, o in {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}.items():
        if k != 'rope':
            o.hide_render = True
            for c in o.children_recursive: c.hide_render = True
            o.delta_location = (99, 99, 0)
    print('rope light rig:', _rope_light(), '| live', live)
    _rope_glow(live)
    od = os.path.join(OUT, out_name, 'D'); os.makedirs(od, exist_ok=True)
    for i, f in enumerate(range(f0, f1 + 1)):
        if out_name.startswith('rope_hang'):
            # THE SWAY IS IN THE CORD, NOT IN THE ROOT. The old loop translated and rotated the whole
            # prop, which slid the COIL along the ground and tipped the ring -- neither of which can
            # move: one is lying on the cobbles and the other is bolted to something off-frame. The
            # bow now lives in the standing part and is zero at both of its ends, so frame 0 (phase
            # 0, bow 0) is byte-identical to the drop's last frame and the anchor law holds.
            root = build_rope_frame(FRAMES, live, 2 * math.pi * i / FRAMES)
        else:
            root = build_rope_frame(f, live)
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



# ═══════════════════════════════════════════════════════════════════════════════════════════════
# S38 · THE ROPE AS A SPAN BETWEEN TWO PEGS  (taste-guardian's one REJECT on the S37 art)
# ═══════════════════════════════════════════════════════════════════════════════════════════════
# THE VERDICT THAT CAUSED THIS: "a shaded COIL reads as a vessel -- teapot/chalice at 4x,
# bracelet/padlock when dead. A re-render is not a fix: both passes shaded a coil, and
# circles-in-perspective read as vessels." The brief: a slack ARC between TWO VISIBLE BASALT
# ANCHORS, crossing the lane at an angle, braid pitch coarse enough to count 4-5 lumps at 30 px,
# silhouette-tested at 30 px AND 17 px BEFORE any material is chosen.
#
# WHY IT IS NOT A BARE CATENARY, AND THIS IS ARITHMETIC RATHER THAN TASTE.
# _qa-xl-play.mjs measures this object on a RING in cells around the appendix cell centre:
# 1b (dead ink vs the bare lane, WCAG >= 2.0), 7a (dead->live distance >= 100) and 7b (live/dead
# luminance ratio >= 2.20) all read `meanRing(0.341 .. 0.451 cells)` -- the MEAN COLOUR of an
# annulus, not "is there rope somewhere in it". A single 0.25-cell cord through the cell centre
# occupies about 20 % of that ring; the other 80 % is lane, and the mean is diluted by 5x.
# Predicted with the gate's own numbers (lane 58,25,54; dead ink ~ #8d644c):
#       ring ink 20 %  ->  1b 1.19:1   7a ~30      (floors 2.00 and 100)
#       ring ink 80 %  ->  1b 2.36:1   7a ~102
#       ring ink 88 %  ->  1b 2.61:1   7a ~106     <- what this geometry is built to
# So the object has to keep a COMPACT ~1.35-cell mass on the square. The S37 answer to that was a
# coil, and the coil is what was rejected. The S38 answer is the honest one: a rope that has been
# paid out onto a stone floor does not coil itself, it FLAKES -- it lies in slack passes back and
# forth. Three passes stacked in DEPTH read on a 35-degree camera as three parallel cords, and
# three parallel braided cords with two posts at their ends is a rope in anybody's silhouette.
#
# THE SHAPE, in one sentence: the rope is made fast to a basalt peg at one end of the apron, sags
# across in a slack span to a second peg (the ARC, crossing the lane at an angle because the two
# pegs sit at different DEPTHS), and the tail beyond the second peg drops and lies flaked in two
# more passes on the stone under it.
#
# THE UNITS. Everything below is authored in WORLD units, but the engine normalises the object's
# ink WIDTH to ROPE_ART_COIL_CELLS (1.35 cells) -- so only RATIOS matter and the world scale is
# free. With the ink half-width W = 0.557 the implied cell is 2W/1.35 = 0.825 world, which is what
# every "= N cells" comment below is computed against. The camera is 35 deg above the horizon
# (tools/blender-cast.py), so a world-Y offset (depth) projects to screen-y at sin35 = 0.574 and a
# world-Z offset at cos35 = 0.819; that is how the three passes are spaced to bracket the gate's
# 0.4-cell sample ring on BOTH sides.
S38_ROPE = {
    # -- FOUR CORDS, as world-Y (depth) and world-Z (height off the stone). Round 1 of this build
    #    put three passes at one height and the silhouette came out as one solid slab: the passes
    #    merged, the pegs were swallowed, and there was no sag anywhere in the outline
    #    (output/rope-s38/silhouette-s38-r1-30px-4x.png). Round 2 lifts the SPAN onto two taller
    #    pegs so the outline has two humps and a dip between them -- the sag -- and puts the three
    #    tail passes underneath it as the flake.
    #    Round 2 lifted the span onto DEEP pegs and it merged again, because a peg set back in
    #    depth has its BASE high on a 35-degree screen: the posts started above the flake and the
    #    span had to sag under their heads onto the pile. Round 3 puts the pegs SHALLOW (y +0.15
    #    and +0.03, so their bases sit at the anchor row) and tall, and flakes the tail in front of
    #    them at y -0.14 and -0.50. The span is then genuinely ABOVE the pile with daylight under
    #    it, which is the sag the judge asked for:
    #      peg A head            -> +0.436 cells above the anchor   (base +0.030)
    #      peg B head            -> +0.353                          (base -0.053)  <- the angle
    #      span belly  y +0.09 z 0.290 -> +0.275                    (band +0.150 .. +0.400)
    #      p2          y -0.14 z 0.046 -> -0.126                    (band -0.251 .. -0.001)
    #      p3          y -0.50 z 0.046 -> -0.376                    (band -0.501 .. -0.251)
    #    AIR between the flake's top (-0.001) and the span: 0.15 cells (4.2 px) at the belly and
    #    0.31 cells (8.6 px) at the pegs. The whole object sits inside +0.561 .. -0.501 cells, i.e.
    #    inside the 0.60-cell full-alpha line, so pegs and span alike are drawn OPAQUE.
    #    19 % of the gate's 0.4-cell ring falls in that daylight -- the 81 % the table is predicted
    #    at, and the price of a silhouette that reads.
    'y_span': 0.090, 'z_belly': 0.290,
    'y_p2': -0.140, 'y_p3': -0.500,
    'z_lay': 0.046,
    'x_half': 0.400,               # how far the passes run each side of centre
    'x_turn': 0.455,               # how far the hairpin reaches past them (this is the ink edge)
    # -- THE CORD. composite radius = off + r = 0.1034 world, and that number is a fixed point,
    #    not a preference: the engine normalises the object's ink WIDTH to 1.35 cells, the ink
    #    half-width is x_turn + this radius, so asking for a cord 0.125 cells thick solves
    #    c = 0.125 * 2(0.455 + c)/1.35  ->  c = 0.1034. Drawn: 6.9 px on the desktop board, 4.2 px
    #    on a phone. Three strands, no more (S28: 20 strands at 15 px is noise, not braid).
    'strands': 3, 'tube_off': 0.0450, 'tube_r': 0.0584,
    # -- THE BRAID PITCH IS A LAY LENGTH, NOT A DECORATION. A real rope's lay is 3-4 cord
    #    diameters; at 0.206 world diameter that is 0.72 world, and a 3-strand braid puts a lump
    #    every pitch/3 = 0.24 world = 0.29 cells = 8.0 px on desktop. Across the 1.35-cell flake
    #    that is 4.6 countable lumps, which is the judge's "4-5 at 30 px" exactly. S37 ran the
    #    pitch at 0.163 (lumps every 1.9 px) -- below the sampling limit of the screen it is drawn
    #    at, so it rendered as grain and the eye got a smooth tube.
    'pitch': 0.72,
    'seam_off': 0.075, 'seam_r': 0.020,
    # -- THE TWO PEGS. Basalt posts driven into the apron, one at each end of the span, at
    #    DIFFERENT depths so the span crosses the lane at an angle instead of lying square to the
    #    camera. Both sit inside the object's own 1.35-cell ink footprint and BELOW the 0.60-cell
    #    full-alpha line, so unlike the S37 hook ring they are drawn OPAQUE: an anchor at a
    #    quarter alpha is not a visible anchor, and "two visible basalt anchors" was the brief.
    'peg_x': 0.400, 'pegA_y': 0.150, 'pegB_y': 0.030,
    'peg_r': 0.115, 'peg_h': 0.410, 'peg_collar_r': 0.150, 'peg_collar_t': 0.030,
    'anchor_z': 0.075,             # the point that lands on the appendix cell centre: the belly
                                   # of the middle pass. The ink is 0.345 cells above it and 0.320
                                   # below, so the gate's concentric samples stay concentric.
    'fall': 1.05,                  # how high the free end starts on drop frame 1
    'sway': 0.030,                 # the hang loop's bow, in the SPAN only, zero at both pegs
    'pts': 320,                    # resampled centreline points
}
S38_CELL = 0.825                   # world units per drawn cell (2 * ink half-width / 1.35)

# THE S38 LIVE MATERIAL. Same recipe as S37 (a deep lit ember with the seam the only bright thing
# on the rope, so ignition does not flatten the braid to one orange) lifted 8 %, and this is not a
# taste move -- it is what pays for the daylight the silhouette needed.
#
# The gate reads live-vs-dead as the MEAN of an annulus, so both states are diluted by whatever
# fraction of that ring the object's ink does not cover. The S37 coil covered 97 % of it and 7a
# came in at 107.3. This object covers 89.6 % on purpose (the air under the span is 10 % of the
# ring), and at the S37 material that costs 7a 5.5 points: predicted 101.8 against a floor of 100,
# a margin of 1.8, which is not a margin. Swept on the real sheets with the gate's own geometry
# (_predict-rope-gates.py, calibrated to reproduce the S37 run within 4 %):
#       ignite 0.30 . sheet x1.00   7a 101.8   7b 2.71   control 73.6 / 1.83
#       ignite 0.30 . sheet x1.08   7a 109.1   7b 2.94   control 84.7 / 2.01
#       ignite 0.36 . sheet x1.08   7a 110.6   7b 2.93   control 77.2 / 1.89   <- shipped
#       ignite 0.42 . sheet x1.16   7a 117.8   7b 3.11   control 79.2 / 1.92
# The last row is the brightest and it is NOT the choice: raising ignite past ~0.4 starts painting
# the rendered braid out again (that is the whole reason S37 dropped it from 0.84 to 0.30), and
# the control's grip on 7b comes from exactly the pixels the flat tint covers. The shipped row is
# the one with real margin on BOTH sides -- 10.6 above 7a's floor and 22.8 below the control's.
# THE PEGS' OWN VALUES (S38 round 2). taste-guardian on round 1: "the pegs do NOT survive
# shading -- they read as rope thickenings, not basalt posts the rope is made fast to." He is
# right and the cause is not the silhouette (in silhouette they are two clear end blocks) but the
# ALBEDO: round 1 gave the posts the cord's own stone, so under one sun from the magma a post and
# the cord lying over it landed within a few units of each other and the eye merged them.
#
# The fix is a VALUE SEPARATION IN BOTH DIRECTIONS, which is cheaper and more legible at 27 px
# than any amount of extra geometry (and geometry would reset the silhouette test):
#   body   roughly half the cord's value -- the darkest thing in the prop, so the cord reads as
#          lying ACROSS something rather than swelling into it;
#   collar the existing torus, re-materialled BRIGHT -- one lit band per post, which is what
#          hardware driven into stone looks like when the light is on the floor.
# TWO RENDERS TO FIND THE ACTUAL DEFECT, and neither guess was it.
#   2a  inverted the ramp like the cord (dark head, lit base, because the sun is the magma) and
#       BRIGHTENED the collar. The posts came out as hollow pipes.
#   2b  un-inverted the ramp to put a lit cut-end on top. Nothing moved -- and that is the finding:
#       under this rig ALBEDO BARELY DRIVES THIS SURFACE. The sun is 1250 and the cave ambient is
#       2.0, so a smooth vertical shaft facing the magma is blown to the sun's own value whatever
#       colour it is painted, and the horizontal top face, which points UP and away from the only
#       light in the world, is dark whatever colour it is painted. A dark top on a post here is
#       not a lighting lie to be corrected; it is what the scene does.
#   2c  Zoomed (output/rope-s38/pegzoom-left.png) the read is not "pipe" and not "thickening" --
#       it is a CUP: a bright FLARED lip with a dark bowl inside it. The flare is the collar, whose
#       major radius is 1.3x the shaft's, and 2a had made it the brightest thing on the prop. So
#       the fix is to stop lighting the lip: the collar takes the BODY's material and the body's
#       rim, and the post becomes one smooth dark mass with a dark cut top.
# What separates it from the cord after that is not value alone but SURFACE: the post is smooth,
# seamless and unbraided next to a cord that is three lit strands and an ember seam. That reads at
# 27 px, and it is the one separation the sun cannot flatten.
#   2d  THE ALBEDO WAS A DEAD KNOB, and the project has paid for this exact lesson once before:
#       S37 pass 8 on the warden -- "what you saw was pure specular and rim, which is why every
#       earlier probe of his BASE COLOUR was a dead knob." Same thing here. The peg carried
#       _gloss(0.80, spec 0.05, coat 0.35) and the cast's Fresnel RIM at 0.42, and a rim on a body
#       of revolution lights its whole silhouette at once (the S35 finding) -- so a cylinder next
#       to a 1250-energy sun was rendering as spec + rim with the albedo contributing almost
#       nothing. Three albedo edits produced three visually identical posts.
#       (There is a second reason the ramp was inert: mat_matte drives its gradient off OBJECT-space
#       Z mapped over -1.2..1.2, and the peg is a 0.41-tall object, so its whole body samples
#       Fac 0.42..0.58 -- the flat middle of the ramp. On this object mid and dark are one colour.)
#       So the lever is the SPECULAR RESPONSE, not the paint: rim down to a whisper, coat off, spec
#       near zero, roughness up. Then the albedo becomes live and can be a real basalt instead of
#       near-black, and the post is a dark MATTE smooth mass beside a glossy braided cord.
S38_PEG = {'body': '#4a3d3a', 'body_lo': '#241d1e',    # cord for comparison: '#2c2321' / '#6b5a55'
           'rough': 0.96, 'spec': 0.02, 'coat': 0.0, 'rim_mul': 0.10}
S38_ROPE_LIVE = dict(ROPE_S37_LIVE,
                     fibre='#ff9a39', fibre_dark='#e27225',   # ROPE_S37_LIVE's ember x1.08
                     glow_energy=ROPE_S37_LIVE['glow_energy'] * 1.08)


def _catmull(P, n):
    """Resample a control polyline to n points with a Catmull-Rom spline. The turns of a flaked
    rope are what say 'this is one continuous cord and not three bars', so they have to be smooth
    curves and not polyline corners."""
    Q = [P[0]] + list(P) + [P[-1]]
    segs = len(Q) - 3
    out = []
    for k in range(n):
        u = k * segs / float(n - 1)
        i = min(int(u), segs - 1)
        t = u - i
        p0, p1, p2, p3 = (Vector(Q[i]), Vector(Q[i + 1]), Vector(Q[i + 2]), Vector(Q[i + 3]))
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * t
                          + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                          + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t))
    return out


def _rope38_laid():
    """The LANDED cord, peg A -> span -> peg B -> down -> middle pass -> hairpin -> front pass ->
    free end, as control points in world space."""
    E = S38_ROPE
    xt, ys = E['x_turn'], E['y_span']
    y2, y3 = E['y_p2'], E['y_p3']
    zl, zb, ph = E['z_lay'], E['z_belly'], E['peg_h']
    pa, pb, px = E['pegA_y'], E['pegB_y'], E['peg_x']
    return [
        (-xt, pa + 0.025, ph * 0.58),                # a turn round peg A, made fast
        (-px, pa, ph + 0.02),                        # over peg A's head
        (-0.22, pa - 0.025, zb + 0.035),             # THE SPAN, sagging between the two heads
        (0.00, ys, zb),
        (0.20, pb + 0.025, zb + 0.040),
        (px, pb, ph + 0.02),                         # over peg B's head
        (xt, pb - 0.030, ph * 0.61),                 # and down the far side of peg B
        (xt - 0.010, pb - 0.090, zl + 0.044),
        (px, y2 + 0.005, zl),                        # pass 2, right -> left
        (0.10, y2, zl),
        (-0.20, y2 - 0.003, zl),
        (-px, y2 - 0.010, zl),
        (-xt, (y2 + y3) * 0.5 + 0.070, zl),          # the hairpin at the left end
        (-xt + 0.005, (y2 + y3) * 0.5 - 0.060, zl),
        (-px + 0.020, y3 + 0.005, zl),               # pass 3, left -> right
        (-0.05, y3, zl),
        (0.25, y3 - 0.002, zl),
        (px + 0.020, y3 - 0.005, zl),                # the free end
    ]


def _rope38_centreline(f, sway_ph=None):
    """One frame of the S38 cord. `f` 1..FRAMES is the DROP; the hang loop calls it at f = FRAMES
    with a sway phase, so hang frame 0 is byte-identical to drop frame 29 (the anchor law).

    The drop is a WHIP, not a translation: every point along the cord has its own landing time,
    early at the peg end and late at the free end, so the rope pays out onto the stone instead of
    arriving as a rigid object. Nothing at either peg ever moves -- the pegs are driven into the
    apron and the rope was already made fast to them before it was thrown."""
    E = S38_ROPE
    laid = _catmull(_rope38_laid(), E['pts'])
    n = len(laid)
    u = (f - 1) / float(max(1, FRAMES - 1))
    pts = []
    for i, p in enumerate(laid):
        t = i / float(n - 1)
        t0 = 0.04 + 0.68 * t                       # this point's own landing window
        a = min(1.0, max(0.0, (u - t0) / 0.22))
        ease = a * a * (3 - 2 * a)
        # airborne: lifted (the free end highest) and swung back in depth, straightening the
        # flake's turns out into one trailing line
        lift = E['fall'] * (t ** 0.7)
        q = Vector((p.x * (1 - 0.10 * (1 - ease) * t),
                    p.y + (E['y_span'] - p.y) * 0.55 * (1 - ease),
                    p.z + lift * (1 - ease)))
        # the settle: a short ring-down after this point touches down, dying out toward the pegs
        if a >= 1.0:
            w = math.exp(-5.0 * max(0.0, u - (t0 + 0.22)))
            q.z += 0.035 * t * w * math.sin(2 * math.pi * 1.4 * (u - t0) + 1.2)
        # the hang sway lives in the SPAN only -- between the two pegs -- and is zero at both of
        # them, so a rope bolted to two posts cannot drift off either one
        if sway_ph is not None:
            tt = (t - 0.06) / 0.22
            if 0.0 < tt < 1.0:
                q.y += E['sway'] * math.sin(sway_ph) * math.sin(math.pi * tt)
                q.z += 0.4 * E['sway'] * math.sin(sway_ph + 1.0) * math.sin(math.pi * tt)
        pts.append(q)
    return pts


def _rope38_peg(name, x, y, mat, collar_mat=None):
    """A basalt post with a collar: a bare cylinder at 8 px reads as a pixel, a cylinder with one
    LIT band near its head reads as something driven into stone. `collar_mat` is that band and it
    is a different material from the body on purpose -- see S38_PEG."""
    E = S38_ROPE
    bpy.ops.mesh.primitive_cylinder_add(radius=E['peg_r'], depth=E['peg_h'], vertices=24,
                                        location=(x, y, E['peg_h'] * 0.5 - 0.02))
    o = bpy.context.active_object; o.name = name
    for q in o.data.polygons: q.use_smooth = True
    o.data.materials.append(mat)
    bpy.ops.mesh.primitive_torus_add(major_radius=E['peg_collar_r'], minor_radius=E['peg_collar_t'],
                                     major_segments=24, minor_segments=8,
                                     location=(x, y, E['peg_h'] * 0.72))
    c = bpy.context.active_object; c.name = name + '_collar'
    for q in c.data.polygons: q.use_smooth = True
    c.data.materials.append(collar_mat or mat)
    return o, c


def build_rope38_frame(f, live=False, sway_ph=None):
    """One frame of the S38 rope. `live` changes NOTHING geometric -- same centreline, same braid,
    same frame index, same sway. Identical silhouette, identical alpha: that is the contract the
    live sheets are built on and tools/build-props.py asserts it frame for frame."""
    E = S38_ROPE
    for o in [o for o in bpy.data.objects if o.name.startswith('rope')]: bpy.data.objects.remove(o, do_unlink=True)
    for m in [m for m in bpy.data.materials if m.name.startswith('rope_') and m.users == 0]: bpy.data.materials.remove(m)
    root = bpy.data.objects.new('rope_root', None); bpy.context.collection.objects.link(root)
    _M = S38_ROPE_LIVE if live else ROPE_S37_MAT
    # the ramp stays INVERTED for a prop (S37): the cord lies on the magma-lit floor and everything
    # that climbs away from it gets darker, not lighter.
    stone = mat_matte('rope_stone_%d' % f, _M['fibre_dark'], _M['fibre'], roughness=0.92, spec=0.10)
    # THE PEGS ARE BASALT IN BOTH STATES. The rope ignites; the stone it is made fast to does not.
    # That is what earns them their pixels -- two cold objects the ignited cord is measured against.
    peg_mat = mat_matte('rope_pegstone_%d' % f, S38_PEG['body'], S38_PEG['body_lo'],
                        roughness=S38_PEG['rough'], spec=S38_PEG['spec'])
    peg_cap = peg_mat        # S38 2c: the collar is not a lit lip. See S38_PEG.
    try:
        _gloss(stone, 0.72, None, 0.06, 0.30)
        _rim_shader(stone, S38_ROPE_LIVE['rim_col'] if live else '#ff9a52',
                    S37_E['t_rimshade'] * 0.42 * (S38_ROPE_LIVE['rim_mul'] if live else 1.0),
                    S37_E['t_rim_pow'], lo=S37_E['t_rim_lo'])
        _gloss(peg_mat, S38_PEG['rough'], S38_PEG['spec'], S38_PEG['coat'], 0.35)
        _rim_shader(peg_mat, '#ff9a52', S37_E['t_rimshade'] * S38_PEG['rim_mul'],
                    S37_E['t_rim_pow'], lo=S37_E['t_rim_lo'])
        # the collar carries MORE rim than the body: it is the one edge on this prop that is meant
        # to catch the magma and say "metal-hard stone", and the rim is what separates it from the
        # near-black shaft behind it at 27 px.

    except Exception as e:
        print('rope38: cast shader treatment skipped:', e)
    ember = mat_emissive('rope_ember_%d' % f,
                         S38_ROPE_LIVE['seam'] if live else ROPE_S37_MAT['seam'],
                         S38_ROPE_LIVE['seam_emit'] if live else ROPE_S37_MAT['seam_emit'])
    pts = _rope38_centreline(f, sway_ph)
    ns, bs = _rope_frames(pts); L = _rope_arc(pts)
    for k in range(E['strands']):
        curve_from_points('rope_strand%d' % k,
                          _rope_wind(pts, ns, bs, L, E['tube_off'], 2 * math.pi * k / E['strands'], E['pitch']),
                          E['tube_r'], mat=stone)
    # the seam stops short of both cut ends: use_fill_caps puts an emissive disc on the end of a
    # bevelled curve, and a lit disc on the rope's free end renders as a fuse-tip in the DEAD state.
    seam = _rope_wind(pts, ns, bs, L, E['seam_off'], math.pi / E['strands'], E['pitch'])
    trim = max(2, int(len(seam) * 0.05))
    curve_from_points('rope_seam0', seam[trim:-trim], E['seam_r'], mat=ember)
    _rope38_peg('rope_pegA', -E['peg_x'], E['pegA_y'], peg_mat, peg_cap)
    _rope38_peg('rope_pegB', E['peg_x'], E['pegB_y'], peg_mat, peg_cap)
    # THE PEGS ARE NOT PARENTED TO THE ROOT, for the same reason the S37 ring was not: a post
    # driven into the floor does not move when the rope lands on it.
    STATIC = ('rope_pegA', 'rope_pegA_collar', 'rope_pegB', 'rope_pegB_collar')
    for o in [o for o in bpy.data.objects
              if o.name.startswith('rope_') and o != root and o.name not in STATIC]:
        o.parent = root
    return root


# THE SWITCH. `SWOOBAH_ROPE=s37` puts the S32/S37 coil back, byte for byte, so the previous sheets
# can be rebuilt and any regression can be bisected against them.
ROPE_GEN = os.environ.get('SWOOBAH_ROPE', 's38').strip().lower()
_build_rope_frame_S37 = build_rope_frame


def build_rope_frame(f, live=False, sway_ph=None):            # noqa: F811  (deliberate override)
    if ROPE_GEN == 's37':
        return _build_rope_frame_S37(f, live, sway_ph)
    return build_rope38_frame(f, live, sway_ph)


def rope_anchor_z():
    return S37_ROPE['anchor_z'] if ROPE_GEN == 's37' else S38_ROPE['anchor_z']


if ARGS:
    a = ARGS
    if a[0] == 'render':
        n = int(a[2]) if len(a) > 2 else FRAMES
        if a[1] == 'rope_drop': render_rope_physics('rope_drop', 1, n)
        elif a[1] == 'rope_hang': render_rope_physics('rope_hang', 1, n)
        elif a[1] == 'rope_drop_live': render_rope_physics('rope_drop_live', 1, n, live=True)
        elif a[1] == 'rope_hang_live': render_rope_physics('rope_hang_live', 1, n, live=True)
        elif a[1] == 'pellets':
            render_prop('pellet_dot', 'pellet_dot', 1, 1, res=256); render_prop('pellet_power', 'pellet_power', 1, 1, res=256)
    elif a[0] == 'anchor':
        # THE ANCHOR IS THE RING'S OWN CENTRE, NOT THE WORLD ORIGIN. The coil lies at
        # z = S37_ROPE['anchor_z'], and at 35 degrees a point 0.40 above the floor projects 0.33
        # screen-units higher than the floor point under it -- which is a fifth of a square, i.e.
        # exactly the offset that would make the gate's concentric core/annulus samples eccentric
        # with the ring they are meant to be measuring. `origin_frac_*` stays the world origin
        # because tools/build-props.py uses it for the PELLETS' ball centre.
        import json
        from bpy_extras.object_utils import world_to_camera_view as w2c
        sc = bpy.context.scene; sc.render.resolution_x = sc.render.resolution_y = 512
        o = w2c(sc, sc.camera, Vector((0, 0, 0)))
        c = w2c(sc, sc.camera, Vector((0, 0, rope_anchor_z())))
        # ... and the RING's own band, projected through the same camera. tools/build-props.py needs
        # it to lift the top fade over the anchor ring (S37d), and it cannot import S37_ROPE -- that
        # dict only exists inside Blender. Projected, not computed from a cells-per-world guess.
        if ROPE_GEN == 's37':
            rz = S37_ROPE['hook_z']; rr = S37_ROPE['hook_ring_r'] + S37_ROPE['hook_ring_t']
            ry = 0.06
        else:
            # S38: there is no ring. The band that the top ramp must not stamp on is the SPAN --
            # the arc between the two pegs -- and its highest point is a peg head. Projected, not
            # guessed, exactly as the S37 ring band was.
            rz = S38_ROPE['peg_h'] + 0.02; rr = S38_ROPE['peg_collar_r']
            ry = S38_ROPE['pegA_y']
        rc = w2c(sc, sc.camera, Vector((0, ry, rz)))
        rt = w2c(sc, sc.camera, Vector((0, ry, rz + rr)))
        # S38 . THE OBJECT'S OWN INK WIDTH, PROJECTED.
        # tools/build-props.py used to find it by measuring the widest run of ink in the bottom
        # 45 % of the bbox -- honest for a coil sitting alone on the floor, a guess for anything
        # whose cords also live down there. It is a projection, so project it: the flake's extreme
        # x plus the cord's composite radius, through the same camera, at the flake's own depth.
        if ROPE_GEN == 's37':
            fw = S37_ROPE['r_out'] + S37_ROPE['tube_off'] + S37_ROPE['tube_r']; fy = 0.0
        else:
            fw = S38_ROPE['x_turn'] + S38_ROPE['tube_off'] + S38_ROPE['tube_r']; fy = S38_ROPE['y_p3']
        f0 = w2c(sc, sc.camera, Vector((-fw, fy, S38_ROPE['z_lay'] if ROPE_GEN != 's37' else 0.14)))
        f1 = w2c(sc, sc.camera, Vector((fw, fy, S38_ROPE['z_lay'] if ROPE_GEN != 's37' else 0.14)))
        json.dump({'origin_frac_x': round(o.x, 4), 'origin_frac_y_from_top': round(1 - o.y, 4),
                   'rope_frac_x': round(c.x, 4), 'rope_frac_y_from_top': round(1 - c.y, 4),
                   'ring_frac_y_from_top': round(1 - rc.y, 4),
                   'ring_half_frac': round(abs(rc.y - rt.y), 4),
                   'ink_width_frac': round(abs(f1.x - f0.x), 4),
                   'gen': ROPE_GEN,
                   'anchor_z': rope_anchor_z(), 'res': 512},
                  open(os.path.join(OUT, 'rope-anchor.json'), 'w'), indent=1)
        print('ROPE ANCHOR x', round(c.x, 4), 'y_from_top', round(1 - c.y, 4),
              '| world origin y_from_top', round(1 - o.y, 4))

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

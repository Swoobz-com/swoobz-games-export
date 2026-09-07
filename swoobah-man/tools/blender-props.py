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
    o.data.shadow_soft_size = ROPE_S37_LIVE['glow_size']
    o.data.color = ROPE_S37_LIVE['glow_col']
    o.data.energy = ROPE_S37_LIVE['glow_energy'] if live else 0.0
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
        c = w2c(sc, sc.camera, Vector((0, 0, S37_ROPE['anchor_z'])))
        # ... and the RING's own band, projected through the same camera. tools/build-props.py needs
        # it to lift the top fade over the anchor ring (S37d), and it cannot import S37_ROPE -- that
        # dict only exists inside Blender. Projected, not computed from a cells-per-world guess.
        rz = S37_ROPE['hook_z']; rr = S37_ROPE['hook_ring_r'] + S37_ROPE['hook_ring_t']
        rc = w2c(sc, sc.camera, Vector((0, 0.06, rz)))
        rt = w2c(sc, sc.camera, Vector((0, 0.06, rz + rr)))
        json.dump({'origin_frac_x': round(o.x, 4), 'origin_frac_y_from_top': round(1 - o.y, 4),
                   'rope_frac_x': round(c.x, 4), 'rope_frac_y_from_top': round(1 - c.y, 4),
                   'ring_frac_y_from_top': round(1 - rc.y, 4),
                   'ring_half_frac': round(abs(rc.y - rt.y), 4),
                   'anchor_z': S37_ROPE['anchor_z'], 'res': 512},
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

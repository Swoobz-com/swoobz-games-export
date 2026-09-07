"""blender-clips-warden.py -- THE OBSIDIAN WARDEN's own rig (S34, docs/ALIVENESS-MARIO-PARTY.md R6).

Four clips keyed on the existing `wardenglb_root` in output/blender/cast.blend, in frame ranges nothing
else uses (the walk hover owns 1..31, the thief's clips 101..210):

  search    301..330  the 'search' stage: a heavy hood SWEEP left -> right (104 deg of yaw, big keys or
                      nothing), the visor DIMMING through the sweep and FLARING at the end of it, a
                      forward lean throughout. f0 == f29 == the walk's rest pose.
  lunge     341..370  the 'lunge' stage and the head of 'caught': a deep coil (1.38/0.62) in the first
                      three frames, then an explosive REACH -- a 56 deg forward pitch, scale z 1.28 and
                      1.16 uniform, visor at 4x -- an impact squash, a rebound, settling to the CAUGHT
                      ANCHOR by f29. The reach is a PITCH and not a big translation: pass 1 used 0.68
                      units of forward travel and it read as "he got smaller" at 44 px, because the
                      camera is 35 deg above and south, so forward is DOWN the frame. Measured on
                      output/blender/warden_clips/contact-lunge.png, both passes.
  caught    381..410  the 'caught' loop: a slow menacing bob over the player from a 30 deg loom, the
                      visor swelling and sinking, the cloak settling. f0 == f29 == the CAUGHT ANCHOR (so
                      it hands over from the lunge's last frame without a pop -- measured 0.0 in all
                      four directions).
  withdraw  421..450  the FAKE leaving: a dismissive shoulder turn (+66 deg), two hood shakes, the visor
                      going COLD and STAYING cold while he walks off. The whole beat lands inside the
                      first ~18 frames because the withdraw stage is only HUNTER_WITHDRAW_CELLS *
                      HUNTER_STEP_MS = 434 ms and the engine runs the clip over 700 ms.
                      f0 == f29 == rest, so it hands back to the walk sheet.

THE ANCHOR LAW, and the one place it bends. Every clip's f0 is the walk's rest pose (frame 1 of the hover
loop, read off the scene rather than assumed), so a clip cutting in never pops. The single exception is
the lunge->caught handoff: the lunge ENDS on the caught anchor and the caught loop BEGINS and ENDS on it,
which is the same guarantee applied to a different pose (a Buster that has you does not stand back up).

    blender -b output/blender/cast.blend --python tools/blender-clips-warden.py -- render search D,U,L
      -> output/blender/warden_<clip>/<DIR>/fNNN.png
         then  python tools/blender-post.py warden_<clip> D,U,L --lift 1.3 --gamma 0.85 --bloom 0.55
         then  python tools/build-sheets.py --out assets/hunter-clips/<clip> --L warden_<clip>L
                      --U warden_<clip>U --D warden_<clip>D --every 1 --frames 30 --bbox 39,67,430,456
         and   python tools/warden-clip-contact.py       (the LOOK gate + the anchor numbers)

THE SHARED BBOX. The walk, the loom set and all four clips are built on ONE box, 39,67,430,456 -- see
assets/hunter-clips/SHARED-BBOX.json for the union, the scale, the HUNTER_ART_RADIUS_CELLS compensation
that keeps the VISIBLE size at Tim's 1.38 squares, and what to redo if a clip is ever re-keyed.

NEVER saves cast.blend: the keys are idempotent (same frames, same values) so `render` re-keys and renders
in one headless process, exactly the way tools/blender-clips.py does for the thief.
"""
import bpy, math, os, sys
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if '--' in sys.argv: sys.argv = sys.argv[:sys.argv.index('--')]
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())

CLIPS = {'search': (301, 330), 'lunge': (341, 370), 'caught': (381, 410), 'withdraw': (421, 450)}
ROOT_NAME = 'wardenglb_root'
VISOR_MAT = 'wardenglb_visor'

D = math.radians

# THE CAUGHT ANCHOR, in the same (loc, rot-deg, scale, emit-multiple-of-rest) shape as a key row.
CAUGHT = ((0, -0.08, 0.0), (30, 0, 0), (1.08, 1.08, 0.96), 2.40)

# Each row: (frame offset, loc, rot in DEGREES about the root's own axes, scale, emit as a multiple of
# the walk's rest emissive). Every row is ABSOLUTE (relative to the rest pose, never to the previous
# key), so the table below IS the pose at that frame.
KEYS = {
    # search: he does not bounce, he LOOMS. Sink (weight), sweep 52 deg one way, hold, sweep 104 deg
    # across, hold at the far end with the visor at its dimmest, then STRAIGHTEN UP and FLARE.
    'search': [
        (0,  (0, 0, 0),         (0, 0, 0),      (1.00, 1.00, 1.00), 1.00),
        (3,  (0, 0, -0.04),     (10, 0, 0),     (1.12, 1.12, 0.88), 0.55),
        (7,  (0, 0, -0.02),     (16, 0, -52),   (1.02, 1.02, 1.00), 0.45),
        (11, (0, 0, -0.02),     (17, 0, -50),   (1.02, 1.02, 1.00), 0.40),
        (16, (0, 0, -0.02),     (17, 0, 52),    (1.03, 1.03, 0.99), 0.36),
        (20, (0, 0, -0.02),     (17, 0, 50),    (1.03, 1.03, 0.99), 0.32),
        (23, (0, 0, 0.08),      (2, 0, 38),     (0.90, 0.90, 1.16), 4.20),
        (25, (0, 0, -0.03),     (11, 0, 18),    (1.12, 1.12, 0.90), 2.80),
        (27, (0, 0, 0),         (4, 0, 6),      (0.98, 0.98, 1.02), 1.50),
        (29, (0, 0, 0),         (0, 0, 0),      (1.00, 1.00, 1.00), 1.00),
    ],
    # lunge: the coil is FRONT-LOADED (the lunge stage is one HUNTER_STEP_MS = 62 ms; the clip runs on
    # past it into 'caught', so the reach has to be arriving as he lands, not starting then).
    # PASS 2 -- the reach is a 56 deg forward PITCH plus a uniform scale-up, not a big translation.
    # Measured on the pass-1 contact sheet: 0.68 units of forward travel slides him DOWN the frame
    # (the camera is 35 deg above, south), which at 44 px reads as "he got smaller", and it blew the
    # shared bbox out to 421 px so every sheet shrank with it. A pitch past the loom's 13 deg plus
    # 1.16 uniform scale is a far bigger silhouette change for a fraction of the box.
    'lunge': [
        (0,  (0, 0, 0),         (0, 0, 0),      (1.00, 1.00, 1.00), 1.00),
        (2,  (0, 0.14, -0.03),  (-20, 0, 0),    (1.36, 1.36, 0.64), 0.40),
        (3,  (0, 0.16, -0.04),  (-22, 0, 0),    (1.38, 1.38, 0.62), 0.28),
        (6,  (0, -0.22, 0.10),  (48, 0, 0),     (1.12, 1.12, 1.30), 4.00),
        (8,  (0, -0.26, 0.04),  (56, 0, 0),     (1.16, 1.16, 1.28), 4.00),
        (11, (0, -0.18, 0),     (34, 0, 0),     (1.30, 1.30, 0.82), 3.20),
        (14, (0, -0.14, 0.06),  (22, 0, 0),     (1.02, 1.02, 1.12), 2.90),
        (18, (0, -0.10, 0),     (34, 0, 0),     (1.14, 1.14, 0.90), 2.60),
        (22, (0, -0.09, 0.02),  (27, 0, 0),     (1.04, 1.04, 1.00), 2.45),
        (26, CAUGHT[0],         CAUGHT[1],      CAUGHT[2],          CAUGHT[3]),
        (29, CAUGHT[0],         CAUGHT[1],      CAUGHT[2],          CAUGHT[3]),
    ],
    # caught: a SLOW bob over you, from a 30 deg loom. The engine plays it over HUNTER_CLIP_CAUGHT_MS
    # 2000 (15 fps), so the amplitudes are big on purpose.
    'caught': [
        (0,  CAUGHT[0],         CAUGHT[1],      CAUGHT[2],          CAUGHT[3]),
        (5,  (0, -0.09, 0.12),  (25, 0, 0),     (1.00, 1.00, 1.06), 3.00),
        (10, (0, -0.10, 0.24),  (21, 0, 0),     (0.95, 0.95, 1.14), 3.90),
        (15, (0, -0.09, 0.10),  (28, 0, 0),     (1.04, 1.04, 0.99), 2.60),
        (20, (0, -0.07, -0.06), (37, 0, 0),     (1.16, 1.16, 0.88), 1.70),
        (24, (0, -0.07, -0.02), (34, 0, 0),     (1.12, 1.12, 0.92), 1.90),
        (27, (0, -0.08, 0.01),  (31, 0, 0),     (1.09, 1.09, 0.95), 2.15),
        (29, CAUGHT[0],         CAUGHT[1],      CAUGHT[2],          CAUGHT[3]),
    ],
    # withdraw: he turns his shoulder on you and STAYS turned, visor cold, while he walks off. The
    # stage is 434 ms and the engine runs the clip over HUNTER_CLIP_WITHDRAW_MS 700, so frames 0..18
    # are the ones a player ever sees -- the cold hold has to cover all of them.
    'withdraw': [
        (0,  (0, 0, 0),         (0, 0, 0),      (1.00, 1.00, 1.00), 1.00),
        (2,  (0, 0, -0.04),     (8, 0, -16),    (1.12, 1.12, 0.88), 0.80),
        (4,  (0, 0, 0.02),      (-5, 0, 60),    (0.96, 0.96, 1.06), 0.45),
        (6,  (0, 0, -0.02),     (0, 0, 46),     (1.07, 1.07, 0.94), 0.22),
        (8,  (0, 0, 0.01),      (-3, 0, 66),    (0.97, 0.97, 1.04), 0.10),
        (10, (0, 0, -0.01),     (2, 0, 54),     (1.04, 1.04, 0.96), 0.02),
        (14, (0, 0, 0),         (0, 0, 48),     (1.00, 1.00, 1.00), 0.00),
        (19, (0, 0, 0),         (0, 0, 44),     (1.00, 1.00, 1.00), 0.00),
        (23, (0, 0, 0),         (0, 0, 30),     (1.00, 1.00, 1.00), 0.00),
        (26, (0, 0, 0),         (0, 0, 14),     (1.00, 1.00, 1.00), 0.20),
        (29, (0, 0, 0),         (0, 0, 0),      (1.00, 1.00, 1.00), 1.00),
    ],
}


def key_warden_clips(root_name=ROOT_NAME, visor_name=VISOR_MAT):
    """Key the four clips. The REST POSE is read off the scene at frame 1 (the walk sheet's own f000),
    never assumed, so f0 of every clip is the pose the walk hands over in."""
    sc = bpy.context.scene
    root = bpy.data.objects[root_name]
    # S37 · key EVERY visor material, and take the rest value from the look, not from the scene.
    # cast.blend holds nine `wardenglb_visor*` datablocks and the slit actually wears `.007`; keying
    # only the base left the clip's visor evaluating to a different strength from the walk's, and
    # search/withdraw/lunge f0 came out 30/255 (premultiplied 138/255) brighter than the walk f0 they
    # are defined to BE -- in the D facing only, because D is the only facing the visor shows in.
    emits = [m.node_tree.nodes['EMIT'].inputs['Strength'] for m in bpy.data.materials
             if m.name.startswith(visor_name) and getattr(m, 'node_tree', None) and 'EMIT' in m.node_tree.nodes]
    emit = emits[0] if emits else bpy.data.materials[visor_name].node_tree.nodes['EMIT'].inputs['Strength']
    sc.frame_set(1)
    rest_loc = tuple(root.location)
    rest_rot = tuple(root.rotation_euler)
    rest_scl = tuple(root.scale)
    rest_emit = float(S37_E['w_visor_emit']) if S37_LOOK else float(emit.default_value)
    print('  warden rest pose  loc %s  rot %s  scale %s  emit %.4f'
          % (tuple(round(v, 5) for v in rest_loc), tuple(round(math.degrees(v), 3) for v in rest_rot),
             tuple(round(v, 5) for v in rest_scl), rest_emit))

    def key(f, loc, rot_deg, scale, emit_mult):
        root.location = (rest_loc[0] + loc[0], rest_loc[1] + loc[1], rest_loc[2] + loc[2])
        root.rotation_euler = (rest_rot[0] + D(rot_deg[0]), rest_rot[1] + D(rot_deg[1]), rest_rot[2] + D(rot_deg[2]))
        root.scale = (rest_scl[0] * scale[0], rest_scl[1] * scale[1], rest_scl[2] * scale[2])
        root.keyframe_insert('location', frame=f)
        root.keyframe_insert('rotation_euler', frame=f)
        root.keyframe_insert('scale', frame=f)
        for e in emits:
            e.default_value = rest_emit * emit_mult
            e.keyframe_insert('default_value', frame=f)

    for name in CLIPS:
        a, b = CLIPS[name]
        assert b - a == 29, name
        for row in KEYS[name]:
            key(a + row[0], row[1], row[2], row[3], row[4])
    sc.frame_set(1)
    return root


def render_warden_clip(clip, dirs='D,U,L', frames=None, base=601, tag=None):
    a, b = CLIPS[clip]
    if frames and frames != (b - a + 1):        # S35 Option B: the same acting, re-keyed at 48 fps
        a, b = time_stretch(bpy.data.objects[ROOT_NAME], VISOR_MAT, a, b, frames, base)
    sc = bpy.context.scene
    roots = {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}
    for k in roots:
        o = roots[k]
        o.hide_render = (k != 'wardenglb')
        for c in o.children_recursive:
            c.hide_render = (k != 'wardenglb') or c.name.endswith('_cutter')
        o.delta_location = (0, 0, 0) if k == 'wardenglb' else (99, 99, 0)
    apply_s35_look(); s35_body_exposure('wardenglb'); s37_body_exposure('wardenglb')  # S35 look + S37 sun
    if not S37_LOOK:
        warm = bpy.data.objects['under_warm'].data
        warm.energy = 650
        warm.color = (1.0, 0.52, 0.22)
    root = roots['wardenglb']
    for d in dirs.split(','):
        root.delta_rotation_euler = (0, 0, math.radians(DIR_ROT[d]))
        od = os.path.join(OUT, tag or ('warden_' + clip), d)
        os.makedirs(od, exist_ok=True)
        for i, f in enumerate(range(a, b + 1)):
            sc.frame_set(f)
            sc.render.filepath = os.path.join(od, 'f%03d.png' % i)
            bpy.ops.render.render(write_still=True)
        print('rendered', clip, d, b - a + 1)


if ARGS and ARGS[0] == 'render':
    # S37 · the look BEFORE the keys. key_warden_clips() reads the visor's CURRENT emission strength
    # at frame 1 as the base its per-key multipliers are relative to, and then keyframes it -- so a
    # look pass that raises the emission afterwards is driven straight back down at render time. Same
    # trap as the ghosts' eye scale, which cost 112 red anchors.
    apply_s35_look()
    key_warden_clips()
    def _o(n, dv):
        return ARGS[ARGS.index(n) + 1] if n in ARGS else dv
    render_warden_clip(ARGS[1], ARGS[2] if len(ARGS) > 2 and not ARGS[2].startswith('--') else 'D,U,L',
                       int(_o('--frames', 0)) or None, int(_o('--base', 601)), _o('--tag', None))
else:
    key_warden_clips()
    print('WARDEN CLIPS KEYED (not saved)')

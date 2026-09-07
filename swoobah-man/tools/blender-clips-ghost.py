"""blender-clips-ghost.py -- the FOUR GHOSTS' own Mario-Party clips (S34), keyed on the procedural
ghost roots already in output/blender/cast.blend, in frame ranges nothing else uses.

The four colours share ONE body (build_ghost in tools/blender-cast.py differs only in the material),
so the keys are written ONCE here and applied to whichever `ghost_<colour>_root` is being rendered --
the pose tables below are colour-free; only the object NAMES carry the colour.

  taunt   301..330  (30 f)  a cheeky wiggle while patrolling: wind-up, a FULL 360 deg yaw spin with the
                            skirt flaring, the pupils rolling up and round, an overshoot, a squash LAND
                            and a settling wobble. f29 is the rest pose again (yaw 360 == yaw 0).
  sprint  341..353  (12 f + a closing key at 353)  THE CHASE LOOP -- the only clip that does NOT start
                            from rest: a held run pose (26 deg forward lean, z-stretch 1.30, y 1.10 so the
                            skirt streams back, eyes wide and pushed forward) with a 4-frame bob, three
                            whole cycles over the 12 frames so it loops by construction.
  strike  361..372  (12 f)  the dive-slam: down on f1, IMPACT on f2 (1.40/0.60 squash, eyes squeezed
                            shut), held on f3, a bounce on f4-5, then the wobble home; f11 == f0.
                            TIK_STRIKE_MS is 180 ms = frames 0..4, so the slam lands inside the hold and
                            the recovery plays over the first squares it walks away on.
  spook   381..404  (24 f)  the near-miss: a startled squash, EYES HUGE, a 0.50 hop with a recoil lean,
                            a hard landing squash and a giggling left-right wobble home. f23 == f0.

Anchor lock is by CONSTRUCTION, not by hand: the walk loop (animate() in blender-cast.py) keys frame 1
at root loc/rot/scale identity, and every one-shot here opens and closes on that same identity -- so
f0 of taunt/strike/spook is the same pose as f0 of the walk sheet, and the sheets hand over without a
jump. Nothing here is ever saved into cast.blend (the S32 R3 rule): the keys are re-inserted, idempotently,
by every headless render.

    blender -b output/blender/cast.blend --python tools/blender-clips-ghost.py -- render cyan taunt D,U,L
      -> output/blender/ghost_<colour>_<clip>/<DIR>/fNNN.png
         then  tools/blender-post.py ghost_<colour>_<clip> D,U,L            (the ghosts' post is the DEFAULT
               --lift 1.0 --gamma 1.0 --bloom 0.55 --radius 7; recovered numerically S34 and byte-exact)
         then  tools/build-sheets.py --out assets/ghost-clips/<colour>/<clip> --every 1 --frames <n>
               --D ghost_<colour>_<clip>D --U ...U --L ...L --bbox <the shared ghost bbox>
"""
import bpy, math, os, sys

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if '--' in sys.argv: sys.argv = sys.argv[:sys.argv.index('--')]
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())

# clip -> (first frame, frame count)
CLIPS = {'taunt': (301, 30), 'sprint': (341, 12), 'strike': (361, 12), 'spook': (381, 24)}

D = math.radians

# --- the pose tables --------------------------------------------------------------------------
# one row = (offset frame, loc_x, loc_z, rot_x_deg, rot_z_deg, sx, sy, sz, eye, pupil, pupil_dx, pupil_dz)
#   eye / pupil are MULTIPLIERS on the object's own base scale; pupil_dx/dz move the pupils inside
#   the eye whites (the eye-roll and the wide-eyed lead). Everything else is on the root.
#   loc_x is the lateral shuffle -- v1 had none and every tail read as DEAD at 40 px (contact sheets
#   output/blender/ghost_clips/contact-*.png, take 1): a settle that only changes scale is invisible
#   once the body is 40 px wide, so every wobble here moves the body sideways AND twists it.
TAUNT = [
    (0,   0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00,  0.00,  0.00),
    (2,   0.00, 0.00,  0, -30, 1.14, 1.14, 0.84, 1.10, 0.86,  0.00,  0.06),   # wind-up, pupils flick up
    (4,   0.00, 0.18,  0,  50, 0.92, 0.92, 1.16, 1.20, 0.90,  0.06,  0.10),   # launch, the eyes roll
    (6,   0.00, 0.14,  0, 135, 1.08, 1.08, 1.00, 1.20, 0.90,  0.00,  0.11),
    (8,   0.00, 0.12,  0, 220, 1.12, 1.12, 0.96, 1.20, 0.90, -0.06,  0.10),   # skirt flare, mid-spin
    (10,  0.00, 0.10,  0, 305, 1.06, 1.06, 1.02, 1.14, 0.94,  0.00,  0.06),
    (12,  0.00, 0.04,  0, 374, 0.94, 0.94, 1.12, 1.06, 1.00,  0.00,  0.02),   # overshoot past the full turn
    (14,  0.00,-0.02,  0, 346, 1.30, 1.30, 0.70, 0.70, 1.15,  0.00, -0.05),   # squash LAND, eyes pinch
    (16,  0.06, 0.22,  0, 372, 0.88, 0.88, 1.18, 1.20, 1.05,  0.00,  0.03),   # rebound hop, drifting right
    (18, -0.05, 0.00,  0, 340, 1.22, 1.22, 0.80, 1.00, 1.00,  0.00,  0.00),   # lands again, shoved left
    (20,  0.05, 0.12,  8, 378, 0.93, 0.93, 1.12, 1.06, 1.00,  0.03,  0.02),
    (22, -0.04, 0.00, -6, 344, 1.16, 1.16, 0.86, 1.00, 1.00, -0.03,  0.00),
    (24,  0.03, 0.06,  5, 372, 0.97, 0.97, 1.05, 1.02, 1.00,  0.02,  0.00),
    (26, -0.02, 0.00, -3, 352, 1.08, 1.08, 0.94, 1.00, 1.00, -0.01,  0.00),
    (28,  0.00, 0.02,  0, 362, 1.00, 1.00, 1.00, 1.00, 1.00,  0.00,  0.00),
    (29,  0.00, 0.00,  0, 360, 1.00, 1.00, 1.00, 1.00, 1.00,  0.00,  0.00),   # == frame 0 (yaw 2*pi)
]
# the run: a HELD pose with a 4-frame bob. sy 1.12 elongates front-to-back -> the skirt streams behind
# the 28 deg forward lean; sz 1.34 is the "stretched forward >= 1.25". Eyes wide, forward, leading.
SPRINT = [
    (0,   0.05, 0.26, 28,   6, 0.84, 1.12, 1.34, 1.28, 1.32, 0.00, -0.03),
    (2,  -0.05, 0.00, 20,  -6, 0.98, 1.04, 1.16, 1.22, 1.26, 0.00, -0.02),
    (4,   0.05, 0.26, 28,   6, 0.84, 1.12, 1.34, 1.28, 1.32, 0.00, -0.03),
    (6,  -0.05, 0.00, 20,  -6, 0.98, 1.04, 1.16, 1.22, 1.26, 0.00, -0.02),
    (8,   0.05, 0.26, 28,   6, 0.84, 1.12, 1.34, 1.28, 1.32, 0.00, -0.03),
    (10, -0.05, 0.00, 20,  -6, 0.98, 1.04, 1.16, 1.22, 1.26, 0.00, -0.02),
    (12,  0.05, 0.26, 28,   6, 0.84, 1.12, 1.34, 1.28, 1.32, 0.00, -0.03),   # closing key, never rendered
]
# S35. `strike` was the worst sheet in the product: 53.97 % of the silhouette and 12 % of the sprite's
# width changed between two adjacent frames (docs/MOTION-QC-S35.md H3), against A2's 12 % / 4 %. The
# hand-off (5b, item 3) says 12 -> 24 frames only halves that to ~27 %, so the KEY VALUES have to come
# down too, and these are them: every extreme is pulled roughly halfway back toward rest. The ACTING
# is unchanged -- dive, impact, hit-stop, bounce, wobble home, f11 == f0 -- and it is still by a wide
# margin the biggest thing any ghost does. What is gone is the frame-to-frame jump that read as a
# glitch rather than as a blow.
#            was ->  now
#   f1 dive   pitch 42 / z 1.32           ->  pitch 28 / z 1.20
#   f2 IMPACT 1.44 / 0.58, eyes 0.10      ->  1.26 / 0.74, eyes 0.28
#   f4 bounce 0.82 / 1.28, loc_z 0.32     ->  0.88 / 1.17, loc_z 0.20
#   f5..f9    the settle amplitudes       ->  x ~0.6
STRIKE = [
    (0,   0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),
    (1,   0.00, 0.14, 28,   0, 0.88, 1.10, 1.20, 1.14, 1.20, 0.00, -0.02),   # the dive, still stretched
    (2,   0.00,-0.08,  0,   0, 1.26, 1.26, 0.74, 0.28, 0.22, 0.00,  0.00),   # IMPACT: eyes squeezed shut
    (3,   0.00,-0.06,  0,   0, 1.21, 1.21, 0.78, 0.28, 0.22, 0.00,  0.00),   # held one frame (the hit-stop)
    (4,   0.00, 0.20,  0,   0, 0.88, 0.88, 1.17, 0.70, 0.78, 0.00,  0.01),   # bounce off the blow
    (5,   0.04, 0.06,  0,   9, 1.14, 1.14, 0.87, 1.16, 1.11, 0.00,  0.00),   # eyes pop back open
    (6,  -0.03, 0.12,  0,  -8, 0.95, 0.95, 1.07, 1.08, 1.04, 0.00,  0.00),
    (7,   0.03, 0.02,  0,   6, 1.09, 1.09, 0.93, 1.03, 1.01, 0.00,  0.00),
    (8,  -0.01, 0.03,  0,  -3, 0.98, 0.98, 1.03, 1.00, 1.00, 0.00,  0.00),
    (9,   0.01, 0.00,  0,   2, 1.03, 1.03, 0.98, 1.00, 1.00, 0.00,  0.00),
    (10,  0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),
    (11,  0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),   # == frame 0
]
SPOOK = [
    (0,   0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00, 0.00,  0.00),
    (2,   0.00, 0.00,  0,   0, 1.20, 1.20, 0.80, 1.15, 0.80, 0.00,  0.00),   # the flinch (anticipation)
    (3,   0.00, 0.06, -5,   0, 1.06, 1.06, 0.96, 1.70, 1.55, 0.00,  0.02),   # EYES HUGE
    (5,   0.00, 0.55,-12,   8, 0.84, 0.84, 1.24, 1.70, 1.55, 0.00,  0.03),   # the HOP, recoiling back
    (7,   0.06, 0.56, -9,  18, 0.88, 0.88, 1.20, 1.62, 1.50, 0.02,  0.03),
    (9,  -0.04, 0.24, -2, -12, 0.94, 0.94, 1.10, 1.45, 1.32, 0.00,  0.01),   # falling
    (11,  0.00,-0.02,  0,   0, 1.34, 1.34, 0.66, 1.25, 1.18, 0.00, -0.03),   # LANDING squash
    (13,  0.10, 0.14,  0, -24, 0.92, 0.92, 1.14, 1.16, 1.10, -0.04, 0.00),   # the giggle: hop right,
    (15, -0.09, 0.00,  0,  22, 1.18, 1.18, 0.84, 1.12, 1.08,  0.04, 0.00),   # twist left, shuffle back
    (17,  0.07, 0.10,  0, -16, 0.96, 0.96, 1.06, 1.08, 1.04, -0.03, 0.00),
    (19, -0.05, 0.00,  0,  12, 1.10, 1.10, 0.90, 1.04, 1.02,  0.02, 0.00),
    (21,  0.02, 0.04,  0,  -5, 0.99, 0.99, 1.01, 1.00, 1.00,  0.00, 0.00),
    (23,  0.00, 0.00,  0,   0, 1.00, 1.00, 1.00, 1.00, 1.00,  0.00, 0.00),   # == frame 0
]
TABLE = {'taunt': TAUNT, 'sprint': SPRINT, 'strike': STRIKE, 'spook': SPOOK}

# ---------------------------------------------------------------- S37 · THE TAUNT HAS TO READ AT 31 px
# The cohesion review, looking at a true-size strip: "taunt frame 5 is indistinguishable from walking."
# It is, and the reason is arithmetic: at 31 px the taunt's biggest non-yaw move is loc_z 0.22 units on
# a 2.0-unit body -- about 3 px -- and the SPIN, which is the clip's whole idea, is invisible on a body
# of revolution seen from one side. So the readable channels (hop, squash, lean, shuffle, eye size) are
# scaled up and the yaw is left exactly alone.
#
# Applied to the DEVIATION from rest, never to the pose, so frame 0 and the closing frame are still the
# identity pose bit-for-bit and every anchor law holds by construction. `rot_z` is deliberately NOT in
# the list: it must still land on exactly 360 deg. Gains are per-channel because they cost different
# amounts of the shared bbox -- loc_z eats the top edge, loc_x and the scales do not.
S37_TAUNT = os.environ.get('SWOOBAH_S37_TAUNT', '1') != '0'
# Measured, not chosen: at scale 1.55 the taunt's widest squash frame reaches x [12, 500] of the 512
# render, and the ghost family's SHARED bbox is [18, 36, 494, 497]. A clip is not allowed to grow the
# family box -- that would move GHOST_ART_RADIUS_CELLS and resize all four ghosts on the board for the
# sake of one clip -- so the gains are the largest ones whose union still fits inside it.
S37_TAUNT_G = {'loc_x': 1.70, 'loc_z': 1.70, 'rot_x': 1.80, 'scale': 1.40, 'eye': 1.30}


def _s37_taunt(rows):
    """Scale TAUNT's readable channels about the rest pose. `S37_LOOK` gates it with the rest of the
    pass so one env var reproduces the whole S36 product."""
    if not (S37_LOOK and S37_TAUNT): return rows
    G = S37_TAUNT_G
    out = []
    for (o, lx, lz, rx, rz, sx, sy, sz, ke, kp, pdx, pdz) in rows:
        out.append((o, lx * G['loc_x'], lz * G['loc_z'], rx * G['rot_x'], rz,
                    1 + (sx - 1) * G['scale'], 1 + (sy - 1) * G['scale'], 1 + (sz - 1) * G['scale'],
                    1 + (ke - 1) * G['eye'], 1 + (kp - 1) * G['eye'],
                    pdx * G['loc_x'], pdz * G['loc_z']))
    return out


TABLE['taunt'] = _s37_taunt(TAUNT)


def key_clips(colour='cyan'):
    """Insert every clip's keys on ghost_<colour>_root and its eyes/pupils. Idempotent."""
    O = bpy.data.objects
    root = O['ghost_%s_root' % colour]
    eyes = [O['ghost_%s_eye-0' % colour], O['ghost_%s_eye+0' % colour]]
    pups = [O['ghost_%s_pupil-0' % colour], O['ghost_%s_pupil+0' % colour]]
    base = {o.name: (tuple(o.location), tuple(o.scale)) for o in eyes + pups}
    for clip in CLIPS:
        a = CLIPS[clip][0]
        for row in TABLE[clip]:
            o, lx, lz, rx, rz, sx, sy, sz, ke, kp, pdx, pdz = row
            f = a + o
            root.location = (lx, 0, lz)
            root.rotation_euler = (D(rx), 0, D(rz))
            root.scale = (sx, sy, sz)
            root.keyframe_insert('location', frame=f)
            root.keyframe_insert('rotation_euler', frame=f)
            root.keyframe_insert('scale', frame=f)
            for e in eyes:
                bl, bs = base[e.name]
                e.scale = (bs[0] * ke, bs[1], bs[2] * ke)
                e.keyframe_insert('scale', frame=f)
            for p in pups:
                bl, bs = base[p.name]
                p.scale = (bs[0] * kp, bs[1], bs[2] * kp)
                p.location = (bl[0] + (pdx if bl[0] > 0 else -pdx), bl[1], bl[2] + pdz)
                p.keyframe_insert('scale', frame=f)
                p.keyframe_insert('location', frame=f)
    # hand everything back to the rest pose so a live session is not left mid-clip
    root.location = (0, 0, 0); root.rotation_euler = (0, 0, 0); root.scale = (1, 1, 1)
    for o in eyes + pups:
        o.location, o.scale = base[o.name]
    bpy.context.scene.frame_set(1)
    return root


def render_clip(colour, clip, dirs='D,U,L', frames=None, base=701, tag=None):
    """S35 Option B: `frames` re-times the SAME acting onto a different frame count, exactly the way
    tools/blender-clips.py does it -- one call to time_stretch(), into a frame range nothing else
    uses, so a doubled `spook` can never run through the neighbouring clip's keys. The engine reads
    the count out of each clip's manifest.json before it goes ready, so no engine edit follows."""
    a, n = CLIPS[clip]
    if frames and frames != n:
        a, b = time_stretch(bpy.data.objects['ghost_%s_root' % colour], None, a, a + n - 1, frames, base)
        n = frames
    who = 'ghost_%s' % colour
    sc = bpy.context.scene
    roots = {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}
    for k, o in roots.items():
        o.hide_render = (k != who)
        for c in o.children_recursive:
            c.hide_render = (k != who) or c.name.endswith('_cutter')
        o.delta_location = (0, 0, 0) if k == who else (99, 99, 0)
    apply_s35_look(); s35_body_exposure(who); s37_body_exposure(who)   # S35 look + S37 sun
    if not S37_LOOK:
        warm = bpy.data.objects['under_warm'].data
        warm.energy = S35_E['warm_ghost'] if S35_LOOK else 260  # blender-cast.render's ghost lighting, verbatim
        warm.color = (1.0, 0.75, 0.55)
    root = roots[who]
    for d in dirs.split(','):
        root.delta_rotation_euler = (0, 0, math.radians(DIR_ROT[d]))
        od = os.path.join(OUT, tag or ('%s_%s' % (who, clip)), d); os.makedirs(od, exist_ok=True)
        for i in range(n):
            sc.frame_set(a + i)
            sc.render.filepath = os.path.join(od, 'f%03d.png' % i)
            bpy.ops.render.render(write_still=True)
        print('rendered', who, clip, d, n)


if ARGS and ARGS[0] == 'render':
    # S37 · apply the LOOK BEFORE keying. `key_clips` reads each eye's and pupil's CURRENT scale as
    # the base its `ke`/`kp` multipliers are relative to, and then keyframes it -- so with the look
    # applied afterwards, s37_faces()'s 1.42 eye lived on the object while the clip's own keys drove
    # it straight back to 1.0 at render time. The walk (which keys no eye) kept the big eye, the four
    # clips got the small one, and every ghost anchor broke: taunt/strike/spook f0 vs walk f0 read
    # 209-255/255 over the eye region, on all three facings, on all four colours. Nothing about the
    # POSE was wrong -- 112 red anchors out of one call ordering.
    apply_s35_look()
    key_clips(ARGS[1])
    def _o(n, dv):
        return ARGS[ARGS.index(n) + 1] if n in ARGS else dv
    _dirs = ARGS[3] if len(ARGS) > 3 and not ARGS[3].startswith('--') else 'D,U,L'
    for _clip in ARGS[2].split(','):
        render_clip(ARGS[1], _clip, _dirs, int(_o('--frames', 0)) or None, int(_o('--base', 701)),
                    _o('--tag', None))
elif ARGS and ARGS[0] == 'walkctrl':
    # the must-not-break control: with the clip keys IN, re-render the walk frames and prove they are
    # byte-identical to the shipped raws (adding keys at 301+ must not disturb frames 1..30).
    key_clips(ARGS[1])
    render('ghost_' + ARGS[1], ARGS[2] if len(ARGS) > 2 else 'D', 30, 0.0, '_walkctrl_' + ARGS[1])

"""blender-clips.py -- the thief's EXTRA clips (S32 R1/R2, docs/ALIVENESS-MARIO-PARTY.md), keyed on the existing thiefglb root
in output/blender/cast.blend, in frame ranges the walk loop does not use:

  idle_break  frames 101..130  a look-around: hood turns left (frame 6), right (frame 16), a little hop with a squash landing
                                (frames 20..28), back to the rest pose at 130 == 101 (so it hands back to the hover loop cleanly)
  hit         frames 141..170  the recoil: tilt back and squash on frame 143, visor flickers (frames 141..152), a wobble that dies
                                out, rest pose by 170

    python tools/blender-mcp.py run tools/blender-clips.py                  # live: adds the keys, saves cast.blend
    blender -b output/blender/cast.blend --python tools/blender-clips.py -- render idle_break D,U,L
    blender -b output/blender/cast.blend --python tools/blender-clips.py -- render hit D,U,L
      -> output/blender/thief_<clip>/<DIR>/fNNN.png, then tools/blender-post.py thief_<clip> D,U,L --lift 1.22 --gamma 0.88 --bloom 0.4
         and tools/build-sheets.py --out assets/player-clips/<clip> --L thief_<clip>L --U thief_<clip>U --D thief_<clip>D --every 1 --frames 30
"""
import bpy, math, os, sys
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if '--' in sys.argv: sys.argv = sys.argv[:sys.argv.index('--')]
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())

CLIPS = {'idle_break': (101, 130), 'hit': (141, 170)}


def key_clips(root_name='thiefglb_root', visor_name='thiefglb_visor'):
    root = bpy.data.objects[root_name]
    emit = bpy.data.materials[visor_name].node_tree.nodes['EMIT'].inputs['Strength']
    base = 2.2
    def key(f, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), strength=None):
        root.location = loc; root.rotation_euler = rot; root.scale = scale
        root.keyframe_insert('location', frame=f); root.keyframe_insert('rotation_euler', frame=f); root.keyframe_insert('scale', frame=f)
        if strength is not None:
            emit.default_value = strength; emit.keyframe_insert('default_value', frame=f)
    # ── idle_break 101..130 ─────────────────────────────────────────────
    a, b = CLIPS['idle_break']
    key(a, strength=base)
    key(a + 3, rot=(0, 0, math.radians(-12)), scale=(1.06, 1.06, 0.92))             # anticipation: a squash before the turn
    key(a + 6, rot=(math.radians(6), 0, math.radians(48)), scale=(0.96, 0.96, 1.06))  # look LEFT: the hood swings far, a lean, overshoot
    key(a + 9, rot=(math.radians(4), 0, math.radians(40)))
    key(a + 12, rot=(math.radians(4), 0, math.radians(40)))                          # hold
    key(a + 16, rot=(math.radians(6), 0, math.radians(-48)), scale=(0.96, 0.96, 1.06))   # look RIGHT
    key(a + 19, rot=(math.radians(4), 0, math.radians(-38)))
    key(a + 21, rot=(0, 0, math.radians(-14)), scale=(1.16, 1.16, 0.78))             # crouch: anticipation for the hop
    key(a + 24, loc=(0, 0, 0.55), rot=(0, 0, 0), scale=(0.88, 0.88, 1.22), strength=base * 1.8)   # the hop: tall, visor brightens
    key(a + 27, loc=(0, 0, 0), scale=(1.22, 1.22, 0.76))                             # landing squash
    key(a + 29, scale=(0.96, 0.96, 1.04))
    key(b, strength=base)                                                            # rest pose == frame a
    # ── hit 141..170 ────────────────────────────────────────────────────
    a, b = CLIPS['hit']
    key(a, strength=base)
    key(a + 2, loc=(0, 0.30, 0.10), rot=(math.radians(-34), 0, 0), scale=(1.30, 1.30, 0.66), strength=0.0)   # the blow: knocked back, squashed flat, visor OUT
    key(a + 4, strength=base * 2.5)                                                                              # flicker
    key(a + 6, loc=(0, 0.16, 0.0), rot=(math.radians(18), 0, 0), scale=(0.86, 0.86, 1.18), strength=0.0)
    key(a + 8, strength=base * 2.0)
    key(a + 10, loc=(0, 0.06, 0), rot=(math.radians(-12), 0, math.radians(14)), scale=(1.08, 1.08, 0.92), strength=0.4)
    key(a + 14, rot=(math.radians(6), 0, math.radians(-10)), scale=(0.97, 0.97, 1.03), strength=base)
    key(a + 18, rot=(math.radians(-1.5), 0, math.radians(2)), scale=(1.01, 1.01, 0.99))
    key(a + 22, rot=(0, 0, 0), scale=(1, 1, 1))
    key(b, strength=base)
    bpy.context.scene.frame_set(1)
    return root


def render_clip(clip, dirs='D,U,L'):
    a, b = CLIPS[clip]
    sc = bpy.context.scene
    roots = {o.name[:-5]: o for o in bpy.data.objects if o.name.endswith('_root')}
    for k, o in roots.items():
        o.hide_render = (k != 'thiefglb')
        for c in o.children_recursive: c.hide_render = (k != 'thiefglb') or c.name.endswith('_cutter')
        o.delta_location = (0, 0, 0) if k == 'thiefglb' else (99, 99, 0)
    warm = bpy.data.objects['under_warm'].data; warm.energy = 650; warm.color = (1.0, 0.52, 0.22)
    root = roots['thiefglb']
    for d in dirs.split(','):
        root.delta_rotation_euler = (0, 0, math.radians(DIR_ROT[d]))
        od = os.path.join(OUT, 'thief_' + clip, d); os.makedirs(od, exist_ok=True)
        for i, f in enumerate(range(a, b + 1)):
            sc.frame_set(f); sc.render.filepath = os.path.join(od, 'f%03d.png' % i); bpy.ops.render.render(write_still=True)
        print('rendered', clip, d, b - a + 1)


if ARGS:
    if ARGS[0] == 'render': render_clip(ARGS[1], ARGS[2] if len(ARGS) > 2 else 'D,U,L')
else:
    key_clips()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'cast.blend'))
    print('CLIPS KEYED')

import io

def rw(p, pairs):
    s = io.open(p, encoding='utf-8', newline='').read()
    assert '\r\n' not in s, p
    for old, new in pairs:
        assert s.count(old) == 1, (p, old[:60])
        s = s.replace(old, new)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('patched', p)


# ---- the thief's clips -------------------------------------------------------------------------
rw('tools/blender-clips.py', [(
    """    warm = bpy.data.objects['under_warm'].data; warm.energy = 650; warm.color = (1.0, 0.52, 0.22)""",
    """    apply_s35_look()          # S35: the same materials + light rig the walk renders under
    warm = bpy.data.objects['under_warm'].data; warm.energy = 650; warm.color = (1.0, 0.52, 0.22)""")])

# ---- the warden's clips ------------------------------------------------------------------------
rw('tools/blender-clips-warden.py', [(
    """    warm = bpy.data.objects['under_warm'].data
    warm.energy = 650
    warm.color = (1.0, 0.52, 0.22)""",
    """    apply_s35_look()          # S35: the same materials + light rig the walk renders under
    warm = bpy.data.objects['under_warm'].data
    warm.energy = 650
    warm.color = (1.0, 0.52, 0.22)""")])

# ---- the ghosts' clips: the look, the warmer bounce, and the --frames/--base pair ---------------
rw('tools/blender-clips-ghost.py', [
    ("""def render_clip(colour, clip, dirs='D,U,L'):
    a, n = CLIPS[clip]
    who = 'ghost_%s' % colour""",
     """def render_clip(colour, clip, dirs='D,U,L', frames=None, base=701, tag=None):
    \"\"\"S35 Option B: `frames` re-times the SAME acting onto a different frame count, exactly the way
    tools/blender-clips.py does it -- one call to time_stretch(), into a frame range nothing else
    uses, so a doubled `spook` can never run through the neighbouring clip's keys. The engine reads
    the count out of each clip's manifest.json before it goes ready, so no engine edit follows.\"\"\"
    a, n = CLIPS[clip]
    if frames and frames != n:
        a, b = time_stretch(bpy.data.objects['ghost_%s_root' % colour], None, a, a + n - 1, frames, base)
        n = frames
    who = 'ghost_%s' % colour"""),
    ("""    warm = bpy.data.objects['under_warm'].data
    warm.energy = 260; warm.color = (1.0, 0.75, 0.55)      # blender-cast.render's ghost lighting, verbatim""",
     """    apply_s35_look()          # S35: the same materials + light rig the walk renders under
    warm = bpy.data.objects['under_warm'].data
    warm.energy = S35_GHOST_WARM_E if S35_LOOK else 260    # blender-cast.render's ghost lighting, verbatim
    warm.color = (1.0, 0.75, 0.55)"""),
    ("""        od = os.path.join(OUT, '%s_%s' % (who, clip), d); os.makedirs(od, exist_ok=True)""",
     """        od = os.path.join(OUT, tag or ('%s_%s' % (who, clip)), d); os.makedirs(od, exist_ok=True)"""),
    ("""if ARGS and ARGS[0] == 'render':
    key_clips(ARGS[1])
    for _clip in ARGS[2].split(','):
        render_clip(ARGS[1], _clip, ARGS[3] if len(ARGS) > 3 else 'D,U,L')""",
     """if ARGS and ARGS[0] == 'render':
    key_clips(ARGS[1])
    def _o(n, dv):
        return ARGS[ARGS.index(n) + 1] if n in ARGS else dv
    _dirs = ARGS[3] if len(ARGS) > 3 and not ARGS[3].startswith('--') else 'D,U,L'
    for _clip in ARGS[2].split(','):
        render_clip(ARGS[1], _clip, _dirs, int(_o('--frames', 0)) or None, int(_o('--base', 701)),
                    _o('--tag', None))"""),
])

# `time_stretch` reads the root's own fcurves plus a visor material's; the ghosts' clips also key the
# EYE and PUPIL objects, which the thief's and the warden's do not. Widen the collector for them.
rw('tools/blender-cast.py', [(
    """def _actions_of(root, visor_mat=None):
    \"\"\"Every F-curve a clip's keys can live on: the root's own, and the visor material's node tree.\"\"\"
    out = list(_fcurves_of(root.animation_data))
    if visor_mat:
        m = bpy.data.materials.get(visor_mat)
        nt = m.node_tree if m else None
        if nt: out.extend(_fcurves_of(nt.animation_data))
    return out""",
    """def _actions_of(root, visor_mat=None):
    \"\"\"Every F-curve a clip's keys can live on: the root's own, the visor material's node tree, and
    (S35, the ghosts) every CHILD object's -- the ghost clips key the eye and pupil scales/locations
    on their own objects, so a time_stretch that only walked the root would drop the eye acting and
    leave the pupils frozen at whatever the last key before the stretch left them.\"\"\"
    out = list(_fcurves_of(root.animation_data))
    for c in root.children_recursive:
        out.extend(_fcurves_of(c.animation_data))
    if visor_mat:
        m = bpy.data.materials.get(visor_mat)
        nt = m.node_tree if m else None
        if nt: out.extend(_fcurves_of(nt.animation_data))
    return out""")])

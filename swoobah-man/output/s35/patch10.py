import io


def rw(p, pairs):
    s = io.open(p, encoding='utf-8', newline='').read()
    for old, new in pairs:
        assert s.count(old) == 1, (p, old[:70])
        s = s.replace(old, new)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('patched', p)


rw('tools/blender-cast.py', [
    ("""         'rim_blend': 0.30}""",
     """         'rim_blend': 0.30,
         # PER-BODY EXPOSURE. One rig lights the cast; its LEVEL is per body, exactly the way
         # `under_warm` has been 650 for the thief and the warden and 260 for the ghosts since S32.
         # It has to be: A1's four pigments are not equally light (material L 0.62 cyan, 0.79 violet,
         # 0.77 pink, 0.88 white), so an exposure that puts cyan in A8's 0.50-0.75 L band CLIPS
         # white in the render (measured at exp 1.0: white L 0.836, L90 0.998 -- no post grade can
         # bring back what the render clipped, which is why --gamma 1.25 only moved it to 0.788).
         'exp_ghost': 0.75, 'exp_other': 1.00}"""),
    ("""def apply_s35_look(force=False):""",
     """def s35_body_exposure(who):
    \"\"\"Scale the four rig lights for the body about to render (see S35_E['exp_ghost']). Called by
    every render entry point right after apply_s35_look(); a no-op on the control path.\"\"\"
    if not S35_LOOK: return
    k = S35_E['exp_ghost'] if str(who).startswith('ghost') else S35_E['exp_other']
    for name, base in (('key_cool', 'key'), ('key_spec', 'spec'), ('rim_cool', 'rim'), ('fill_cool', 'fill')):
        o = bpy.data.objects.get(name)
        if o: o.data.energy = S35_E[base] * k


def apply_s35_look(force=False):"""),
    ("""    apply_s35_look()
    warm = bpy.data.objects['under_warm'].data""",
     """    apply_s35_look(); s35_body_exposure(who)
    warm = bpy.data.objects['under_warm'].data"""),
])

rw('tools/blender-clips.py', [(
    """    apply_s35_look()          # S35: the same materials + light rig the walk renders under""",
    """    apply_s35_look(); s35_body_exposure('thiefglb')   # S35: the walk's materials + light rig""")])

rw('tools/blender-clips-warden.py', [(
    """    apply_s35_look()          # S35: the same materials + light rig the walk renders under""",
    """    apply_s35_look(); s35_body_exposure('wardenglb')  # S35: the walk's materials + light rig""")])

rw('tools/blender-clips-ghost.py', [(
    """    apply_s35_look()          # S35: the same materials + light rig the walk renders under""",
    """    apply_s35_look(); s35_body_exposure(who)          # S35: the walk's materials + light rig""")])

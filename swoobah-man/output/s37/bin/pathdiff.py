import bpy, os, sys
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
MODE = sys.argv[-1]
if MODE == 'clip':
    src = open(os.path.join(SM, 'tools', 'blender-clips-warden.py'), encoding='utf-8').read()
    exec(src.split("if ARGS and ARGS[0] == 'render':")[0].replace("ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []", "ARGS = []"))
    apply_s35_look(); key_warden_clips()
    a, b = CLIPS['search']; bpy.context.scene.frame_set(a)
else:
    exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())
    apply_s35_look(); bpy.context.scene.frame_set(1)
s35_body_exposure('wardenglb'); s37_body_exposure('wardenglb')
slit = bpy.data.objects['wardenglb_slit']
m = slit.data.materials[0]
e = m.node_tree.nodes['EMIT'].inputs['Strength']
print('PP mode', MODE, 'slit mat', m.name, 'emit', round(e.default_value, 4),
      'scale', tuple(round(v, 4) for v in slit.scale), 'loc', tuple(round(v, 4) for v in slit.location),
      'hide', slit.hide_render)
print('PP root scale', tuple(round(v, 4) for v in bpy.data.objects['wardenglb_root'].scale),
      'loc', tuple(round(v, 4) for v in bpy.data.objects['wardenglb_root'].location))
for n in ('key_cool', 'key_spec', 'rim_cool', 'fill_cool', 'under_warm', 'wardenglb_glowlamp'):
    o = bpy.data.objects.get(n)
    if o: print('PP light %-18s E %8.2f hide %s' % (n, o.data.energy, o.hide_render))
print('PP world', bpy.context.scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value)

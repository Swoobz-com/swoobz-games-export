import bpy, os
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
src = open(os.path.join(SM, 'tools', 'blender-clips-warden.py'), encoding='utf-8').read()
exec(src.split("if ARGS and ARGS[0] == 'render':")[0].replace("ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []", "ARGS = []"))
apply_s35_look(); key_warden_clips()
dg = bpy.context.evaluated_depsgraph_get()
for f in (1, CLIPS['search'][0]):
    bpy.context.scene.frame_set(f)
    dg.update()
    slit = bpy.data.objects['wardenglb_slit']
    root = bpy.data.objects['wardenglb_root']
    m = slit.data.materials[0]
    e = m.node_tree.nodes['EMIT'].inputs['Strength']
    print('FF frame %4d  emit %.4f  slit_world %s  root loc %s rot %s scale %s' % (
        f, e.default_value,
        tuple(round(v, 4) for v in slit.matrix_world.translation),
        tuple(round(v, 4) for v in root.location), tuple(round(v, 4) for v in root.rotation_euler),
        tuple(round(v, 4) for v in root.scale)))
    for n in ('key_cool', 'under_warm', 'wardenglb_glowlamp'):
        o = bpy.data.objects.get(n)
        if o: print('FF    %-18s E %8.2f loc %s' % (n, o.data.energy, tuple(round(v, 3) for v in o.matrix_world.translation)))

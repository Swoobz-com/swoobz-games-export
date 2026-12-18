import bpy, os, sys
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())
slit = bpy.data.objects['wardenglb_slit']
print('EE slit materials', [m.name for m in slit.data.materials])
apply_s35_look()
for m in bpy.data.materials:
    if m.name.startswith('wardenglb_visor') or m.name == 's37_visor_glow':
        ad = m.node_tree.animation_data
        e = m.node_tree.nodes['EMIT'].inputs['Strength'] if 'EMIT' in m.node_tree.nodes else None
        print('EE mat %-24s anim=%s  emit=%s' % (m.name, bool(ad and ad.action), round(e.default_value, 3) if e else '-'))
if len(sys.argv) > 1 and sys.argv[-1] == 'keyed':
    exec(open(os.path.join(SM, 'tools', 'blender-clips-warden.py'), encoding='utf-8').read().split("if ARGS and ARGS[0]")[0])
    key_warden_clips()
    for f in (1, 601, 631):
        bpy.context.scene.frame_set(f)
        for m in bpy.data.materials:
            if m.name.startswith('wardenglb_visor'):
                e = m.node_tree.nodes['EMIT'].inputs['Strength']
                print('EE frame %4d %-24s emit %.3f' % (f, m.name, e.default_value))

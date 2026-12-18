import bpy, os
SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())
m = bpy.data.materials['wardenglb_visor']
ad = m.node_tree.animation_data
print('EE before apply: has anim', ad is not None, 'curves', [fc.data_path for fc in (ad.action.fcurves if ad and ad.action else [])])
apply_s35_look()
e = m.node_tree.nodes['EMIT'].inputs['Strength']
for f in (1, 5, 601, 605):
    bpy.context.scene.frame_set(f)
    print('EE frame %4d  emit %.4f' % (f, e.default_value))

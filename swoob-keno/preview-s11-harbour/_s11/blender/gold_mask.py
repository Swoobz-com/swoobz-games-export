# S11 · gold-only mask passes (chest_gold visible, chest_body + chest_lid + water as holdouts), same 6 lid angles. Headless, never saves.
import bpy, math, os, sys
OUT = sys.argv[sys.argv.index('--') + 1]; sc = bpy.context.scene; sc.camera = bpy.data.objects['S8_cam']; lid = bpy.data.objects['chest_lid']
for ob in bpy.data.objects:
    if ob.type in ('MESH', 'CURVE'):
        ob.hide_render = ob.name not in ('chest_gold', 'chest_body', 'chest_lid', 'S8_water'); ob.is_holdout = ob.name in ('chest_body', 'chest_lid', 'S8_water')
for f, a in enumerate((0, 20, 50, 85, 110, 100)):
    lid.rotation_euler = (math.radians(-a), 0, 0); bpy.context.view_layer.update()
    sc.render.filepath = os.path.join(OUT, f'{f:03d}.png'); bpy.ops.render.render(write_still=True)
print('GOLD MASK DONE')

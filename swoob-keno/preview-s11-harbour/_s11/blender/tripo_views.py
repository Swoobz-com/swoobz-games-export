# S11b r3 · render the imported Tripo chest from S8_cam at 4 z-rotations (r10 light), chest place, width-matched. Headless, never saved.
import bpy, sys, os, math, json, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; GLB, OUT, LIGHT = a[0], a[1], a[2]
exec(open(os.path.join(os.path.dirname(__file__), '_light_only.py')).read(), {'LIGHT': LIGHT})
before = set(bpy.data.objects.keys()); bpy.ops.import_scene.gltf(filepath=GLB)
T = [bpy.data.objects[n] for n in bpy.data.objects.keys() if n not in before and bpy.data.objects[n].type == 'MESH'][0]
sc = bpy.context.scene; sc.camera = bpy.data.objects['S8_cam']
for ob in bpy.data.objects:
    if ob.type in ('MESH', 'CURVE'): ob.hide_render = ob is not T and ob.name != 'S8_water'; ob.is_holdout = ob.name == 'S8_water'
root = bpy.data.objects['chest_root']
k = float(a[3]) if len(a) > 3 else 0.96 / 0.98
for rz in (0, 90, 180, 270):
    T.matrix_world = mathutils.Matrix.Translation((0, 0.02, -0.069)) @ mathutils.Matrix.Rotation(math.radians(rz - 12), 4, 'Z') @ mathutils.Matrix.Scale(k, 4)
    bpy.context.view_layer.update(); sc.render.filepath = os.path.join(OUT, f'rz{rz}.png'); bpy.ops.render.render(write_still=True)
print('VIEWS DONE')

# S13 · the cannonball (art/r3/fx/shell_0.png) as a dark iron ball in the S13 object rig: same S8_cam, same key / bounce / world
# light as light_s13.json (header = render_s11_objects.py, exec'd; config without "tripo" so no model is imported). HEADLESS, never saves.
#   blender -b tripo-brief/out/keno-models.blend --python preview-s11-harbour/_s11/blender/render_s13_shell.py -- <outdir> <light-no-tripo.json>
# The ball sits ON the camera axis (3.0 units out) so it projects as a circle in the middle of the 432x488 canvas.
import bpy, sys, os, json, math, mathutils
HERE = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(HERE, 'render_s11_objects.py')).read()
_src = _src[:_src.index('# ---- RAFT b')].replace("os.path.dirname(os.path.abspath(__file__))", "HERE")
exec(_src, globals())
import bmesh
cam = bpy.data.objects['S8_cam']; fwd = cam.matrix_world.to_quaternion() @ mathutils.Vector((0, 0, -1)); pos = cam.matrix_world.translation + fwd * 3.0
me = bpy.data.meshes.new('s13_shell'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=32, radius=float(CFG.get('shell_r', 0.30)))
for f in bm.faces: f.smooth = True
bm.to_mesh(me); bm.free()
ob = bpy.data.objects.new('s13_shell', me); sc.collection.objects.link(ob); ob.location = pos
mat = bpy.data.materials.new('s13_iron'); mat.use_nodes = True; b = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
b.inputs['Base Color'].default_value = tuple(CFG.get('shell_col', [0.040, 0.042, 0.050])) + (1,); b.inputs['Metallic'].default_value = CFG.get('shell_metal', 0.55); b.inputs['Roughness'].default_value = CFG.get('shell_rough', 0.38)
me.materials.append(mat); bpy.context.view_layer.update()
only(('s13_shell',)); render(os.path.join(OUTROOT, 'shell', 'shell_full.png'))
print('S13 SHELL DONE', OUTROOT, [round(v, 3) for v in pos])

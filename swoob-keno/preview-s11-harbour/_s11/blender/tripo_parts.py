# S11b r3 · list the parts of a Tripo GLB (world bbox, faces, material/texture) and render each object with the r10 light from S8_cam
# at 4 z-rotations, auto-fitted to a reference object's footprint. Headless, never saved.
# args: -- <glb> <outdir> <light.json> <ref objects comma> [zoff]
import bpy, sys, os, math, json, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; GLB, OUT, LIGHT, REF = a[0], a[1], a[2], a[3].split(','); os.makedirs(OUT, exist_ok=True)
exec(open(os.path.join(os.path.dirname(__file__), '_light_only.py')).read(), {'LIGHT': LIGHT})
before = set(bpy.data.objects.keys()); bpy.ops.import_scene.gltf(filepath=GLB)
new = [bpy.data.objects[n] for n in bpy.data.objects.keys() if n not in before]; M = [o for o in new if o.type == 'MESH']
roots = [o for o in new if o.parent is None]
def bb(objs):
    p = [o.matrix_world @ mathutils.Vector(c) for o in objs for c in o.bound_box]; return [round(min(v[i] for v in p), 4) for i in range(3)], [round(max(v[i] for v in p), 4) for i in range(3)]
bpy.context.view_layer.update()
parts = [{'name': o.name, 'faces': len(o.data.polygons), 'bbox': bb([o]), 'mats': [m.name for m in o.data.materials],
          'tex': [n.image.name for m in o.data.materials if m and m.use_nodes for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]} for o in M]
info = {'roots': [r.name for r in roots], 'nparts': len(M), 'all_bbox': bb(M), 'ref_bbox': bb([bpy.data.objects[r] for r in REF]), 'parts': parts}
json.dump(info, open(os.path.join(OUT, 'parts.json'), 'w'), indent=1)
print('PARTS', len(M), info['all_bbox'], 'ref', info['ref_bbox'])
sc = bpy.context.scene; sc.camera = bpy.data.objects['S8_cam']
for ob in bpy.data.objects:
    if ob.type in ('MESH', 'CURVE'): ob.hide_render = ob not in M and ob.name != 'S8_water'; ob.is_holdout = ob.name == 'S8_water'
# fit: same x-width and footprint centre as the reference, base on the reference's min z
(ax0, ay0, az0), (ax1, ay1, az1) = info['all_bbox']; (rx0, ry0, rz0), (rx1, ry1, rz1) = info['ref_bbox']
k = (rx1 - rx0) / (ax1 - ax0)
R = mathutils.Matrix.Identity(4)
for r in roots: r['_m0'] = [list(row) for row in r.matrix_world]
for rz in (0, 90, 180, 270):
    for r in roots:
        m0 = mathutils.Matrix(r['_m0'])
        c = mathutils.Vector(((ax0 + ax1) / 2, (ay0 + ay1) / 2, az0))
        T = mathutils.Matrix.Translation(((rx0 + rx1) / 2, (ry0 + ry1) / 2, rz0)) @ mathutils.Matrix.Rotation(math.radians(rz), 4, 'Z') @ mathutils.Matrix.Scale(k, 4) @ mathutils.Matrix.Translation(-c)
        r.matrix_world = T @ m0
    bpy.context.view_layer.update(); sc.render.filepath = os.path.join(OUT, f'rz{rz}.png'); bpy.ops.render.render(write_still=True)
print('PARTS DONE')

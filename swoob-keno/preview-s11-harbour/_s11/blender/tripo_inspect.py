# S11b r3 · import a Tripo GLB into the keno scene (headless, never saved), report size/orientation vs the current chest,
# and render it alone with the r10 light from S8_cam at the chest's place (auto-fit: same footprint width + base on chest base).
import bpy, sys, os, math, json, mathutils
a = sys.argv[sys.argv.index('--') + 1:]; GLB, OUT = a[0], a[1]; os.makedirs(OUT, exist_ok=True)
before = set(bpy.data.objects.keys())
bpy.ops.import_scene.gltf(filepath=GLB)
new = [bpy.data.objects[n] for n in bpy.data.objects.keys() if n not in before]
meshes = [o for o in new if o.type == 'MESH']
def bbox(objs):
    pts = [o.matrix_world @ mathutils.Vector(c) for o in objs for c in o.bound_box]
    return [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]
bpy.context.view_layer.update()
cb = bbox([bpy.data.objects['chest_body'], bpy.data.objects['chest_lid']]); tb = bbox(meshes)
info = {'new': [(o.name, o.type, len(o.data.polygons) if o.type == 'MESH' else 0) for o in new], 'chest_bbox': cb, 'tripo_bbox': tb,
        'mats': [m.name for o in meshes for m in o.data.materials]}
print('INFO', json.dumps(info))
json.dump(info, open(os.path.join(OUT, 'info.json'), 'w'), indent=1)

"""rc_probe.py -- import V1/V2 raw GLBs in a factory scene, print geometry facts the rig needs (read-only)."""
import bpy, math, os, sys
import numpy as np
RC = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\output\rig-compare-thief'
bpy.ops.wm.read_factory_settings(use_empty=True)


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    ms = [o for o in new if o.type == 'MESH']
    print('  objects:', [(o.name, o.type) for o in new])
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms: o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1: bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.parent = None
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return ob


for tag in ('v1_tripo', 'v2_meshy'):
    print('=====', tag)
    ob = load(os.path.join(RC, 'gen', tag + '_raw.glb'))
    me = ob.data
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    print('  verts', len(co), 'faces', len(me.polygons), 'mats', [m.name for m in me.materials])
    lo, hi = co.min(0), co.max(0); print('  bbox', lo.round(3), hi.round(3))
    z = (co[:, 2] - lo[2]) / (hi[2] - lo[2])
    for h in np.arange(0.0, 1.01, 0.05):
        s = np.abs(z - h) < 0.025
        if s.sum():
            print('   h%.2f  n%5d  x[%+.3f,%+.3f]  y[%+.3f,%+.3f]' % (h, s.sum(), co[s, 0].min(), co[s, 0].max(), co[s, 1].min(), co[s, 1].max()))
    # plinth rule from import_glb
    zmin, zmax = co[:, 2].min(), co[:, 2].max(); h0 = zmax - zmin
    mid = np.hypot(co[:, 0], co[:, 1])[np.abs(co[:, 2] - (zmin + 0.5 * h0)) < 0.08 * h0]
    rmid = mid.max(); pl = np.hypot(co[:, 0], co[:, 1]) > 1.25 * rmid
    print('  plinth verts (r > 1.25 r_mid):', int(pl.sum()), 'max z of those', float(co[pl, 2].max()) if pl.any() else None)
    # cyan texels -> facing
    img = None
    for m in me.materials:
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                l = n.inputs['Base Color'].links
                if l and l[0].from_node.type == 'TEX_IMAGE': img = l[0].from_node.image
    w, hh = img.size; px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px); px = px.reshape(hh, w, 4)
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    vi = np.empty(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', vi)
    xi = np.clip((uv[:, 0] % 1 * w).astype(int), 0, w - 1); yi = np.clip((uv[:, 1] % 1 * hh).astype(int), 0, hh - 1)
    c = px[yi, xi]; sel = (c[:, 2] > 0.25) & (c[:, 1] > 0.25) & (c[:, 0] < 0.5 * c[:, 1])
    p = co[vi[sel]]
    print('  texture', img.size, 'cyan loops', int(sel.sum()), 'centroid', p.mean(0).round(3) if len(p) else None,
          'L', p[p[:, 0] < 0].mean(0).round(3) if len(p) else None, 'R', p[p[:, 0] > 0].mean(0).round(3) if len(p) else None)
    bpy.data.objects.remove(ob, do_unlink=True)
print('PROBE DONE')

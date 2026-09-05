"""blender-glb-cast.py -- the cast from fal trellis-2 meshes (output/skins-3d/<who>.glb), made game-ready in Blender.

    python tools/blender-mcp.py run tools/blender-glb-cast.py         # live: (re)imports all three, renders D/L/U stills, saves cast.blend

Per character: import (plinth removed, height 2, front -Y), keep the baked base-colour texture but drop the
roughness/metallic maps (matte by the STYLE-FORMULA), find where the generator painted the visor/eyes by
sampling the texture through the UVs, paint those texels dark, and put the game's EMISSIVE visor there as
geometry (thief: cyan eyes + smile; warden: red slit); the ghost gets the flat cyan material + eyes + inner
hem (trellis lost its eyes). Then the same hover/squash/tilt animation as the procedural cast.
"""
import bpy, bmesh, math, os
import numpy as np

SM = r'C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man'
exec(open(os.path.join(SM, 'tools', 'blender-cast.py'), encoding='utf-8').read())


def base_image(body):
    for m in body.data.materials:
        if not (m and m.use_nodes): continue
        for n in m.node_tree.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                l = n.inputs['Base Color'].links
                if l and l[0].from_node.type == 'TEX_IMAGE': return l[0].from_node.image
    return None


def matte_only(body, rough=0.85):
    for m in body.data.materials:
        if not (m and m.use_nodes): continue
        nt = m.node_tree
        for n in nt.nodes:
            if n.type == 'BSDF_PRINCIPLED':
                for nm in ('Roughness', 'Metallic', 'Specular IOR Level'):
                    if nm in n.inputs:
                        for l in list(n.inputs[nm].links): nt.links.remove(l)
                n.inputs['Roughness'].default_value = rough; n.inputs['Metallic'].default_value = 0.0
                if 'Specular IOR Level' in n.inputs: n.inputs['Specular IOR Level'].default_value = 0.12


def uv_pick(body, pick):
    img = base_image(body); w, h = img.size
    px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px); px = px.reshape(h, w, 4)
    me = body.data
    uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
    vi = np.empty(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', vi)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    xi = np.clip((uv[:, 0] % 1.0 * w).astype(int), 0, w - 1); yi = np.clip((uv[:, 1] % 1.0 * h).astype(int), 0, h - 1)
    c = px[yi, xi]; sel = pick(c[:, 0], c[:, 1], c[:, 2])
    return co[vi[sel]]


def recolor_texture(body, pick, to):
    img = base_image(body)
    px = np.empty(len(img.pixels), np.float32); img.pixels.foreach_get(px)
    a = px.reshape(-1, 4); sel = pick(a[:, 0], a[:, 1], a[:, 2]); a[sel, :3] = to
    img.pixels.foreach_set(px); img.update(); img.pack()
    print('  base texture recoloured', int(sel.sum()), 'px')


def front_y(body, x, z, tol=0.10):
    pts = [v.co.y for v in body.data.vertices if abs(v.co.x - x) < tol and abs(v.co.z - z) < tol]
    return min(pts) if pts else -1.0


def half_torus(name, major, minor):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=12)
    sm = bpy.context.active_object; sm.name = name; sm.rotation_euler = (math.radians(90), 0, 0)
    bpy.ops.object.transform_apply(rotation=True)
    bm = bmesh.new(); bm.from_mesh(sm.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 0.02], context='VERTS'); bm.to_mesh(sm.data); bm.free()
    for p in sm.data.polygons: p.use_smooth = True
    return sm


def build_glb_cast(which=('thief', 'warden', 'ghost')):
    out = {}
    for who in which:
        for o in [o for o in bpy.data.objects if o.name.startswith(who + 'glb')]:
            bpy.data.objects.remove(o, do_unlink=True)
        r, spec = import_glb(who + 'glb', os.path.join(SM, 'output', 'skins-3d', who + '.glb'))
        r.name = who + 'glb_root'; body = spec['body']; body.name = who + 'glb_mesh'
        matte_only(body)
        if who == 'thief':
            cy = lambda r_, g_, b_: (b_ > 0.25) & (g_ > 0.25) & (r_ < 0.5 * g_)
            pts = uv_pick(body, cy)
            L = pts[pts[:, 0] < 0].mean(0); R = pts[pts[:, 0] > 0].mean(0)
            print('  thief cyan texels on', len(pts), 'loops; eyes at', L.round(3), R.round(3))
            recolor_texture(body, cy, (0.004, 0.004, 0.006))
            vis = mat_emissive('thiefglb_visor', '#10e0e0', 2.2); spec['emit'] = vis; spec['emit_base'] = 2.2   # saturated, not clipped: the gate reads r<120 g>160 b>160 at 20 px
            for i, c in enumerate((L, R)):
                e = sphere('thiefglb_eye%d' % i, 0.14, 24, 16, loc=(float(c[0]) * 1.08, float(c[1]) - 0.10, float(c[2]) + 0.01))
                e.scale = (1, 0.5, 1); e.data.materials.append(vis); e.parent = r
            mid = (L + R) / 2
            sm = half_torus('thiefglb_smile', 0.26, 0.045)
            sm.location = (float(mid[0]), float(mid[1]) - 0.08, float(mid[2]) - 0.14); sm.scale = (1, 0.5, 0.7)
            sm.data.materials.append(vis); sm.parent = r
        if who == 'warden':
            lt = lambda r_, g_, b_: (r_ + g_ + b_ > 0.9)
            pts = uv_pick(body, lt); c = pts.mean(0)
            print('  warden band texels', len(pts), 'centre', c.round(3))
            recolor_texture(body, lt, (0.012, 0.012, 0.016))
            vis = mat_emissive('wardenglb_visor', '#ff2a1a', 5.5); spec['emit'] = vis; spec['emit_base'] = 5.5   # a BAND that survives the moonlight screen and 25 px
            bpy.ops.mesh.primitive_cube_add(size=1.0); sl = bpy.context.active_object; sl.name = 'wardenglb_slit'
            hood_front = min(v.co.y for v in body.data.vertices if abs(v.co.x) < 0.15 and abs(v.co.z - float(c[2])) < 0.12)
            sl.location = (0.0, hood_front - 0.03, float(c[2]) - 0.08); sl.scale = (0.72, 0.07, 0.16)
            bv = sl.modifiers.new('bevel', 'BEVEL'); bv.width = 0.03; bv.segments = 4
            for p in sl.data.polygons: p.use_smooth = True
            sl.data.materials.append(vis); sl.parent = r
        if who == 'ghost':
            mid_, dark, hem = MAT['ghost']['cyan']
            body.data.materials.clear(); body.data.materials.append(mat_matte('ghostglb_cyan', mid_, dark))
            eye_m = mat_void('ghostglb_eye', MAT['ghost']['eye']); pup_m = mat_void('ghostglb_pupil', MAT['ghost']['pupil'])
            ys_ = sorted(v.co.y for v in body.data.vertices if abs(v.co.z - 0.62) < 0.10 and abs(v.co.x + 0.30) < 0.12)
            y = ys_[max(0, len(ys_) // 20)]
            for sx in (-0.30, 0.30):
                e = sphere('ghostglb_eye%+.0f' % (sx * 10), 0.24, 32, 20, loc=(sx, y + 0.06, 0.62)); e.scale = (1, 0.42, 1)
                e.data.materials.append(eye_m); e.parent = r
                p_ = sphere('ghostglb_pupil%+.0f' % (sx * 10), 0.11, 24, 16, loc=(sx + 0.02, y - 0.02, 0.62)); p_.scale = (1, 0.5, 1)
                p_.data.materials.append(pup_m); p_.parent = r
            bpy.ops.mesh.primitive_cylinder_add(radius=0.70, depth=0.04, vertices=64); disc = bpy.context.active_object
            disc.name = 'ghostglb_innerhem'; disc.location = (0, 0, -0.76)
            disc.data.materials.append(mat_emissive('ghostglb_hem', hem, 0.6)); disc.parent = r
            spec['hover'] = 0.13; spec['squash'] = 0.05
        animate(r, spec); out[who] = (r, spec)
    return out


if __name__ == '__main__' and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--') + 1:]
    if a[0] == 'render':
        render(a[1], a[2] if len(a) > 2 else 'D,U,L,R', int(a[3]) if len(a) > 3 else FRAMES)
else:
    build_glb_cast(('warden',))
    for k in ('wardenglb',):
        render(k, 'D,L,U', 1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'cast.blend'))
    print('GLB STILLS DONE')

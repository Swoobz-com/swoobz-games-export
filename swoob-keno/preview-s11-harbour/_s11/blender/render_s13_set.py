# S13-T3 · the FULL object set on the R4 rig of record (same camera S8_cam, same light r12, same Tripo boat inside the S8 rig).
# HEADLESS, never saves the .blend:
#   blender -b tripo-brief/out/keno-models.blend --python preview-s11-harbour/_s11/blender/render_s13_set.py -- <outdir> <light_s13.json> [what]
# what = comma list of: rafts,boat,wreck (default all). light_s13.json = light_r12_tripo.json without tripo.raft (rafts = the S8
# logs, as raft b R2). Header (lights, Tripo boat/chest fit, pass helpers) = render_s11_objects.py up to its raft block, exec'd.
import bpy, sys, os, json, math, mathutils
HERE = os.path.dirname(os.path.abspath(__file__))
_src = open(os.path.join(HERE, 'render_s11_objects.py')).read()
_src = _src[:_src.index('# ---- RAFT b')].replace("os.path.dirname(os.path.abspath(__file__))", "HERE")
exec(_src, globals())
import numpy as np, bmesh
_a = sys.argv[sys.argv.index('--') + 1:]
WHAT = set((_a[2] if len(_a) > 2 else 'rafts,boat,wreck').split(','))
REPORT = {}
V3 = mathutils.Vector

# ---------------- pennant skull (a shrink-wrapped decal on the top flag, part of the rig layer) ----------------
FLAG = bpy.data.objects['tripo_part_10']
def add_skull():
    P = verts([FLAG], 20000); c = P.mean(0); U, S_, Vt = np.linalg.svd(P - c, full_matrices=False); n = Vt[2]
    cam = np.array(bpy.data.objects['S8_cam'].matrix_world.translation)
    if np.dot(n, cam - c) < 0: n = -n
    up = np.array([0, 0, 1.0]) - n * n[2]; up /= np.linalg.norm(up); right = np.cross(up, n)
    wr, hu = np.ptp((P - c) @ right), np.ptp((P - c) @ up); s = float(CFG.get('skull_scale', 0.60)) * min(wr, hu)
    N = 14; vs = []; fs = []; uvs = []
    for j in range(N + 1):
        for i in range(N + 1): vs.append(((i / N - 0.5) * s, (j / N - 0.5) * s, 0.0)); uvs.append((i / N, j / N))
    for j in range(N):
        for i in range(N): a = j * (N + 1) + i; fs.append((a, a + 1, a + N + 2, a + N + 1))
    me = bpy.data.meshes.new('s13_skull'); me.from_pydata(vs, [], fs); uv = me.uv_layers.new(name='uv')
    for l in me.loops: uv.data[l.index].uv = uvs[l.vertex_index]
    ob = bpy.data.objects.new('s13_skull', me); sc.collection.objects.link(ob)
    o = c + n * 0.03
    ob.matrix_world = mathutils.Matrix(((right[0], up[0], n[0], o[0]), (right[1], up[1], n[1], o[1]), (right[2], up[2], n[2], o[2]), (0, 0, 0, 1)))
    md = ob.modifiers.new('wrap', 'SHRINKWRAP'); md.target = FLAG; md.wrap_method = 'PROJECT'; md.use_project_z = True
    md.use_negative_direction = True; md.use_positive_direction = False; md.offset = 0.004
    mat = bpy.data.materials.new('s13_skull_mat'); mat.use_nodes = True; nt = mat.node_tree; b = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED')
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(os.path.join(HERE, '..', '..', 'art', 's11', 'objects', 'tripo', 'inputs', 'pennant_skull.png')); tx.extension = 'CLIP'
    nt.links.new(tx.outputs['Color'], b.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = 0.85
    for attr, val in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
        try: setattr(mat, attr, val)
        except Exception as e: print('skull mat', attr, e)
    me.materials.append(mat); bpy.context.view_layer.update()
    mw = ob.matrix_world.copy(); ob.parent = FLAG; ob.matrix_parent_inverse = FLAG.matrix_world.inverted(); ob.matrix_world = mw
    PROXY['boat_rig'] = tuple(PROXY['boat_rig']) + ('s13_skull',)
    q = proj(np.array([c, c + right * s / 2, c + up * s / 2]))
    REPORT['skull'] = {'flagCentreCanvas': [round(float(v), 1) for v in q[0]], 'sizeWorld': round(float(s), 4), 'halfWidthCanvasPx': round(float(np.hypot(*(q[1] - q[0]))), 1), 'flagExtentWorld': [round(float(wr), 3), round(float(hu), 3)]}
if 'boat' in WHAT or 'wreck' in WHAT: add_skull()

# ---------------- RAFTS a, b, c (S8 logs = raft b R2; the S8 variant script, output redirected) ----------------
if 'rafts' in WHAT:
    rsrc = open(os.path.join(HERE, '..', '..', '..', 'art', 's8', 'v3', 'render_variant.py')).read()
    k0 = rsrc.index('ROOT = r"'); k1 = rsrc.index(chr(10), k0); rsrc = rsrc[:k0] + 'ROOT = OUTROOT_RAFT' + rsrc[k1:]
    NL = chr(10)
    rsrc = rsrc.replace('def only(names, holdouts=()):' + NL, 'def only(names, holdouts=()):' + NL + '    names = EXPAND(names); holdouts = EXPAND(holdouts)' + NL); assert 'EXPAND(names)' in rsrc
    for V in 'abc':
        exec(rsrc, {'V': V, 'OUTROOT_RAFT': os.path.join(OUTROOT, 'raft'), '__name__': 'render_variant', 'EXPAND': EXPAND})
        rope = bpy.data.objects['raft_rope_end']; keep_rope = rope.hide_render
        LOGN = tuple(f'raft_log_{i}' for i in range(5)) + (('raft_rope_end',) if not rope.hide_render else ())
        mirrored([bpy.data.objects['raft_root']] + [rope] * (rope.parent is None), LOGN, os.path.join(OUTROOT, 'raft', V, 'mirror.png'))
        catcher(LOGN, os.path.join(OUTROOT, 'raft', V, 'catch.png'))
        rope.hide_render = keep_rope

# ---------------- BOAT (v2 passes, R4 rig + skull) ----------------
B = os.path.join(OUTROOT, 'boat')
if 'boat' in WHAT:
    only(('boat_hull',), ('S8_water',)); render(os.path.join(B, 'boat_hull.png'))
    only(('boat_rig',), ('S8_water', 'boat_hull')); render(os.path.join(B, 'boat_rig.png'))
    only(('boat_hull', 'boat_rig'), ('S8_water',)); render(os.path.join(B, 'boat_idle.png'))
    only(('boat_hull', 'boat_rig')); render(os.path.join(B, '_boat_full_nowater.png'))
    only(('s13_skull',), ('S8_water',) + tuple(n for n in PROXY['boat_rig'] if n != 's13_skull') + tuple(PROXY['boat_hull'])); render(os.path.join(B, 'skull_mask.png'))
    mirrored([bpy.data.objects['boat_v3']], ('boat_hull', 'boat_rig'), os.path.join(B, 'mirror.png'))
    catcher(('boat_hull', 'boat_rig'), os.path.join(B, 'catch.png'))

# ---------------- WRECK (f1..f4; f0 = the intact hull + rig stack, built in post from the crop files) ----------------
if 'wreck' in WHAT:
    WK = os.path.join(OUTROOT, 'wreck')
    hullN = [n for n in PROXY['boat_hull'] if n != 'tripo_part_9.001']; rigN = [n for n in PROXY['boat_rig'] if n != 's13_skull'] + ['tripo_part_9.001']
    Ph = verts([bpy.data.objects['tripo_part_0']], 30000); c2 = Ph[:, :2].mean(0); _, _, Vt = np.linalg.svd(Ph[:, :2] - c2, full_matrices=False)
    d = Vt[0] / np.linalg.norm(Vt[0])
    if d[1] < 0: d = -d                                   # d points to the stern (away from the camera, +y)
    D3 = V3((d[0], d[1], 0)); pc = V3((c2[0], c2[1], Z0)) - D3 * 0.10      # break line 0.10 toward the bow
    side = V3((-d[1], d[0], 0))                           # horizontal axis across the hull
    wmat = bpy.data.materials.new('s13_wreck_wood'); wmat.use_nodes = True
    wb = next(x for x in wmat.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); wb.inputs['Base Color'].default_value = (0.36, 0.15, 0.05, 1); wb.inputs['Roughness'].default_value = 0.8
    def half(src, keep_pos, tag):
        ob = src.copy(); ob.data = src.data.copy(); ob.name = f's13_{tag}_{src.name}'; sc.collection.objects.link(ob)
        mw = src.matrix_world.copy(); ob.parent = None; ob.matrix_world = mw
        bm = bmesh.new(); bm.from_mesh(ob.data); inv = ob.matrix_world.inverted()
        co = inv @ pc; no = (ob.matrix_world.to_3x3().transposed() @ D3).normalized()
        res = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_inner=keep_pos, clear_outer=not keep_pos)
        ed = [e for e in res['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
        if not len(bm.faces):
            bm.free(); bpy.data.objects.remove(ob, do_unlink=True); return None
        ob.data.materials.append(wmat); mi = len(ob.data.materials) - 1
        if ed:
            try:
                fr = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=ed)
                for g in fr['geom']:
                    if isinstance(g, bmesh.types.BMFace): g.material_index = mi
            except Exception as e: print('fill', src.name, e)
        bm.to_mesh(ob.data); bm.free(); return ob
    bow = [o for o in (half(bpy.data.objects[n], False, 'bow') for n in hullN) if o]
    stern = [o for o in (half(bpy.data.objects[n], True, 'stern') for n in hullN) if o]
    rig = [bpy.data.objects[n] for n in rigN]             # the skull follows its parent (the flag)
    deb = []
    for i in range(3):
        cm = bpy.data.meshes.new(f's13_deb_{i}'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bm.to_mesh(cm); bm.free()
        o = bpy.data.objects.new(f's13_deb_{i}', cm); sc.collection.objects.link(o); cm.materials.append(wmat); deb.append(o)
    groups = {'bow': bow, 'stern': stern, 'rig': rig}
    bpy.context.view_layer.update()
    M0 = {o.name: o.matrix_world.copy() for g in groups.values() for o in g}
    def pose(objs, pivot, rots, trans):
        M = mathutils.Matrix.Translation(trans) @ mathutils.Matrix.Translation(pivot)
        for ax, deg in rots: M = M @ mathutils.Matrix.Rotation(math.radians(deg), 4, ax)
        M = M @ mathutils.Matrix.Translation(-V3(pivot))
        for o in objs: o.matrix_world = M @ M0[o.name]
        bpy.context.view_layer.update(); return M
    def topz(objs): return float(verts(objs, 30000)[:, 2].max())
    piv_r = V3((0.0234, 0.0843, 0.16))
    #                 f1      f2      f3      f4
    KEY = {'bow':   dict(ang=(4, 12, 26, 40), dz=(-0.012, -0.07, -0.20, -0.42), dr=(0.015, 0.04, 0.06, 0.07)),
           'stern': dict(ang=(-3, -10, -22, -34), dz=(-0.02, -0.11, -0.27, -0.46), dr=(0.015, 0.04, 0.06, 0.07)),
           'rig':   dict(roll=(1.5, 5, 10, 16), pitch=(0, 8, 28, 62), dz=(-0.03, -0.16, -0.42, -0.60))}
    KEY.update(CFG.get('wreck_key', {}))
    DEB = [  # per debris: start (rel. break point), velocity, arc height, size, spin
        dict(p=(-0.10, -0.12, 0.20), v=(-0.20, -0.16, 0.0), up=0.26, sz=(0.060, 0.016, 0.010), rot=(25, 60, 10)),
        dict(p=(0.10, -0.10, 0.22), v=(0.22, -0.10, 0.0), up=0.32, sz=(0.050, 0.014, 0.010), rot=(-40, 20, 70)),
        dict(p=(-0.02, -0.16, 0.16), v=(-0.04, -0.20, 0.0), up=0.20, sz=(0.040, 0.014, 0.008), rot=(70, -30, 30))]
    names_all = tuple(o.name for o in bow + stern + rig + deb) + ('s13_skull',)
    rep = []
    for f in range(1, 5):
        i = f - 1; u = f / 4.0
        pose(bow, pc, [(side, KEY['bow']['ang'][i])], V3((0, 0, KEY['bow']['dz'][i])) - D3 * KEY['bow']['dr'][i])
        pose(stern, pc, [(side, KEY['stern']['ang'][i])], V3((0, 0, KEY['stern']['dz'][i])) + D3 * KEY['stern']['dr'][i])
        dzr = KEY['rig']['dz'][i]; rr = [('Y', KEY['rig']['roll'][i]), ('X', -KEY['rig']['pitch'][i])]
        pose(rig, piv_r, rr, V3((0, 0, dzr)))
        if f == 4:                                           # last frame: everything under the surface (ghost only)
            for key, objs, pv, rots in (('bow', bow, pc, [(side, KEY['bow']['ang'][i])]), ('stern', stern, pc, [(side, KEY['stern']['ang'][i])])):
                t = topz(objs)
                if t > Z0 - 0.02:
                    sgn = -1 if key == 'bow' else 1
                    pose(objs, pv, rots, V3((0, 0, KEY[key]['dz'][i] - (t - (Z0 - 0.02)))) + D3 * KEY[key]['dr'][i] * sgn)
            t = topz(rig)
            if t > Z0 - 0.02:
                dzr -= (t - (Z0 - 0.02)); pose(rig, piv_r, rr, V3((0, 0, dzr)))
        for k, o in enumerate(deb):
            q = DEB[k]; p = V3(pc) + V3(q['p']) + V3(q['v']) * u * 0.7 + V3((0, 0, q['up'] * (4 * u * (1 - u)) - 0.30 * u * u))
            o.matrix_world = mathutils.Matrix.Translation(p) @ mathutils.Euler([math.radians(a * (1 + 2 * u)) for a in q['rot']]).to_matrix().to_4x4() @ mathutils.Matrix.Diagonal(q['sz'] + (1,))
        bpy.context.view_layer.update()
        vis = names_all if f < 4 else tuple(n for n in names_all if not n.startswith('s13_deb_'))
        only(vis); render(os.path.join(WK, 'full', f'{f:03d}.png'))
        only(vis, ('S8_water',)); render(os.path.join(WK, 'above', f'{f:03d}.png'))
        rn = tuple(n for n in vis if n in rigN or n == 's13_skull'); only(rn, tuple(n for n in vis if n not in rn)); render(os.path.join(WK, 'rigmask', f'{f:03d}.png'))
        rep.append({'f': f, 'rigTopZ': round(topz(rig), 3), 'bowTopZ': round(topz(bow), 3), 'sternTopZ': round(topz(stern), 3), 'rigDz': round(dzr, 3)})
    for g in groups.values():
        for o in g: o.matrix_world = M0[o.name]
    REPORT['wreck'] = {'axisToStern': [round(float(v), 3) for v in d], 'breakPoint': [round(float(v), 3) for v in pc], 'key': {k: {a: list(b) for a, b in v.items()} for k, v in KEY.items()}, 'frames': rep, 'bowParts': len(bow), 'sternParts': len(stern)}
json.dump({'REPORT': REPORT, 'TRIPO': TRIPO_REPORT}, open(os.path.join(OUTROOT, 'S13-REPORT.json'), 'w'), indent=1)
print('S13 REPORT', json.dumps(REPORT)); print('S13 SET DONE', OUTROOT)

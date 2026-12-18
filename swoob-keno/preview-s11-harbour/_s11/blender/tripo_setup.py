# S11b r3 · swap the S8 raft / boat / chest geometry for the textured Tripo "parts" models, INSIDE the S8 rig, so every
# existing pass (render_s11_objects.py + art/s8/v3/render_variant.py) renders them with the same camera, poses and holdouts.
# exec()'d by render_s11_objects.py when CFG['tripo'] is set; expects bpy, math, mathutils, CFG in globals.
# Defines: PROXY {old object name: (new part names)}, EXPAND(names), LIDHOOK(a_deg), TRIPO_REPORT (fit numbers).
import bpy, math, mathutils, json, os
import numpy as np
T = CFG['tripo']; SC = bpy.context.scene; CAM = bpy.data.objects['S8_cam']; ZW = 0.07; W, H = 432, 488
TRIPO_REPORT = {}

def imp(path):
    before = set(bpy.data.objects.keys()); bpy.ops.import_scene.gltf(filepath=path)
    new = [bpy.data.objects[n] for n in bpy.data.objects.keys() if n not in before]
    parts = {}
    for o in new:
        if o.type == 'MESH':
            mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw; parts[o.name.split('.')[0]] = o
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
    return parts
def verts(objs, n=60000, zmin=None):
    out = []
    for o in objs:
        me = o.data; k = len(me.vertices); co = np.empty(k * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
        co = co[:: max(1, k * len(objs) // n)]; M = np.array(o.matrix_world); co = co @ M[:3, :3].T + M[:3, 3]; out.append(co)
    P = np.concatenate(out); return P[P[:, 2] > zmin] if zmin is not None else P
def proj(P):
    dg = bpy.context.evaluated_depsgraph_get(); Pm = np.array(CAM.calc_matrix_camera(dg, x=W, y=H)) @ np.array(CAM.matrix_world.inverted())
    h = np.c_[P, np.ones(len(P))] @ Pm.T; nd = h[:, :2] / h[:, 3:4]; return np.c_[(nd[:, 0] + 1) / 2 * W, (1 - nd[:, 1]) / 2 * H]
def raster(xy, r=2):
    m = np.zeros((H, W), bool); x = np.clip(xy[:, 0].astype(int), 0, W - 1); y = np.clip(xy[:, 1].astype(int), 0, H - 1); m[y, x] = True
    o = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1): o |= np.roll(np.roll(m, dy, 0), dx, 1)
    return o
def iou(a, b): return (a & b).sum() / max(1, (a | b).sum())
def xf(P, p, c):   # p = (rz deg, s, tx, ty, tz); rotate/scale about c (x,y centre, z base), then translate
    a = math.radians(p[0]); R = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    return (P - c) @ R.T * p[1] + np.array([p[2], p[3], p[4]])
def nm(f, x0, step, it=160):
    X = [np.array(x0, float)] + [np.array(x0, float) + np.eye(len(x0))[i] * step[i] for i in range(len(x0))]; F = [f(x) for x in X]
    for _ in range(it):
        o = np.argsort(F); X = [X[i] for i in o]; F = [F[i] for i in o]; c = np.mean(X[:-1], 0)
        xr = c + (c - X[-1]); fr = f(xr)
        if fr < F[0]:
            xe = c + 2 * (c - X[-1]); fe = f(xe); X[-1], F[-1] = (xe, fe) if fe < fr else (xr, fr)
        elif fr < F[-2]: X[-1], F[-1] = xr, fr
        else:
            xc = c + 0.5 * (X[-1] - c); fc = f(xc)
            if fc < F[-1]: X[-1], F[-1] = xc, fc
            else: X = [X[0]] + [X[0] + 0.5 * (x - X[0]) for x in X[1:]]; F = [F[0]] + [f(x) for x in X[1:]]
    i = int(np.argmin(F)); return X[i], F[i]
def fit_silhouette(Pnew_local, c, ref_mask, p0, rz_grid, above=True):
    def cost(p):
        Q = xf(Pnew_local, p, c); Q = Q[Q[:, 2] > ZW] if above else Q; return 1 - iou(raster(proj(Q)), ref_mask)
    best = None
    for rz in rz_grid:
        pp = list(p0); pp[0] = rz; c0 = cost(pp)
        if best is None or c0 < best[1]: best = (pp, c0)
    p, f = nm(cost, best[0], [4, 0.04, 0.02, 0.02, 0.01]); return p, 1 - f
def apply(objs, p, c):
    a = math.radians(p[0]); M = mathutils.Matrix.Translation((p[2], p[3], p[4])) @ mathutils.Matrix.Rotation(a, 4, 'Z') @ mathutils.Matrix.Scale(p[1], 4) @ mathutils.Matrix.Translation((-c[0], -c[1], -c[2]))
    for o in objs: o.matrix_world = M @ o.matrix_world
    return M
def parent_keep(child, parent):
    mw = child.matrix_world.copy(); child.parent = parent; child.matrix_parent_inverse = parent.matrix_world.inverted(); child.matrix_world = mw
PROXY = {}
# ---------------- RAFT ----------------
if 'raft' in T:
    R = imp(T['raft']); logs = [bpy.data.objects[f'raft_log_{i}'] for i in range(5)]
    rest = bpy.data.scenes[0].get('S8_REST')
    if rest:
        for o in logs:
            v = list(rest[o.name]); o.location, o.rotation_euler, o.scale = v[0:3], v[3:6], v[6:9]
    bpy.context.view_layer.update()
    Po = verts(logs); Pn = verts(list(R.values()))
    lo, hi = Po.min(0), Po.max(0); ln, hn = Pn.min(0), Pn.max(0); S = (hi - lo) / (hn - ln)
    M = mathutils.Matrix.Translation(tuple(lo)) @ mathutils.Matrix.Diagonal(tuple(S) + (1,)) @ mathutils.Matrix.Translation(tuple(-ln))
    for o in R.values(): o.matrix_world = M @ o.matrix_world
    bpy.context.view_layer.update()
    cx = lambda o: float(np.mean(verts([o], 4000)[:, 0])); span = lambda o: float(np.ptp(verts([o], 4000)[:, 0]))
    logparts = sorted([o for o in R.values() if span(o) < 0.3 * (hi[0] - lo[0])], key=cx); ropes = [o for o in R.values() if o not in logparts]
    oldx = sorted(logs, key=lambda o: o.matrix_world.translation.x)
    mapping = {}
    for tp in logparts:
        tgt = min(oldx, key=lambda o: abs(o.matrix_world.translation.x - cx(tp))); parent_keep(tp, tgt); mapping.setdefault(tgt.name, []).append(tp.name)
    for rp in ropes: parent_keep(rp, bpy.data.objects['raft_log_2']); mapping.setdefault('raft_log_2', []).append(rp.name)
    for k in [o.name for o in logs]: PROXY[k] = tuple(mapping.get(k, ()))
    TRIPO_REPORT['raft'] = {'axisScale': [round(float(s), 4) for s in S], 'oldBBox': [lo.round(4).tolist(), hi.round(4).tolist()], 'logParts': len(logparts), 'ropeParts': len(ropes), 'mapping': mapping}
# ---------------- BOAT ----------------
if 'boat' in T:
    Bp = imp(T['boat'])
    for n in T.get('boat_drop_parts', []):
        if n in Bp: bpy.data.objects.remove(Bp.pop(n), do_unlink=True)
    rigN = set(T.get('boat_rig_parts', [])); hull = [o for n, o in Bp.items() if n not in rigN]; rig = [o for n, o in Bp.items() if n in rigN]
    ref = raster(proj(verts([bpy.data.objects['boat_hull']], zmin=ZW)))
    Pn = verts(hull); c = np.array([*(Pn.min(0)[:2] + Pn.max(0)[:2]) / 2, Pn.min(0)[2]])
    Po = verts([bpy.data.objects['boat_hull']]); cc = (Po.min(0) + Po.max(0)) / 2
    s0 = float(np.ptp(Po[:, 1]) / np.ptp(Pn[:, 1]))
    p, sc_ = fit_silhouette(Pn, c, ref, [0, s0, cc[0], cc[1], Po.min(0)[2]], list(range(0, 360, 15)))
    M = apply(list(Bp.values()), p, c); root = bpy.data.objects['boat_v3']
    bpy.context.view_layer.update()
    RB = T.get('boat_rig_fit')   # r4: {'pivot': [225.1, 283.0], 'box': [x0, y0, x1, y1] canvas px incl. margin}
    if RB:
        import bmesh
        mastO = Bp[T['boat_mast_parts'][0]]; Pm = verts([mastO], 20000); axy = np.median(Pm[:, :2], 0)
        zs = np.linspace(Pm[:, 2].min(), Pm[:, 2].max(), 400); py = proj(np.c_[np.tile(axy, (400, 1)), zs])[:, 1]
        zc = float(zs[np.argmin(np.abs(py - RB['pivot'][1]))]); piv3 = np.array([axy[0], axy[1], zc])
        # rig = everything above the pivot height (mast cut at zc) + sails/yards/flag; fit into the box by yaw + uniform scale
        # about the pivot + a vertical lift dz; the static mast stub (hull layer) = original mast below zc + dz, so the seam
        # sits dz above the pivot (sway offset at the seam = dz * sin(4 deg), reported)
        orig = mastO.copy(); orig.data = mastO.data.copy(); SC.collection.objects.link(orig)
        def cut(ob, z, keep_above):
            bm = bmesh.new(); bm.from_mesh(ob.data); inv = ob.matrix_world.inverted()
            co = inv @ mathutils.Vector((0, 0, z)); no = (inv.to_3x3().transposed() @ mathutils.Vector((0, 0, 1))).normalized()
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_inner=keep_above, clear_outer=not keep_above)
            bm.to_mesh(ob.data); bm.free()
        cut(mastO, zc, True)
        Pr = verts(rig, 60000)
        pz = proj(np.array([piv3, piv3 + [0, 0, 0.01]])); ppu = float(pz[0, 1] - pz[1, 1]) / 0.01    # canvas px per world z unit (up)
        def place(th, sc_, dz=0.0):
            a_ = math.radians(th); Rz = np.array([[math.cos(a_), -math.sin(a_), 0], [math.sin(a_), math.cos(a_), 0], [0, 0, 1]])
            return proj((Pr - piv3) @ Rz.T * sc_ + piv3 + [0, 0, dz])
        bx = RB['box']; best = None
        for sc_ in np.arange(1.0, 0.79, -0.01):
            for th in sorted(range(-30, 31, 2), key=abs):
                q = place(th, sc_)
                if q[:, 0].min() < bx[0] or q[:, 0].max() > bx[2]: continue
                need = max(0.0, q[:, 1].max() - bx[3]); room = q[:, 1].min() - bx[1]
                if need * 1.1 + 2.0 <= room: best = (th, float(sc_), need / ppu * 1.05); break
            if best: break
        th, sc_, dz = best if best else (0, 0.8, 0.0)
        for _ in range(6):
            q = place(th, sc_, dz)
            if q[:, 1].max() <= bx[3]: break
            dz += (q[:, 1].max() - bx[3] + 0.5) / ppu
        Mr = mathutils.Matrix.Translation((0, 0, dz)) @ mathutils.Matrix.Translation(piv3.tolist()) @ mathutils.Matrix.Rotation(math.radians(th), 4, 'Z') @ mathutils.Matrix.Scale(sc_, 4) @ mathutils.Matrix.Translation((-piv3).tolist())
        for o in rig: o.matrix_world = Mr @ o.matrix_world
        cut(orig, zc + dz, False); Bp['mast_low'] = orig; hull.append(orig)
        seam = proj(np.array([piv3 + [0, 0, dz]]))[0]
        TRIPO_REPORT['boat_rig_seam'] = {'dzWorld': round(dz, 4), 'seamCanvas': [round(float(v), 1) for v in seam], 'seamAbovePivotPx': round(float(283.0 - seam[1]), 1), 'swayOffsetAt4degPx': round(float(np.hypot(seam[0] - RB['pivot'][0], seam[1] - RB['pivot'][1]) * math.sin(math.radians(4))), 2)}
        bpy.context.view_layer.update(); q = proj(verts(rig, 60000))
        TRIPO_REPORT['boat_rig_fit'] = {'yawDeg': th, 'scale': round(sc_, 3), 'mastCutZ': round(zc, 4), 'pivot3D': piv3.round(4).tolist(), 'rigBBoxCanvas': [round(float(v), 1) for v in (q[:, 0].min(), q[:, 1].min(), q[:, 0].max(), q[:, 1].max())], 'pivotProj': [round(float(v), 1) for v in proj(piv3[None])[0]]}
    for o in Bp.values(): parent_keep(o, root)
    PROXY['boat_hull'] = tuple(o.name for o in hull); PROXY['boat_rig'] = tuple(o.name for o in rig)
    bpy.context.view_layer.update()
    mast = [Bp[n] for n in T.get('boat_mast_parts', []) if n in Bp]
    piv = None
    if mast:
        mp = proj(verts(mast)); row = mp[np.abs(mp[:, 1] - 283.0) < 3]; piv = float(row[:, 0].mean()) if len(row) else None
    TRIPO_REPORT['boat'] = {'fit': [round(float(v), 4) for v in p], 'hullIoU': round(float(sc_), 4), 'mastXatCanvasY283': piv, 'oldPivot': [225.1, 283.0]}
# ---------------- CHEST ----------------
LIDHOOK = None
if 'chest' in T:
    Cp = imp(T['chest']); lidN = set(T['chest_lid_parts']); heapN = set(T['chest_heap_parts'])
    lid = [o for n, o in Cp.items() if n in lidN]; heap = [o for n, o in Cp.items() if n in heapN]; body = [o for n, o in Cp.items() if n not in lidN | heapN]
    hy, hz = T['chest_hinge_yz']
    Pl = verts(lid, 30000); Pb = verts(body, 30000); btop = float(np.percentile(Pb[:, 2], 99.5))
    def rotx(P, deg):
        a = math.radians(deg); Y = P[:, 1] - hy; Z = P[:, 2] - hz
        return np.c_[P[:, 0], hy + Y * math.cos(a) - Z * math.sin(a), hz + Y * math.sin(a) + Z * math.cos(a)]
    phi = None
    for d in np.arange(60, 140, 0.5):
        Q = rotx(Pl, d); q = Q[Q[:, 1] < hy - 0.06]
        if len(q) and np.percentile(q[:, 2], 1) < btop - 0.012: break
        phi = float(d)
    closed = lambda: np.r_[Pb, verts(heap, 20000), rotx(Pl, phi)]
    Pc = closed(); c = np.array([*(Pc.min(0)[:2] + Pc.max(0)[:2]) / 2, Pc.min(0)[2]])
    ol = bpy.data.objects['chest_lid']; ol.rotation_euler = (0, 0, 0); bpy.context.view_layer.update()
    Po = verts([bpy.data.objects['chest_body'], ol]); ref = raster(proj(Po[Po[:, 2] > ZW]))
    cc = (Po.min(0) + Po.max(0)) / 2; s0 = float(np.ptp(Po[:, 0]) / np.ptp(Pc[:, 0]))
    p, sc_ = fit_silhouette(Pc, c, ref, [-12, s0, cc[0], cc[1], Po.min(0)[2]], [-24, -18, -12, -6, 0])
    p = list(p); p[1] *= T.get('chest_scale', 1.0)   # r4: lid top at the 50 deg rest <= today's (scale about the chest base)
    M = apply(list(Cp.values()), p, c); root = bpy.data.objects['chest_root']
    Hw = M @ mathutils.Matrix.Translation((0, hy, hz)); piv = bpy.data.objects.new('s11_lid_pivot', None); SC.collection.objects.link(piv)
    piv.matrix_world = Hw; bpy.context.view_layer.update()
    for o in lid: parent_keep(o, piv)
    for o in body + heap: parent_keep(o, root)
    parent_keep(piv, root)
    PHI = phi; HWL = root.matrix_world.inverted() @ Hw
    def LIDHOOK(a):
        piv.matrix_world = root.matrix_world @ HWL @ mathutils.Matrix.Rotation(math.radians(PHI - a), 4, 'X'); bpy.context.view_layer.update()
    LIDHOOK(0)
    # heap only via 'chest_gold' (the gold-mask pass holds out chest_body)
    PROXY['chest_body'] = tuple(o.name for o in body); PROXY['chest_lid'] = tuple(o.name for o in lid); PROXY['chest_gold'] = tuple(o.name for o in heap)
    TRIPO_REPORT['chest'] = {'fit': [round(float(v), 4) for v in p], 'closedIoU': round(float(sc_), 4), 'phiClose': phi, 'bodyTop': round(btop, 4), 'parts': {'lid': len(lid), 'heap': len(heap), 'body': len(body)}}
def EXPAND(names):
    out = []
    for n in names: out += list(PROXY.get(n, (n,)))
    return tuple(out)
print('TRIPO_REPORT', json.dumps(TRIPO_REPORT))

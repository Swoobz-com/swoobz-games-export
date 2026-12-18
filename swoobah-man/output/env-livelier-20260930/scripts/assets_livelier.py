"""assets_livelier.py -- variant assets + ROI proofs (no full frames): masks/plates/anchors/swept footprints, per-stem root metric on
emitted ROI pixels, rigid-orb metric with a rigid control and a known-warp control. Writes masks/, evidence/plants.json only."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, math, time, hashlib
import numpy as np
from PIL import Image
from scipy import ndimage

t0 = time.time()
I3 = L.load_candidate()
X, C, M1, B2 = I3.X, I3.C, I3.M1, I3.B2
import livelier as LVm
LVm.install_livelier(I3)
cave = C.Cave('desktop')
MK = L.LV / 'masks'; EVD = L.LV / 'evidence'


def u8(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


A = cave.fungi['fE']
under = np.where(A.hole[..., None], A.B, A.I)
per = A.P['period']
ts = np.arange(0, per, per / 160)
sweep = np.zeros(A.a.shape, bool)
roots = {}
sa = A.stem_anchor
rest, _ = LVm.render_fE(A, 0.0, under, amp=0.0)
rest8 = u8(np.where(A.hole[..., None], rest, A.I)).astype(int)
src8 = u8(A.I).astype(int)
for t in ts:
    out, pa = LVm.render_fE(A, t, under)
    sweep |= pa > 0.02
    e8 = u8(np.where(A.hole[..., None], out, A.I)).astype(int)
    d = np.abs(e8 - src8).max(-1)
    dx, dy = LVm.disp_fE(A, t)
    for i in np.unique(sa):
        if not i:
            continue
        m = sa == i
        q = roots.setdefault(int(i), {'anchor_px': int(m.sum()), 'max_field_disp_px': 0.0, 'max_emitted_rgb_delta_vs_source': 0})
        q['max_field_disp_px'] = max(q['max_field_disp_px'], round(float(np.hypot(dx, dy)[m].max()), 4))
        q['max_emitted_rgb_delta_vs_source'] = max(q['max_emitted_rgb_delta_vs_source'], int(d[m].max()))
res = {'fE_roots_per_stem_own_anchor': roots, 'rest_render_vs_source_max_rgb': int(np.abs(rest8 - src8).max())}


# rigid-orb metric: map every source outline/interior px of the piece forward by the piece's own rigid transform, read the EMITTED ROI
def rigid_err(q, render, use_rot=True, tsamp=ts[::4]):
    m = A.pieces[q][0]; w = A.piece_w[q][0]; pm = A.piece_meta[q]
    oth = np.zeros(m.shape, bool)
    for j, (mj, _) in enumerate(A.pieces):
        if j != q:
            oth |= mj
    ring = ndimage.binary_dilation(m, iterations=1) & ~ndimage.binary_erosion(m, iterations=2)
    sel = (ring | m) & (A.a > 0.05) & (ndimage.distance_transform_edt(~oth) > 2) & (w > 0.5)
    ys, xs = np.nonzero(sel)
    worst, p95 = 0, 0.0
    for t in tsamp:
        out, _ = render(A, t, under)
        dxs, dys = LVm.disp_fE(A, t - pm['delay'])
        mm = A.pieces[q][0]
        sx, sy = float(dxs[mm].mean()), float(dys[mm].mean())
        th = float(np.clip(LVm.FE['rot_gain'] * 2 * sx / pm['r'], -math.radians(LVm.FE['rot_cap_deg']), math.radians(LVm.FE['rot_cap_deg']))) if use_rot else 0.0
        px, py = pm['pivot']
        c, s = math.cos(th), math.sin(th)
        X2 = px + sx + c * (xs - px) - s * (ys - py); Y2 = py + sy + s * (xs - px) + c * (ys - py)
        em = np.stack([ndimage.map_coordinates(out[..., k], [Y2, X2], order=1, mode='nearest') for k in range(3)], -1)
        e = np.abs(u8(em).astype(int) - src8[ys, xs]).max(-1)
        worst = max(worst, int(e.max())); p95 = max(p95, float(np.quantile(e, 0.95)))
    return {'max_rgb': worst, 'p95_rgb': round(p95, 1), 'px': int(len(ys))}


def warp_control(A_, t, under_):
    """KNOWN-WARPED control: the same livelier displacement field applied per pixel (r2 style warp, no rigid pieces)."""
    dx, dy = LVm.disp_fE(A_, t)
    yy, xx = A_.gy, A_.gx
    co = np.stack([yy - dy, xx - dx])
    pa = ndimage.map_coordinates(A_.a, co, order=1, mode='constant', cval=0.0)
    pf = np.stack([ndimage.map_coordinates(A_.F[..., c] * A_.a, co, order=1, mode='constant', cval=0.0) for c in range(3)], -1)
    return under_ * (1 - pa[..., None]) + pf, pa


def rigid_control_for(q):
    """RIGID control: ONLY piece q's sprite, exact rigid transform, over the plate (must give ~0; proves the metric can pass)."""
    def f(A_, t, under_):
        pm = A_.piece_meta[q]; w, m = A_.piece_w[q]
        dxs, dys = LVm.disp_fE(A_, t - pm['delay'])
        sx, sy = float(dxs[m].mean()), float(dys[m].mean())
        th = float(np.clip(LVm.FE['rot_gain'] * 2 * sx / pm['r'], -math.radians(LVm.FE['rot_cap_deg']), math.radians(LVm.FE['rot_cap_deg'])))
        px, py = pm['pivot']; u, v = A_.gx - (px + sx), A_.gy - (py + sy); c, s = math.cos(th), math.sin(th)
        ci = np.stack([py - s * u + c * v, px + c * u + s * v])
        aw = np.clip(A_.a * np.maximum(w, m), 0, 1)
        pa = ndimage.map_coordinates(aw, ci, order=1, mode='constant', cval=0.0)
        pf = np.stack([ndimage.map_coordinates(A_.F[..., k] * aw, ci, order=1, mode='constant', cval=0.0) for k in range(3)], -1)
        return under_ * (1 - pa[..., None]) + pf, pa
    return f


rig = {}
for q, pm in enumerate(A.piece_meta):
    if pm['px'] < 300:
        continue
    rig[q] = {'candidate': rigid_err(q, LVm.render_fE), 'CONTROL_known_warp_same_field': rigid_err(q, warp_control),
              'CONTROL_rigid_sprite_only': rigid_err(q, rigid_control_for(q)),
              'CONTROL_candidate_measured_translation_only': rigid_err(q, LVm.render_fE, use_rot=False)}
res['fE_rigid_pieces_px>300'] = rig
res['fE_piece_meta'] = A.piece_meta
res['fE_sweep_px'] = int(sweep.sum()); res['fE_sweep_outside_hole_px'] = int((sweep & ~A.hole).sum())
np.savez_compressed(MK / 'fE-livelier.npz', roi=np.array(A.roi), a=A.a.astype(np.float32), hole=A.hole, s=A.s.astype(np.float32), stem_id=A.stem_id.astype(np.int16),
                    anchors=A.anchors, stem_anchor=A.stem_anchor.astype(np.int16), pieces=np.array([m for m, _ in A.pieces]),
                    amp_map=A.amp_map.astype(np.float32), lag_map=A.lag_map.astype(np.float32), swept_alpha_gt_0p02=sweep)
Image.fromarray(u8(A.B)).save(MK / 'fE-livelier-plate.png')
# rocks: swept opaque body over the whole 12 s double cycle vs owned hole
rk = {}
for name in ('R-c', 'R-a'):
    R = cave.rocks[name]
    x0, y0, x1, y1 = R.roi
    sw = np.zeros(R.a.shape, bool); swb = np.zeros(R.a.shape, bool); ang = []
    for t in np.arange(0, 12000, 50.0):
        dy, th = C.rock_pose(R, t)
        out, pa = X.render_rock2(R, t, R.B, on=True)
        sw |= pa > 0.02; swb |= R.last_body > 0.5; ang.append(math.degrees(th))
    np.savez_compressed(MK / ('rock-%s-livelier.npz' % name), roi=np.array(R.roi), a=R.a.astype(np.float32), hole=R.hole, comp=R.comp, swept_alpha_gt_0p02=sw, swept_body=swb)
    Image.fromarray(u8(R.B)).save(MK / ('rock-%s-livelier-plate.png' % name))
    rk[name] = {'roi': list(R.roi), 'hole_px': int(R.hole.sum()), 'swept_px': int(sw.sum()), 'swept_outside_hole_px': int((sw & ~R.hole).sum()),
                'swept_body_outside_source_silhouette_px': int((swb & ~R.comp).sum()), 'deg_min_max': [round(min(ang), 2), round(max(ang), 2)],
                'ring_px': LVm.RC['ring_px'] if name == 'R-c' else X.RING_PX}
res['rocks'] = rk
# steam window: swept alpha over 10 s, walk-ramp engagement
Pm = cave.plume
X0, Y0, X1, Y1 = Pm.roi
swp = np.zeros(Pm.al.shape, bool); walk_cut = 0.0
for t in np.arange(0, 10000, 100.0):
    al, _ = LVm.steam_alpha(Pm, t)
    swp |= al > 0.004
    walk_cut = max(walk_cut, float((1 - Pm.st_walk)[al > 0.004].max()) if (al > 0.004).any() else 0.0)
np.savez_compressed(MK / 'P1-livelier.npz', roi=np.array(Pm.roi), bake_alpha=Pm.al.astype(np.float32), hole=Pm.hole, swept_alpha_gt_0p004=swp, walk_ramp=Pm.st_walk.astype(np.float32))
Image.fromarray(u8(Pm.W)).save(MK / 'P1-livelier-wall-plate.png')
z0 = np.load(L.WORK / 'isolated-r3' / 'masks' / 'P1.npz')
ox, oy = z0['roi'][0] - X0, z0['roi'][1] - Y0
h0, w0 = z0['bake_alpha'].shape
res['P1'] = {'roi': list(Pm.roi), 'swept_px': int(swp.sum()), 'bake_identical_to_isolated_r3_on_overlap': bool(np.allclose(Pm.al[oy:oy + h0, ox:ox + w0], z0['bake_alpha'], atol=1e-6)),
             'hole_identical_on_overlap': bool(np.array_equal(Pm.hole[oy:oy + h0, ox:ox + w0], z0['hole'])), 'hole_outside_overlap_px': int(Pm.hole.sum() - Pm.hole[oy:oy + h0, ox:ox + w0].sum()),
             'max_walk_ramp_cut_on_steam': round(walk_cut, 4), 'centre_line_x=a+b*y': Pm.st_centre}
fB0 = np.load(L.WORK / 'isolated-r3' / 'masks' / 'fB.npz')
res['fB_identical_to_isolated_r3'] = {k: bool(np.allclose(getattr(Pm.fB, k), fB0[k], atol=1e-6)) for k in ('a', 's', 'anchors')}
res['params'] = LVm.params()
res['files'] = {f.name: hashlib.md5(f.read_bytes()).hexdigest() for f in sorted(MK.glob('*livelier*'))}
res['s'] = round(time.time() - t0, 1)
(EVD / 'plants-rocks-steam-assets.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
print(json.dumps({k: v for k, v in res.items() if k not in ('params', 'files', 'fE_piece_meta')}, indent=1, default=float))
(EVD / 'encode-recipe.json').write_text(json.dumps({'ENC': list(B2.ENC), 'source': 'B2.ENC of the loaded r3 stack (identical for every delivery MP4 here)'}, indent=1), encoding='utf8')

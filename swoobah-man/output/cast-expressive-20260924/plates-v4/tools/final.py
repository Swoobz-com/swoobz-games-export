"""plates-v4 final: (1) thief/attachments.json (the v4 wiring for rigotty), (2) renders of the R2 rig with the R2 images vs the v4 plates
(patched IN MEMORY, proof-r2 is never written), (3) gates.json, (4) board contacts ON-BOARD-v4.png + REST-v4-{1x,3x}.png.
Renders: plates-v2 rig_render.mjs (the S46 r4 single-pass rasterizer), 12 px per game px. 1x / 3x = premultiplied LANCZOS resample of
the 12x render (one resample, never an upscale); board = characterpacman/board-plate-XL.png at the plates-v2 board.json scale.
Preview poses that use spec §1.1/§1.2 KEY VALUES are labelled 'plate preview': they are NOT rigotty's rig output.
usage: python final.py"""
import shutil, copy
from p4lib import *
from scipy import ndimage as ndi
from PIL import ImageDraw
import measure
from p3_face import POLY, poly_mask, poly_stats, VIS_O
import gate_tip, probe_islands

SIDE = os.path.join(V4, 'thief', 'side')
M1 = json.load(open(os.path.join(HERE, '_p1_meta.json'))); M2 = json.load(open(os.path.join(HERE, '_p2_meta.json')))
M3 = json.load(open(os.path.join(HERE, '_p3_meta.json'))); M4 = json.load(open(os.path.join(HERE, '_p4_meta.json')))
M56 = json.load(open(os.path.join(HERE, '_p56_meta.json')))
A3 = json.load(open(os.path.join(V3, 'thief', 'attachments.json')))
ALL = ['S_stub-R', 'S_body', 'S_cloak-R', 'S_cloak-L', 'S_stub-L', 'S_hood', 'S_hood-tip', 'S_visor']
R2F = ['S_body', 'S_cloak-R', 'S_cloak-L', 'S_stub-L', 'S_hood', 'S_hood-tip', 'S_visor']
RU = 55.0 / 45.0                       # rig units per game px


def attachments():
    h34 = {k: v for k, v in A3['skins']['side']['S_hood']['hood-34'].items() if k != 'bbox_plate_px'}
    h34n = dict(h34, path='side/hood-34-notip')
    d = {'made_by': 'plateotty plates-v4 2026-09-25 (tools/p1_hoodtip.py, p2_hood34notip.py, p3_face.py, p4_stubR.py, p56_cloaks.py)',
         'grade': 'C-sunlit-form', 'plate_px_per_rig_unit': K, 'plate_px_per_game_px': GPX,
         'base_rig': 'proof-r2/rigs/thief/thief-proof.json (R2 wiring); every entry below replaces or adds to the side skin',
         'images': {'side/hood-tip.png': 'P1 (replaces R2 side/hood-tip.png; new size, new region offsets)',
                    'side/hood-34-notip.png': 'P2 (new file)', 'side/hood-notip.png': 'P3b (replaces; same 289 x 266 canvas, mesh UVs unchanged)',
                    'side/visor.png': 'P3c (replaces; canvas 43 -> %d px wide, new region offsets)' % M3['visor']['canvas'][0],
                    'side/stub-R.png': 'P4 (new file)', 'side/cloak-R.png': 'P5 (replaces; same canvas, mesh UVs unchanged)',
                    'side/cloak-L.png': 'P6 (replaces; same canvas, mesh UVs unchanged)'},
         'skins': {'side': {
             'S_hood-tip': {'hood-tip': M1['region']},
             'S_hood': {'hood-34-notip': h34n, 'hood': {'type': 'mesh (UNCHANGED from R2)', 'path': 'side/hood-notip'}},
             'S_visor': {'visor': M3['visor_region']},
             'S_visor-clip': {'visor-clip': M3['clip_attachment']},
             'S_stub-R': {'stub-R': M4['region']}}},
         'slots': {'S_stub-R': {'bone': 'S_stub-R', 'attachment': 'stub-R', 'draw': 'FIRST in the side skin: insert before S_body'}},
         'bones': {'S_hood-tip': {'unchanged': 'S_hood + (7.5317, 27.2637)', 'pivot_plate_px_in_tip_plate': M1['pivot_plate_px_in_tip_plate']},
                   'S_stub-R': {'unchanged': 'S_body + (-4, 21)', 'pivot_plate_px_in_stub_plate': M4['pivot_plate_px']}},
         'name_map_spec_v4': {'LA-S-cam': {'S_hood': 'hood-34-notip', 'S_visor': 'visor-34', 'S_visor-clip': 'visor-clip-34',
                                           'S_hood-tip': 'hood-tip (STAYS shown, spec v4 D-6)'},
                              'side walk / start / stop (profile)': {'S_hood': 'hood (side/hood-notip v4)', 'S_visor': 'visor (v4)',
                                                                     'S_visor-clip': 'visor-clip (v4 polygon)', 'S_hood-tip': 'hood-tip (v4)'}},
         'notes': ['tip rotation envelope measured on the plate (gates.json P1 sweep): B1/B2/B5 hold for S_hood-tip rotation -15 .. +5 deg '
                   'relative to setup at hood rotations 0 / +4 / +6.5; at +10 P reaches 4.5-6.0 px and the exposed area 10.8-10.9 px2 (FAIL). '
                   'Keep every clip\'s tip key <= +5 deg (v3 keys of other clips must be re-checked against this).',
                   'P7 (longer near stub) was NOT built: rigotty has not asked for it (spec: fallback only).']}
    json.dump(d, open(os.path.join(V4, 'thief', 'attachments.json'), 'w'), indent=1)
    return d


def patch_v4():
    P = {'attachments': [], 'slots': [{'name': 'S_stub-R', 'bone': 'S_stub-R', 'attachment': 'stub-R', 'before': 'S_body'}]}
    P['attachments'].append({'skin': 'side', 'slot': 'S_hood-tip', 'name': 'hood-tip', 'att': M1['region']})
    P['attachments'].append({'skin': 'side', 'slot': 'S_visor', 'name': 'visor', 'att': M3['visor_region']})
    P['attachments'].append({'skin': 'side', 'slot': 'S_visor-clip', 'name': 'visor-clip', 'att': M3['clip_attachment']})
    P['attachments'].append({'skin': 'side', 'slot': 'S_stub-R', 'name': 'stub-R', 'att': {k: v for k, v in M4['region'].items() if k != 'note'}})
    h34 = {k: v for k, v in A3['skins']['side']['S_hood']['hood-34'].items() if k != 'bbox_plate_px'}
    P['attachments'].append({'skin': 'side', 'slot': 'S_hood', 'name': 'hood-34-notip', 'att': dict(h34, path='side/hood-34-notip')})
    return P


OV = {f'side/{f}.png': os.path.join(SIDE, f + '.png') for f in ('hood-tip', 'hood-34-notip', 'hood-notip', 'visor', 'stub-R', 'cloak-R', 'cloak-L')}


def walk_bones(v4, w):
    """plate preview of the spec §1.1/§1.2 KEY VALUES (not rig output). w = 'W1' or 'W3'. hood +6.5 / +4.0 walk rotation."""
    if w == 'W1':
        b = {'S_hood': {'drot': 6.5}, 'S_hood-tip': {'drot': -5}, 'S_stub-L': {'drot': -45, 'dx': -2.8 * RU, 'dsy': 1.15}}
        if v4: b['S_stub-R'] = {'drot': 20, 'dx': 1.0 * RU}
    else:
        b = {'S_hood': {'drot': 4.0}, 'S_hood-tip': {'drot': -5}, 'S_stub-L': {'drot': 28, 'dx': 1.0 * RU}}
        if v4: b['S_stub-R'] = {'drot': -40, 'dx': -2.4 * RU, 'dsy': 1.10}
    return b


def poses(v4):
    side = ALL if v4 else R2F
    only = lambda *keep: {s: None for s in side if s not in keep}
    la = {'S_hood': 'hood-34-notip', 'S_visor': 'visor-34', 'S_visor-clip': 'visor-clip-34'} if v4 else \
         {'S_hood': 'hood-34', 'S_visor': 'visor-34', 'S_visor-clip': 'visor-clip-34', 'S_hood-tip': None}
    ps = [{'key': 'rest', 'skin': 'side'}, {'key': 'rest_front', 'skin': 'front'}, {'key': 'rest_back', 'skin': 'back'},
          {'key': 'eye', 'skin': 'side', 'slots': only('S_visor')},
          {'key': 'eye_sq', 'skin': 'side', 'slots': only('S_visor'), 'bones': {'S_visor': {'dsy': 0.8}}},
          {'key': 'rest_sq', 'skin': 'side', 'bones': {'S_visor': {'dsy': 0.8}}},
          {'key': 'hood_only', 'skin': 'side', 'slots': only('S_hood')},
          {'key': 'la', 'skin': 'side', 'slots': la},
          {'key': 'la_notip_slot', 'skin': 'side', 'slots': dict(la, **{'S_hood-tip': None})},
          {'key': 'la_tip_only', 'skin': 'side', 'slots': dict(only('S_hood-tip'), **({} if v4 else {'S_hood-tip': None}))},
          {'key': 'W1', 'skin': 'side', 'bones': walk_bones(v4, 'W1'), 'slots': {'S_visor': 'visor'}},
          {'key': 'W3', 'skin': 'side', 'bones': walk_bones(v4, 'W3')},
          {'key': 'W3_nostubR', 'skin': 'side', 'bones': walk_bones(v4, 'W3'), 'slots': {'S_stub-R': None} if v4 else {}},
          {'key': 'W3_stubR_only', 'skin': 'side', 'bones': walk_bones(v4, 'W3'), 'slots': only('S_stub-R')},
          {'key': 'rest_nostubR', 'skin': 'side', 'slots': {'S_stub-R': None} if v4 else {}},
          {'key': 'stubR_only', 'skin': 'side', 'slots': only('S_stub-R')},
          {'key': 'stubL_only', 'skin': 'side', 'slots': only('S_stub-L')}]
    for pid in ('b4f1a716d699', '69381fdc69db', '198aaab32cf7'):
        ps.append({'key': 'p_' + pid, 'skin': 'side', 'animation': 'p_' + pid, 'time': 0})
    for p in ps: p['noBits'] = True
    return ps


def do_renders():
    anims = ['p_b4f1a716d699', 'p_69381fdc69db', 'p_198aaab32cf7']
    render(os.path.join(TMP, 'fin_r2'), poses(False), anims=anims)
    render(os.path.join(TMP, 'fin_v4'), poses(True), overrides=OV, patch=patch_v4(), anims=anims)


R2D, V4D = os.path.join(TMP, 'fin_r2'), os.path.join(TMP, 'fin_v4')


def resample(img, f):
    a = img[..., 3:] / 255.0; pm = np.concatenate([img[..., :3] * a, a * 255], -1)
    h, w = img.shape[:2]; out = []
    for c in range(4):
        out.append(np.asarray(Image.fromarray(pm[..., c].astype(np.float32), 'F').resize((max(1, round(w * f)), max(1, round(h * f))), Image.LANCZOS)))
    r = np.clip(np.stack(out, -1), 0, 255); al = r[..., 3:] / 255.0
    rgb = np.where(al > 1e-4, r[..., :3] / np.maximum(al, 1e-4), 0)
    return np.concatenate([rgb, r[..., 3:]], -1)


# ---------------------------------------------------------------------------------------------------------------- gates
def lab_med(rgba_, th=250):
    m = rgba_[..., 3] >= th; return np.median(lab(rgba_[..., :3])[m], 0)


def dE(a, b):
    return round(float(np.linalg.norm(np.asarray(a) - np.asarray(b))), 2)


def fringe(rgba_):
    """straight-alpha fringe check: every 0 < alpha < 250 px vs its nearest opaque px (L*), plus the composite over a light and a
    dark ground: mean |dL| of fringe px vs the opaque neighbour composited on the same ground"""
    a = rgba_[..., 3]; op = a >= 250; fr = (a > 8) & (a < 250)
    if not fr.any() or not op.any(): return {'fringe_px': int(fr.sum())}
    _, (iy, ix) = ndi.distance_transform_edt(~op, return_indices=True)
    L = lab(rgba_[..., :3])[..., 0]
    d_straight = np.abs(L - L[iy, ix])[fr]
    res = {'fringe_px': int(fr.sum()), 'straight_dL_median': round(float(np.median(d_straight)), 2),
           'straight_dL_p95': round(float(np.percentile(d_straight, 95)), 2)}
    for name, g in (('over_light', 235.0), ('over_dark', 30.0)):
        al = a[..., None] / 255.0; comp = rgba_[..., :3] * al + g * (1 - al)
        exp = rgba_[iy, ix, :3] * al + g * (1 - al)             # the same coverage with the opaque neighbour's colour = a clean edge
        dd = np.abs(lab(comp)[..., 0] - lab(exp)[..., 0])[fr]
        res[name + '_dL_p95'] = round(float(np.percentile(dd, 95)), 2)
    res['rgb_under_alpha0_bled'] = bool((rgba_[..., :3][a == 0].max(-1) > 0).mean() > 0.99) if (a == 0).any() else True
    return res


def content(rgba_, th):
    ys, xs = np.nonzero(rgba_[..., 3] >= th)
    if not len(xs): return None
    w, h = int(np.ptp(xs) + 1), int(np.ptp(ys) + 1)
    return {'plate_px': [w, h], 'game_px': [round(w / GPX, 2), round(h / GPX, 2)]}


def plate_card(path, pivot, src=None, dark_ok=False):
    im = load(path)
    c = {'file': os.path.relpath(path, V4).replace('\\', '/'), 'canvas_plate_px': [im.shape[1], im.shape[0]],
         'canvas_game_px': [round(im.shape[1] / GPX, 2), round(im.shape[0] / GPX, 2)], 'content_a16': content(im, 16),
         'content_a128': content(im, 128), 'components_a16': n_components(im[..., 3], 16), 'pivot_plate_px': pivot, 'fringe': fringe(im)}
    if src is not None:
        s = load(src); c['palette_dE_median_lab_vs_source'] = dE(lab_med(im), lab_med(s)); c['source'] = os.path.relpath(src, CE).replace('\\', '/')
        c['fringe_of_source_(control)'] = fringe(s)
    return c


def eye_1x_phases(img):
    res = []
    for ph in [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]:
        a = img[ph[1]:, ph[0]:]; g = down(a); al = g[..., 3:] / 255; c = (g[..., :3] * al).mean(-1)
        core = c >= 0.5 * c.max(); lab_, n = ndi.label(core)
        if n == 0: res.append(None); continue
        sz = ndi.sum(core, lab_, range(1, n + 1)); i = int(np.argmax(sz)) + 1
        ys, xs = np.nonzero(lab_ == i); res.append({'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1), 'px': int(len(ys))})
    return res


def onboard_eye(img):
    """eye on the FULL composite at 1x: cyan glow px (G, B >= 150, R <= 110) -> largest component (the smile end is separate)"""
    out = []
    for ph in [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]:
        g = down(img[ph[1]:, ph[0]:]); m = (g[..., 3] >= 128) & (g[..., 1] >= 150) & (g[..., 2] >= 150) & (g[..., 0] <= 110)
        lab_, n = ndi.label(m)
        if n == 0: out.append(None); continue
        sz = ndi.sum(m, lab_, range(1, n + 1)); i = int(np.argmax(sz)) + 1; ys, xs = np.nonzero(lab_ == i)
        out.append({'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1), 'px': int(len(ys)), 'x_centroid_game': round(float(xs.mean()), 2)})
    return out


def gates():
    G = {'units': 'plate px (11.02 per game px) unless named game px; renders 12 px per game px on the R2 rig (RAW setup / RAW p_ poses, no post-pass)',
         'instrument': 'plates-v2/tools/rig_render.mjs (S46 r4 single-pass) on proof-r2/rigs/thief/thief-proof.json, v4 plates patched in memory'}
    # ---------------- P1
    tip = os.path.join(SIDE, 'hood-tip.png'); c1 = plate_card(tip, M1['pivot_plate_px_in_tip_plate'], os.path.join(V3, 'thief', 'side', 'hood-tip.png'))
    t4 = load(tip); t3 = load(os.path.join(V3, 'thief', 'side', 'hood-tip.png'))
    H, W = 349, 512
    def canv(im, x, y):
        c = np.zeros((H, W, 4), np.float32); h, w = im.shape[:2]; c[y:y + h, x:x + w] = im; return c
    ox, oy = M1['canvas_origin_hood_frame']; T4, T3 = canv(t4, ox, oy), canv(t3, 240, 3)
    yy, xx = np.mgrid[:H, :W] + 0.5; d = np.array([np.cos(np.radians(20)), np.sin(np.radians(20))]); piv = np.array([251.44, 14.64])
    u = (xx - piv[0]) * d[0] + (yy - piv[1]) * d[1]
    m4, m3 = T4[..., 3] >= 128, T3[..., 3] >= 128
    from p1_hoodtip import fold_s
    s = fold_s(xx, yy)
    reg = u <= 57.3
    iou_old = float((m4 & m3 & reg).sum() / max(((m4 | m3) & reg).sum(), 1))
    ys, xs = np.nonzero(m4); dist = np.hypot(xs + .5 - piv[0], ys + .5 - piv[1]); i = int(dist.argmax())
    ang = float(np.degrees(np.arctan2(ys[i] + .5 - piv[1], xs[i] + .5 - piv[0])))
    hood = canv(load(os.path.join(V2, 'thief', 'C-sunlit-form', 'right', 'hood.png')), 32, 3)
    ext = m4 & ~m3 & (T4[..., 3] >= 250)
    from p1_hoodtip import fold_s
    s = fold_s(xx, yy); band = (s < -5) & (s > -25) & (hood[..., 3] >= 250) & (yy < 60)
    L4 = lab(T4[..., :3]); Lh = lab(hood[..., :3])
    sweep = gate_tip.run(tip, M1, 'final')
    walk = {k: v for k, v in sweep.items() if k.split('_r')[1] in ('-5', '0', '5')}
    c1.update({'axis_deg_pivot_to_point': round(ang, 2), 'B3_length_fold_to_point_plate_px': round(float(dist.max()), 1),
               'B3_length_game_px': round(float(dist.max()) / GPX, 2),
               'B6_iou_old_tip_region_first_5.2px_whole_plate': round(iou_old, 4),
               'B6_iou_old_tip_region_first_5.2px_visible_lip_(s>0)': round(float((m4 & m3 & reg & (s > 0)).sum() / max(((m4 | m3) & reg & (s > 0)).sum(), 1)), 4),
               'B6_iou_note': 'whole-plate IoU includes the base overlap band, which the spec asks to widen to 17-22 px (v3: a 10 px feather); it is hood cloth hidden under the hood at rest. The visible lip in the first 5.2 px is the gate reading.',
               'B6_cloth_dE_extension_vs_old_tip_cloth': dE(np.median(L4[ext], 0), np.median(lab(T3[..., :3])[(T3[..., 3] >= 250) & (s > 0)], 0)),
               'B6_cloth_dE_extension_vs_adjacent_hood': dE(np.median(L4[ext], 0), np.median(Lh[band], 0)),
               'B6_cloth_dE_old_tip_vs_adjacent_hood_(control)': dE(np.median(lab(T3[..., :3])[(T3[..., 3] >= 250) & (s > 0)], 0), np.median(Lh[band], 0)),
               'rotation_sweep_game_px': sweep,
               'walk_range_summary': {'P_at_setup_rot0_hood0': sweep['h0.0_r0']['P'],
                                      'P_min_max_walk': [min(v['P'] for v in walk.values()), max(v['P'] for v in walk.values())],
                                      'B1_P_max_le_5': max(v['P'] for v in walk.values()) <= 5.0,
                                      'B2_exposed_max_le_10': max(v['exposed_game_px2'] for v in walk.values()),
                                      'B5_overlap_along_axis_min_ge_1.5': min(v['overlap_along_axis_px_min_mid70'] for v in walk.values()),
                                      'B5_notch_excess_max_le_0.5': max(v['notch_excess_vs_rest_px'] for v in walk.values()),
                                      'B5_one_component': all(v['tip_union_hood_components'] == 1 for v in walk.values()),
                                      'B4_point_never_above_hood_top': all(v['point_above_hood_top_px'] <= 0.5 for v in walk.values()),
                                      'B4_point_below_pivot_row_max_le_5': max(v['point_below_pivot_row_px'] for v in walk.values())},
               'envelope_note': 'hard bounds hold for tip rotation -15..+5 deg; +10 and +15 FAIL B1/B2/B5 (see sweep)'})
    G['P1_hood-tip'] = c1
    # ---------------- P2
    c2 = plate_card(os.path.join(SIDE, 'hood-34-notip.png'), 'as hood-34 (region on S_hood)', os.path.join(V3, 'thief', 'side', 'hood-34.png'))
    la_oth = measure.mask(V4D, 'la_notip_slot'); la_tip = measure.mask(V4D, 'la_tip_only'); r_oth = measure.mask(V4D, 'rest') & ~measure.mask(V4D, 'la_tip_only')
    tip_rest = la_tip
    def rear_rows(m, rows): return np.array([np.nonzero(m[r])[0].max() if m[r].any() else -1 for r in rows], float)
    rest_oth = rgba(V4D, 'rest')[..., 3] >= 128
    rest_notip = measure.mask(V4D, 'hood_only')
    rows = np.nonzero(ndi.binary_dilation(tip_rest, iterations=SS).any(1))[0]
    la_hood = la_oth
    rr_la, rr_rest = rear_rows(la_hood, rows), rear_rows(rest_notip, rows)
    ok = (rr_la >= 0) & (rr_rest >= 0)
    P_la = measure.protrusion(tip_rest, la_oth) if False else gate_tip.P_rows(tip_rest, la_oth)
    oth_rest = rgba(os.path.join(TMP, 'gt_final'), 'oth_h0.0')[..., 3] >= 128
    P_rest = gate_tip.P_rows(tip_rest, oth_rest)
    c2.update({'rim_match_rear_edge_in_tip_rows_max_abs_game_px': round(float(np.abs(rr_la - rr_rest)[ok].max()) / SS, 3),
               'rim_match_rear_edge_in_tip_rows_mean_abs_game_px': round(float(np.abs(rr_la - rr_rest)[ok].mean()) / SS, 3),
               'tip_continuity_P_profile_vs_LA_game_px': [round(P_rest, 3), round(P_la, 3)], 'tip_continuity_dP': round(abs(P_la - P_rest), 3),
               'la_tip_union_components_a128': int(ndi.label(la_tip | la_oth, structure=np.ones((3, 3)))[1]),
               'px_of_hood-notip_lost_outside_the_297x263_canvas': M2['px_lost_outside_canvas']})
    G['P2_hood-34-notip'] = c2
    # ---------------- P3
    Q = M3['clip_polygon_plate_px']; A1, cx1, _ = poly_stats(Q)
    vis = load(os.path.join(SIDE, 'visor.png')); pm = poly_mask(Q, vis.shape[0], vis.shape[1], *VIS_O)
    e_sq, e_full = rgba(V4D, 'eye_sq'), rgba(V4D, 'eye')
    r_sq = rgba(R2D, 'eye_sq')
    ph_sq, ph_full, ph_r2 = eye_1x_phases(e_sq), eye_1x_phases(e_full), eye_1x_phases(r_sq)
    ob_v4, ob_r2 = onboard_eye(rgba(V4D, 'rest_sq')), onboard_eye(rgba(R2D, 'rest_sq'))
    nt_v4 = load(os.path.join(SIDE, 'hood-notip.png')); nt_r2 = load(os.path.join(V3, 'thief', 'side', 'hood-notip.png'))
    iou_nt = float(((nt_v4[..., 3] >= 128) & (nt_r2[..., 3] >= 128)).sum() / ((nt_v4[..., 3] >= 128) | (nt_r2[..., 3] >= 128)).sum())
    rim_shift = max(M3['delta_by_row'].values())
    G['P3a_visor-clip'] = {'vertexCount': len(Q), 'face_opening_game_px2_R2_v4': M3['poly_area_game_px2'],
                           'E3_face_opening_le_60': M3['poly_area_game_px2'][1] <= 60.0, 'opening_centroid_x_plate_R2_v4': M3['poly_centroid_x_plate'],
                           'rear_chain_moved_back_max_plate_px': rim_shift}
    G['P3b_hood-notip'] = dict(plate_card(os.path.join(SIDE, 'hood-notip.png'), 'unchanged (S_hood mesh)', os.path.join(V3, 'thief', 'side', 'hood-notip.png')),
                               **{'E5_alpha_iou_vs_R2_hood-notip': round(iou_nt, 5), 'rim_moved_max_plate_px': rim_shift,
                                  'rim_moved_max_game_px': round(rim_shift / GPX, 2), 'rows_changed': [min(map(int, M3['delta_by_row'])), max(map(int, M3['delta_by_row']))]})
    c3 = plate_card(os.path.join(SIDE, 'visor.png'), 'unchanged (S_visor bone)', os.path.join(V2, 'thief', 'C-sunlit-form', 'right', 'visor.png'))
    v2vis = load(os.path.join(V2, 'thief', 'C-sunlit-form', 'right', 'visor.png'))
    def core_lab(v):
        al = v[..., 3:] / 255; cc = (v[..., :3] * al).mean(-1); return np.median(lab(v[..., :3])[cc >= 0.5 * cc.max()], 0)
    c3['palette_note'] = 'a glow layer: its alpha IS the glow, so the alpha>=250 median and the fringe numbers compare different px sets; the gate reading is the eye-core colour'
    c3['palette_dE_eye_core_vs_source'] = dE(core_lab(vis), core_lab(v2vis))
    c3.update({'eye_core_plate_px_before_squint': M3['eye_core_plate_px'],
               'eye_core_game_px_before_squint': [round(M3['eye_core_plate_px']['w'] / GPX, 2), round(M3['eye_core_plate_px']['h'] / GPX, 2)],
               'E1_eye_1x_walk_squint_h0.8_5_phases': ph_sq, 'E1_eye_1x_no_squint_5_phases': ph_full, 'E1_R2_eye_1x_squint_5_phases': ph_r2,
               'E1_min_w_h_area_squint': [min(p['w'] for p in ph_sq), min(p['h'] for p in ph_sq), min(p['px'] for p in ph_sq)],
               'E1_pass_w3_h4_a10': all(p['w'] >= 3 and p['h'] >= 4 and p['px'] >= 10 for p in ph_sq),
               'E2_eye_centroid_forward_of_opening_centroid_game_px': M3['E2_eye_forward_of_opening_centroid_game_px'],
               'E2_front_edge_to_opening_front_game_px': round((M3['eye_core_plate_px']['x'][0] - 40.0) / GPX, 2),
               'E3_max_area_width_1x': [max(p['px'] for p in ph_sq + ph_full), max(p['w'] for p in ph_sq + ph_full)],
               'E3_pass_area_le18_w_le4': all(p['px'] <= 18 and p['w'] <= 4 for p in ph_sq + ph_full),
               'E4_glow_px_a64_outside_clip': int(((vis[..., 3] >= 64) & (pm < 0.5)).sum()),
               'ONBOARD_full_composite_cyan_eye_1x_v4_squint': ob_v4, 'ONBOARD_full_composite_cyan_eye_1x_R2_squint': ob_r2,
               'faces_travel': 'eye front edge at the opening front (side skin faces screen-left = travel); the widened opening sits behind the eye'})
    G['P3c_visor'] = c3
    # ---------------- P4
    c4 = plate_card(os.path.join(SIDE, 'stub-R.png'), M4['pivot_plate_px'], os.path.join(R2IMG, 'side', 'stub-L.png'))
    fig_rest = rgba(V4D, 'rest_nostubR')[..., 3] >= 128; st_rest = rgba(V4D, 'stubR_only')[..., 3] >= 128
    fig_w3 = rgba(V4D, 'W3_nostubR')[..., 3] >= 128; st_w3 = rgba(V4D, 'W3_stubR_only')[..., 3] >= 128
    exp_w3 = st_w3 & ~fig_w3
    def front_clear(st, fig):
        rows = np.nonzero(st.any(1))[0]; best = -99
        for r in rows:
            f = np.nonzero(fig[r])[0]
            if len(f): best = max(best, (f.min() - np.nonzero(st[r])[0].min()) / SS)
        return best
    c4.update({'luma_ratio_far_over_near': M4['luma_ratio_far_over_near'], 'luma_below_near_pct': round(100 * (1 - M4['luma_ratio_far_over_near']), 1),
               'content_a128_vs_near': [M4['content_a128_px'], M4['near_content_a128_px']], 'rgb_factor': M4['rgb_factor'],
               'A9_exposed_px_at_rest_game_px2': round(float((st_rest & ~fig_rest).sum()) / SS ** 2, 3),
               'plate_preview_W3_key_rf-40_tf+2.4_s1.10': {'front_clearance_game_px': round(front_clear(st_w3, fig_w3), 2),
                                                          'exposed_game_px2': round(float(exp_w3.sum()) / SS ** 2, 2),
                                                          'exposed_components': int(ndi.label(exp_w3, structure=np.ones((3, 3)))[1]),
                                                          'note': 'spec key values applied to the SETUP pose (no body lean, no cloak swing): diagnostic only, rigotty measures A2/A9 on the real walk'}})
    G['P4_stub-R'] = c4
    # ---------------- P5 / P6
    isl = json.load(open(os.path.join(TMP, 'isl_v4cl', 'islands.json'))); ctl = json.load(open(os.path.join(TMP, 'isl_r2', 'islands.json')))
    rest_r2, rest_v4 = rgba(R2D, 'rest'), rgba(V4D, 'rest_nostubR')
    c5 = plate_card(os.path.join(SIDE, 'cloak-R.png'), 'unchanged (mesh)', os.path.join(R2IMG, 'side', 'cloak-R.png'))
    c5.update({k: v for k, v in M56['P5'].items() if k not in ('source',)})
    c5.update({'band_game_y': [22.1, 16.1], 'erode_game_px': round(M56['P5']['erode_plate_px'] / GPX, 3),
               'L1_islands_65_R2_side_poses_v4': [sum(1 for v in isl.values() if v['i64'] > 0), sum(1 for v in isl.values() if v['i128'] > 0)],
               'L4_control_R2_plates_same_poses': [sum(1 for v in ctl.values() if v['i64'] > 0), sum(1 for v in ctl.values() if v['i128'] > 0)],
               'L1_worst_island_area_v4': [max(v['i64'] for v in isl.values()), max(v['i128'] for v in isl.values())]})
    G['P5_cloak-R'] = c5
    c6 = plate_card(os.path.join(SIDE, 'cloak-L.png'), 'unchanged (mesh)', os.path.join(V3, 'thief', 'side', 'cloak-L.png'))
    c6.update({k: v for k, v in M56['P6'].items() if k != 'source'})
    c6['stop_f4_69381fdc69db_islands_v4_a64_a128'] = [isl['69381fdc69db']['i64'], isl['69381fdc69db']['i128']]
    c6['stop_f4_control_R2'] = [ctl['69381fdc69db']['i64'], ctl['69381fdc69db']['i128']]
    G['P6_cloak-L'] = c6
    # ---------------- rest composite + other views unchanged
    ma, mb = rest_r2[..., 3] >= 128, rest_v4[..., 3] >= 128
    dpx = np.abs(rest_r2 - rest_v4).max(-1) > 8
    G['REST_side_R2_vs_v4_without_far_stub'] = {'silhouette_iou_a128': round(float((ma & mb).sum() / (ma | mb).sum()), 4),
                                               'px_diff_gt8_game_px2': round(float(dpx.sum()) / SS ** 2, 2),
                                               'note': 'intended: the longer tip, the wider face opening and the bigger eye'}
    for v in ('rest_front', 'rest_back'):
        G[f'REST_{v}_identical'] = bool(np.abs(rgba(R2D, v) - rgba(V4D, v)).max() == 0)
    G['P7_stub-L_longer'] = 'NOT BUILT: fallback only, rigotty has not asked (spec §5)'
    G['fal_spend_usd'] = 0.0
    json.dump(G, open(os.path.join(V4, 'gates.json'), 'w'), indent=1, default=lambda o: o.item() if hasattr(o, 'item') else str(o))
    return G


# ---------------------------------------------------------------------------------------------------------------- board
BJ = json.load(open(os.path.join(V2, 'board', 'board.json')))
PLATE = Image.open(os.path.join(SWM, 'characterpacman', 'board-plate-XL.png')).convert('RGBA')


def tile(d, key, mag, where='lane', crop=None):
    cell = BJ['cells'][where]; cx, cy = cell['centre_plate_px']; cp = cell['cell_plate_px']; vs = BJ['view_scale']
    s = cp * vs * mag; Wt, Ht = int(round(2.4 * s)), int(round(2.6 * s)); kp = vs * mag
    x0, y0 = cx - Wt / 2 / kp, cy - Ht * 0.62 / kp
    bg = PLATE.crop((int(x0), int(y0), int(x0 + Wt / kp) + 1, int(y0 + Ht / kp) + 1)).resize((Wt, Ht), Image.LANCZOS)
    scale = (cp / BJ['median_lane_cell_plate_px']) * mag / 12.0
    f = resample(rgba(d, key), scale)
    fim = Image.fromarray(np.clip(f, 0, 255).astype(np.uint8), 'RGBA')
    rx, ry = 504 * scale, 888 * scale; gx, gy = Wt / 2, Ht * 0.62 + 0.55 * s
    bg.alpha_composite(fim, (int(round(gx - rx)), int(round(gy - ry))))
    return bg


ROWS = [('P1 hood tip (rest)', 'rest', 'rest'), ('P1 tip, plate preview W1 (hood +6.5, tip -5)', 'W1', 'W1'),
        ('P3 eye, walk squint 0.8 (rest)', 'rest_sq', 'rest_sq'), ('P2 look-ahead: R2 tip hidden | v4 tip kept', 'la', 'la'),
        ('P4 far arm, plate preview W3 (spec keys)', 'W3', 'W3'), ('P5 cloak edge, I-5 k45 walk wf3 (RAW)', 'p_b4f1a716d699', 'p_b4f1a716d699'),
        ('P5 cloak top, start f1 + wf2 (RAW)', 'p_198aaab32cf7', 'p_198aaab32cf7'), ('P6 stop f4 (RAW)', 'p_69381fdc69db', 'p_69381fdc69db')]


def board():
    os.makedirs(os.path.join(V4, 'board'), exist_ok=True)
    blocks = []
    for label, k2, k4 in ROWS:
        t = [tile(R2D, k2, 1), tile(V4D, k4, 1), tile(R2D, k2, 3), tile(V4D, k4, 3)]
        Hh = max(x.height for x in t); Ww = sum(x.width for x in t) + 3 * 8
        blk = Image.new('RGBA', (Ww, Hh + 16), (18, 18, 22, 255)); dr = ImageDraw.Draw(blk)
        dr.text((4, 2), label + '   [R2 1x | v4 1x | R2 3x | v4 3x]', fill=(235, 235, 235, 255)); x = 0
        for im in t:
            blk.paste(im, (x, 16 + Hh - im.height)); x += im.width + 8
        blocks.append(blk)
    Wm = max(b.width for b in blocks); out = Image.new('RGBA', (Wm, sum(b.height + 6 for b in blocks) + 20), (18, 18, 22, 255))
    ImageDraw.Draw(out).text((4, 4), 'plates-v4 ON BOARD (characterpacman board, lane cell, plates-v2 scale) · grade C · R2 plates vs v4 plates on the R2 rig; '
                             '"plate preview" poses use spec key values, not rig output', fill=(255, 220, 120, 255))
    y = 20
    for b in blocks:
        out.paste(b, (0, y)); y += b.height + 6
    out.convert('RGB').save(os.path.join(V4, 'board', 'ON-BOARD-v4.png'))
    for mag in (1, 3):
        t = [tile(R2D, 'rest', mag), tile(V4D, 'rest', mag), tile(R2D, 'rest', mag, 'lava'), tile(V4D, 'rest', mag, 'lava')]
        im = Image.new('RGBA', (sum(x.width for x in t) + 24, t[0].height + 16), (18, 18, 22, 255)); dr = ImageDraw.Draw(im)
        dr.text((4, 2), f'side setup pose {mag}x: R2 | v4 (lane) | R2 | v4 (lava)', fill=(235, 235, 235, 255)); x = 0
        for q in t:
            im.paste(q, (x, 16)); x += q.width + 8
        im.convert('RGB').save(os.path.join(V4, 'board', f'REST-v4-{mag}x.png'))
    # the 12x rest renders, cropped, for a close look
    big = np.concatenate([rgba(R2D, 'rest'), rgba(V4D, 'rest')], 1)
    a = big[..., 3:] / 255; flat_ = big[..., :3] * a + 64 * (1 - a)
    Image.fromarray(flat_[330:960].astype(np.uint8)).save(os.path.join(V4, 'board', 'REST-v4-12x-R2-vs-v4.png'))


if __name__ == '__main__':
    if quiet(): raise SystemExit('QUIET-BOX-CONFIRMED present: stop')
    attachments(); do_renders(); G = gates(); board(); print('ok')

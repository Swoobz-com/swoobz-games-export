"""checks12.py -- the brief's minimal checks on the rough 12 s batch (producer facts, NO PASS). Writes evidence/checks12.json,
media/keyframes/pair-*.png only.   python scripts/checks12.py [sparks] [flash] [cast] [static] [plants] [summary]"""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wm_common as L
import json, time, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from render12 import CROP, CW, CH, W, H

EVD = L.LV / 'evidence'; V = L.LV / 'media' / 'video'; KF = L.LV / 'media' / 'keyframes'
OUTF = EVD / 'checks12.json'
R = json.loads(OUTF.read_text(encoding='utf8')) if OUTF.exists() else {}
LIGHTD = L.OUT / 'env-light-20260928'


def save():
    OUTF.write_text(json.dumps(R, indent=1, default=float), encoding='utf8')


def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27).astype(np.float32)


def newj():
    return json.loads((EVD / 'new-12s-frames.json').read_text(encoding='utf8'))


def st_sparks():
    """decoded: every live spark core in new-glowOFF vs its local lava ring (same decoded frame), and vs the OLD path (current,
    same clock + identical trajectory for event 1) on core px that sit on source hotspots = the old clipping control."""
    hot = np.load(L.OUT / 'env-motion-20260929' / 'build-r3' / 'hot-desktop.npy')
    fr = newj()['frames']
    rows = []
    g = zip(L.decode(V / 'new-glowOFF-desktop-12s.mp4', W, H), L.decode(V / 'current-desktop-12s.mp4', W, H))
    for k, (dn, dc) in enumerate(g):
        if k % 60 == 0:
            L.stop_check('checks/sparks/%d' % k)
        sp = fr[k]['sparks']
        if not sp:
            continue
        Ln, Lc = None, None
        for s in sp:
            cx, cy = s['cx'], s['cy']
            x0, y0 = int(math.floor(cx)) - 7, int(math.floor(cy)) - 7
            yy, xx = np.mgrid[y0:y0 + 15, x0:x0 + 15]
            d = np.hypot(xx - cx, yy - cy)
            core, ring = d <= 1.3, (d >= 4.0) & (d <= 6.0)
            for o in sp:
                if o is not s:
                    ring &= np.hypot(xx - o['cx'], yy - o['cy']) > 6.0
            a = Lstar(dn[y0:y0 + 15, x0:x0 + 15]); b = Lstar(dc[y0:y0 + 15, x0:x0 + 15])
            hc = core & hot[y0:y0 + 15, x0:x0 + 15]
            rows.append({'k': k, 'ms': round(k * 1000 / 60), 'E': s['E'], 'i': s['i'], 'env': s['env'], 'core_on_hot_px': int(hc.sum()),
                         'dec_core_minus_ring_L_new': round(float(a[core].mean() - np.median(a[ring])), 2) if ring.any() else None,
                         'dec_core_new_minus_old_on_hot_px_L': round(float(np.abs(a[hc] - b[hc]).mean()), 2) if (hc.any() and s['E'] == 'E1') else None,
                         'core_occluded_px': s['core_occluded']})
    per = {}
    for r in rows:
        key = '%s/spark%d' % (r['E'], r['i'])
        p = per.setdefault(key, {'frames': 0, 'frames_core_on_hot': 0, 'min_core_minus_ring_L_while_env>0.3': None, 'first_ms': r['ms'], 'last_ms': r['ms'],
                                 'old_path_clip_frames_E1': 0, 'occluded_frames': 0, 'gap_2900_3200ms_min_core_minus_ring_L': None})
        p['frames'] += 1; p['last_ms'] = r['ms']
        p['frames_core_on_hot'] += r['core_on_hot_px'] > 0
        p['occluded_frames'] += r['core_occluded_px'] > 0
        if r['dec_core_new_minus_old_on_hot_px_L'] is not None and r['dec_core_new_minus_old_on_hot_px_L'] > 2:
            p['old_path_clip_frames_E1'] += 1
        v = r['dec_core_minus_ring_L_new']
        if v is not None and r['env'] > 0.3:
            p['min_core_minus_ring_L_while_env>0.3'] = v if p['min_core_minus_ring_L_while_env>0.3'] is None else min(p['min_core_minus_ring_L_while_env>0.3'], v)
            if 2900 <= r['ms'] <= 3200 and r['E'] == 'E1':
                q = p['gap_2900_3200ms_min_core_minus_ring_L']
                p['gap_2900_3200ms_min_core_minus_ring_L'] = v if q is None else min(q, v)
    R['sparks_decoded'] = {'per_spark': per, 'notes': 'core = d<=1.3 px of the logged centre; ring = 4-6 px, other sparks excluded; L* of the decoded BT.709 frame; '
                           'old_path_clip_frames = E1 frames where the current (old hotspot-identity) video differs by >2 L* on the hot core px = the old '
                           'clipping made visible on decoded video. Negative core-minus-ring = core darker than the bright lava behind it (edge treatment carries '
                           'the silhouette there).'}
    (EVD / 'sparks-decoded-rows.json').write_text(json.dumps(rows, indent=0), encoding='utf8')
    save(); print(json.dumps(R['sparks_decoded']['per_spark'], indent=1))


def st_flash():
    sys.path.insert(0, str(L.LIVE / 'scripts'))
    import verify10 as VF                                         # read-only reuse of the same flash method/thresholds
    BD = {'wcag_1024x768_default': (341, 256)}
    BC = {'10deg_at_20cm_css': (211, 159), '10deg_at_10cm_css': (106, 79)}
    out = {}
    for tag, (Ww, Hh, boxes) in (('desktop', (W, H, BD)), ('phonecrop', (CW, CH, BC))):
        L.stop_check('flash/%s' % tag)
        ms = {}
        for v in ('current', 'new-glowOFF', 'new-glowON'):
            out['%s_%s' % (tag, v)], ms[v] = VF.flash(V / ('%s-%s-12s.mp4' % (v, tag)), Ww, Hh, boxes)
        out[tag + '_failing_px_glowON_not_current'] = {k: int((ms['new-glowON'][k] & ~ms['current'][k]).sum()) for k in ms['current']}
        out[tag + '_failing_px_glowON_not_glowOFF'] = {k: int((ms['new-glowON'][k] & ~ms['new-glowOFF'][k]).sum()) for k in ms['current']}
        R['flash'] = out; save()
    out['assumptions'] = 'env-livelier verify10.flash (validation-5s verotty thresholds) unchanged, 720 f; crop = CSS px of CROP %s x %.4f; no device/medical claim' % (list(CROP), 3.2157 / 3)
    R['flash'] = out; save()
    print(json.dumps({k: ({a: {b: c for b, c in v2.items() if 'box' in b or 'max_tr' in b} for a, v2 in v.items() if isinstance(v2, dict)} if isinstance(v, dict) else v)
                      for k, v in out.items()}, indent=1))


def st_cast():
    """glowOFF vs glowON on the figures (same frame): upper third (faces/visor) vs lower third, dL* / chroma / hue; 1x pairs."""
    import sys as _s
    res = {}
    for k in (160, 540, 660):
        off = np.asarray(Image.open(KF / ('new-glowOFF-f%04d.png' % k)).convert('RGB')); on = np.asarray(Image.open(KF / ('new-glowON-f%04d.png' % k)).convert('RGB'))
        Lf, Ln = Lstar(off), Lstar(on)
        res[k] = {'frame_mean_dL': round(float((Ln - Lf).mean()), 3), 'frame_px_dL>2_share': round(float(((Ln - Lf) > 2).mean()), 4),
                  'frame_px_dL>8': int(((Ln - Lf) > 8).sum()), 'dark_px_L<12_off_that_rise>3': int(((Lf < 12) & ((Ln - Lf) > 3)).sum())}
        S = Image.new('RGB', ((CROP[2] - CROP[0]) * 2 + 6, CROP[3] - CROP[1] + 12)); d = ImageDraw.Draw(S)
        for i, (lab, im) in enumerate((('glowOFF', off), ('glowON', on))):
            S.paste(Image.fromarray(im[CROP[1]:CROP[3], CROP[0]:CROP[2]]), (i * (CROP[2] - CROP[0] + 6), 12)); d.text((i * (CROP[2] - CROP[0] + 6) + 2, 0), '%s %d ms 1x' % (lab, round(k * 1000 / 60)), fill=(230, 230, 230))
        S.save(KF / ('pair-glowOFF-glowON-route-f%04d-1x.png' % k))
        S = Image.new('RGB', (W, H * 2 + 6)); S.paste(Image.fromarray(off), (0, 0)); S.paste(Image.fromarray(on), (0, H + 6))
        S.save(KF / ('pair-glowOFF-top-glowON-bottom-full-f%04d-1x.png' % k))
    # figure spread from the renderer's own cast gain is not saved per frame -> measure on the sprite boxes of the loaded cast
    I3 = L.load_candidate(); M1, B2 = I3.M1, I3.B2
    B2.globals2(); cast = M1.Cast('desktop')
    fig = {}
    for k in (160, 540, 660):
        off = np.asarray(Image.open(KF / ('new-glowOFF-f%04d.png' % k)).convert('RGB')).astype(np.float32); on = np.asarray(Image.open(KF / ('new-glowON-f%04d.png' % k)).convert('RGB')).astype(np.float32)
        Lf, Ln = Lstar(off.astype(np.uint8)), Lstar(on.astype(np.uint8))
        for j, (rgb, a, (dx, dy)) in enumerate(cast.overlay(k)[2]):
            h, w = a.shape
            if dy < 0 or dx < 0 or dy + h > H or dx + w > W:
                continue
            m = a > 0.6
            up, lo = m.copy(), m.copy(); up[int(h / 3):] = False; lo[:int(2 * h / 3)] = False
            sl = (slice(dy, dy + h), slice(dx, dx + w))
            def st(mm):
                if not mm.any():
                    return None
                dLv = (Ln[sl] - Lf[sl])[mm]
                c0 = off[sl][mm]; c1 = on[sl][mm]
                hue = lambda c: np.degrees(np.arctan2(math.sqrt(3) * (c[:, 1] - c[:, 2]), 2 * c[:, 0] - c[:, 1] - c[:, 2]))
                dh = np.abs(((hue(c1) - hue(c0)) + 180) % 360 - 180)
                return {'mean_dL': round(float(dLv.mean()), 2), 'max_dL': round(float(dLv.max()), 2), 'p95_hue_shift_deg': round(float(np.quantile(dh, 0.95)), 1),
                        'L_spread_off_p5_p95': [round(float(np.quantile(Lf[sl][mm], q)), 1) for q in (0.05, 0.95)],
                        'L_spread_on_p5_p95': [round(float(np.quantile(Ln[sl][mm], q)), 1) for q in (0.05, 0.95)]}
            fig['f%04d/sprite%d@(%d,%d)' % (k, j, dx, dy)] = {'upper_third_face': st(up), 'lower_third': st(lo)}
    R['glow_toggle'] = {'frames': res, 'figures': fig}
    save(); print(json.dumps(R['glow_toggle']['frames'], indent=1))


def st_static():
    nj = newj()
    fr = nj['frames']
    M = dict(np.load(LIGHTD / 'build-r3' / 'masks-desktop.npz'))
    walk = M['route'] | M['lane'] | M['pellets']
    wf = np.load(L.LV / 'masks' / 'warm-field.npz')
    # on - off on the lane surface at a calm clock and at the event peaks: must be the same (static) apart from cast/pellet pixels
    dd = {}
    base = None
    for k in (120, 160, 540, 600):
        off = np.asarray(Image.open(KF / ('new-glowOFF-f%04d.png' % k)).convert('RGB')).astype(int); on = np.asarray(Image.open(KF / ('new-glowON-f%04d.png' % k)).convert('RGB')).astype(int)
        dd[k] = on - off
    ref = dd[120]
    lane_var = {k: int((np.abs(dd[k] - ref).max(-1)[walk] > 1).sum()) for k in dd}
    U = np.load(L.WORK / 'build-r2' / 'actor-union-desktop-720.npy')
    nu = np.load(L.LV / 'masks' / 'new-own-union-12s.npz')
    d_walk = ndimage.distance_transform_edt(~walk); d_act = ndimage.distance_transform_edt(~U)
    clear = {k: {'lanes_dots_px': round(float(d_walk[nu[k]].min()), 2), 'actor_union_720f_px': round(float(d_act[nu[k]].min()), 2)} for k in nu.files if nu[k].any()}
    R['static_and_scope'] = {
        'rm_warm_board_distinct_md5_over_720f': nj['rm_board_distinct_md5_over_720f'],
        'rm_note': 'RM board = r3 reduced board + warm.board(dynamic=False); 1 distinct md5 = constant warmth, no sparks/events/new motion. Cast/pellets are the same approved frames on top.',
        'static_gain_on_lanes_max': round(float(wf['static_gain'][walk].max()), 4), 'static_gain_on_lanes_mean': round(float(wf['static_gain'][walk].mean()), 4),
        'dynamic_part_on_lanes': 'multiplied by walk_free (0 on lanes/route/dots, ramp 1-4 px)',
        'lane_px_where_(on-off)_differs_from_the_k120_value_by>1': lane_var,
        'on_vs_off_changed_outside_warm_support_and_cast_max': max(r['on_vs_off_changed_outside_warm_support_and_cast'] for r in fr),
        'off_vs_current_px_diff_outside_layers_max_f0-599': max(r.get('off_vs_current_px_diff_outside_layers', 0) for r in fr),
        'on_dL_mean_frame_max': max(r['on_dL_mean'] for r in fr if 'on_dL_mean' in r), 'on_px_dL>2_max': max(r['on_px_dL>2'] for r in fr if 'on_px_dL>2' in r),
        'on_dL_max': max(r['on_dL_max'] for r in fr if 'on_dL_max' in r),
        'hotspot_guard_background_max': {k: max((r['guard'].get(k) or 0) for r in fr) for k in ('identity_reset_px_non_occlusion', 'reset_px', 'physical_changed_hot_px')},
        'new_layer_clearance': clear, 'deps_changed_during_render': nj['deps_changed']}
    save(); print(json.dumps(R['static_and_scope'], indent=1))


def st_plants():
    I3 = L.load_candidate(); C = I3.C
    import warmth as WM
    WM.install_warm(I3)
    cave = C.Cave('desktop')
    A = cave.plume.fB
    under = np.where(A.hole[..., None], A.B, A.I)
    u8 = lambda a: (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
    src = u8(A.I).astype(int)
    sweep = np.zeros(A.a.shape, bool); roots = {}; pp = {}
    for t in np.arange(0, A.P['period'], A.P['period'] / 120):
        out, pa = WM.LVm.render_fE(A, t, under)
        sweep |= pa > 0.02
        e = np.abs(u8(np.where(A.hole[..., None], out, A.I)).astype(int) - src).max(-1)
        dx, dy = WM.LVm.disp_fE(A, t)
        for i in np.unique(A.stem_anchor):
            if i:
                m = A.stem_anchor == i
                q = roots.setdefault(int(i), {'anchor_px': int(m.sum()), 'max_field_disp': 0.0, 'max_emitted_rgb': 0})
                q['max_field_disp'] = max(q['max_field_disp'], round(float(np.hypot(dx, dy)[m].max()), 4)); q['max_emitted_rgb'] = max(q['max_emitted_rgb'], int(e[m].max()))
        for q_, (sx, sy, deg) in enumerate(A.last_piece):
            p = pp.setdefault(q_, [1e9, -1e9, 0.0]); p[0] = min(p[0], sx); p[1] = max(p[1], sx); p[2] = max(p[2], abs(deg))
    R['fB'] = {'roots_per_stem_anchor': roots, 'caps_translation_pp_px_and_max_deg': {q: [round(v[1] - v[0], 2), round(v[2], 2)] for q, v in pp.items()},
               'sweep_px': int(sweep.sum()), 'sweep_outside_owned_hole_px': int((sweep & ~A.hole).sum()), 'pieces': len(A.pieces), 'period_ms': A.P['period']}
    Ra = cave.rocks['R-a']
    swb = np.zeros(Ra.a.shape, bool); ang = []
    for t in np.arange(0, 12000, 50.0):
        dy_, th = C.rock_pose(Ra, t); X_ = I3.X
        X_.render_rock2(Ra, t, Ra.B, on=True); swb |= Ra.last_body > 0.5; ang.append((t, round(math.degrees(th), 2), round(dy_, 2)))
    R['R-a'] = {'body_outside_owned_hole_px': int((swb & ~Ra.hole).sum()), 'pose_every_500ms': ang[::10]}
    save(); print(json.dumps({'fB': {k: v for k, v in R['fB'].items() if k != 'roots_per_stem_anchor'}, 'fB_roots_worst': max(v['max_emitted_rgb'] for v in roots.values()),
                              'R-a_body_outside': R['R-a']['body_outside_owned_hole_px']}, indent=1))


if __name__ == '__main__':
    try:
        for s in sys.argv[1:]:
            L.stop_check('checks/' + s)
            {'sparks': st_sparks, 'flash': st_flash, 'cast': st_cast, 'static': st_static, 'plants': st_plants}[s]()
            L.log('- %s checks12 %s done (evidence/checks12.json)' % (time.strftime('%H:%M'), s))
    except L.Stop as e:
        print('STOPPED', e); sys.exit(3)

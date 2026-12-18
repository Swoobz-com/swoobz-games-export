"""plateotty plates-v3 (2026-09-24): gate numbers -> plates-v3/gates.json. Inputs = the renders of the patched rigs:
  TMP/tr   (python thief_render.py TMP/tr)        TMP/tref (python thief_render.py TMP/tref ref)   TMP/cm (python cyan_render.py TMP/cm)
All renders are 12 px per game px (thief 45 px = 55 rig units; cyan 0.5 game px per rig unit x unit 6). 1x = 12x12 box average of
premultiplied RGBA. Plate numbers are on the shipped PNGs placed on their plate canvas."""
import json, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
from p3lib import *
from plib import rgb2lab
from thief_grade import weights

TR, TREF, CM = (os.path.join(TMP, d) for d in ('tr', 'tref', 'cm'))
S = 12
G = {}


def rgba(d, k):
    return np.asarray(Image.open(os.path.join(d, k + '__full.png')).convert('RGBA')).astype(np.float64)


def down(a, s=S, phase=(0, 0)):
    a = a[phase[1]:, phase[0]:]
    al = a[..., 3:] / 255; pm = np.concatenate([a[..., :3] * al, al], -1)
    H, W = a.shape[0] // s, a.shape[1] // s
    g = pm[:H * s, :W * s].reshape(H, s, W, s, 4).mean((1, 3))
    out = np.zeros_like(g); out[..., 3] = g[..., 3] * 255; nz = g[..., 3] > 1e-6
    out[..., :3][nz] = g[..., :3][nz] / g[..., 3:4][nz]
    return out


def iou(a, b):
    return float((a & b).sum() / max((a | b).sum(), 1))


def rest_cmp(A, B):
    ma, mb = A[..., 3] >= 128, B[..., 3] >= 128
    both = (A[..., 3] > 0) | (B[..., 3] > 0)
    d = np.abs(A - B).max(-1)
    return {'iou_a128': round(iou(ma, mb), 5), 'alpha_max_diff': float(np.abs(A[..., 3] - B[..., 3]).max()),
            'px_rgb_diff_gt8': int((d[both] > 8).sum()), 'px_rgb_diff_gt8_game_px2': round(float((d[both] > 8).sum()) / S / S, 2),
            'rgb_mean_abs_diff_on_figure': round(float(np.abs(A[..., :3] - B[..., :3]).mean(-1)[both].mean()), 3)}


def contours_hausdorff(m1, m2):
    e1 = m1 & ~ndi.binary_erosion(m1); e2 = m2 & ~ndi.binary_erosion(m2)
    if not e1.any() or not e2.any(): return None
    d2 = ndi.distance_transform_edt(~e2); d1 = ndi.distance_transform_edt(~e1)
    return float(max(d2[e1].max(), d1[e2].max()))


def mouth_gates():
    out = {}
    for v in 'FS':
        masks = {}
        for m in ('mouth', 'mouth-o', 'mouth-smile', 'mouth-grin'):
            A = rgba(CM, f'M_{v}_{m}'); per = []
            for ph in ((0, 0), (4, 4), (8, 8), (6, 0), (0, 6)):
                g = down(A, S, ph); mk = g[..., 3] >= 128
                ys, xs = np.nonzero(mk)
                per.append({'phase': ph, 'mask': mk, 'w': int(xs.max() - xs.min() + 1), 'h': int(ys.max() - ys.min() + 1), 'area': int(mk.sum()),
                            'cov_sum': round(float(g[..., 3].sum() / 255), 2)})
            masks[m] = per
            out[f'{v}_{m}'] = {'w_px': [p['w'] for p in per], 'h_px': [p['h'] for p in per], 'area_px_a128': [p['area'] for p in per],
                               'coverage_px2': per[0]['cov_sum']}
        for a, b in (('mouth-smile', 'mouth-grin'), ('mouth-smile', 'mouth-o'), ('mouth-grin', 'mouth-o'), ('mouth', 'mouth-o')):
            xs_, hs = [], []
            for i in range(len(masks[a])):
                ma, mb = masks[a][i]['mask'], masks[b][i]['mask']
                xs_.append(int((ma ^ mb).sum())); hs.append(contours_hausdorff(ma, mb))
            out[f'{v}_{a}_vs_{b}'] = {'xor_px_per_phase': xs_, 'xor_px_min': min(xs_), 'outline_hausdorff_px_min': round(min(h for h in hs if h is not None), 2)}
        # rest: the cyan with mouth-o in place of the S46 mouth, whole figure at 12x
        out[f'{v}_rest_mouth-o_vs_mouth'] = rest_cmp(rgba(CM, f'{v}_mouth-o'), rgba(CM, f'{v}_mouth'))
    return out


def eye_components(A12, thr_frac=0.5):
    """glow core of an eye-only render: luminance of the layer composited over black >= thr_frac x max; components in game px"""
    al = A12[..., 3:] / 255; c = (A12[..., :3] * al).mean(-1)
    core = c >= thr_frac * c.max()
    lab, n = ndi.label(core); comps = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(ys) < 30: continue
        comps.append({'x0_game': round(xs.min() / S, 2), 'y0_game': round(ys.min() / S, 2), 'w_game_px': round((xs.max() - xs.min() + 1) / S, 2),
                      'h_game_px': round((ys.max() - ys.min() + 1) / S, 2), 'area_game_px2': round(len(ys) / S / S, 2)})
    return sorted(comps, key=lambda c: -c['area_game_px2'])


def eye_1x(A12):
    g = down(A12); al = g[..., 3:] / 255; c = (g[..., :3] * al).mean(-1)
    core = c >= 0.5 * c.max(); lab, n = ndi.label(core); res = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i); res.append({'w_px': int(xs.max() - xs.min() + 1), 'h_px': int(ys.max() - ys.min() + 1), 'px': int(len(ys))})
    return sorted(res, key=lambda r: -r['px'])


def poly_area(p):
    p = np.asarray(p, float); x, y = p[:, 0], p[:, 1]
    return float(0.5 * abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))))


def head_gates():
    PJ = json.load(open(os.path.join(CE, 'thief-parts', 'parts.json')))
    GP = (496.0 / 45.0) ** 2           # plate px2 per game px2
    out = {}
    for key, ref_key, ref_dir, poly_old in (('S_34_eyeonly', 'S_eyeonly', TREF, PJ['views']['right']['visor_clip_polygon_plate_px']),
                                            ('F_34R_eyeonly', 'F_eyeonly', TR, PJ['views']['front']['visor_clip_polygon_plate_px']),
                                            ('F_34L_eyeonly', 'F_eyeonly', TR, PJ['views']['front']['visor_clip_polygon_plate_px'])):
        tag = {'S_34_eyeonly': 'S34', 'F_34R_eyeonly': 'F34Rm', 'F_34L_eyeonly': 'F34L'}[key]
        poly = np.load(os.path.join(TMP, 'cut34', f'{tag}_poly.npy'))
        out[key] = {'eye_glow_components_12x': eye_components(rgba(TR, key)), 'eye_glow_components_1x': eye_1x(rgba(TR, key)),
                    'reference_components_12x': eye_components(rgba(ref_dir, ref_key)), 'reference_components_1x': eye_1x(rgba(ref_dir, ref_key)),
                    'face_opening_game_px2': round(poly_area(poly) / GP, 1), 'reference_face_opening_game_px2': round(poly_area(poly_old) / GP, 1)}
    # silhouette change of the swap + collar identity (rows below the crossfade band are the current hood's own px)
    for key, ref in (('S_34', 'S_rest'), ('F_34R', 'F_rest'), ('F_34L', 'F_rest')):
        A, B = rgba(TR, key), rgba(TREF, ref)
        out[key + '_vs_rest'] = {'silhouette_iou_a128': round(iou(A[..., 3] >= 128, B[..., 3] >= 128), 4)}
    for tag, view in (('S34', 'right'), ('F34Rm', 'front'), ('F34L', 'front')):
        st = json.load(open(os.path.join(TMP, 'cut34', f'{tag}_stats.json')))
        from thief_lib import load_set
        V, P = load_set(os.path.join(V2, 'thief', 'C-sunlit-form'), view)
        x, y, w, h = P['hood']['bbox']; Wc, Hc = V['canvas']
        old = np.zeros((Hc, Wc, 4)); old[y:y + h, x:x + w] = P['hood']['img'][:h, :w]
        new = load(os.path.join(TMP, 'cut34', f'{tag}_hood_canvas.png')).astype(np.float64)
        yb = int(np.ceil(st['band'][1])) + 1
        # collar rows: premultiplied RGBA identical to the current hood below the band (unless the face-keep mask reached them)
        fk = st.get('facekeep_px', 0)
        pmN = np.concatenate([new[yb:, :, :3] * new[yb:, :, 3:] / 255, new[yb:, :, 3:]], -1)
        pmO = np.concatenate([old[yb:, :, :3] * old[yb:, :, 3:] / 255, old[yb:, :, 3:]], -1)
        d = np.abs(pmN - pmO).max(-1); fig = (new[yb:, :, 3] > 0) | (old[yb:, :, 3] > 0)
        out[f'{tag}_collar_rows_ge_{yb}'] = {'px_premult_diff_gt2': int((d[fig] > 2).sum()), 'px_in_rows': int(fig.sum()), 'facekeep_px': fk}
        # seam across the crossfade band, on the REST COMPOSITE with hood-34 (the cloak continues below the hood): per 12-column tile,
        # the largest row-to-row step of the row-mean L* (orange px) inside the band [ya-2, yb+2] vs the largest step in an equal-height
        # window just above and just below it (same statistic, so a band that is no rougher than the cloth scores <= 1)
        from preview34 import comp_with
        C = comp_with(view, tag).astype(np.float64); C0 = comp_with(view, None).astype(np.float64)   # C0 = current rest = the control
        Ln = rgb2lab(C[..., :3])[..., 0]; w_or = weights(rgb2lab(C[..., :3]))[0]; L0 = rgb2lab(C0[..., :3])[..., 0]; w0 = weights(rgb2lab(C0[..., :3]))[0]
        ya, yb2 = int(st['band'][0]), int(st['band'][1]); hgt = yb2 - ya + 4
        ok = (C[..., 3] > 250) & (w_or > 0.5); ok0 = (C0[..., 3] > 250) & (w0 > 0.5)
        tiles = []
        for x0 in range(0, Wc - 12, 12):
            rows = np.arange(ya - 2 - hgt, yb2 + 2 + hgt)
            prof = np.array([Ln[r, x0:x0 + 12][ok[r, x0:x0 + 12]].mean() if ok[r, x0:x0 + 12].sum() >= 6 else np.nan for r in rows])
            if np.isnan(prof).mean() > 0.2: continue
            dd = np.abs(np.diff(prof)); rr = rows[:-1]
            inb = (rr >= ya - 2) & (rr < yb2 + 2); above = rr < ya - 2; below = rr >= yb2 + 2
            if np.isnan(dd[inb]).all() or np.isnan(dd[above]).all() or np.isnan(dd[below]).all(): continue
            p0 = np.array([L0[r, x0:x0 + 12][ok0[r, x0:x0 + 12]].mean() if ok0[r, x0:x0 + 12].sum() >= 6 else np.nan for r in rows])
            d0 = np.abs(np.diff(p0)); ctrl = np.nanmax(d0[inb]) if not np.isnan(d0[inb]).all() else np.nan
            tiles.append((np.nanmax(dd[inb]), 0.5 * (np.nanmax(dd[above]) + np.nanmax(dd[below])), ctrl))
        t = np.array(tiles).reshape(-1, 3)
        if len(t) == 0: out[f'{tag}_band_seam'] = {'tiles': 0}; continue
        out[f'{tag}_band_seam'] = {'tiles': len(t), 'band_max_row_step_dL_mean': round(float(t[:, 0].mean()), 2),
                                   'cloth_max_row_step_dL_mean': round(float(t[:, 1].mean()), 2), 'tiles_band_step_gt_cloth': int((t[:, 0] > t[:, 1]).sum()),
                                   'control_current_hood_band_step_dL_mean': round(float(np.nanmean(t[:, 2])), 2),
                                   'excess_over_control_dL_mean': round(float(np.nanmean(t[:, 0] - t[:, 2])), 2), 'tiles_excess_over_control_gt_cloth': int(np.nansum((t[:, 0] - t[:, 2]) > t[:, 1])),
                                   'worst_tile_band_cloth_control': [round(float(v), 2) for v in t[np.argmax(t[:, 0] - t[:, 1])]],
                                   'orange_lab_offset': st['orange_lab_offset'], 'L_spread_gain': st['L_spread_gain'], 'registration_lower_body_iou': round(st['lower_body_sil_iou'], 4)}
    return out


def fill_seam(fill_rgb, fill_mask, known_mask, band=2, deep=4, tile=12):
    """seam of a fill vs the plate's own local contrast (plates-v2 G3 recipe): per tile, |mean L*/hue of the 2 px fill band - the 2 px
    known band| against |known band - the band 4 px deeper|"""
    lab = rgb2lab(fill_rgb); L = lab[..., 0]; hue = np.degrees(np.arctan2(lab[..., 2], lab[..., 1]))
    dk = ndi.distance_transform_edt(~fill_mask); df = ndi.distance_transform_edt(fill_mask)
    fb = fill_mask & (df <= band); kb = known_mask & (dk <= band) & (dk > 0); kd = known_mask & (dk > deep) & (dk <= deep + band)
    H, W = L.shape; res = []
    for y0 in range(0, H, tile):
        for x0 in range(0, W, tile):
            s = (slice(y0, y0 + tile), slice(x0, x0 + tile))
            if fb[s].sum() < 4 or kb[s].sum() < 4 or kd[s].sum() < 4: continue
            res.append((abs(L[s][fb[s]].mean() - L[s][kb[s]].mean()), abs(L[s][kb[s]].mean() - L[s][kd[s]].mean()),
                        abs(hue[s][fb[s]].mean() - hue[s][kb[s]].mean()), abs(hue[s][kb[s]].mean() - hue[s][kd[s]].mean())))
    r = np.array(res)
    if len(r) == 0: return {'tiles': 0}
    return {'tiles': len(r), 'seam_dL_mean': round(float(r[:, 0].mean()), 2), 'plate_dL_mean': round(float(r[:, 1].mean()), 2),
            'seam_dhue_mean': round(float(r[:, 2].mean()), 2), 'plate_dhue_mean': round(float(r[:, 3].mean()), 2),
            'pass': bool(r[:, 0].mean() <= r[:, 1].mean() and r[:, 2].mean() <= max(r[:, 3].mean(), 1.0))}


def holes(A, R=None):
    m = A[..., 3] >= 128; filled = ndi.binary_fill_holes(m); h = filled & ~m
    return int(h.sum())


def tip_and_stub_gates():
    out = {}
    rest = rgba(TR, 'S_notip_rest')
    out['S_rest_notip+tip+cloakfix_vs_current'] = rest_cmp(rest, rgba(TREF, 'S_rest'))
    out['S_rest_notip+tip+cloakfix_vs_current_1x'] = rest_cmp(down(rest), down(rgba(TREF, 'S_rest')))
    out['F_rest_patched_vs_current'] = rest_cmp(rgba(TR, 'F_rest'), rgba(TREF, 'F_rest'))
    m0 = rest[..., 3] >= 128
    for k in ('S_tip_m14', 'S_tip_m24', 'S_tip_p2', 'S_tip_p10'):
        A = rgba(TR, k); m = A[..., 3] >= 128
        # interior holes, and silhouette px lost / gained vs rest (the lip moves, so gained/lost are expected; holes are not)
        out[k] = {'interior_hole_px_12x': holes(A), 'lost_px_game2': round(float((m0 & ~m).sum()) / S / S, 2), 'gained_px_game2': round(float((m & ~m0).sum()) / S / S, 2)}
    # shoulder fill seam (plate canvas) and cloak patch seam
    from cut_hoodtip import cut
    hood, tip, notip, st = cut()
    fillm = (notip[..., 3] >= 254.5) & (hood[..., 3] > 0) & (np.abs(notip[..., :3] - hood[..., :3]).max(-1) > 0.5)
    known = (notip[..., 3] >= 254.5) & ~fillm
    out['hood_tip_shoulder_fill_seam'] = fill_seam(notip[..., :3], fillm, known)
    # plate-level rest reassembly (the exact claim): hood-tip over hood-notip vs the current hood, on the plate canvas, from the SHIPPED pngs
    sh_t = load(os.path.join(V3, 'thief', 'side', 'hood-tip.png')); sh_n = load(os.path.join(V3, 'thief', 'side', 'hood-notip.png'))
    A = json.load(open(os.path.join(V3, 'thief', 'attachments.json')))
    bt = A['skins']['side']['S_hood-tip']['hood-tip']['bbox_plate_px']; bn = A['skins']['side']['S_hood']['hood']['bbox_plate_px']
    cvT = np.zeros_like(hood); cvN = np.zeros_like(hood)
    cvT[bt[1]:bt[1] + bt[3], bt[0]:bt[0] + bt[2]] = sh_t; cvN[bn[1]:bn[1] + bn[3], bn[0]:bn[0] + bn[2]] = sh_n
    at, an = cvT[..., 3:] / 255, cvN[..., 3:] / 255; ao = at + an * (1 - at)
    pm = cvT[..., :3] * at + cvN[..., :3] * an * (1 - at); ah = hood[..., 3:] / 255
    out['hood_tip_plate_rest_reassembly'] = {'alpha_iou_a128': round(iou(ao[..., 0] >= 0.5, ah[..., 0] >= 0.5), 6), 'alpha_max_diff_255': round(float(np.abs(ao - ah).max() * 255), 2),
        'premult_rgb_max_diff': round(float(np.abs(pm - hood[..., :3] * ah).max()), 2), 'premult_rgb_mean_diff_on_hood': round(float(np.abs(pm - hood[..., :3] * ah).max(-1)[ah[..., 0] > 0].mean()), 4),
        'note': 'the 12x rig render differs along the hood top edge only because the test swaps the weighted S_hood MESH for a region attachment (resampling), see S_rest_* rows'}
    out['hood_tip_cut'] = st
    from fix_side_cloak import fix
    cloak, stub, fixed, Rm, _ = fix()
    out['cloak_patch_seam'] = fill_seam(fixed[..., :3], Rm, (cloak[..., 3] >= 254.5) & ~Rm)
    # ghost strength: mean |grad L*| on the painted ellipse ring vs its surroundings, before / after
    from fix_side_cloak import GHOST
    yy, xx = np.mgrid[:cloak.shape[0], :cloak.shape[1]]
    rr = np.sqrt(((xx - GHOST[0]) / GHOST[2]) ** 2 + ((yy - GHOST[1]) / GHOST[3]) ** 2)
    ring = (np.abs(rr - 1) < 0.06) & (cloak[..., 3] >= 254.5); base = (rr > 1.25) & (rr < 1.6) & (cloak[..., 3] >= 254.5)
    def gstat(img):
        L = rgb2lab(img[..., :3])[..., 0]; gy, gx = np.gradient(ndi.gaussian_filter(L, 1.0)); gm = np.hypot(gx, gy)
        return round(float(gm[ring].mean()), 3), round(float(gm[base].mean()), 3)
    out['cloak_ghost_grad_ring_vs_base'] = {'before': gstat(cloak), 'after': gstat(fixed)}
    # the stub at +-28: holes, and how many px of the cloak patch become visible
    for k in ('S_stub_m28', 'S_stub_p28'):
        A, B = rgba(TR, k), rgba(TREF, k)
        out[k] = {'interior_hole_px_12x_new': holes(A), 'interior_hole_px_12x_current': holes(B),
                  'silhouette_iou_vs_current': round(iou(A[..., 3] >= 128, B[..., 3] >= 128), 5)}
    for k in ('S_stubalone_m28', 'S_stubalone_p28', 'S_stubalone_0'):
        A = rgba(TR, k); m = A[..., 3] >= 128; lab, n = ndi.label(m)
        out[k] = {'components': int(n), 'holes_px_12x': holes(A)}
    return out


if __name__ == '__main__':
    G['mouths'] = mouth_gates()
    G['heads_34'] = head_gates()
    G['tip_stub'] = tip_and_stub_gates()
    json.dump(G, open(os.path.join(V3, 'gates.json'), 'w'), indent=1, default=lambda o: o.tolist() if hasattr(o, 'tolist') else str(o))
    print(json.dumps(G, indent=0, default=str)[:6000])

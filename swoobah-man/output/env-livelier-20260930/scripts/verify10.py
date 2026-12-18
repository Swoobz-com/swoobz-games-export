"""verify10.py -- producer-side facts for the frozen 10 s pair (no self-issued PASS). Stages (any order):
  match5s   current f0000-f0299 pixel md5 vs validation-5s chunk md5 (full + reduced)
  rm        livelier reduced == current reduced, every frame (md5)
  lossless  lockstep FFV1 decode current/livelier(/reduced): outside-layer identity, hotspot (a)/(b)/(c), lane/dot probes, steam quantity
  decoded   lockstep decode of the delivery MP4s: hotspot/lane same-clock deltas, decoded-vs-lossless error
  flash     general + saturated-red flash (vf_flash method, re-implemented) for desktop and phone crop, current vs livelier
  details   two detail clips (fE cycle; steam + eruption), current vs livelier, 1x + x3, from the lossless streams, same recipe
Writes evidence/verify-*.json and media/video/detail-*.mp4 only."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lv_common as L
import json, time
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

EVD = L.LV / 'evidence'; V = L.LV / 'media' / 'video'; LL = L.LV / 'media' / 'lossless'
W, H = 1568, 846
LIGHT = L.OUT / 'env-light-20260928'
FIXED = (996, 40, 1360, 440)


def jwrite(name, obj):
    (EVD / name).write_text(json.dumps(obj, indent=1, default=float), encoding='utf8')


def frames_json(v):
    return json.loads((EVD / ('%s-frames.json' % v)).read_text(encoding='utf8'))


def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27).astype(np.float32)


def rel_lum(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def luma709(u8):
    f = u8.astype(np.float32)
    return 0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]


def st_match5s():
    cur = frames_json('current')['frames']
    ok_f = ok_r = 0; bad = []
    for c0 in range(0, 300, 60):
        ch = json.loads((L.VAL / 'chunks' / ('desktop-%04d-d2c9444782.json' % c0)).read_text(encoding='utf8'))['pixel_md5']
        for k in range(c0, c0 + 60):
            f_ok = ch['full/f%04d' % k] == cur[k]['full']; r_ok = ch['reduced/f%04d' % k] == cur[k]['reduced']
            ok_f += f_ok; ok_r += r_ok
            if not (f_ok and r_ok):
                bad.append(k)
    res = {'full_identical_of_300': ok_f, 'reduced_identical_of_300': ok_r, 'mismatch_k': bad[:20],
           'method': 'md5 of the lossless uint8 RGB frame bytes (same hash as validation-5s chunks/*.json pixel_md5)'}
    jwrite('verify-match5s.json', res); print(res)


def st_rm():
    c, l = frames_json('current')['frames'], frames_json('livelier')['frames']
    same = sum(a['reduced'] == b['reduced'] for a, b in zip(c, l))
    res = {'reduced_identical_frames_of_600': same, 'n': len(c)}
    jwrite('verify-rm.json', res); print(res)


def masks_all():
    M = dict(np.load(LIGHT / 'build-r3' / 'masks-desktop.npz'))
    hot = np.load(L.OUT / 'env-motion-20260929' / 'build-r3' / 'hot-desktop.npy')
    still = np.asarray(Image.open(LIGHT / 'img-r3' / 'board-desktop-C.png').convert('RGB'))
    return M, hot, still


def st_lossless():
    M, hot, still = masks_all()
    Ls = Lstar(still)
    uc = np.load(L.LV / 'masks' / 'current-own-union-10s.npz'); ul = np.load(L.LV / 'masks' / 'livelier-own-union-10s.npz')
    layer = np.zeros((H, W), bool)
    for k in ('rock', 'erupt', 'plume', 'fungi'):
        layer |= uc[k] | ul[k]
    layer_d = ndimage.binary_dilation(layer, iterations=1)
    rockd = ndimage.binary_dilation(uc['rock'] | ul['rock'], iterations=1)
    walk = ndimage.binary_dilation(M['route'] | M['lane'] | M['pellets'], iterations=2)
    act = np.load(L.WORK / 'build-r2' / 'actor-union-desktop-720.npy')
    d_walk = ndimage.distance_transform_edt(~(M['route'] | M['lane'] | M['pellets'])); d_act = ndimage.distance_transform_edt(~act)
    newonly = {k: ul[k] for k in ('rock', 'erupt', 'plume', 'fungi')}
    clear = {k: {'min_dist_to_lanes_route_dots_px': round(float(d_walk[m].min()), 2) if m.any() else None,
                 'min_dist_to_actor_union_720f_px': round(float(d_act[m].min()), 2) if m.any() else None} for k, m in newonly.items()}
    hy, hx = np.nonzero(hot)
    bx = (1302, 36, 1356, 110)
    gc, gl, gr = (L.decode_lossless(LL / 'current-desktop-10s.ffv1.mkv', W, H), L.decode_lossless(LL / 'livelier-desktop-10s.ffv1.mkv', W, H),
                  L.decode_lossless(LL / 'current-desktop-reduced-10s.ffv1.mkv', W, H))
    rows = []
    fl = frames_json('livelier')['frames']; fc = frames_json('current')['frames']
    import hashlib
    for k, (a, b, r) in enumerate(zip(gc, gl, gr)):
        if k % 60 == 0:
            L.stop_check('verify/lossless/%d' % k)
        assert hashlib.md5(a.tobytes()).hexdigest() == fc[k]['full'] and hashlib.md5(b.tobytes()).hexdigest() == fl[k]['full'], 'lossless != render md5 at %d' % k
        d = np.abs(a.astype(int) - b.astype(int)).max(-1)
        Lc, Ll = Lstar(a[hy, hx]), Lstar(b[hy, hx])
        rk = rockd[hy, hx]
        dL = Ll - Lc
        row = {'k': k, 'px_diff_outside_layers': int((d[~layer_d] > 0).sum()), 'px_diff_on_walk': int((d[walk] > 0).sum()),
               'a_cur_hot_px_over_still+1': int((Lc - Ls[hy, hx] > 1).sum()), 'a_liv_hot_px_over_still+1': int((Ll - Ls[hy, hx] > 1).sum()),
               'a_cur_max_over_still': round(float((Lc - Ls[hy, hx]).max()), 2), 'a_liv_max_over_still': round(float((Ll - Ls[hy, hx]).max()), 2),
               'b_new_hot_px_brighter>0.5_outside_rock': int(((dL > 0.5) & ~rk).sum()), 'b_new_hot_max_dL_outside_rock': round(float(dL[~rk].max()), 2),
               'b_new_hot_px_changed_outside_rock': int(((np.abs(dL) > 0) & ~rk).sum()),
               'c_rock_hot_px_darker>2': int(((dL < -2) & rk).sum()), 'c_rock_hot_px_brighter>1': int(((dL > 1) & rk).sum()),
               'c_rock_hot_max_dL': round(float(dL[rk].max()), 2) if rk.any() else None,
               'steam_box_luma': [round(float(luma709(x[bx[1]:bx[3], bx[0]:bx[2]]).mean()), 2) for x in (a, b, r)]}
        rows.append(row)
    agg = {'frames': len(rows)}
    for key in rows[0]:
        if key in ('k', 'steam_box_luma'):
            continue
        vals = [r[key] for r in rows if r[key] is not None]
        agg[key + '_max'] = max(vals)
    sl = np.array([r['steam_box_luma'] for r in rows])
    agg['steam_box_luma_current_min_mean'] = [round(float(sl[:, 0].min()), 2), round(float(sl[:, 0].mean()), 2)]
    agg['steam_box_luma_livelier_min_mean'] = [round(float(sl[:, 1].min()), 2), round(float(sl[:, 1].mean()), 2)]
    agg['steam_box_luma_reduced_static_bake_min_mean'] = [round(float(sl[:, 2].min()), 2), round(float(sl[:, 2].mean()), 2)]
    agg['steam_frames_livelier_below_static_bake_same_clock'] = int((sl[:, 1] < sl[:, 2]).sum())
    agg['clearance_livelier_layer_union_10s'] = clear
    agg['notes'] = ('layer = union of own masks of both variants (+1 px); walk = lanes|route|dots +2 px; hot = env-motion hot-desktop.npy; '
                    '(a) absolute vs still, both variants; (b) livelier - current at the same clock outside rock areas; (c) inside rock areas '
                    '(physical occlusion/uncover, reported separately); L* from sRGB, D65.')
    jwrite('verify-lossless.json', {'aggregate': agg, 'per_frame': rows}); print(json.dumps(agg, indent=1))


def st_decoded():
    M, hot, still = masks_all()
    walk = ndimage.binary_dilation(M['route'] | M['lane'] | M['pellets'], iterations=2)
    hy, hx = np.nonzero(hot)
    uc = np.load(L.LV / 'masks' / 'current-own-union-10s.npz'); ul = np.load(L.LV / 'masks' / 'livelier-own-union-10s.npz')
    rockd = ndimage.binary_dilation(uc['rock'] | ul['rock'], iterations=1)[hy, hx]
    g = zip(L.decode(V / 'current-desktop-10s.mp4', W, H), L.decode(V / 'livelier-desktop-10s.mp4', W, H),
            L.decode_lossless(LL / 'current-desktop-10s.ffv1.mkv', W, H), L.decode_lossless(LL / 'livelier-desktop-10s.ffv1.mkv', W, H))
    rows = []
    for k, (dc, dl, pc, pl) in enumerate(g):
        if k % 60 == 0:
            L.stop_check('verify/decoded/%d' % k)
        Lc, Ll = Lstar(dc[hy, hx]), Lstar(dl[hy, hx])
        Pc, Pl = Lstar(pc[hy, hx]), Lstar(pl[hy, hx])
        same_png = np.abs(pc[hy, hx].astype(int) - pl[hy, hx]).max(-1) == 0
        dd = Ll - Lc
        rows.append({'k': k, 'dec_new_minus_cur_hot_max_dL_outside_rock': round(float(dd[~rockd].max()), 2),
                     'dec_hot_px_new>cur+1_outside_rock': int(((dd > 1) & ~rockd).sum()),
                     'dec_hot_px_new>cur+1_where_png_identical': int(((dd > 1) & same_png).sum()),
                     'dec_hot_max_dL_where_png_identical': round(float(dd[same_png].max()), 2) if same_png.any() else None,
                     'dec_walk_max_rgb_new_vs_cur': int(np.abs(dl[walk].astype(int) - dc[walk]).max()),
                     'png_walk_max_rgb_new_vs_cur': int(np.abs(pl[walk].astype(int) - pc[walk]).max()),
                     'dec_vs_png_max_rgb_cur': int(np.abs(dc.astype(int) - pc).max()) if k % 10 == 0 else None,
                     'dec_vs_png_max_rgb_liv': int(np.abs(dl.astype(int) - pl).max()) if k % 10 == 0 else None})
    agg = {key + '_max': max(r[key] for r in rows if r[key] is not None) for key in rows[0] if key != 'k'}
    agg['frames'] = len(rows)
    jwrite('verify-decoded.json', {'aggregate': agg, 'per_frame': rows}); print(json.dumps(agg, indent=1))


# ---------------- flash: the validation-5s verotty method (vf_flash.py), re-implemented here unchanged in its thresholds
def trans(series, thr, dark_max=None):
    T, n = series.shape; ext = series[0].astype(np.float32).copy(); d = np.zeros(n, np.int8); out = np.zeros((T, n), bool)
    for t in range(1, T):
        v = series[t].astype(np.float32); up = v - ext >= thr; dn = ext - v >= thr
        if dark_max is not None:
            dk = np.minimum(v, ext) < dark_max; up &= dk; dn &= dk
        flip = (up & (d != 1)) | (dn & (d != -1)); out[t] = flip
        d = np.where(up, 1, np.where(dn, -1, d)).astype(np.int8)
        ext = np.where(flip, v, np.where(d == 1, np.maximum(ext, v), np.where(d == -1, np.minimum(ext, v), ext)))
    return out


def box_max(mask2d, bw, bh):
    ii = np.pad(mask2d.astype(np.int32), ((1, 0), (1, 0))).cumsum(0).cumsum(1); Hh, Ww = mask2d.shape
    bw, bh = min(bw, Ww), min(bh, Hh)
    s = ii[bh:, bw:] - ii[:-bh, bw:] - ii[bh:, :-bw] + ii[:-bh, :-bw]
    return int(s.max())


def flash(path, Ww, Hh, boxes, fps=60):
    n = Ww * Hh
    ymin = np.full(n, 9, np.float32); ymax = np.zeros(n, np.float32); rmin = np.full(n, 1e9, np.float32); rmax = np.zeros(n, np.float32); sat = np.zeros(n, bool); T = 0
    for f in L.decode(path, Ww, Hh):
        f = f.reshape(-1, 3); y = rel_lum(f); ymin = np.minimum(ymin, y); ymax = np.maximum(ymax, y)
        ff = f.astype(np.float32); s = ff.sum(1) + 1e-6; rv = np.maximum(0, (ff[:, 0] - ff[:, 1] - ff[:, 2]) / 255 * 320)
        rmin = np.minimum(rmin, rv); rmax = np.maximum(rmax, rv); sat |= ff[:, 0] / s >= 0.8; T += 1
    gi = np.nonzero((ymax - ymin >= 0.1) & (ymin < 0.8))[0]; ri = np.nonzero(sat & (rmax - rmin >= 20))[0]
    Yg = np.zeros((T, len(gi)), np.float16); Rr = np.zeros((T, len(ri)), np.float16)
    for t, f in enumerate(L.decode(path, Ww, Hh)):
        f = f.reshape(-1, 3); Yg[t] = rel_lum(f[gi]); ff = f[ri].astype(np.float32); Rr[t] = np.maximum(0, (ff[:, 0] - ff[:, 1] - ff[:, 2]) / 255 * 320)
    out = {'frames': T}; masks = {}
    for name, ser, idx, thr, dk in (('general', Yg, gi, 0.1, 0.8), ('red', Rr, ri, 20.0, None)):
        u7 = np.zeros(n, bool); mt = 0; simul = 0
        for c in range(0, len(idx), 60000):
            tr = trans(ser[:, c:c + 60000], thr, dk)
            cs = np.cumsum(np.vstack([np.zeros((1, tr.shape[1]), np.int32), tr.astype(np.int32)]), 0)
            w = cs[fps:] - cs[:-fps]
            if w.size:
                mt = max(mt, int(w.max())); u7[idx[c:c + 60000]] |= (w >= 7).any(0)
        m2 = u7.reshape(Hh, Ww); masks[name] = m2
        o = {'candidates': int(len(idx)), 'max_transitions_per_1s_any_px': mt, 'union_px_ge7_any_window': int(u7.sum())}
        for bname, (bw, bh) in boxes.items():
            o['box_%s_%dx%d_max_union_ge7_px' % (bname, bw, bh)] = box_max(m2, bw, bh); o['box_%s_quarter_allowance_px' % bname] = int(bw * bh / 4)
        out[name] = o
    return out, masks


def st_flash():
    R = {}
    from render10 import CW, CH
    BD = {'wcag_1024x768_default': (341, 256)}
    BC = {'10deg_at_20cm_css': (211, 159), '10deg_at_10cm_css': (106, 79)}
    lay = np.load(L.LV / 'masks' / 'livelier-own-union-10s.npz')
    nu = np.zeros((H, W), bool)
    for k in ('rock', 'erupt', 'plume', 'fungi'):
        nu |= lay[k]
    nu = ndimage.binary_dilation(nu, iterations=2)
    for tag, (Ww, Hh, boxes) in (('desktop', (W, H, BD)), ('phonecrop', (CW, CH, BC))):
        L.stop_check('flash/%s' % tag)
        R[tag + '_current'], mc = flash(V / ('current-%s-10s.mp4' % tag), Ww, Hh, boxes)
        R[tag + '_livelier'], ml = flash(V / ('livelier-%s-10s.mp4' % tag), Ww, Hh, boxes)
        R[tag + '_failing_px_livelier_not_current'] = {k: int((ml[k] & ~mc[k]).sum()) for k in ml}
        R[tag + '_failing_px_current_not_livelier'] = {k: int((mc[k] & ~ml[k]).sum()) for k in mc}
        if tag == 'desktop':
            R['desktop_failing_px_livelier_not_current_inside_new_layer_union+2'] = {k: int((ml[k] & ~mc[k] & nu).sum()) for k in ml}
        jwrite('verify-flash.json', R)
    R['assumptions'] = ('validation-5s verotty vf_flash.py thresholds re-implemented unchanged: >=10% rel.-lum reversals with darker <0.80, or >=20 red units '
                        '((R-G-B)*320 with R/(R+G+B)>=0.8); fail = >=7 reversals in a 60-frame window; area = worst box of the union over ALL windows (upper bound). '
                        'Desktop box = WCAG 341x256 at 1024x768 default viewing. Phone crop = CSS px (desktop x 1.0719), 10-degree field at 20 cm and 10 cm on an '
                        'assumed ~460 ppi (dpr 3) panel. Not a device measurement; no medical-safety claim.')
    jwrite('verify-flash.json', R); print(json.dumps(R, indent=1))


def st_details():
    from render10 import FFV1  # noqa: F401  (same module constants)
    I3enc = None
    enc = json.loads((L.LV / 'evidence' / 'encode-recipe.json').read_text(encoding='utf8'))['ENC']
    specs = {'detail-fE-cycle-current-vs-livelier-1x-x3': [(20, 524, 154, 678)],
             'detail-steam-eruption-current-vs-livelier-x2': [(1280, 6, 1368, 124), (1096, 330, 1192, 446)]}
    for name, rois in specs.items():
        L.stop_check('details/%s' % name)
        out = V / (name + '.mp4')
        if out.exists():
            continue
        tiles = []
        if name.startswith('detail-fE'):
            (x0, y0, x1, y1), = rois
            w, h = x1 - x0, y1 - y0
            lay = [('current 1x', 0, 1), ('livelier 1x', 1, 1), ('current x3', 0, 3), ('livelier x3', 1, 3)]
            Wd = sum(w * s + 6 for _, _, s in lay); Hd = h * 3 + 16
        else:
            lay = [('current', 0), ('livelier', 1)]
            Wd = sum((r[2] - r[0]) * 2 + 6 for r in rois) * 1; Hd = 2 * (max(r[3] - r[1] for r in rois) * 2 + 16)
        Wd += Wd % 2; Hd += Hd % 2
        ff = L.FF(Wd, Hd, enc, out)
        try:
            for k, (a, b) in enumerate(zip(L.decode_lossless(LL / 'current-desktop-10s.ffv1.mkv', W, H), L.decode_lossless(LL / 'livelier-desktop-10s.ffv1.mkv', W, H))):
                if k % 60 == 0:
                    L.stop_check('details/%s/%d' % (name, k))
                S = Image.new('RGB', (Wd, Hd), (6, 6, 8)); d = ImageDraw.Draw(S)
                src = (a, b)
                if name.startswith('detail-fE'):
                    x = 0
                    for lab, v, s in lay:
                        t = Image.fromarray(src[v][y0:y1, x0:x1])
                        S.paste(t.resize((w * s, h * s), Image.NEAREST), (x, 16)); d.text((x + 2, 2), lab, fill=(225, 225, 225)); x += w * s + 6
                    d.text((Wd - 60, 2), '%5.2f s' % (k / 60), fill=(225, 225, 225))
                else:
                    rh = max(r[3] - r[1] for r in rois) * 2 + 16
                    for row, (lab, v) in enumerate(lay):
                        x = 0
                        for (x0, y0, x1, y1) in rois:
                            t = Image.fromarray(src[v][y0:y1, x0:x1])
                            S.paste(t.resize(((x1 - x0) * 2, (y1 - y0) * 2), Image.NEAREST), (x, row * rh + 16)); x += (x1 - x0) * 2 + 6
                        d.text((2, row * rh + 2), '%s  x2 nearest  P1 steam | E1 eruption + R-a   %5.2f s' % (lab, k / 60), fill=(225, 225, 225))
                ff.write(np.asarray(S))
            ff.close()
        finally:
            ff.kill()
        L.log('- %s details: %s (%d x %d, 600 f, ordinary speed, from the lossless streams)' % (time.strftime('%H:%M'), out.name, Wd, Hd))


if __name__ == '__main__':
    try:
        for s in sys.argv[1:]:
            L.stop_check('verify/' + s)
            {'match5s': st_match5s, 'rm': st_rm, 'lossless': st_lossless, 'decoded': st_decoded, 'flash': st_flash, 'details': st_details}[s]()
    except L.Stop as e:
        print('STOPPED', e); sys.exit(3)

# verotty pass 3: fE roots/outside-hole, R-a excl. sparks, steam area/colour, crop flash lossless vs decoded, contact sheets. Writes ONLY reviews/technical/.
import os, sys
sys.dont_write_bytecode = True
assert os.environ.get('PYTHONDONTWRITEBYTECODE') == '1'
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
import cv2
LV = Path(__file__).resolve().parents[2]; OUT = LV.parent; RT = LV / 'reviews' / 'technical'; TMP = RT / '_tmp'
def rel_lum(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
def luma(u8):
    f = u8.astype(np.float32); return 0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]
C = {s: dict(np.load(TMP / ('crops-' + s + '.npz'))) for s in ('lc', 'll', 'lr', 'dc', 'dl')}
CROPS = {'erupt': (1100, 330, 1180, 462), 'rc': (258, 626, 360, 716), 'fe': (18, 522, 156, 680), 'steam': (1280, 2, 1370, 156)}
still = np.asarray(Image.open(OUT / 'env-light-20260928' / 'img-r3' / 'board-desktop-C.png').convert('RGB'))
uc = np.load(LV / 'masks' / 'current-own-union-10s.npz'); ul = np.load(LV / 'masks' / 'livelier-own-union-10s.npz')
R = {}
f = np.load(LV / 'masks' / 'fE-livelier.npz'); fx0, fy0, fx1, fy1 = [int(v) for v in f['roi']]
sl = (slice(fy0 - 522, fy1 - 522), slice(fx0 - 18, fx1 - 18))
ll = C['ll']['fe'][:, sl[0], sl[1]].astype(np.int16); lc = C['lc']['fe'][:, sl[0], sl[1]].astype(np.int16)
st = still[fy0:fy1, fx0:fx1].astype(np.int16)
anc = f['anchors']; hole = f['hole']
tv_l = (ll.max(0) - ll.min(0)).max(-1); tv_c = (lc.max(0) - lc.min(0)).max(-1)
d = np.abs(ll - lc).max(-1)
R['fE'] = {'anchor_px': int(anc.sum()), 'anchor_temporal_range_max_liv': int(tv_l[anc].max()), 'anchor_temporal_range_max_cur': int(tv_c[anc].max()),
           'anchor_liv_vs_cur_max': int(d[:, anc].max()), 'anchor_liv_vs_still_max': int(np.abs(ll[:, anc] - st[anc]).max()),
           'changed_outside_hole_any_frame': int(((d > 0) & ~hole[None]).any(0).sum())}
near = ndimage.binary_dilation(anc, iterations=4) & hole
R['fE']['near_anchor4_temporal_range_p95_liv_cur'] = [float(np.percentile(tv_l[near], 95)), float(np.percentile(tv_c[near], 95))]
comp = np.zeros_like(anc); comp[646 - fy0:668 - fy0, 26 - fx0:69 - fx0] = True
dm = (d > 0).any(0)
R['fE']['lowcomp_changed_px'] = int((dm & comp).sum()); R['fE']['lowcomp_on_anchor'] = int((dm & comp & anc).sum())
R['fE']['lowcomp_stem_ids'] = sorted(set(int(x) for x in f['stem_id'][dm & comp]))
R['fE']['lowcomp_max_s'] = float(f['s'][dm & comp].max()) if (dm & comp).any() else None
piece_res = {}
for q in (1, 2, 3):
    pm = f['pieces'][q]; ys, xs = np.nonzero(pm); by0, by1, bx0, bx1 = ys.min() - 8, ys.max() + 9, xs.min() - 8, xs.max() + 9
    tmpl = cv2.cvtColor(np.ascontiguousarray(ll[0, by0:by1, bx0:bx1].astype(np.uint8)), cv2.COLOR_RGB2GRAY).astype(np.float32)
    mask = pm[by0:by1, bx0:bx1].astype(np.uint8)
    inner = ndimage.binary_erosion(mask, iterations=2)
    out = []
    for k in range(0, 600, 10):
        img = cv2.cvtColor(np.ascontiguousarray(ll[k, by0:by1, bx0:bx1].astype(np.uint8)), cv2.COLOR_RGB2GRAY).astype(np.float32)
        r = {}
        for mode, name in ((cv2.MOTION_EUCLIDEAN, 'E'), (cv2.MOTION_AFFINE, 'A')):
            w = np.eye(2, 3, dtype=np.float32)
            try:
                _, w = cv2.findTransformECC(tmpl, img, w, mode, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-5), mask, 3)
                wi = cv2.warpAffine(img, w, (img.shape[1], img.shape[0]), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP)
                r[name] = float(np.abs(wi - tmpl)[inner].mean()); r[name + 'shift'] = float(np.hypot(w[0, 2], w[1, 2]))
            except cv2.error:
                r[name] = None
        out.append(r)
    ok = [o for o in out if o.get('E') is not None and o.get('A') is not None]
    hh, ww = tmpl.shape; yy, xx = np.mgrid[0:hh, 0:ww].astype(np.float32)
    bent = cv2.remap(tmpl, xx - 3.0 * ((yy / hh) ** 2), yy, cv2.INTER_LINEAR)
    w = np.eye(2, 3, dtype=np.float32)
    try:
        _, w = cv2.findTransformECC(tmpl, bent, w, cv2.MOTION_EUCLIDEAN, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-5), mask, 3)
        wi = cv2.warpAffine(bent, w, (ww, hh), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP); ctrl = float(np.abs(wi - tmpl)[inner].mean())
    except cv2.error:
        ctrl = None
    piece_res[q] = {'px': int(pm.sum()), 'n_fit': len(ok), 'max_shift_px': max(o['Eshift'] for o in ok) if ok else None,
                    'E_resid_mean_max': max(o['E'] for o in ok) if ok else None, 'A_resid_mean_max': max(o['A'] for o in ok) if ok else None,
                    'bend3px_control_E_resid': ctrl}
R['fE']['piece_rigidity_ecc_vs_frame0'] = piece_res
mk = np.load(LV / 'masks' / 'rock-R-a-livelier.npz'); rx0, ry0, rx1, ry1 = [int(v) for v in mk['roi']]
er = (uc['erupt'] | ul['erupt'])[ry0:ry1, rx0:rx1]
a = C['ll']['erupt'][:, ry0 - 330:ry1 - 330, rx0 - 1100:rx1 - 1100].astype(np.int16); b = C['lc']['erupt'][:, ry0 - 330:ry1 - 330, rx0 - 1100:rx1 - 1100].astype(np.int16)
dd = np.abs(a - b).max(-1)
R['R-a_changed_outside_hole_excl_erupt_union_px_union'] = int((((dd > 0) & ~mk['hole'][None] & ~er[None]).any(0)).sum())
P = np.load(LV / 'masks' / 'P1-livelier.npz'); px0, py0, px1, py1 = [int(v) for v in P['roi']]
plate = luma(np.asarray(Image.open(LV / 'masks' / 'P1-livelier-wall-plate.png').convert('RGB')))
def sroi(arr):
    return arr[..., py0 - 2:py1 - 2, px0 - 1280:px1 - 1280, :]
def area(u8, thr):
    ex = luma(u8) - plate; return (ex > thr).sum(axis=(-1, -2)), np.where(ex > 0, ex, 0).sum(axis=(-1, -2))
steam = {}
for nm, arr in (('current', sroi(C['lc']['steam'])), ('livelier', sroi(C['ll']['steam'])), ('reduced_bake', sroi(C['lr']['steam']))):
    for thr in (4, 10):
        a_, s_ = area(arr, thr)
        steam[nm + '_thr' + str(thr)] = {'area_min': int(a_.min()), 'area_mean': float(a_.mean()), 'area_max': int(a_.max()), 'excess_sum_mean': float(s_.mean())}
sc = still[py0:py1, px0:px1]
for thr in (4, 10):
    a_, s_ = area(sc, thr); steam['still_C_original_thr' + str(thr)] = {'area': int(a_), 'excess_sum': float(s_)}
def chroma(u8):
    m = (luma(u8) - plate) > 10; px = u8[m].astype(np.float32); s = px.sum(1, keepdims=True) + 1e-6
    return [round(float(v), 4) for v in (px / s).mean(0)]
steam['chroma_rgbnorm_still_C'] = chroma(sc)
steam['chroma_rgbnorm_liv_f0_f300'] = [chroma(sroi(C['ll']['steam'])[0]), chroma(sroi(C['ll']['steam'])[300])]
steam['chroma_rgbnorm_reduced_f0'] = chroma(sroi(C['lr']['steam'])[0])
steam['chroma_rgbnorm_cur_f300'] = chroma(sroi(C['lc']['steam'])[300])
R['steam'] = steam
def trans(series, thr, dark_max=None):
    T, n = series.shape; ext = series[0].astype(np.float32).copy(); dd_ = np.zeros(n, np.int8); out = np.zeros((T, n), bool)
    for t in range(1, T):
        v = series[t].astype(np.float32); up = v - ext >= thr; dn = ext - v >= thr
        if dark_max is not None:
            dk = np.minimum(v, ext) < dark_max; up &= dk; dn &= dk
        flip = (up & (dd_ != 1)) | (dn & (dd_ != -1)); out[t] = flip
        dd_ = np.where(up, 1, np.where(dn, -1, dd_)).astype(np.int8)
        ext = np.where(flip, v, np.where(dd_ == 1, np.maximum(ext, v), np.where(dd_ == -1, np.minimum(ext, v), ext)))
    return out
def fail(frames):
    T = frames.shape[0]; fl = frames.reshape(T, -1, 3)
    Y = rel_lum(fl); ff = fl.astype(np.float32); s = ff.sum(-1) + 1e-6
    rv = np.maximum(0, (ff[..., 0] - ff[..., 1] - ff[..., 2]) / 255 * 320); sat = (ff[..., 0] / s >= 0.8).any(0)
    res = {}
    for name, ser, thr, dk, cand in (('general', Y, 0.1, 0.8, (Y.max(0) - Y.min(0) >= 0.1) & (Y.min(0) < 0.8)), ('red', rv, 20.0, None, sat & (rv.max(0) - rv.min(0) >= 20))):
        idx = np.nonzero(cand)[0]; u = np.zeros(ser.shape[1], bool)
        if len(idx):
            tr = trans(ser[:, idx], thr, dk); cs = np.cumsum(np.vstack([np.zeros((1, len(idx)), np.int32), tr.astype(np.int32)]), 0)
            u[idx] = ((cs[60:] - cs[:-60]) >= 7).any(0)
        res[name] = u.reshape(frames.shape[1:3])
    return res
FL = {}
for c in CROPS:
    F = {s: fail(C[s][c]) for s in ('lc', 'll', 'dc', 'dl')}
    FL[c] = {}
    for name in ('general', 'red'):
        FL[c][name] = {'lossless_new_only': int((F['ll'][name] & ~F['lc'][name]).sum()), 'lossless_cur_only': int((F['lc'][name] & ~F['ll'][name]).sum()),
                       'decoded_new_only': int((F['dl'][name] & ~F['dc'][name]).sum()), 'decoded_cur_only': int((F['dc'][name] & ~F['dl'][name]).sum()),
                       'lossless_liv_total': int(F['ll'][name].sum()), 'lossless_cur_total': int(F['lc'][name].sum())}
R['flash_crops'] = FL
json.dump(R, open(RT / 'vt_pass3.json', 'w'), indent=0, default=float)
print(json.dumps(R, default=float))
def sheet(c, box, ks, name, sc_=5):
    x0, y0, x1, y1 = box; cx, cy = CROPS[c][:2]
    rows = []
    for s in ('lc', 'll'):
        rows.append(np.concatenate([np.pad(C[s][c][k, y0 - cy:y1 - cy, x0 - cx:x1 - cx], ((1, 1), (1, 1), (0, 0)), constant_values=255) for k in ks], 1))
    im = Image.fromarray(np.concatenate(rows, 0)); im = im.resize((im.width * sc_, im.height * sc_), Image.NEAREST); im.save(RT / name)
sheet('rc', (262, 630, 356, 712), [0, 135, 165, 540, 596], 'sheet-Rc-cur-top-liv-bottom-f0-135-165-540-596-x4.png', 4)
sheet('erupt', (1110, 340, 1175, 455), [160, 176, 186, 200, 216, 240], 'sheet-E1-Ra-cur-top-liv-bottom-f160-176-186-200-216-240-x4.png', 4)
sheet('fe', (26, 530, 148, 672), [0, 96, 192, 288, 384], 'sheet-fE-cur-top-liv-bottom-f0-96-192-288-384-x3.png', 3)
sheet('steam', (1284, 4, 1368, 152), [0, 120, 300, 450, 599], 'sheet-P1-cur-top-liv-bottom-f0-120-300-450-599-x3.png', 3)

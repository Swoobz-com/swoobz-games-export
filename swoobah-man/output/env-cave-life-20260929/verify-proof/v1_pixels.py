# verotty independent check: emitted PNG frames (new) vs approved r3 PNG frames. No maker modules imported.
import os, sys, json, math
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from scipy import ndimage
W = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.dirname(W); OUT = os.path.dirname(WORK)
MOT = os.path.join(OUT, 'env-motion-20260929'); LIGHT = os.path.join(OUT, 'env-light-20260928')
FPS, N = 60, 300
def rd(p): return np.asarray(Image.open(p).convert('RGB'))
def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
M = dict(np.load(os.path.join(LIGHT, 'build-r3', 'masks-desktop.npz')))
hot = np.load(os.path.join(MOT, 'build-r3', 'hot-desktop.npy'))
still = rd(os.path.join(LIGHT, 'img-r3', 'board-desktop-C.png')); Ls = Lstar(still)
occ, own = [], []
for c0 in range(0, N, 60):
    z = np.load(os.path.join(WORK, 'build', 'chunks', 'desktop-%04d.npz' % c0)); shp = tuple(z['shape'])
    occ += [np.unpackbits(o)[:shp[0] * shp[1]].reshape(shp).astype(bool) for o in z['occ']]
    own += [np.unpackbits(o)[:shp[0] * shp[1]].reshape(shp).astype(bool) for o in z['own']]
ROI = {'R-a': (1127, 410, 1166, 449), 'R-b': (983, 279, 1021, 312), 'R-c': (275, 644, 343, 700), 'E1': (1108, 317, 1145, 372),
       'P1fB': (1286, 36, 1356, 150), 'fA': (396, 44, 474, 90), 'fE': (26, 530, 148, 672)}
lab = np.zeros(Ls.shape, np.int8) - 1
for i, (k, (x0, y0, x1, y1)) in enumerate(ROI.items()): lab[y0:y1, x0:x1] = i
names = list(ROI)
walk = M['route'] | M['lane'] | M['pellets']; d_walk = ndimage.distance_transform_edt(~walk)
R = {'hotspot_px_total': int(hot.sum())}
hot_new_max = {n: 0.0 for n in names}; hot_new_cnt = {n: 0 for n in names}; hot_new_union = np.zeros(hot.shape, bool)
hot_over_still = {n: 0.0 for n in names}; hot_over_still['outside_roi'] = 0.0
hot_cap_fail_px = {n: 0 for n in names}; hot_cap_fail_px['outside_roi'] = 0
diff_outside = 0; own_miss = 0
ex0, ey0, ex1, ey1 = ROI['E1']
E_dL = []; E_minwalk = 1e9; E_minact = 1e9; E_sup_union = np.zeros(hot.shape, bool)
lip = {}
for k in range(N):
    new = rd(os.path.join(WORK, 'frames-proof', 'desktop-full', 'f%04d.png' % k)); old = rd(os.path.join(MOT, 'frames-r3', 'desktop-full', 'f%04d.png' % k))
    D = np.abs(new.astype(np.int16) - old).max(-1)
    Dm = D >= 2
    diff_outside = max(diff_outside, int((Dm & (lab < 0)).sum()))
    own_miss = max(own_miss, int((Dm & ~own[k]).sum()))
    Ln = Lstar(new); Lo = Lstar(old)
    dnew = Ln - Lo
    h = hot & ~occ[k]
    for i, n in enumerate(names):
        sel = h & (lab == i)
        if sel.any():
            hot_new_max[n] = max(hot_new_max[n], float(dnew[sel].max()))
            c = sel & (dnew > 0.5); hot_new_cnt[n] = max(hot_new_cnt[n], int(c.sum())); hot_new_union |= c
            hot_over_still[n] = max(hot_over_still[n], float((Ln - Ls)[sel].max()))
            hot_cap_fail_px[n] = max(hot_cap_fail_px[n], int(((Ln - Ls)[sel] > 1.0).sum()))
    sel = h & (lab < 0)
    hot_over_still['outside_roi'] = max(hot_over_still['outside_roi'], float((Ln - Ls)[sel].max()))
    hot_cap_fail_px['outside_roi'] = max(hot_cap_fail_px['outside_roi'], int(((Ln - Ls)[sel] > 1.0).sum()))
    sup = np.zeros(hot.shape, bool); sup[ey0:ey1, ex0:ex1] = D[ey0:ey1, ex0:ex1] >= 1
    sup &= ~occ[k]
    if sup.any():
        E_sup_union |= sup
        E_minwalk = min(E_minwalk, float(d_walk[sup].min()))
        if occ[k].any():
            E_minact = min(E_minact, float(ndimage.distance_transform_edt(~occ[k])[sup].min()))
    E_dL.append(dnew[ey0:ey1, ex0:ex1].astype(np.float32))
    for n in ('R-a', 'R-b', 'R-c'):
        x0, y0, x1, y1 = ROI[n]
        b = dnew[y0:y1, x0:x1]; lip.setdefault(n, [0.0, 0])
        lip[n][0] = max(lip[n][0], float(b.max())); lip[n][1] = max(lip[n][1], int((b > 1.0).sum()))
R['A_new_minus_r3_diff_px_outside_all_layer_ROIs_max_per_frame'] = diff_outside
R['A_new_minus_r3_diff_px_not_in_maker_own_mask_max_per_frame'] = own_miss
R['B_hotspot_new_layer_contribution_dL_max_by_roi'] = {k: round(v, 2) for k, v in hot_new_max.items()}
R['B_hotspot_px_raised_gt0.5_by_roi_max_per_frame'] = hot_new_cnt
R['B_hotspot_px_raised_union_all_frames'] = int(hot_new_union.sum())
R['B_hotspot_L_over_still_max_by_roi_emitted'] = {k: round(v, 2) for k, v in hot_over_still.items()}
R['B_hotspot_px_over_still_plus1_by_roi_max_per_frame'] = hot_cap_fail_px
R['B_rock_roi_max_brightening_dL_vs_r3_and_px_gt1'] = {k: [round(v[0], 2), v[1]] for k, v in lip.items()}
R['C_E1_support_min_dist_to_walk_px'] = round(E_minwalk, 2); R['C_E1_support_min_dist_to_actor_occ_px'] = round(E_minact, 2)
R['C_E1_support_union_px'] = int(E_sup_union.sum())
ys, xs = np.nonzero(E_sup_union)
R['C_E1_support_union_bbox'] = [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]
R['C_E1_support_touches_window_edge'] = bool(E_sup_union[ey0, ex0:ex1].any() or E_sup_union[ey1 - 1, ex0:ex1].any() or E_sup_union[ey0:ey1, ex0].any() or E_sup_union[ey0:ey1, ex1 - 1].any())
np.save(os.path.join(W, 'E1_dL.npy'), np.stack(E_dL))
np.save(os.path.join(W, 'hot_raised_union.npy'), hot_new_union)
a = rd(os.path.join(WORK, 'frames-proof', 'desktop-reduced', 'f0060.png')); b = rd(os.path.join(WORK, 'frames-proof', 'desktop-reduced', 'f0240.png'))
d = np.abs(a.astype(int) - b).max(-1) > 0
pel = ndimage.binary_dilation(M['pellets'], iterations=2)
oc = occ[60] | occ[240]
R['D_RM_diff_px_60_vs_240'] = {'total': int(d.sum()), 'in_cast_occ': int((d & oc).sum()), 'in_pellets_dil2_not_occ': int((d & pel & ~oc).sum()),
                               'other': int((d & ~oc & ~pel).sum())}
rmx = 0
for k in range(N):
    rn = rd(os.path.join(WORK, 'frames-proof', 'desktop-reduced', 'f%04d.png' % k)); ro = rd(os.path.join(MOT, 'frames-r3', 'desktop-reduced', 'f%04d.png' % k))
    rmx = max(rmx, int(np.abs(rn.astype(int) - ro).max()))
R['D_RM_new_vs_r3_reduced_max_abs_all_300'] = rmx
json.dump(R, open(os.path.join(W, 'v1_pixels.json'), 'w'), indent=1)
print(json.dumps(R, indent=1))

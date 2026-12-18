# verotty: general + saturated-red flash on DECODED MP4s (WCAG 2.x thresholds), new vs same-clock r3 where one exists
import os, sys, json
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from vcommon import *
FPS = 60
def trans(series, thr, dark_max=None):
    T, n = series.shape; ext = series[0].astype(np.float32).copy(); d = np.zeros(n, np.int8); out = np.zeros((T, n), bool)
    for t in range(1, T):
        v = series[t].astype(np.float32); up = v - ext >= thr; dn = ext - v >= thr
        if dark_max is not None:
            dk = np.minimum(v, ext) < dark_max; up &= dk; dn &= dk
        flip = (up & (d != 1)) | (dn & (d != -1)); out[t] = flip          # every qualifying reversal counts, INCLUDING the first
        d = np.where(up, 1, np.where(dn, -1, d)).astype(np.int8)
        ext = np.where(flip, v, np.where(d == 1, np.maximum(ext, v), np.where(d == -1, np.minimum(ext, v), ext)))
    return out
def failmask(series, thr, dark_max, H, W, idx):
    res = {}
    fails7 = np.zeros((series.shape[0] - FPS + 1, H * W), bool) if False else None
    maxtr = 0; f7 = np.zeros(H * W, np.int32); f8 = np.zeros(H * W, np.int32); simul7 = 0; simul8 = 0; perwin7 = None
    CH = 60000; wins7 = []
    for c in range(0, len(idx), CH):
        tr = trans(series[:, c:c + CH], thr, dark_max); cs = np.cumsum(np.vstack([np.zeros((1, tr.shape[1]), np.int32), tr.astype(np.int32)]), 0)
        w = cs[FPS:] - cs[:-FPS]; maxtr = max(maxtr, int(w.max()) if w.size else 0)
        wins7.append(w >= 7)
        f8[idx[c:c + CH]] = (w >= 8).any(0)
    W7 = np.concatenate(wins7, 1) if wins7 else np.zeros((1, 0), bool)
    return maxtr, W7, f8
def box_max(mask2d, bw, bh):
    ii = np.pad(mask2d.astype(np.int32), ((1, 0), (1, 0))).cumsum(0).cumsum(1); H, W = mask2d.shape
    bw, bh = min(bw, W), min(bh, H)
    s = ii[bh:, bw:] - ii[:-bh, bw:] - ii[bh:, :-bw] + ii[:-bh, :-bw]
    return int(s.max())
def analyze(path, W, H, boxes):
    stop(); n = W * H
    ymin = np.full(n, 9, np.float32); ymax = np.zeros(n, np.float32); rmin = np.full(n, 1e9, np.float32); rmax = np.zeros(n, np.float32); sat = np.zeros(n, bool); T = 0
    for f in dec(path, W, H):
        f = f.reshape(-1, 3); y = rel_lum(f); ymin = np.minimum(ymin, y); ymax = np.maximum(ymax, y)
        ff = f.astype(np.float32); s = ff.sum(1) + 1e-6; rv = np.maximum(0, (ff[:, 0] - ff[:, 1] - ff[:, 2]) / 255 * 320)
        rmin = np.minimum(rmin, rv); rmax = np.maximum(rmax, rv); sat |= ff[:, 0] / s >= 0.8; T += 1
    gi = np.nonzero((ymax - ymin >= 0.1) & (ymin < 0.8))[0]; ri = np.nonzero(sat & (rmax - rmin >= 20))[0]
    stop(); Yg = np.zeros((T, len(gi)), np.float16); Rr = np.zeros((T, len(ri)), np.float16)
    for t, f in enumerate(dec(path, W, H)):
        f = f.reshape(-1, 3); Yg[t] = rel_lum(f[gi]); ff = f[ri].astype(np.float32); Rr[t] = np.maximum(0, (ff[:, 0] - ff[:, 1] - ff[:, 2]) / 255 * 320)
    out = {'frames': T, 'px': n}; masks = {}
    for name, ser, idx, thr, dk in (('general', Yg, gi, 0.1, 0.8), ('red', Rr, ri, 20.0, None)):
        mt, W7, f8 = failmask(ser, thr, dk, H, W, idx)
        u7 = np.zeros(n, bool)
        if W7.size: u7[idx] = W7.any(0)
        m2 = u7.reshape(H, W); masks[name] = m2
        o = {'candidates': int(len(idx)), 'max_transitions_per_1s_any_px': mt, 'max_simultaneous_px_ge7_in_one_window': int(W7.sum(1).max()) if W7.size else 0,
             'union_px_ge7_any_window': int(u7.sum()), 'union_px_ge8_any_window': int(f8.sum())}
        for bname, (bw, bh) in boxes.items():
            o['box_%s_%dx%d_max_union_ge7_px' % (bname, bw, bh)] = box_max(m2, bw, bh); o['box_%s_quarter_allowance_px' % bname] = int(bw * bh / 4)
        out[name] = o
    return out, masks
R = {}
BD = {'wcag_1024x768_default': (341, 256)}
BP = {'10deg_at_20cm_460ppi': (634, 476), '10deg_at_10cm_460ppi': (317, 238)}
BC = {'10deg_at_20cm_css': (211, 159), '10deg_at_10cm_css': (106, 79)}
R['desktop_new'], mn_ = analyze(os.path.join(VAL, 'video', 'desktop-full.mp4'), 1568, 846, BD)
R['desktop_r3_same_clock'], mr_ = analyze(os.path.join(MOT, 'video-r3', 'desktop-full.mp4'), 1568, 846, BD)
R['desktop_failing_px_new_not_in_r3'] = {k: int((mn_[k] & ~mr_[k]).sum()) for k in mn_}
nu = np.load(os.path.join(V, 'newlayer_union_desktop.npy')) if os.path.exists(os.path.join(V, 'newlayer_union_desktop.npy')) else None
if nu is not None: R['desktop_failing_px_inside_newlayer_union'] = {k: int((mn_[k] & nu).sum()) for k in mn_}
json.dump(R, open(os.path.join(V, 'vf_flash.json'), 'w'), indent=1)
R['phone_new'], pn_ = analyze(os.path.join(VAL, 'video', 'phone-full.mp4'), 1170, 2532, BP)
R['phone_r3_same_clock'], pr_ = analyze(os.path.join(MOT, 'video-r3', 'phone-full.mp4'), 1170, 2532, BP)
R['phone_failing_px_new_not_in_r3'] = {k: int((pn_[k] & ~pr_[k]).sum()) for k in pn_}
json.dump(R, open(os.path.join(V, 'vf_flash.json'), 'w'), indent=1)
R['fixed_crop_new'], _ = analyze(os.path.join(VAL, 'video', 'fixed-crop-full.mp4'), 390, 428, BC)
R['fixed_crop_reduced_control'], _ = analyze(os.path.join(VAL, 'video', 'fixed-crop-reduced.mp4'), 390, 428, BC)
R['assumptions'] = ('transitions = reversals of >=10% rel. luminance (darker <0.80) or >=20 red units ((R-G-B)*320, R/(R+G+B)>=0.8), first reversal counted; '
                    'fail = >=7 reversals in a 60-frame window (>=3.5 flashes; conservative vs >3 flashes = >=8); area = count in the worst box of the union over ALL windows '
                    '(upper bound for any single window). Desktop box = WCAG 341x256 at 1024x768 default. Phone device px: 1170 px across ~6.46 cm (~460 ppi, an assumed iPhone-class '
                    'panel), 10-degree field at 20 cm and at a deliberately short 10 cm. Fixed crop: same in CSS px (device/3). No medical-safety claim.')
json.dump(R, open(os.path.join(V, 'vf_flash.json'), 'w'), indent=1)
print(json.dumps(R, indent=0))

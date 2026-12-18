"""cave_addenda.py -- follow-up measurements the first check pass left ambiguous (imported by build-cave-life.py stage `addenda`)."""
import sys, json, math
import numpy as np
from PIL import Image
from scipy import ndimage
import cv2
C = sys.modules['cave']
import importlib.util
spec = importlib.util.spec_from_file_location('cave_checks', C.WORK / 'cave_checks.py'); K = importlib.util.module_from_spec(spec); spec.loader.exec_module(K)


def main():
    B2, M1 = C.B2, C.M1
    B2.globals2()
    R = json.loads((C.BUILD / 'proof-checks.json').read_text(encoding='utf8'))
    A = {}
    M = C.masks('desktop')
    own, occ, eb, ew = K.chunks('desktop')
    pel = ndimage.binary_dilation(M['pellets'], iterations=2)
    a, b = K.fr('desktop', 60, 'reduced'), K.fr('desktop', 240, 'reduced')
    d = np.abs(a.astype(int) - b).max(-1) > 0
    A['reduced_motion_px_differing_outside_cast_AND_pellets'] = int((d & ~(occ[60] | occ[240]) & ~pel).sum())
    # hotspot pixels touched by the eruption (emitted, lossless PNG)
    amb = B2.Ambient2('desktop'); hot = np.zeros(M['pool'].shape, bool); hot[amb.ys[amb.hot], amb.xs[amb.hot]] = True
    x0, y0, x1, y1 = ew
    hw = hot[y0:y1, x0:x1]; mx = 0.0; npx = 0
    for k in range(C.NPROOF):
        Lk = K.Lwin(K.fr('desktop', k), ew); L0 = C.lab_of(eb[k].astype(np.float64) / 255)[..., 0]
        dd = np.abs(Lk - L0)[hw]
        if dd.size:
            mx = max(mx, float(dd.max())); npx = max(npx, int((dd > 0.5).sum()))
    A['eruption_on_hotspot_px'] = {'hotspot_px_in_window': int(hw.sum()), 'max_abs_dL_emitted': round(mx, 3), 'max_px_with_dL_gt_0.5': npx}
    # lanes: decoded full vs decoded reduced (same cast, same codec) -- new vs the r3 baseline pair on the same frames
    lane = M['lane'] & ~pel
    def lane_pair(pf, pr):
        mxl, p999 = 0.0, 0.0
        for k, (f, r) in enumerate(zip(K.decode(pf, 1568, 846), K.decode(pr, 1568, 846))):
            if k >= C.NPROOF:
                break
            ex = ndimage.binary_dilation(occ[k] | own[k], iterations=2)
            dl = np.abs(C.lab_of(f.astype(np.float64) / 255)[..., 0] - C.lab_of(r.astype(np.float64) / 255)[..., 0])[lane & ~ex]
            mxl = max(mxl, float(dl.max())); p999 = max(p999, float(np.quantile(dl, 0.999)))
        return round(mxl, 3), round(p999, 3)
    A['lane_decoded_full_vs_reduced'] = {'new_5s': lane_pair(C.PROOF / 'desktop-5s.mp4', C.PROOF / 'reduced-5s.mp4'),
                                         'r3_same_frames': lane_pair(C.MOT / 'video-r3' / 'desktop-full.mp4', C.MOT / 'video-r3' / 'desktop-reduced.mp4'),
                                         'fields': '(max, p99.9) |dL*| on lane px outside cast/pellets/new layers (+2 px)'}
    # flash transitions restricted to the pixels the new layers own
    ownu = np.zeros(own[0].shape, bool)
    for o in own:
        ownu |= o
    fr_ = list(K.decode(C.PROOF / 'desktop-5s.mp4', 1568, 846))
    Y = np.stack([K.rel_lum(f)[ownu] for f in fr_])
    tr = K.transitions(Y, 0.1, dark_max=0.8)
    cs = np.cumsum(np.vstack([np.zeros((1, Y.shape[1]), int), tr.astype(int)]), 0); win = cs[60:] - cs[:-60]
    A['flash_in_new_layer_px'] = {'px': int(ownu.sum()), 'max_transitions_per_s': int(win.max()), 'max_simultaneous_px_ge_7_transitions': int((win >= 7).sum(1).max())}
    # plume: dense optical flow (Farneback, x4) of (emitted - wall plate) between frames 0.5 s apart, weighted by texture
    Pm = C.Cave('desktop').plume
    X0, Y0, X1, Y1 = Pm.roi
    Wl = C.lab_of(Pm.W)[..., 0]
    fm = np.zeros(Wl.shape, bool); fx0, fy0, fx1, fy1 = Pm.fB.roi; fm[fy0 - Y0:fy1 - Y0, fx0 - X0:fx1 - X0] = Pm.fB.hole
    reg = (Pm.yy >= 44) & (Pm.yy <= 88) & ~fm & (np.abs(Pm.xx - 1328) <= 16)
    def flow(a_, b_):
        g = lambda z: cv2.resize(np.clip((z + 5) * 6, 0, 255).astype(np.uint8), None, fx=4, fy=4, interpolation=cv2.INTER_CUBIC)
        f = cv2.calcOpticalFlowFarneback(g(a_), g(b_), None, 0.5, 3, 21, 5, 7, 1.5, 0)
        vy = cv2.resize(f[..., 1], (a_.shape[1], a_.shape[0]), interpolation=cv2.INTER_AREA) / 4
        w = np.hypot(*np.gradient(a_)) * reg
        return float((vy * w).sum() / max(w.sum(), 1e-6))
    ys = [flow(K.Lwin(K.fr('desktop', k), Pm.roi) - Wl, K.Lwin(K.fr('desktop', k + 15), Pm.roi) - Wl) for k in range(0, C.NPROOF - 15, 15)]
    I = C.still('desktop').astype(np.float64) / 255
    ctl = [flow(C.lab_of(C.render_plume_site(Pm, t, I[Y0:Y1, X0:X1], plume_on=False)[0])[..., 0] - Wl,
                C.lab_of(C.render_plume_site(Pm, t + 250, I[Y0:Y1, X0:X1], plume_on=False)[0])[..., 0] - Wl) for t in (0.0, 1000.0, 2000.0)]
    A['plume_P1_farneback_vy_px_per_250ms (neg = up)'] = {'emitted': [round(v, 3) for v in ys], 'mean_px_per_s': round(4 * float(np.mean(ys)), 3),
                                                          'CONTROL_static': [round(v, 3) for v in ctl]}
    R['addenda'] = A
    (C.BUILD / 'proof-checks.json').write_text(json.dumps(R, indent=1, default=float), encoding='utf8')
    print(json.dumps(A, indent=1))

"""Thief EYE/VISOR numbers on a fixed px set: the clay visor layer's core (visor alpha>=200 and clay L*>70), plate res.
Reports median L*, C, hue, p95 brightest channel, % px at the ceiling (>=250), and the eye-vs-face contrast
(core median L* minus the median L* of the hood/face px 4-10 px outside the core)."""
import numpy as np
from scipy import ndimage as ndi
from plib import rgb2lab
from thief_lib import load_set, compose, SRC_SET
def eye_stats(folder, view, core=None):
    V, P = load_set(folder, view); cv, L = compose(V, P)
    if 'visor' not in L: return None, None
    if core is None:
        Vc, Pc = load_set(SRC_SET, view); cvc, Lc = compose(Vc, Pc)
        core = (Lc['visor'][..., 3] >= 200) & (rgb2lab(cvc[..., :3])[..., 0] > 70)
    lab = rgb2lab(cv[..., :3]); C = np.hypot(lab[..., 1], lab[..., 2]); h = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    ring = ndi.binary_dilation(core, iterations=10) & ~ndi.binary_dilation(core, iterations=4) & (cv[..., 3] >= 200)
    mx = cv[..., :3].max(-1)
    return dict(core_px=int(core.sum()), L=round(float(np.median(lab[..., 0][core])), 1), C=round(float(np.median(C[core])), 1), hue=round(float(np.median(h[core])), 1),
                maxch_p95=round(float(np.percentile(mx[core], 95)), 1), at_ceiling_pct=round(100 * float((mx[core] >= 250).mean()), 1),
                contrast_vs_face_dL=round(float(np.median(lab[..., 0][core]) - np.median(lab[..., 0][ring])), 1)), core

"""plateotty plates-v2 thief gates -> plates-v2/gates-thief.json. Numbers on the SHIPPED PNGs (plates-v2/thief/<set>/).
G1 reassembly vs the source plate (alpha IoU a>0 / a>=128, alpha max diff), split into outside / inside the edited regions.
G2 motion: stub sweep 0..180 deg (both directions), hood +-10 deg; holes / notch / spike (shape_metrics.py) old vs new in a local ROI;
   stub solidity (area / convex hull, alpha>=128) alone.
G3 fill seams: 2 px bands either side of every new-fill / kept-pixel boundary inside a part, 12 px tiles, dL* p90 and dhue p90,
   next to the same instrument run 4 px further inside the kept pixels (the plate's own local contrast)."""
import os, json, numpy as np
from scipy import ndimage as ndi
from scipy.spatial import ConvexHull
from plib import *
from thief_lib import load_set, compose, SRC_SET, VIEWS
from shape_metrics import metrics, G
import thief_repair as TR

SETS = ['clay-repaired', 'A-warm', 'B-vivid', 'C-sunlit-form']
def P(name): return SRC_SET if name == 'clay' else os.path.join(V2, 'thief', name)

def g1():
    out = {}
    for name in SETS:
        out[name] = {}
        for v in VIEWS:
            V, Pn = load_set(P(name), v); cv, _ = compose(V, Pn)
            V0, P0 = load_set(SRC_SET, v); cv0, L0 = compose(V0, P0)
            plate = load_rgba(os.path.join(ROOT, V['plate']))
            a, a0 = cv[..., 3], plate[..., 3]
            edited = np.abs(a - cv0[..., 3]) > 0.5      # where the new set's rest alpha differs from the approved cut's rest
            edited = ndi.binary_dilation(edited, iterations=2)
            def iou(m, n, roi): return float((m & n & roi).sum() / max(1, ((m | n) & roi).sum()))
            allr = np.ones_like(edited)
            out[name][v] = dict(iou_a0=round(iou(a > 0, a0 > 0, allr), 5), iou_a128=round(iou(a >= 128, a0 >= 128, allr), 5),
                                iou_a128_outside_edited=round(iou(a >= 128, a0 >= 128, ~edited), 5), alpha_maxdiff=float(np.abs(a - a0).max()),
                                alpha_maxdiff_outside_edited=float(np.abs(a - a0)[~edited].max()), edited_px=int(edited.sum()),
                                edited_game_px2=round(float(edited.sum() * G * G), 3))
    return out

def stub_sweep():
    res = {}
    for v in ('front', 'back'):
        for st in ('stub-L', 'stub-R'):
            for tag, folder in (('old', SRC_SET), ('new', P('clay-repaired'))):
                V, Pn = load_set(folder, v); rest, L = compose(V, Pn)
                a = L[st][..., 3] >= 128; ys, xs = np.nonzero(a); pts = np.stack([xs, ys], -1)
                sol = float(a.sum() / ConvexHull(pts).volume)
                worst = dict(holes_px=0, notch_px=0, spike_px=0); per = {}
                for sg in (1, -1):
                    for ang in range(15, 181, 15):
                        cv, LL = compose(V, Pn, {st: (sg * ang, 0, 0)})
                        roi = ndi.binary_dilation(LL[st][..., 3] > 8, iterations=12)
                        m = metrics(cv, rest, roi); per[f'{sg * ang:+d}'] = m
                        for k in worst: worst[k] = max(worst[k], m[k])
                res[f'{v}/{st}/{tag}'] = dict(solidity=round(sol, 4), worst=worst, worst_game_px2={k: round(x * G * G, 2) for k, x in worst.items()}, per_angle=per)
    return res

def hood_sweep():
    res = {}
    for v in VIEWS:
        for tag, folder in (('old', SRC_SET), ('new', P('clay-repaired'))):
            V, Pn = load_set(folder, v); rest, L = compose(V, Pn)
            hood = L['hood'][..., 3] > 128; ys = np.nonzero(hood.any(1))[0]; hb = ys.max()
            roi = np.zeros_like(hood); roi[max(0, hb - 90):hb + 25] = True       # the collar band under the hood's lower edge
            per = {}
            for ang in (-10, -5, 5, 10):
                cv, _ = compose(V, Pn, {'hood': (ang, 0, 0)}); per[f'{ang:+d}'] = metrics(cv, rest, roi)
            res[f'{v}/{tag}'] = dict(per_angle=per, worst={k: max(p[k] for p in per.values()) for k in ('holes_px', 'notch_px', 'spike_px')})
    return res

def seam_bands(img_new, keep, fill, tile=12):
    """dL*, dhue p90 across the fill/keep boundary (2 px bands) and the control 4 px deeper into keep"""
    lab = rgb2lab(img_new[..., :3]); a = img_new[..., 3] >= 250
    h = np.degrees(np.arctan2(lab[..., 2], lab[..., 1]))
    def bands(k, f):
        bk = k & ndi.binary_dilation(f, iterations=2) & a; bf = f & ndi.binary_dilation(k, iterations=2) & a
        dl, dh = [], []
        H, W = a.shape
        for y in range(0, H, tile):
            for x in range(0, W, tile):
                mk, mf = bk[y:y + tile, x:x + tile], bf[y:y + tile, x:x + tile]
                if mk.sum() >= 4 and mf.sum() >= 4:
                    L_ = lab[y:y + tile, x:x + tile, 0]; h_ = h[y:y + tile, x:x + tile]
                    dl.append(abs(L_[mk].mean() - L_[mf].mean())); d = abs(np.median(h_[mk]) - np.median(h_[mf])); dh.append(min(d, 360 - d))
        return (round(float(np.percentile(dl, 90)), 2) if dl else None, round(float(np.percentile(dh, 90)), 2) if dh else None, len(dl))
    s = bands(keep, fill)
    inner = keep & ~ndi.binary_dilation(fill, iterations=4); ctrl = bands(inner & ~ndi.binary_erosion(inner, iterations=2) & ndi.binary_dilation(fill, iterations=8), ndi.binary_erosion(inner, iterations=2))
    return dict(seam_dL_p90=s[0], seam_dhue_p90=s[1], tiles=s[2], plate_dL_p90=ctrl[0], plate_dhue_p90=ctrl[1], ctrl_tiles=ctrl[2])

def g3():
    """seams of the NEW fills: fill = hidden-at-rest px that the repair added or repainted (clay-repaired vs the approved cut),
    keep = rest-visible px; colours measured on each set's own shipped part"""
    out = {}
    for v, parts in (('front', ('stub-L', 'stub-R')), ('back', ('stub-L', 'stub-R', 'cloak-L', 'cloak-R'))):
        V0, P0 = load_set(SRC_SET, v); _, L0 = compose(V0, P0)
        Vr, Pr = load_set(P('clay-repaired'), v); _, Lr = compose(Vr, Pr)
        for p in parts:
            cov = TR.cover_above(V0, L0, p); a0 = L0[p][..., 3]; ar = Lr[p][..., 3]
            keep = (ar > 0) & (cov < 254.5) & (np.abs(Lr[p] - L0[p]).max(-1) < 0.5)
            fill = (ar > 0) & ~keep & (np.abs(Lr[p] - L0[p]).max(-1) >= 0.5)
            for name in SETS:
                V, Pn = load_set(P(name), v); _, L = compose(V, Pn)
                out.setdefault(name, {})[f'{v}/{p}'] = seam_bands(L[p], keep, fill)
    return out

if __name__ == '__main__':
    R = dict(G1_reassembly=g1(), G2_stub_sweep=stub_sweep(), G2_hood=hood_sweep(), G3_fill_seams=g3())
    json.dump(R, open(os.path.join(V2, 'gates-thief.json'), 'w'), indent=1)
    for k, v in R['G1_reassembly'].items(): print('G1', k, {vv: (d['iou_a128'], d['iou_a128_outside_edited'], d['alpha_maxdiff_outside_edited'], d['edited_game_px2']) for vv, d in v.items()})
    for k, v in R['G2_stub_sweep'].items(): print('G2 stub', k, v['solidity'], v['worst'], v['worst_game_px2'])
    for k, v in R['G2_hood'].items(): print('G2 hood', k, v['worst'])
    for k, v in R['G3_fill_seams'].items(): print('G3', k, v)

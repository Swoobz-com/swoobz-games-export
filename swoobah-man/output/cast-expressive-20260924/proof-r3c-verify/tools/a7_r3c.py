"""gateotty r3c: A7 on every side pose with an exposed near stub, from MY raster (per-slot coverage alpha >= 128, SS 12 hi-res px / game px).
E    = S_stub-L & ~fig (fig = every slot but S_stub-L, S_stub-R, bounds_anchor), the exposed near stub.
R12 (my r3b method, ADDENDUM 2): neck_v1 = extent of each 8-component of (stub & fig) & dil4(E, 1 px); base_v4 = extent of each 8-component of
     E & dil4(fig, 1 px). Literal A7: exactly ONE run and it is >= 3.0 (both readings).
W2 (proposed intent wording): the MAIN NECK (largest base_v4 run) >= 3.0 px in both readings AND every 8-component of E touches that main neck
     (no exposed piece that is not joined, through exposed px, to the main neck). Extra contact runs of the SAME component (the stub lying along the
     silhouette edge) are allowed.
Also: sliver = E minus its opening by a 1-game-px-wide square (12x12): the part of E thinner than 1 game px; its 1x peak coverage (box-down,
max over 16 phases); visible-stub components (S_stub-L covered, top slot at alpha>=26 == S_stub-L, 8-conn); E components area / contacts.
usage: a7_r3c.py <render dir> <out json> [pid ...]"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
D = RD(sys.argv[1]); OUT = Path(sys.argv[2]); SS = 12
CR = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]); EI = np.ones((3, 3), bool)
PH = [(x, y) for x in (0, 3, 6, 9) for y in (0, 3, 6, 9)]
def ext(mask):
    return round(float(max(np.ptp(mask.nonzero()[0]), np.ptp(mask.nonzero()[1])) + 1) / SS, 3)
def peak1x(mask):
    pk = 0.0
    for px, py in PH:
        sub = mask[py:, px:].astype(np.float32); h2, w2 = sub.shape[0] // SS, sub.shape[1] // SS
        pk = max(pk, float(sub[:h2 * SS, :w2 * SS].reshape(h2, SS, w2, SS).mean((1, 3)).max()))
    return round(pk, 3)
pids = sys.argv[3:] or [k for k, r in D.rec.items() if r['skin'] == 'side']
res = {}
for p in pids:
    b128, b64, top, fl = D.bits(p)
    near = D.m(b128, ['S_stub-L']); fig = D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor'])
    E = near & ~fig
    if not E.any(): continue
    Fr = ndi.binary_dilation(E, structure=CR) & near & fig      # v1 crossing band (inside the figure)
    Bs = E & ndi.binary_dilation(fig, structure=CR)            # v4 base (exposed px touching the figure)
    labB, nB = ndi.label(Bs, structure=EI); labF, nF = ndi.label(Fr, structure=EI); labE, nE = ndi.label(E, structure=EI)
    base = [ext(labB == i) for i in range(1, nB + 1)]; neck = [ext(labF == i) for i in range(1, nF + 1)]
    iB = int(np.argmax(base)) + 1 if nB else 0
    # the v1 run paired with the main base: the v1 component with the most px within 1 px of the main base
    near_main = ndi.binary_dilation(labB == iB, structure=EI, iterations=2)
    ov = [int((near_main & (labF == i)).sum()) for i in range(1, nF + 1)]; iF = int(np.argmax(ov)) + 1 if nF else 0
    comps = []
    for i in range(1, nE + 1):
        ci = labE == i; bi = sorted({int(x) for x in np.unique(labB[ci & Bs]) if x})
        comps.append({'area_px2': round(float(ci.sum()) / SS ** 2, 4), 'hires_px': int(ci.sum()), 'base_runs': [base[j - 1] for j in bi],
                      'has_main_neck': iB in bi, 'max_row_width_px': round(float(ci.sum(1).max()) / SS, 3)})
    core = ndi.binary_opening(E, structure=np.ones((SS, SS), bool)); sliver = E & ~core
    labS, nS = ndi.label(sliver, structure=EI)
    vis = near & (top == D.sidx['S_stub-L']); _, nV = ndi.label(vis, structure=EI)
    ys, xs = np.nonzero(E)
    main_b, main_n = (base[iB - 1] if nB else 0.0), (neck[iF - 1] if nF else 0.0)
    lit = (nB == 1 and nF == 1 and main_b >= 3.0 and main_n >= 3.0)
    w2 = (main_b >= 3.0 and main_n >= 3.0 and all(c['has_main_neck'] for c in comps))
    res[p] = {'exposed_px2': round(float(E.sum()) / SS ** 2, 4), 'E_components': nE, 'components': comps,
              'neck_v1_runs': neck, 'base_v4_runs': base, 'main_base': main_b, 'main_neck_v1': main_n,
              'secondary_base_runs': [b for j, b in enumerate(base, 1) if j != iB],
              'A7_literal_PASS': lit, 'A7_W2_PASS': w2,
              'sliver_px2': round(float(sliver.sum()) / SS ** 2, 4), 'sliver_pieces': nS, 'sliver_1x_peak_coverage': peak1x(sliver),
              'core_px2': round(float(core.sum()) / SS ** 2, 4), 'E_1x_peak_coverage': peak1x(E),
              'visible_stub_components': nV, 'E_bbox_game': [round((xs.min() - D.RX) / SS, 2), round((D.RY - ys.max()) / SS, 2), round((xs.max() + 1 - D.RX) / SS, 2), round((D.RY - ys.min() + 1) / SS, 2)]}
OUT.write_text(json.dumps(res, indent=1))
for p, v in sorted(res.items(), key=lambda kv: kv[1]['main_base']):
    print(p, 'E', v['exposed_px2'], 'nE', v['E_components'], 'neck', v['neck_v1_runs'], 'base', v['base_v4_runs'], 'lit', v['A7_literal_PASS'], 'W2', v['A7_W2_PASS'],
          'sliver', v['sliver_px2'], v['sliver_1x_peak_coverage'], 'visC', v['visible_stub_components'])

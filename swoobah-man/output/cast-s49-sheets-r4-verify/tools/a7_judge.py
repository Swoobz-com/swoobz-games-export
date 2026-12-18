"""gateotty s49 r3: the judge() of my r3c a7_w3.py (W3 wording = gate text v5 G5-4), byte copy of the function part only (no run code)."""

import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
SS = 12; CR = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]); EI = np.ones((3, 3), bool)
PH = [(x, y) for x in range(0, 12, 3) for y in range(0, 12, 3)]
def ext(m): y, x = m.nonzero(); return round(float(max(np.ptp(y), np.ptp(x)) + 1) / SS, 3)
def peak(mask, box):
    pk = 0.0; ph = [(x, y) for x in range(0, box, max(1, box // 4)) for y in range(0, box, max(1, box // 4))]
    for px, py in ph:
        sub = mask[py:, px:].astype(np.float32); h2, w2 = sub.shape[0] // box, sub.shape[1] // box
        pk = max(pk, float(sub[:h2 * box, :w2 * box].reshape(h2, box, w2, box).mean((1, 3)).max()))
    return pk
def judge(near, fig, vis):
    E = near & ~fig
    if not E.any(): return None
    Bs = E & ndi.binary_dilation(fig, structure=CR); Fr = ndi.binary_dilation(E, structure=CR) & near & fig
    lB, nB = ndi.label(Bs, structure=EI); lF, nF = ndi.label(Fr, structure=EI); lE, nE = ndi.label(E, structure=EI)
    base = [ext(lB == i) for i in range(1, nB + 1)] if nB else []
    if not nB: return {'exposed_px2': round(E.sum() / 144, 4), 'main_base': 0, 'PASS': False, 'why': ['no crossing']}
    iB = int(np.argmax(base)) + 1; nm = ndi.binary_dilation(lB == iB, structure=EI, iterations=2)
    ov = [int((nm & (lF == i)).sum()) for i in range(1, nF + 1)]; iF = int(np.argmax(ov)) + 1
    mb, mn = base[iB - 1], ext(lF == iF)
    mainE = np.unique(lE[lB == iB]); mainE = int(mainE[mainE > 0][0])
    lJ, _ = ndi.label(E | vis, structure=EI); jmain = lJ[lE == mainE][0]
    pieces = []
    for i in range(1, nE + 1):
        if i == mainE: continue
        pm = lE == i
        pieces.append({'hires_px': int(pm.sum()), 'max_width_hires': int(max(pm.sum(0).max(), 0)), 'peak_1x_of_255': round(peak(pm, 12) * 255, 1),
                       'peak_3x_of_255': round(peak(pm, 4) * 255, 1), 'joined_by_visible_stub': bool((lJ[pm] == jmain).all()),
                       'gap_to_main_hires': round(float(ndi.distance_transform_edt(lE != mainE)[pm].min()), 2)})
    U = fig | near; H = ndi.binary_fill_holes(U) & ~U; lH, nH = ndi.label(H); st = ndi.binary_dilation(near, iterations=24)
    holes = [round(float((lH == i).sum()) / 144, 4) for i in range(1, nH + 1) if ((lH == i) & st).any()]
    why = []
    if mb < 3.0 or mn < 3.0: why.append(f'main run {mn}/{mb} < 3.0')
    for p in pieces:
        if not (p['peak_1x_of_255'] < 26 and p['joined_by_visible_stub']): why.append(f"piece {p['hires_px']} px visible/unjoined")
    if holes and max(holes) > 0.5: why.append(f'hole {max(holes)}')
    return {'exposed_px2': round(float(E.sum()) / 144, 4), 'main_neck_v1': mn, 'main_base': mb, 'other_pieces': pieces, 'holes_at_stub_px2': holes, 'PASS': not why, 'why': why}
def load(D, p):
    b128, b64, top, fl = D.bits(p)
    near = D.m(b128, ['S_stub-L']); fig = D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor']); vis = near & (top == D.sidx['S_stub-L'])
    return near.copy(), fig.copy(), vis.copy()

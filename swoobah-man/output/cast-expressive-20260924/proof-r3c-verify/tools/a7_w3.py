"""gateotty r3c: A7 under the INTENT wording I rule (W3), on every side pose with an exposed near stub, + must-fail controls.
W3 (per pose; E = S_stub-L alpha>=128 outside fig = all slots but S_stub-L/S_stub-R/bounds_anchor; SS 12):
 (i)   MAIN crossing run >= 3.0 px in BOTH R12 readings (base_v4 = largest 8-run of E px 4-adjacent to fig; neck_v1 = the band inside fig
       grown 1 hi-res px from E, the component paired with that base)
 (ii)  every OTHER exposed piece (8-component of E without the main base) is SUB-VISIBLE at game size: its 1x peak coverage (box-down of the
       piece mask, max over 16 sub-px phases) < 26/255 (the R9 visibility threshold), AND it joins the main piece through visible stub px
       (S_stub-L covered and top slot at alpha>=26), i.e. the arm is one visible piece
 (iii) no background hole enclosed between arm and body: holes of fill(fig | stub) & ~(fig | stub) that touch the stub (grown 2 px) <= 0.5 px^2
Controls (must FAIL): q=-1 turn f3 sliver probe; q=-3 (r3b) turn f3 probe; SYNTH-blob = bb3e + a 1x1 game px stub-coloured blob 1.5 px in front
of the arm (no bridge); SYNTH-thick = bb3e with its 6-px secondary piece grown by 6 hi-res px outward (coverage > 26/255).
usage: a7_w3.py <scratch> <out>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); SS = 12; CR = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]); EI = np.ones((3, 3), bool)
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
out = {'export': {}, 'probe': {}, 'controls': {}}
Dx = RD(S / 'r' / 'thief-ex')
for p, r in Dx.rec.items():
    if r['skin'] != 'side': continue
    j = judge(*load(Dx, p))
    if j: out['export'][p] = j
Dp = RD(S / 'r' / 'probe'); T = json.loads((S / 'probe_table.json').read_text())
for p in Dp.rec:
    j = judge(*load(Dp, p))
    if j: out['probe'][p] = dict(j, q=T[p]['q'], r3c=T[p]['r3c'])
out['controls']['q-1 turn f3 sliver'] = out['probe'].get('6f1f7f94b920_q-1.00')
out['controls']['q-3 (r3b) turn f3'] = out['probe'].get('6f1f7f94b920_q-3.00')
near, fig, vis = load(Dx, 'bb3e3cb1d88a'); E = near & ~fig
ys, xs = np.nonzero(E); x0 = xs.min() - 30; y0 = int(ys.mean())      # 1.5 game px in front of the arm's front-most px (x grows forward? front = min x)
n2 = near.copy(); v2 = vis.copy(); n2[y0:y0 + 12, x0 - 12:x0] = True; v2[y0:y0 + 12, x0 - 12:x0] = True
out['controls']['SYNTH-blob (1x1 px, 1.5 px off the arm)'] = judge(n2, fig, v2)
lE, nE = ndi.label(E, structure=EI); sz = ndi.sum(E, lE, range(1, nE + 1)); small = int(np.argsort(sz)[-2]) + 1
g = ndi.binary_dilation(lE == small, iterations=6) & ~fig
n3 = near | g; v3 = vis | g
out['controls']['SYNTH-thick (6-px piece grown 6 hi-res px)'] = judge(n3, fig, v3)
out['summary'] = {'export_exposed': len(out['export']), 'export_fail': [p for p, v in out['export'].items() if not v['PASS']],
                  'controls_all_fail': all(v is not None and not v['PASS'] for v in out['controls'].values()),
                  'probe_fail_by_q': {}}
for p, v in out['probe'].items():
    out['summary']['probe_fail_by_q'].setdefault(str(v['q']), []).append((v['r3c'], v['PASS']))
out['summary']['probe_fail_by_q'] = {q: [r for r, ok in l if not ok] for q, l in sorted(out['summary']['probe_fail_by_q'].items(), key=lambda kv: float(kv[0]))}
Path(sys.argv[2]).write_text(json.dumps(out, indent=1))
print(json.dumps(out['summary'], indent=1))
print('bb3e', json.dumps(out['export']['bb3e3cb1d88a']))
for k, v in out['controls'].items(): print('CTRL', k, v and v['PASS'], v and v['why'])

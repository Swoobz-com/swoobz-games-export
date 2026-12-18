"""gateotty E1/E3: the profile eye vs the LA 3/4 eye with ONE instrument on the SAME layer, at 1x (5 sub-px phases, largest component):
 (a) cyan-glow rule (G,B >= 150, R <= 110, a >= 128) on the visor-only render and on the full composite; (b) premult-luminance core >= 0.5 x max
 on the visor-only render (the maker's E3 instrument). Shown frames only (lanes), split profile / LA. usage: eye_e3.py <scratch>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import down
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]
T = json.loads((S / 'tm_ex.json').read_text()); TL = json.loads((CAST / 'proof-r3b' / 'build' / 'timeline.json').read_text())
SKT = json.loads((S / 'jobs' / 'skins.json').read_text())['skin_t']
shown = {p: None for p, sk in SKT.items() if sk == 'side'}   # R3: EVERY side pose of the export, not only shown ones
for ln, v in TL.items():
    for pn, fr in v['panels'].items():
        for r in fr:
            if r['rig'] == 'thief' and r['view'] == 'S' and shown.get(r['pid']) is None: shown[r['pid']] = r['state']
for p in shown:
    if shown[p] is None: shown[p] = 'export-only LA' if '34' in (T[p]['atts'].get('S_visor') or '') else 'export-only'
PH = [(0, 0), (6, 0), (0, 6), (6, 6), (3, 9)]
def comp(mask):
    lab, n = ndi.label(mask)
    if n == 0: return [0, 0, 0]
    sz = ndi.sum(mask, lab, range(1, n + 1)); i = int(np.argmax(sz)) + 1; ys, xs = np.nonzero(lab == i)
    return [int(np.ptp(xs) + 1), int(np.ptp(ys) + 1), int(len(ys))]
res = {}
for pid, state in shown.items():
    vis = np.asarray(Image.open(S / 'r' / 'thief-visor' / f'{pid}.png').convert('RGBA'))
    a_, b_ = [], []
    for ph in PH:
        g = down(vis, 12, ph)
        a_.append(comp((g[..., 3] >= 128) & (g[..., 1] >= 150) & (g[..., 2] >= 150) & (g[..., 0] <= 110)))
        al = g[..., 3:] / 255; c = (g[..., :3] * al).mean(-1); b_.append(comp(c >= 0.5 * c.max()))
    res[pid] = {'state': state, 'LA': '34' in (T[pid]['atts'].get('S_visor') or ''), 'visor_glow': a_, 'visor_core': b_, 'full_glow': T[pid]['eye1x_full_composite']}
out = {}
for tag in ('visor_glow', 'visor_core', 'full_glow'):
    for la in (False, True):
        v = [x for x in res.values() if x['LA'] == la]
        ar = [c[2] for x in v for c in x[tag]]; w = [c[0] for x in v for c in x[tag]]; h = [c[1] for x in v for c in x[tag]]
        out[f'{tag}|{"LA" if la else "profile"}'] = {'n_poses': len(v), 'area': [min(ar), max(ar), round(float(np.mean(ar)), 2)], 'width': [min(w), max(w)], 'height': [min(h), max(h)]}
worst = sorted(((max(c[2] for c in x['full_glow']), p, x['state']) for p, x in res.items() if not x['LA']), reverse=True)[:5]
out['worst_profile_full_glow'] = worst
(CAST / 'proof-r3b-verify' / 'data' / 'eye_e3.json').write_text(json.dumps({'summary': out, 'per_pose': res}, indent=1))
print(json.dumps(out, indent=1))

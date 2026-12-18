"""plateotty v4c: locate the F_stub-L cut-edge texels (gateotty r3b run definition, l2_probe.py run_pixels, verbatim logic) on every
front pose, map them to plate texels through the probe, and measure each texel's composite contribution at rest + the 27 idle frames.
usage: python locate4c.py <scratch> <tag> <out json>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); tag = sys.argv[2]; SS = 12; SLOT = 'F_stub-L'
D = RD(S / 'r' / f'{tag}-ex'); F = json.loads((S / 'jobs' / 'front.json').read_text())
PM = json.loads((S / 'r' / f'{tag}-probe' / 'meta.json').read_text())


def probe(pid):
    a = np.fromfile(S / 'r' / f'{tag}-probe' / f'{pid}__{SLOT}.f32', np.float32).reshape(-1, 5); return a, PM['meta'][pid][SLOT]


def run_pixels(pid, bit):   # gateotty l2_probe.py run_pixels, same thresholds (outline of a>=128, flagged, top slot, >=2 game px, rms<=1/12)
    a = D.alpha(pid); b128, b64, top, fl = D.bits(pid); mk = a >= 128
    outl = mk & ~ndi.binary_erosion(mk) & ((fl & bit) > 0) & (top == D.sidx[SLOT])
    lab, n = ndi.label(outl, structure=np.ones((3, 3))); runs = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 2 * SS: continue
        P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0); u, s, vt = np.linalg.svd(P, full_matrices=False)
        ext = np.ptp(P @ vt[0]) / SS; rms = s[1] / np.sqrt(len(P)) / SS
        if ext >= 2.0 and rms <= 1.0 / SS: runs.append((ys, xs, round(float(ext), 3)))
    return runs


tw = th = None
seen = None   # max composite contribution per texel over rest + idle (exact texel = floor of the sample position)
for vp in F['vis']:
    q, mt = probe(vp); tw, th = mt['tw'], mt['th']
    if seen is None: seen = np.zeros((th, tw), np.float32)
    tx = np.floor(q[:, 1]).astype(int); ty = np.floor(q[:, 2]).astype(int); c = q[:, 3] * q[:, 4]
    ok = (tx >= 0) & (ty >= 0) & (tx < tw) & (ty < th); np.maximum.at(seen, (ty[ok], tx[ok]), c[ok])
runs_out = []; tex_union = set()
for pid in F['front']:
    for bit, name in ((2, 'TOP'), (8, 'COMP')):
        for ys, xs, ext in run_pixels(pid, bit):
            q, mt = probe(pid); idx = {int(p): (int(np.floor(x)), int(np.floor(y))) for p, x, y, *_ in q}
            tex = sorted({idx[int(y * D.W + x)] for y, x in zip(ys, xs) if int(y * D.W + x) in idx})
            runs_out.append({'pid': pid, 'reading': name, 'extent_px': ext, 'hires_px': int(len(xs)), 'texels': [list(t) for t in tex],
                             'rest_idle_max_contrib': round(float(max(seen[t[1], t[0]] for t in tex)), 2) if tex else None})
            tex_union |= set(tex)
out = {'tag': tag, 'plate_size': [tw, th], 'runs': runs_out, 'texel_union': sorted([list(t) for t in tex_union]),
       'n_union': len(tex_union)}
np.save(S / f'seen_{tag}.npy', seen)
Path(sys.argv[3]).write_text(json.dumps(out, indent=1))
for r in runs_out: print(r['pid'], r['reading'], 'ext', r['extent_px'], 'hires', r['hires_px'], 'texels', len(r['texels']), 'rest/idle max', r['rest_idle_max_contrib'])
print('union texels', len(tex_union))

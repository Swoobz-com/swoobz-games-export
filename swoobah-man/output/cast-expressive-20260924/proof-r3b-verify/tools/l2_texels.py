"""gateotty r3b: per TEXEL of each flagged run, the max composite contribution over rest + 27 idle (exact texel, no dilation), and the
share of run texels seen at >= 26/255 and at >= 64/255; plus the TOP reading per texel (texel is the top slot at alpha >= 26 somewhere at rest/idle,
approximated as contribution >= 26 with T >= 0.898). usage: l2_texels.py <scratch> <out>"""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
import l2_probe as L   # noqa  (re-runs its main; cheap)
S = Path(sys.argv[1]); out = {}
for view, pid, slot, lab_ in L.CASES:
    runs = L.run_pixels(pid, slot, 2)
    if not runs: continue
    pr, mt = L.probe(view, pid, slot); W = L.D.W; idx = {int(p): (int(x), int(y)) for p, x, y, *_ in pr}
    for ys, xs, ext in runs:
        tex = sorted({idx[int(y * W + x)] for y, x in zip(ys, xs) if int(y * W + x) in idx}); best = {t: 0.0 for t in tex}; bestT = {t: 0.0 for t in tex}
        for vp in [L.REST['thief'][view]] + L.REST['thief_idle_all'][view]:
            q, _ = L.probe(view, vp, slot); tx = np.floor(q[:, 1]).astype(int); ty = np.floor(q[:, 2]).astype(int); c = q[:, 3] * q[:, 4]
            for t in tex:
                sel = (tx == t[0]) & (ty == t[1])
                if sel.any():
                    best[t] = max(best[t], float(c[sel].max()))
                    s2 = sel & (q[:, 4] >= 0.898)
                    if s2.any(): bestT[t] = max(bestT[t], float(c[s2].max()))
        v = np.array(list(best.values())); vt = np.array(list(bestT.values()))
        out[f'{lab_} ext {ext}'] = {'texels': len(tex), 'share_seen_comp_26': round(float((v >= 26).mean()), 3), 'share_seen_comp_64': round(float((v >= 64).mean()), 3),
                                   'share_seen_top_26': round(float((vt >= 26).mean()), 3), 'contrib_median': round(float(np.median(v)), 1), 'contrib_max': round(float(v.max()), 1)}
Path(sys.argv[2]).write_text(json.dumps(out, indent=1)); print(json.dumps(out, indent=1))

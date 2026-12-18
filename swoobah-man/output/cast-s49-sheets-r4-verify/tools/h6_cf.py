"""gateotty s49 r3: H-6 counterfactual. A scratch COPY of the r3 thief json where every move_hit SIDE pose gets the move pose's cloak / hem
channels (S_cloak-L, S_cloak-R, S_cloak-L-hem, S_cloak-R-hem) at the same wf; render both (shipped + cf) with my renderer, and diff the lowest
6 game px (the step band) at 1x (box-down 12). Answers: is the shipped cloak deviation from move visible in the step?
usage: python h6_cf.py <scratch>   (writes jobs; run the renderer, then: python h6_cf.py <scratch> measure)"""
import json, sys, copy
from pathlib import Path
import numpy as np
S = Path(sys.argv[1]); R3 = Path(__file__).resolve().parents[2] / 'cast-s49-sheets-r3'
sj = json.loads((R3 / 'sheets.json').read_text())['figures']['thief']['clips']
pid = lambda c, s, n: sj[c][s]['s49']['cells'][n]['pid']
if len(sys.argv) == 2:
    d = json.loads((S / 'src' / 'thief3' / 'thief-proof.json').read_text())
    for k in range(16):
        a = d['animations']['p_' + pid('move_hit', 'side', k)]['bones']; b = d['animations']['p_' + pid('move', 'side', k)]['bones']
        for bn in ('S_cloak-L', 'S_cloak-R', 'S_cloak-L-hem', 'S_cloak-R-hem'): a[bn] = copy.deepcopy(b[bn])
    (S / 'src' / 'thief3' / 'thief-cf-h6.json').write_text(json.dumps(d))
    base = json.loads((S / 'jobs' / 'thief-rest.json').read_text())
    P = [{'pid': pid('move_hit', 'side', k), 'skin': 'side'} for k in range(16)]
    for tag, js in (('h6-ship', 'thief-proof.json'), ('h6-cf', 'thief-cf-h6.json')):
        (S / 'jobs' / f'{tag}.json').write_text(json.dumps(dict(base, json=str(S / 'src' / 'thief3' / js), out=str(S / 'r' / tag), poses=P)))
    print('jobs written')
else:
    sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down
    A, B = RD(S / 'r' / 'h6-ship'), RD(S / 'r' / 'h6-cf'); out = []
    for k in range(16):
        p = pid('move_hit', 'side', k); a, b = A.rgba(p), B.rgba(p)
        band = slice(A.RY - 6 * 12, A.RY + 24)
        hi = int(np.abs(a[band, :, 3].astype(int) - b[band, :, 3].astype(int)).max())
        mx = 0.0
        for ph in [(0, 0), (6, 0), (0, 6), (6, 6)]:
            ga, gb = down(a[band], 12, ph), down(b[band], 12, ph); mx = max(mx, float(np.abs(ga[..., 3] - gb[..., 3]).max()))
        full = [float(np.abs(down(a, 12, ph)[..., 3] - down(b, 12, ph)[..., 3]).max()) for ph in [(0, 0), (6, 6)]]
        out.append([k, hi, round(mx, 1), round(max(full), 1)])
    print('wf, hi-res max|da| in step band, 1x max|da| step band (4 phases), 1x max|da| whole figure'); [print(o) for o in out]
    (Path(__file__).resolve().parents[1] / 'data' / 'h6_cf.json').write_text(json.dumps(out))

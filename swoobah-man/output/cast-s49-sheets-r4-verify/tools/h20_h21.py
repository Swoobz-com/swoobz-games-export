"""gateotty s49 r4: the two v5.1 TARGET rows the maker reports as misses, on the SHEETS with my own readings.
 H-20 release pop: symmetric Hausdorff (a>=128 outline, root-aligned same cell size, game px) of move_hit wf k -> move_out_wN cell 0 minus the
      plain-walk release move wf k -> move_out_wN cell 0, N = ['w1','w2','w3','w4'][round_half_even(k / 4) % 4] (ENGINE-DELTAS rule (a));
      also with JS Math.round (half-up) buckets, to show what the tie rule does. Bound: excess <= 1.2 px. Views front / side / back.
 H-21 walking-hit eye: eye glow height at 1x (sheet cell area-resampled to game px; glow px = b >= 150 and b - r >= 80 on the straight RGB with
      a >= 128), rows containing glow, ratio move_hit / move at the same wf. Bound <= 0.65.
usage: h20_h21.py <r4 dir> <out json>"""
import json, sys, math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
R = Path(sys.argv[1]); SJ = json.loads((R / 'sheets.json').read_text(encoding='utf-8'))['figures']['thief']['clips']; G = 2.444444
_im = {}
def cell(clip, sk, n):
    s = SJ[clip][sk]; f = R / s['file']
    if f not in _im: _im[f] = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)
    cw = s['cell'][0]; return _im[f][:, n * cw:(n + 1) * cw], tuple(s['cell']), tuple(s['root'])
def haus(a, b):
    (A, ca, ra), (B, cb, rb) = a, b
    assert ca == cb and ra == rb, (ca, cb, ra, rb)
    A, B = A[..., 3] >= 128, B[..., 3] >= 128
    if (A == B).all(): return 0.0
    ea, eb = A & ~ndi.binary_erosion(A), B & ~ndi.binary_erosion(B)
    return round(float(max(ndi.distance_transform_edt(~eb)[ea].max(), ndi.distance_transform_edt(~ea)[eb].max())) / G, 3)
he = lambda k: ['w1', 'w2', 'w3', 'w4'][int(round(k / 4.0)) % 4]
hu = lambda k: ['w1', 'w2', 'w3', 'w4'][int(math.floor(k / 4.0 + 0.5)) % 4]
res = {'H-20': {}, 'H-21': {}}
for sk in ('front', 'side', 'back'):
    rows = []
    for k in range(16):
        e = {'wf': k}
        for tag, fn in (('half_even', he), ('half_up', hu)):
            N = fn(k); stop = cell(f'move_out_{N}', sk, 0)
            hit, plain = haus(cell('move_hit', sk, k), stop), haus(cell('move', sk, k), stop)
            e[tag] = [N, hit, plain, round(hit - plain, 3)]
        rows.append(e)
    res['H-20'][sk] = rows
def to_game(c):
    up = np.repeat(np.repeat(c, 8, 0), 8, 1); B = int(round(8 * G)); H2, W2 = up.shape[0] // B, up.shape[1] // B; up = up[:H2 * B, :W2 * B]
    a = up[..., 3:4] / 255.0; pm = np.concatenate([up[..., :3] * a, up[..., 3:4]], -1); g = pm.reshape(H2, B, W2, B, 4).mean((1, 3))
    A = np.maximum(g[..., 3:4] / 255.0, 1e-6); out = g.copy(); out[..., :3] = np.where(g[..., 3:4] > 0, g[..., :3] / A, 0); return out
def eye_h(c):
    g = to_game(c); m = (g[..., 3] >= 128) & (g[..., 2] >= 150) & (g[..., 2] - g[..., 0] >= 80)
    return int(m.any(1).sum()), int(m.sum())
for sk in ('front', 'side'):
    rows = []
    for k in range(16):
        h1, a1 = eye_h(cell('move_hit', sk, k)[0]); h0, a0 = eye_h(cell('move', sk, k)[0])
        rows.append([k, h1, h0, round(h1 / h0, 3) if h0 else None, a1, a0, round(a1 / a0, 3) if a0 else None])
    res['H-21'][sk] = rows
Path(sys.argv[2]).write_text(json.dumps(res, indent=1))
for sk, rows in res['H-20'].items():
    print('H-20', sk, 'max excess half-even', max(r['half_even'][3] for r in rows), [(r['wf'], r['half_even'][0], r['half_even'][3]) for r in rows])
    print('      half-up', max(r['half_up'][3] for r in rows), [(r['wf'], r['half_up'][0], r['half_up'][3]) for r in rows if r['half_up'][0] != r['half_even'][0]])
for sk, rows in res['H-21'].items(): print('H-21', sk, 'rows ratio', [r[3] for r in rows], 'area ratio', [r[6] for r in rows])

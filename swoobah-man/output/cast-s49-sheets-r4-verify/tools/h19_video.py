"""gateotty s49 r4: H-19 from the PIXELS of the delivered R4 proof lanes (proof/I-18{,-front,-back}-3x.mp4), not from the maker's lane json or
its on-video captions. For each frame k in a window, every candidate sheet cell (move_hit / move / move_out_w1..w4 / hit front, the lane's view,
both flips) is scaled to 3 video px per game px (sheet px -> x 3 / 2.444444, cv2 INTER_AREA on premultiplied RGBA), and matched to the frame with a
masked mean |d RGB| over the cell's a >= 200 px, searched over +-12 video px around the best position of the previous frame (first frame: the
whole frame above the caption band, full search). The caption band (bottom 40 px) is excluded. Reported per k: best cell, its score, the runner-up
cell and score. A best/second pair within 0.05 of each other is a tie between near-identical cells (e.g. hit f29 vs idle f0), not an identification.
usage: h19_video.py <frames root> <r4 dir> <out json> [k_end]   (idle cells of the view added as candidates)"""
import json, sys
from pathlib import Path
import numpy as np, cv2
from PIL import Image
FR = Path(sys.argv[1]); R4 = Path(sys.argv[2]); G = 2.444444; SC = 3.0 / G
SJ = json.loads((R4 / 'sheets.json').read_text(encoding='utf-8'))['figures']['thief']['clips']
_im = {}
def cell(clip, sk, n):
    s = SJ[clip][sk]; f = R4 / s['file']
    if f not in _im: _im[f] = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)
    cw = s['cell'][0]; c = _im[f][:, n * cw:(n + 1) * cw]
    a = c[..., 3:4] / 255.0; pm = np.concatenate([c[..., :3] * a, c[..., 3:4]], -1)
    h, w = c.shape[:2]; r = cv2.resize(pm, (int(round(w * SC)), int(round(h * SC))), interpolation=cv2.INTER_AREA)
    A = np.maximum(r[..., 3:4] / 255.0, 1e-6); rgb = np.where(r[..., 3:4] > 0, r[..., :3] / A, 0)
    return rgb.astype(np.float32), (r[..., 3] >= 200).astype(np.float32)
def cands(view):
    L = []
    for k in range(16): L.append((f'move_hit/{view}[{k}]', cell('move_hit', view, k))); L.append((f'move/{view}[{k}]', cell('move', view, k)))
    for w in ('w1', 'w2', 'w3', 'w4'):
        for n in range(SJ[f'move_out_{w}'][view]['frames']): L.append((f'move_out_{w}/{view}[{n}]', cell(f'move_out_{w}', view, n)))
    for n in range(30): L.append((f'hit/front[{n}]', cell('hit', 'front', n)))
    for n in range(SJ['idle'][view]['frames']): L.append((f'idle/{view}[{n}]', cell('idle', view, n)))
    out = []
    for nm, (rgb, m) in L:
        out.append((nm, rgb, m)); out.append((nm + ' flip', rgb[:, ::-1].copy(), m[:, ::-1].copy()))
    return out
def score(frame, rgb, m, region):
    x0, y0, x1, y1 = region; sub = frame[y0:y1, x0:x1]
    if sub.shape[0] < rgb.shape[0] or sub.shape[1] < rgb.shape[1]: return 1e9, (0, 0)
    r = cv2.matchTemplate(sub, rgb, cv2.TM_SQDIFF, mask=np.repeat(m[..., None], 3, -1))
    r = r / (m.sum() * 3); mn, _, loc, _ = cv2.minMaxLoc(r)
    return float(np.sqrt(max(mn, 0))), (loc[0] + x0, loc[1] + y0)
res = {}
for lane, view in (('I-18', 'side'), ('I-18-front', 'front'), ('I-18-back', 'back')):
    C = cands(view); rows = []; pos = None
    for k in range(34, int(sys.argv[4]) if len(sys.argv) > 4 else 52):
        fr = np.asarray(Image.open(FR / lane / f'f{k + 1:03d}.png').convert('RGB')).astype(np.float32); H, W = fr.shape[:2]
        sc = []
        for nm, rgb, m in C:
            if pos is None: reg = (0, 0, W, H - 40)
            else: reg = (max(0, pos[0] - 12), max(0, pos[1] - 12), min(W, pos[0] + rgb.shape[1] + 12), min(H - 40, pos[1] + rgb.shape[0] + 12))
            s, p = score(fr, rgb, m, reg); sc.append((s, nm, p))
        sc.sort(key=lambda t: t[0]); pos = sc[0][2]
        rows.append({'k': k, 'best': sc[0][1], 'score': round(sc[0][0], 2), 'second': sc[1][1], 'score2': round(sc[1][0], 2), 'pos': list(sc[0][2])})
    res[lane] = rows
Path(sys.argv[3]).write_text(json.dumps(res, indent=1))
for lane, rows in res.items():
    print(lane)
    for r in rows: print('  k', r['k'], r['best'], r['score'], '| 2nd', r['second'], r['score2'])

"""gateotty s49 r3 verify: gates on the SHEET PNGs the game loads, read from disk, driven only by sheets.json (not the maker's numbers).
Per cell (clip x skin x n): size check (W = frames * cell[0], H = cell[1]), islands (8-connected components other than the largest at
alpha >= 64 and >= 128; an a>=128 island counts only if it is also separate at a>=64 or covers >= 9 hi-res px = 0.37 sheet px^2, so every
>= 1 sheet px island counts), holes (enclosed background in the a>=128 / a>=64 mask, largest, game px^2), cell clip (alpha > 0 on the
cell border rows / columns), ground (sheet rows below the root line with alpha >= 64; sub-px estimate), top / height at a>=128 (game px).
Units: sheet px -> game px = / 2.444444 (sheets.json s49.sheet_px_per_game_px). usage: python sheet_gates.py <r3 dir> <out json>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
R = Path(sys.argv[1]); OUT = Path(sys.argv[2])
SJ = json.loads((R / 'sheets.json').read_text())
G = float(SJ['s49']['sheet_px_per_game_px']); EI = np.ones((3, 3), bool)
res = {'units': f'game px = sheet px / {G}', 'records': {}, 'summary': {}}
def comps(m):
    lab, n = ndi.label(m, structure=EI)
    sz = ndi.sum(m, lab, range(1, n + 1)) if n else np.zeros(0)
    return lab, n, sz
for fig, F in SJ['figures'].items():
    for clip, bys in F['clips'].items():
        for skin, s in bys.items():
            im = np.asarray(Image.open(R / s['file']).convert('RGBA')); H, W = im.shape[:2]
            cw, ch = s['cell']; rx, ry = s['root']; n = s['frames']
            key = f'{fig}/{clip}/{skin}'
            rec = {'file': s['file'], 'size': [W, H], 'size_ok': W == n * cw and H == ch, 'cells': []}
            for i in range(n):
                c = im[:, i * cw:(i + 1) * cw]; a = c[..., 3].astype(int); m = {'n': i}
                m['empty'] = bool(a.max() == 0)
                if m['empty']: rec['cells'].append(m); continue
                # islands
                for th in (64, 128):
                    lab, k, sz = comps(a >= th)
                    if k > 1:
                        main = int(np.argmax(sz)) + 1
                        m[f'isl{th}'] = [[int(sz[j - 1]), int(a[lab == j].max())] for j in range(1, k + 1) if j != main]
                    else: m[f'isl{th}'] = []
                # a>=128 islands that are also separate at a>=64 (or >= 1 sheet px, which is >= 9 hi-res px)
                lab64, k64, sz64 = comps(a >= 64); main64 = int(np.argmax(sz64)) + 1 if k64 else 0
                m['isl64_count'] = len(m['isl64']); m['isl128_count'] = len(m['isl128'])
                # holes
                for th in (128, 64):
                    mk = a >= th; hl = ndi.binary_fill_holes(mk) & ~mk; lab, k = ndi.label(hl)
                    m[f'hole{th}_game_px2'] = round(float(ndi.sum(hl, lab, range(1, k + 1)).max()) / G ** 2, 4) if k else 0.0
                # clip: any alpha on the border of the cell
                bd = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
                m['border_px'] = int((bd > 0).sum()); m['border_max_a'] = int(bd.max())
                # ground
                rows = np.nonzero((a >= 64).any(1))[0]; low = int(rows.max())
                below = low + 1 - ry
                if below > 0:
                    frac = a[low].max() / 255.0
                    m['ground_below_game_px'] = round(((below - 1) + frac) / G, 4)
                else: m['ground_below_game_px'] = round(below / G, 4)
                m['ground_rows_below_a64'] = int(max(0, below))
                r128 = np.nonzero((a >= 128).any(1))[0]
                m['top_game_px'] = round((ry - r128.min()) / G, 3); m['height_a128_game_px'] = round((r128.max() - r128.min() + 1) / G, 3)
                m['lowest_a128_above_ground_game_px'] = round((ry - (r128.max() + 1)) / G, 3)
                m['md5'] = __import__('hashlib').md5(c.tobytes()).hexdigest()
                rec['cells'].append(m)
            res['records'][key] = rec
S = {}
for fig in SJ['figures']:
    cells = [(k, c) for k, r in res['records'].items() if k.startswith(fig + '/') for c in r['cells'] if not c.get('empty')]
    S[fig] = {'cells': len(cells), 'empty_cells': sum(1 for k, r in res['records'].items() if k.startswith(fig + '/') for c in r['cells'] if c.get('empty')),
              'size_bad': [k for k, r in res['records'].items() if k.startswith(fig + '/') and not r['size_ok']],
              'islands64': [(k, c['n'], c['isl64']) for k, c in cells if c['isl64']],
              'islands128': [(k, c['n'], c['isl128']) for k, c in cells if c['isl128']],
              'hole128_max': max(c['hole128_game_px2'] for k, c in cells), 'hole128_gt_0.5': [(k, c['n'], c['hole128_game_px2']) for k, c in cells if c['hole128_game_px2'] > 0.5],
              'hole128_gt_0': [(k, c['n'], c['hole128_game_px2']) for k, c in cells if c['hole128_game_px2'] > 0],
              'border': [(k, c['n'], c['border_px'], c['border_max_a']) for k, c in cells if c['border_px']],
              'ground_max_game_px': max(c['ground_below_game_px'] for k, c in cells),
              'ground_gt_0.40': [(k, c['n'], c['ground_below_game_px']) for k, c in cells if c['ground_below_game_px'] > 0.40],
              'top_max_game_px': max(c['top_game_px'] for k, c in cells)}
res['summary'] = S
OUT.write_text(json.dumps(res, indent=0))
for fig, s in S.items():
    print(fig, {k: (v if not isinstance(v, list) else (len(v), v[:12])) for k, v in s.items()})

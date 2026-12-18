import sys, os, numpy as np
sys.dont_write_bytecode = True
from PIL import Image
EV = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ev')
def sheet(k, idx, scale, cols, name):
    a = np.load(os.path.join(EV, f'current-{k}.npy')); b = np.load(os.path.join(EV, f'livelier-{k}.npy'))
    h, w = a.shape[1:3]; rows = []
    for src in (a, b):
        tiles = [Image.fromarray(src[i]).resize((w*scale, h*scale), Image.NEAREST) for i in idx]
        rows.append(tiles)
    n = len(idx); r = (n + cols - 1)//cols
    S = Image.new('RGB', (cols*(w*scale+4), 2*r*(h*scale+4)+10), (0, 60, 0))
    for j, i in enumerate(idx):
        c, rr = j % cols, j // cols
        S.paste(rows[0][j], (c*(w*scale+4), (2*rr)*(h*scale+4)))
        S.paste(rows[1][j], (c*(w*scale+4), (2*rr+1)*(h*scale+4)))
    S.save(os.path.join(EV, name))
k = sys.argv[1]; start, stop, step, scale, cols = map(int, sys.argv[2:7])
sheet(k, list(range(start, stop, step)), scale, cols, f'sheet-{k}-{start}-{stop}-{step}-x{scale}.png')

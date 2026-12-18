"""plates-v4b: plate diagnostics sheet: RGBA over magenta | alpha>=16 components (minor ones red) | rest visibility (green = shown at rest).
usage: python pview.py <images dir> <vis dir> <out png> <skin/plate> ...   (plate like side/stub-L)"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
IM, VIS, OUT = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
rows = []
def vis_of(pl):
    skin = pl.split('/')[0]; f = VIS / f'vis__{skin}__{pl.replace("/", "__")}.raw'
    j = json.loads(f.with_suffix('.json').read_text()); return np.frombuffer(f.read_bytes(), np.uint8).reshape(j['h'], j['w'])
for pl in sys.argv[4:]:
    a = np.asarray(Image.open(IM / f'{pl}.png').convert('RGBA')).astype(float); A = a[..., 3:4] / 255
    mag = np.array([255, 0, 255.]); c1 = a[..., :3] * A + mag * (1 - A)
    lab, n = ndi.label(a[..., 3] >= 16, structure=np.ones((3, 3))); sz = ndi.sum(np.ones(lab.shape), lab, range(1, n + 1)) if n else []
    c2 = np.full(a.shape[:2] + (3,), 30.); main = int(np.argmax(sz)) + 1 if n else 0
    c2[lab == main] = [200, 200, 200]; minor = (lab > 0) & (lab != main); c2[ndi.binary_dilation(minor, iterations=2)] = [255, 0, 0]
    v = vis_of(pl) > 0; c3 = c1 * 0.5; c3[v] = c3[v] * 0.5 + np.array([0, 160, 0])
    c3[(a[..., 3] > 0) & ~v] += np.array([60, 0, 60]) * 0
    row = np.concatenate([c1, np.full((a.shape[0], 6, 3), 255.), c2, np.full((a.shape[0], 6, 3), 255.), c3], 1)
    s = 3 if a.shape[0] < 200 else 2
    rows.append(np.kron(row, np.ones((s, s, 1))))
    print(pl, a.shape[1], a.shape[0], 'components a>=16', n, 'sizes', sorted(map(int, sz))[:-1][:12], 'rest-visible share of a>0', round(float(v[a[..., 3] > 0].mean()), 3))
W = max(r.shape[1] for r in rows); rows = [np.pad(r, ((0, 10), (0, W - r.shape[1]), (0, 0)), constant_values=255) for r in rows]
Image.fromarray(np.concatenate(rows, 0).clip(0, 255).astype(np.uint8)).save(OUT)

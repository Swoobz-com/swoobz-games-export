"""plates-v4b: overlay located cut-run texels (red) and island texels (yellow) on each plate; hidden-at-rest texels tinted blue.
usage: python cutview.py <images dir> <vis dir> <locate json> <out png> [plates...]"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
IM, VIS, LOC, OUT = Path(sys.argv[1]), Path(sys.argv[2]), json.loads(Path(sys.argv[3]).read_text()), sys.argv[4]
pls = sys.argv[5:]
rows = []
for pl in pls:
    skin = pl.split('/')[0]; f = VIS / f'vis__{skin}__{pl.replace("/", "__")}.raw'; j = json.loads(f.with_suffix('.json').read_text())
    v = np.frombuffer(f.read_bytes(), np.uint8).reshape(j['h'], j['w']) > 0
    a = np.asarray(Image.open(IM / f'{pl}.png').convert('RGBA')).astype(float); A = a[..., 3:4] / 255
    c = a[..., :3] * A + np.array([40, 40, 40.]) * (1 - A)
    hid = (a[..., 3] > 0) & ~v; c[hid] = c[hid] * 0.5 + np.array([0, 60, 160])
    n = 0
    for k, col in (('cuts', [255, 0, 0]), ('islands', [255, 255, 0])):
        for e in LOC[k]:
            for x, y in e['texels'].get(pl, []):
                if 0 <= y < c.shape[0] and 0 <= x < c.shape[1]: c[y, x] = col; n += 1
    print(pl, 'marked', n)
    rows.append(np.kron(c, np.ones((3, 3, 1))))
W = max(r.shape[1] for r in rows); rows = [np.pad(r, ((0, 10), (0, W - r.shape[1]), (0, 0)), constant_values=255) for r in rows]
Image.fromarray(np.concatenate(rows, 0).clip(0, 255).astype(np.uint8)).save(OUT)

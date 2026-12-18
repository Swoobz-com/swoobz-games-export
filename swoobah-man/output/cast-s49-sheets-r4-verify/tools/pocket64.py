"""gateotty s49 r4: the NEW alpha<64 enclosed pockets on the sheets (hole64 grew on idle_break_b/front f4 0 -> 3.18 and hit/front f5 0.33 -> 1.84 game
px^2). Per cell r3 vs r4: every 8-connected enclosed a<64 region of the a>=64 mask, its area (game px^2), its alpha range, the share of it that
is a<128-open (i.e. it is a notch at a>=128: reaches the outside through a<128 px), and what shows at game size (min alpha over the pocket
at game size, 9 phases). Picture: r3 | r4 per cell at sheet res x4 on a dark floor, pocket px magenta (r4) / cyan (r3); r4 at game size x10.
usage: pocket64.py <output dir> <out json> <out png> rec:n ..."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
O = Path(sys.argv[1]); SJ = {r: json.loads((O / f'cast-s49-sheets-{r}' / 'sheets.json').read_text(encoding='utf-8')) for r in ('r3', 'r4')}
G = float(SJ['r4']['s49']['sheet_px_per_game_px']); DARK = np.array([38, 34, 52], np.float32)
def cell(r, clip, n):
    s = SJ[r]['figures']['thief']['clips'][clip]['front']; im = np.asarray(Image.open(O / f'cast-s49-sheets-{r}' / s['file']).convert('RGBA')).astype(np.float32)
    cw = s['cell'][0]; return im[:, n * cw:(n + 1) * cw]
def comp(c, bg=DARK):
    a = c[..., 3:4] / 255.0; return c[..., :3] * a + bg * (1 - a)
def pockets(c):
    a = c[..., 3]; mk = a >= 64; hl = ndi.binary_fill_holes(mk) & ~mk; lab, k = ndi.label(hl, structure=np.ones((3, 3)))
    out = []
    for i in range(1, k + 1):
        m = lab == i; out.append({'sheet_px': int(m.sum()), 'game_px2': round(float(m.sum()) / G ** 2, 3), 'alpha': [int(a[m].min()), int(a[m].max())],
                                  'centroid_sheet': [round(float(np.nonzero(m)[1].mean()), 1), round(float(np.nonzero(m)[0].mean()), 1)]})
    return out, hl
def to_game(c, ph=(0, 0)):
    up = np.repeat(np.repeat(c, 8, 0), 8, 1); B = int(round(8 * G)); oy, ox = int(ph[1] * 8), int(ph[0] * 8); up = up[oy:, ox:]
    H2, W2 = up.shape[0] // B, up.shape[1] // B; up = up[:H2 * B, :W2 * B]; a = up[..., 3:4] / 255.0
    pm = np.concatenate([up[..., :3] * a, up[..., 3:4]], -1); g = pm.reshape(H2, B, W2, B, 4).mean((1, 3))
    A = np.maximum(g[..., 3:4] / 255.0, 1e-6); out = g.copy(); out[..., :3] = np.where(g[..., 3:4] > 0, g[..., :3] / A, 0); return out, B / 8.0, (oy / 8, ox / 8)
res = {}; rows = []
for spec in sys.argv[4:]:
    clip, n = spec.split(':'); n = int(n); e = {}
    for r in ('r3', 'r4'):
        c = cell(r, clip, n); P, hl = pockets(c); e[r] = P
        if r == 'r4':
            for p in P:
                vis = []
                for ph in [(x, y) for x in (0, 0.8, 1.6) for y in (0, 0.8, 1.6)]:
                    g, B, (oy, ox) = to_game(c, ph); gy, gx = int((p['centroid_sheet'][1] - oy) / B), int((p['centroid_sheet'][0] - ox) / B); vis.append(round(float(g[gy, gx, 3]), 1))
                p['alpha_1x_at_centroid_phases'] = [min(vis), max(vis)]
        if r == 'r3': t3 = comp(c); t3[hl] = [0, 255, 255]
        else: t4 = comp(c); t4[hl] = [255, 0, 255]; g, B, _ = to_game(c); gg = np.repeat(np.repeat(comp(g), 10, 0), 10, 1)
    res[spec] = e
    y0, y1 = 10, 90
    row = [np.repeat(np.repeat(t3[y0:y1], 4, 0), 4, 1), np.full((320, 6, 3), 255.0), np.repeat(np.repeat(t4[y0:y1], 4, 0), 4, 1), np.full((320, 6, 3), 255.0)]
    gpad = np.full((320, gg.shape[1], 3), 20.0); gc = gg[int(y0 / G * 10):int(y0 / G * 10) + 320]; gpad[:gc.shape[0]] = gc; row.append(gpad)
    rows.append(np.concatenate(row, 1)); rows.append(np.full((6, rows[-1].shape[1], 3), 255.0))
Image.fromarray(np.clip(np.concatenate(rows, 0), 0, 255).astype(np.uint8)).save(sys.argv[3])
Path(sys.argv[2]).write_text(json.dumps(res, indent=1))
for k, v in res.items(): print(k, 'r3', v['r3'], '\n   r4', v['r4'])

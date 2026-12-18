"""gateotty s49 r4: the one F_stub-L X3 run (idle_break_b/front f10, outer mitt contour near the tip). Same WINDOW (+-1.6 game px around the
f10 run centroid, game xy) on f8-f12 of MY raw renders:
  12x  rim contrast (edge minus inside luma at EDT depth 5, top slot = F_stub-L), median in the window vs the rest of the F_stub-L outline (> 3 px away)
  1x   box-down (4 phases): median luma of the outline 1x px in the window minus the rest of the stub outline; and max |d luma| of the window
       between consecutive frames at 1x (does f10 stand out from f9 / f11 on the screen?)
  sheet the SAME from the shipped sheet cells (what the game draws), game-size area resample, dark floor
Picture: rows f8..f12; columns 12x crop | 1x x12 nearest | sheet cell at game size x12 nearest (dark floor).
usage: x3_f10.py <scratch> <raw json> <r4 dir> <out json> <out png>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down
S = Path(sys.argv[1]); RG = json.loads(Path(sys.argv[2]).read_text())['thief']; R4 = Path(sys.argv[3])
SJ = json.loads((R4 / 'sheets.json').read_text(encoding='utf-8')); rec = SJ['figures']['thief']['clips']['idle_break_b']['front']; G = float(SJ['s49']['sheet_px_per_game_px'])
pids = [c['pid'] for c in rec['s49']['cells']]; D = RD(S / 'r' / 'thief-new'); SS = 12; EI = np.ones((3, 3), bool)
luma = lambda g: 0.2126 * g[..., 0] + 0.7152 * g[..., 1] + 0.0722 * g[..., 2]
run = [r for r in RG[pids[10]]['cut_runs'] if r['slot'] == 'F_stub-L' and r['DEFECT']][0]; cx, cy = run['xy_game']
DARK = np.array([38, 34, 52], np.float32)
def comp(c, bg=DARK):
    a = c[..., 3:4] / 255.0; return c[..., :3] * a + bg * (1 - a)
res = {'run_f10': run, 'frames': {}}; pics = []; L1 = {}
sheet = np.asarray(Image.open(R4 / rec['file']).convert('RGBA')).astype(np.float32); cw, ch = rec['cell']; rx, ry = rec['root']
def to_game(c):
    up = np.repeat(np.repeat(c, 8, 0), 8, 1); B = int(round(8 * G)); H2, W2 = up.shape[0] // B, up.shape[1] // B; up = up[:H2 * B, :W2 * B]
    a = up[..., 3:4] / 255.0; pm = np.concatenate([up[..., :3] * a, up[..., 3:4]], -1); g = pm.reshape(H2, B, W2, B, 4).mean((1, 3))
    A = np.maximum(g[..., 3:4] / 255.0, 1e-6); out = g.copy(); out[..., :3] = np.where(g[..., 3:4] > 0, g[..., :3] / A, 0); return out, B / 8.0
for n in range(8, 13):
    p = pids[n]; rgba = D.rgba(p); b128, b64, top, fl = D.bits(p); a = rgba[..., 3]; mk = a >= 128; sil = mk & ~ndi.binary_erosion(mk, structure=EI)
    sidx = D.sidx['F_stub-L']; topm = top == sidx; L = luma(rgba.astype(np.float32))
    X, Y = D.RX + cx * SS, D.RY - cy * SS; yy, xx = np.mgrid[:D.H, :D.W]; win = (np.abs(xx - X) <= 1.6 * SS) & (np.abs(yy - Y) <= 1.6 * SS)
    dist = ndi.distance_transform_edt(topm); ring = topm & (dist >= 4.5) & (dist < 5.5); _, idx = ndi.distance_transform_edt(~ring, return_indices=True)
    edge = sil & topm; c = np.full(L.shape, np.nan, np.float32); ey, ex = np.nonzero(edge); c[ey, ex] = L[ey, ex] - L[idx[0][ey, ex], idx[1][ey, ex]]
    far = edge & ~ndi.binary_dilation(win, iterations=36)
    e = {'hidden_px_in_window': int((edge & win & ((fl & 8) > 0)).sum()), 'edge_px_in_window': int((edge & win).sum()),
         'rim12_window': round(float(np.nanmedian(c[edge & win])), 1) if (edge & win).any() else None, 'rim12_rest': round(float(np.nanmedian(c[far])), 1),
         'runs_listed': [(r['len'], r['drop_k5'], r['xy_game']) for r in RG[p]['cut_runs'] if r['slot'] == 'F_stub-L']}
    vals = []
    for ph in [(0, 0), (6, 0), (0, 6), (6, 6)]:
        g = down(rgba, SS, ph); Lg = luma(g)
        def cells(mask):
            mm = mask[ph[1]:, ph[0]:]; H2, W2 = mm.shape[0] // SS, mm.shape[1] // SS; return mm[:H2 * SS, :W2 * SS].reshape(H2, SS, W2, SS).any((1, 3))
        rc = cells(edge & win); fc = cells(far) & ~rc
        if rc.any(): vals.append(round(float(np.median(Lg[rc]) - np.median(Lg[fc])), 1))
        if ph == (0, 0): L1[n] = (comp(g), cells(win))
    e['luma1x_window_minus_rest'] = vals
    # sheet cell at game size
    cell = sheet[:, n * cw:(n + 1) * cw]; gg, B = to_game(cell); gx, gy = (rx + cx * G) / B, (ry - cy * G) / B
    e['sheet_game_window_rgb_mean'] = [round(float(v), 1) for v in comp(gg)[int(gy) - 2:int(gy) + 3, int(gx) - 2:int(gx) + 3].reshape(-1, 3).mean(0)]
    res['frames'][n] = e
    # picture
    y0, x0 = int(Y - 3 * SS), int(X - 3 * SS); crop = comp(rgba[y0:y0 + 6 * SS, x0:x0 + 6 * SS].astype(np.float32)); crop[(edge & ((fl & 8) > 0))[y0:y0 + 6 * SS, x0:x0 + 6 * SS]] = [255, 0, 255]
    g1 = L1[n][0]; gy1, gx1 = int(Y // SS), int(X // SS); g1c = g1[gy1 - 3:gy1 + 3, gx1 - 3:gx1 + 3]; g1c = np.repeat(np.repeat(g1c, SS, 0), SS, 1)
    sg = comp(gg)[int(gy) - 3:int(gy) + 3, int(gx) - 3:int(gx) + 3]; sg = np.repeat(np.repeat(sg, SS, 0), SS, 1)
    pics.append(np.concatenate([crop, np.full((72, 4, 3), 255.0), g1c, np.full((72, 4, 3), 255.0), sg], 1))
    res['frames'][n]['_w1x'] = L1[n][0][gy1 - 2:gy1 + 3, gx1 - 2:gx1 + 3]
# consecutive-frame change of the 1x window
for n in range(9, 13):
    a, b = res['frames'][n - 1].pop('_w1x') if n == 9 else prev, res['frames'][n]['_w1x']
    res['frames'][n]['max_dluma_1x_vs_prev'] = round(float(np.abs(luma(a) - luma(b)).max()), 1); prev = b
for n in res['frames']: res['frames'][n].pop('_w1x', None)
pic = np.concatenate([np.concatenate([p, np.full((4, p.shape[1], 3), 255.0)], 0) for p in pics], 0)
Image.fromarray(np.clip(pic, 0, 255).astype(np.uint8)).resize((pic.shape[1] * 2, pic.shape[0] * 2), Image.NEAREST).save(sys.argv[5])
Path(sys.argv[4]).write_text(json.dumps(res, indent=1, default=str))
for n, e in res['frames'].items(): print(n, e)

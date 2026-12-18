"""S11 · artotty round-1 acceptance metrics on a 2752x1536 desktop plate (backdrop px). Usage: python _s11/plate_metrics.py <plate.png> [...]"""
import sys, json, numpy as np, cv2
from PIL import Image
WM = np.array(Image.open('C:/Users/Erstr/swoobz-archive/keno-s11-art/water_mask_d14.png').getchannel('A').resize((2752, 1536), Image.NEAREST)) >= 128
def metrics(p):
    I = np.array(Image.open(p).convert('RGB')).astype(np.float32); L = I @ [.299, .587, .114]
    hsv = cv2.cvtColor(I.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue = hsv[..., 0] * 360 / 256; sat = hsv[..., 1] / 255
    box = lambda x0, y0, x1, y1: np.s_[y0:y1, x0:x1]
    board = np.zeros_like(WM); board[box(877, 470, 1875, 1270)] = True; board &= WM
    r = {'sat_mean': sat.mean(), 'luma_std': L.std(), 'water_luma_at_1376_1000': L[box(1356, 980, 1396, 1020)].mean(),
         'board_hue_mean': hue[board].mean(), 'board_b_ge_g_share': (I[..., 2][board] >= I[..., 1][board]).mean(), 'board_luma_std': L[board].std(), 'board_luma_mean': L[board].mean()}
    for n, b in {'TL': (0, 0, 200, 200), 'TR': (2552, 0, 2752, 200), 'BL': (0, 1336, 200, 1536), 'BR': (2552, 1336, 2752, 1536)}.items(): r['corner_' + n] = L[box(*b)].mean()
    ed = {'L': L[:, :100].mean(), 'R': L[:, -100:].mean(), 'T': L[:100, :].mean(), 'B': L[-100:, :].mean()}
    for k, v in ed.items(): r['edge_' + k] = v
    r['centre_over_edge'] = L[box(1100, 600, 1650, 1000)].mean() / np.mean(list(ed.values()))
    wl = box(450, 500, 700, 900); wr = box(2050, 700, 2300, 1000)
    r['wallwater_L'] = L[wl][WM[wl]].mean(); r['wallwater_R'] = L[wr][WM[wr]].mean()
    for n, b in {'ghostL': (877, 530, 1100, 600), 'ghostR': (1650, 530, 1875, 600)}.items():
        s = L[box(*b)]; r[n + '_luma<150_share'] = (s < 150).mean(); r[n + '_p5'] = np.percentile(s, 5)
    return {k: round(float(v), 3) for k, v in r.items()}
for p in sys.argv[1:]: print(p.split('/')[-1], json.dumps(metrics(p)))

"""plates-v4b board helper: a 12x render (140 x 128 game px canvas, root at 70,108) -> a tile on the characterpacman board plate
(lane cell of plates-v2/board/board.json, 22.5 game px per tile as proof-r3 compose.py), at 1x (box-down 12, one resample) or at N x
(1x tile upscaled NEAREST, so 3x/8x show exactly the 1x pixels). Also L*a*b* helpers."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
CAST = Path(__file__).resolve().parents[2]; SWM = CAST.parents[1]
BJ = json.loads((CAST / 'plates-v2' / 'board' / 'board.json').read_text())
PLATE = Image.open(SWM / 'characterpacman' / 'board-plate-XL.png').convert('RGB')
TILE = 22.5
def down12(rgba, ph=(0, 0)):
    a = rgba[ph[1]:, ph[0]:].astype(np.float32); H2, W2 = a.shape[0] // 12, a.shape[1] // 12; a = a[:H2 * 12, :W2 * 12]
    al = a[..., 3:4] / 255; pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    return pm.reshape(H2, 12, W2, 12, 4).mean((1, 3))          # premultiplied rgb + alpha (0..255)
def board_bg(W, H, where='lane', root=(70, 108)):
    cell = BJ['cells'][where]; cx, cy = cell['centre_plate_px']; k = TILE / cell['cell_plate_px']
    # root (feet) sits 0.3 tile below the cell centre
    x0 = cx - root[0] / k; y0 = cy + 0.3 * cell['cell_plate_px'] - root[1] / k
    bg = PLATE.crop((int(round(x0)), int(round(y0)), int(round(x0 + W / k)), int(round(y0 + H / k)))).resize((W, H), Image.LANCZOS)
    return np.asarray(bg).astype(np.float32)
def on_board(rgba12, where='lane', ph=(0, 0), crop=None):
    pm = down12(rgba12, ph); H, W = pm.shape[:2]; bg = board_bg(W, H, where)
    out = pm[..., :3] + bg * (1 - pm[..., 3:4] / 255)
    if crop: x0, y0, x1, y1 = crop; out = out[y0:y1, x0:x1]
    return out
def nearest(img, m): return np.kron(img, np.ones((m, m, 1)))
def srgb_to_L(rgb):
    c = rgb / 255.0; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 0.008856, 116 * np.cbrt(Y) - 16, 903.3 * Y)

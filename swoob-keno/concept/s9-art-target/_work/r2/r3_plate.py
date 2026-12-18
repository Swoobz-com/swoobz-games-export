"""Round-3 plate stage (copied from compose_r2.py stages 1-3): empty AI plate + ship edits + water regrade + contact layer + keyed hero objects placed in the
preview's own boxes + rings + the real numeral layer + the production UI captured after the same forced draw.
Writes r2_plate_graded.png, r2_board.png (no UI), r2_final.png, r2_geometry.json
"""
import json
import numpy as np, cv2
from PIL import Image

W, H = 1920, 1080
cells = json.load(open('M_cells.json'))
PICKS = [3, 13, 18, 27, 31, 36]
HIT = 22
rng = np.random.default_rng(7)
geo = {'rafts': {}, 'boats': {}, 'chest': None}

def load(p): return np.array(Image.open(p).convert('RGB')).astype(np.float32)
def loada(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)

# ---------- 1. plate + ships ----------
plate = load('plate_empty_aligned.png')
for name, box in [('L', (480, 70, 850, 390)), ('R', (1090, 40, 1420, 390))]:
    s = load(f'ship_{name}_aligned.png'); x0, y0, x1, y1 = box
    m = np.ones((y1 - y0, x1 - x0), np.float32); f = 24
    m[:f] *= np.linspace(0, 1, f)[:, None]; m[-f:] *= np.linspace(1, 0, f)[:, None]
    m[:, :f] *= np.linspace(0, 1, f)[None]; m[:, -f:] *= np.linspace(1, 0, f)[None]
    plate[y0:y1, x0:x1] = plate[y0:y1, x0:x1] * (1 - m[..., None]) + s * m[..., None]

# ---------- 2. water regrade ----------
u8 = plate.clip(0, 255).astype(np.uint8)
hsv = cv2.cvtColor(u8, cv2.COLOR_RGB2HSV).astype(np.float32)
water = ((hsv[..., 0] >= 68) & (hsv[..., 0] <= 108) & (hsv[..., 1] >= 35) & (hsv[..., 2] >= 60)).astype(np.uint8)
water = cv2.morphologyEx(water, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
water = cv2.morphologyEx(water, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
# the harbour basin is one big component; keep components larger than 2000 px (harbour + outside sea)
n, lab, st, _ = cv2.connectedComponentsWithStats(water, 8)
wm = np.zeros_like(water)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 2000: wm[lab == i] = 1
Image.fromarray(wm * 255).save('r3_water_mask.png')
dist = cv2.distanceTransform(wm, cv2.DIST_L2, 5)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
Y = 0.299 * plate[..., 0] + 0.587 * plate[..., 1] + 0.114 * plate[..., 2]
detail = Y - cv2.GaussianBlur(Y, (0, 0), 14)
LIGHT = np.array([108, 212, 218], np.float32)      # under the board, luma ~178 before detail
SHALLOW = np.array([150, 218, 218], np.float32)    # near the beach
WALL = np.array([30, 112, 130], np.float32)        # along walls and bastions
SEA = np.array([48, 138, 158], np.float32)         # outside the fort
# distance OUTSIDE the board rectangle (0 inside): light under the board, darker teal towards the walls
BX0, BX1, BY0, BY1 = 540, 1380, 345, 926   # r3: the x1.12 board rectangle
dx = np.maximum(np.maximum(BX0 - xx, xx - BX1), 0); dy = np.maximum(np.maximum(BY0 - yy, yy - BY1), 0)
d_out = np.hypot(dx, dy)
s_out = np.clip(d_out / 150.0, 0, 1); s_out = s_out * s_out * (3 - 2 * s_out)
col = LIGHT[None, None] * (1 - s_out[..., None]) + WALL * s_out[..., None]
w_edge = np.exp(-dist / 45.0)                         # extra darkening hugging walls
col = col * (1 - 0.5 * w_edge[..., None]) + WALL * 0.5 * w_edge[..., None]
w_shallow = np.exp(-(((xx - 960) / 330) ** 2 + ((yy - 322) / 55) ** 2))
col = col * (1 - w_shallow[..., None]) + SHALLOW * w_shallow[..., None]
# outside the fort (sea beyond the walls): the water components that do not touch the board rectangle
nb, labw = cv2.connectedComponents(wm, connectivity=8)
harbour_id = labw[660, 960]
outside = ((labw != harbour_id) & (wm > 0)).astype(np.float32)
w_sea = cv2.GaussianBlur(outside, (0, 0), 6)[..., None]
col = col * (1 - w_sea) + SEA * w_sea
colY = 0.299 * col[..., 0] + 0.587 * col[..., 1] + 0.114 * col[..., 2]
graded = col * (1 + 1.25 * detail[..., None] / np.maximum(colY[..., None], 1))
# keep a trace of the original (reflections of ships and walls) but hue-corrected: b >= g
orig = plate.copy(); orig[..., 2] = np.maximum(orig[..., 2], orig[..., 1] + 4)
refl = np.clip(np.abs(Y - cv2.GaussianBlur(Y, (0, 0), 40)) / 40, 0, 1) * 0.35     # strong local structure = reflections
mixw = (0.10 + refl)[..., None]
graded = graded * (1 - mixw) + orig * mixw
graded[..., 2] = np.maximum(graded[..., 2], graded[..., 1])
wsoft = cv2.GaussianBlur(wm.astype(np.float32), (0, 0), 1.5)[..., None]
plate = plate * (1 - wsoft) + graded * wsoft

# ---------- 3. flare cap, cool darks ----------
Y = 0.299 * plate[..., 0] + 0.587 * plate[..., 1] + 0.114 * plate[..., 2]
corner = np.clip(1 - np.hypot(xx / 700, yy / 420), 0, 1) ** 0.5
cap = np.where(Y > 190, 190 / np.maximum(Y, 1), 1.0)
k = 1 - corner * (1 - cap)
plate *= k[..., None]
Y = 0.299 * plate[..., 0] + 0.587 * plate[..., 1] + 0.114 * plate[..., 2]
plate[..., 2] += 6 * np.clip(1 - Y / 80, 0, 1)
Image.fromarray(plate.clip(0, 255).astype(np.uint8)).save('r3_plate_graded.png')


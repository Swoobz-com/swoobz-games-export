"""Round-2 composite: empty AI plate + ship edits + water regrade + contact layer + keyed hero objects placed in the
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
Image.fromarray(wm * 255).save('r2_water_mask.png')
dist = cv2.distanceTransform(wm, cv2.DIST_L2, 5)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
Y = 0.299 * plate[..., 0] + 0.587 * plate[..., 1] + 0.114 * plate[..., 2]
detail = Y - cv2.GaussianBlur(Y, (0, 0), 14)
LIGHT = np.array([108, 212, 218], np.float32)      # under the board, luma ~178 before detail
SHALLOW = np.array([150, 218, 218], np.float32)    # near the beach
WALL = np.array([30, 112, 130], np.float32)        # along walls and bastions
SEA = np.array([48, 138, 158], np.float32)         # outside the fort
# distance OUTSIDE the board rectangle (0 inside): light under the board, darker teal towards the walls
BX0, BX1, BY0, BY1 = 585, 1335, 400, 925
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
Image.fromarray(plate.clip(0, 255).astype(np.uint8)).save('r2_plate_graded.png')

# ---------- 4. object geometry from the preview's own layers ----------
def comps(layer_path, dil=3):
    a = loada(layer_path)[..., 3]
    m = (a > 20).astype(np.uint8)
    md = cv2.dilate(m, np.ones((dil, dil), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(md, 8)
    return a, lab, st

def cell_box(lab, st, n_cell, ymin=None):
    x, y, w, h, v = cells[str(n_cell)]
    best = None
    for i in range(1, st.shape[0]):
        bx, by, bw, bh, ar = st[i]
        cx, bot = bx + bw / 2, by + bh
        if x - 6 <= cx <= x + w + 6 and y - 20 <= bot <= y + h + 30 and ar > 150:
            if best is None or ar > st[best, 4]: best = i
    bx, by, bw, bh, _ = st[best]
    return [int(bx), int(by), int(bw), int(bh)]

_, labR, stR = comps('M_rafts.png')
_, labB, stB = comps('M_boats.png', 7)
chA = loada('M_chest.png'); chA[:, :1045] = 0; chA[:595] = 0; chA[705:] = 0; chA[:, 1148:] = 0
ys, xs = np.nonzero(chA[..., 3] > 20)
chest_box = [int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)]

def crop_alpha(img):
    a = img[..., 3]; ys, xs = np.nonzero(a > 8)
    return img[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

sheet = loada('k_rafts_b.png')
colsum = (sheet[..., 3] > 20).sum(0)
occ = colsum > 0
# split the sheet into three rafts at the two widest empty column runs
runs, start = [], None
for x_, o in enumerate(occ):
    if not o and start is None: start = x_
    if o and start is not None: runs.append((start, x_)); start = None
inner = sorted([r for r in runs if r[0] > 0], key=lambda r: r[1] - r[0], reverse=True)[:2]
cuts = sorted([(r[0] + r[1]) // 2 for r in inner])
variants = {'a': crop_alpha(sheet[:, :cuts[0]]), 'b': crop_alpha(sheet[:, cuts[0]:cuts[1]]), 'c': crop_alpha(sheet[:, cuts[1]:])}
boat = crop_alpha(loada('k_boat_a.png'))
# small readability lift for the play boat at game size (+8 % value, +12 % saturation)
_b = boat[..., :3]; _m = _b.mean(-1, keepdims=True)
boat[..., :3] = np.clip((_m + (_b - _m) * 1.12) * 1.08, 0, 255)
chest = crop_alpha(loada('k_chest.png'))

def resized(sprite, w, h):
    return np.array(Image.fromarray(sprite.clip(0, 255).astype(np.uint8), 'RGBA').resize((max(1, w), max(1, h)), Image.LANCZOS)).astype(np.float32)

# ---------- 5. contact layer (under the objects) ----------
shadow = np.zeros((H, W), np.float32); foam = np.zeros((H, W), np.float32)
def contact(bx, by, bw, bh, kind):
    cx, bot = bx + bw / 2, by + bh
    if kind == 'raft':   fx, fy, ax, ay = cx, bot - 0.32 * bh, 0.58 * bw, 0.40 * bh
    elif kind == 'boat': fx, fy, ax, ay = cx, bot - 0.14 * bh, 0.46 * bw, 0.13 * bh
    else:                fx, fy, ax, ay = cx, bot - 0.16 * bh, 0.56 * bw, 0.18 * bh
    cv2.ellipse(shadow, (int(fx + 5), int(fy + 5)), (int(ax * 1.07), int(ay * 1.1)), 0, 0, 360, 1.0, -1)
    ring = np.zeros_like(foam)
    # front arc only (the waterline in front of the object), hugging the bottom edge, broken by blobby noise
    cv2.ellipse(ring, (int(fx), int(bot - 0.10 * bh)), (int(0.52 * bw), int(max(3, 0.12 * bh))), 0, 15, 165, 1.0, 2)
    x0_, x1_ = max(0, int(bx - 20)), min(W, int(bx + bw + 20)); y0_, y1_ = max(0, int(by)), min(H, int(bot + 20))
    noise = cv2.GaussianBlur(rng.random((y1_ - y0_, x1_ - x0_)).astype(np.float32), (0, 0), 4)
    noise = (noise - noise.min()) / (noise.max() - noise.min() + 1e-6)
    ring[y0_:y1_, x0_:x1_] *= np.clip((noise - 0.35) * 4, 0, 1)
    ring[:y0_] = 0; ring[y1_:] = 0; ring[:, :x0_] = 0; ring[:, x1_:] = 0
    np.maximum(foam, ring, out=foam)

rects = json.load(open('M_rects.json'))
for n_ in range(1, 41):
    if n_ in PICKS or n_ == HIT: continue
    x, y, w, h = rects[str(n_)]['raft']
    geo['rafts'][n_] = [int(round(x)), int(round(y)), int(round(w)), int(round(h))]
for n_ in PICKS:
    hx, hy, hw, hh = rects[str(n_)]['hull']; rx, ry, rw, rh = rects[str(n_)]['rig']
    x0, y0, x1, y1 = min(hx, rx), min(hy, ry), max(hx + hw, rx + rw), max(hy + hh, ry + rh)
    geo['boats'][n_] = [int(round(x0)), int(round(y0)), int(round(x1 - x0)), int(round(y1 - y0))]
geo['chest'] = chest_box

for n_, b in geo['rafts'].items(): contact(*b, 'raft')
place_boats = {}
for n_, (bx, by, bw, bh) in geo['boats'].items():
    nh = bh; nw = int(round(nh * boat.shape[1] / boat.shape[0]))
    nx = int(round(bx + bw / 2 - nw / 2)); place_boats[n_] = (nx, by, nw, nh)
    contact(nx, by, nw, nh, 'boat')
bx, by, bw, bh = chest_box
cw = int(round(bh * chest.shape[1] / chest.shape[0])); cx0 = int(round(bx + bw / 2 - cw / 2))
place_chest = (cx0, by, cw, bh)
contact(*place_chest, 'chest')

img = plate.copy()
sh = cv2.GaussianBlur(shadow, (0, 0), 6) * 0.35
tint = np.array([30, 70, 80], np.float32) / 255
img = img * (1 - sh[..., None]) + img * tint * sh[..., None]
fo = cv2.GaussianBlur(foam, (0, 0), 1.0) * 0.45
img = img * (1 - fo[..., None]) + np.array([234, 246, 242], np.float32) * fo[..., None]

# gold light pool on the water around the hit chest (additive, under the chest)
pool = np.zeros((H, W), np.float32)
pcx, pcy = cx0 + cw / 2, by + bh * 0.92
cv2.ellipse(pool, (int(pcx), int(pcy)), (int(cw * 0.95), int(bh * 0.42)), 0, 0, 360, 1.0, -1)
pool = cv2.GaussianBlur(pool, (0, 0), 16)
pw = (np.clip(pool * 1.1, 0, 1) * 0.72)[..., None]
img = img * (1 - pw) + np.array([255, 188, 96], np.float32) * pw

def paste(dst, sprite, x, y):
    h, w = sprite.shape[:2]
    a = sprite[..., 3:4] / 255
    dst[y:y + h, x:x + w] = dst[y:y + h, x:x + w] * (1 - a) + sprite[..., :3] * a

aspect = {}
for n_, (bx, by, bw, bh) in geo['rafts'].items():
    v = cells[str(n_)][4]
    spr = variants[v]
    aspect[n_] = round((spr.shape[1] / spr.shape[0]) / (bw / bh), 3)
    paste(img, resized(spr, bw, bh), bx, by)
for n_, (x, y, w, h) in place_boats.items():
    paste(img, resized(boat, w, h), x, y)
paste(img, resized(chest, place_chest[2], place_chest[3]), place_chest[0], place_chest[1])

# drawn-miss rings from the preview (same frame)
rings = loada('M_rings.png'); a = rings[..., 3:4] / 255
img = img * (1 - a) + rings[..., :3] * a

# ---------- 6. vignette (corners x0.80, 1.0 within 500 px of the board centre) ----------
r = np.hypot(xx - 960, yy - 660); rmax = np.hypot(960, 660)
t = np.clip((r - 500) / (rmax - 500), 0, 1); t = t * t * (3 - 2 * t)
img *= (1 - 0.20 * t)[..., None]

# ---------- 7. numerals + badges (real layer, same frame) LAST, then UI ----------
nums = loada('M_nums.png'); a = nums[..., 3:4] / 255
board = img * (1 - a) + nums[..., :3] * a
Image.fromarray(board.clip(0, 255).astype(np.uint8)).save('r2_board.png')
ui = loada('game_ui_after_alpha.png'); a = ui[..., 3:4] / 255
final = board * (1 - a) + ui[..., :3] * a
Image.fromarray(final.clip(0, 255).astype(np.uint8)).save('r2_final.png')
geo['boats_placed'] = {k: list(v) for k, v in place_boats.items()}
geo['chest_placed'] = list(place_chest)
geo['raft_aspect_new_over_old'] = aspect
geo['sheet_cuts'] = cuts
json.dump(geo, open('r2_geometry.json', 'w'), indent=1)
print('rafts', len(geo['rafts']), 'boats', len(place_boats), 'chest', place_chest, 'aspect range', min(aspect.values()), max(aspect.values()))

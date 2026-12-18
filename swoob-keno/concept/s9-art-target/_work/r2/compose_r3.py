"""Round-3 composite ($0, no generation). Run from _work/r2/:
    python r3_plate.py      (plate + ships + water regrade for the x1.12 board rectangle -> r3_plate_graded.png)
    python compose_r3.py    (this file)
Inputs: r3_plate_graded.png, M_rects.json / M_cells.json (preview DOM rects, CSS px), k_rafts_b.png, k_boat_a.png,
k_chest.png (keyed hero objects), N_nums.png (preview numerals + badges captured at deviceScaleFactor 1.12, same frame),
game_ui_after_alpha.png (production UI after the same forced draw).
Board transform: every object/numeral position p -> 960,915 + (p - (960,915)) * F.
Writes r3_board.png, r3_final.png, r3_geometry.json, cells_r3.json (for finalize.py).
"""
import json, math
import numpy as np, cv2
from PIL import Image

F = 1.12
AX, AY = 960.0, 915.0
W, H = 1920, 1080
PICKS = [3, 13, 18, 27, 31, 36]
MIRROR = {13, 27, 36}
HIT = 22
rng = np.random.default_rng(2026)           # seeded tilt / offset: reproducible
cells = json.load(open('M_cells.json'))
rects = json.load(open('M_rects.json'))

def T(x, y): return AX + (x - AX) * F, AY + (y - AY) * F
def Tbox(b):
    x, y, w, h = b; x0, y0 = T(x, y); return [x0, y0, w * F, h * F]
def loada(p): return np.array(Image.open(p).convert('RGBA')).astype(np.float32)
def crop_alpha(img):
    ys, xs = np.nonzero(img[..., 3] > 8); return img[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
def to_pil(a): return Image.fromarray(a.clip(0, 255).astype(np.uint8), 'RGBA')

plate = np.array(Image.open('r3_plate_graded.png').convert('RGB')).astype(np.float32)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

# ---------------- sprites ----------------
sheet = loada('k_rafts_b.png')
occ = (sheet[..., 3] > 20).sum(0) > 0
runs, start = [], None
for x_, o in enumerate(occ):
    if not o and start is None: start = x_
    if o and start is not None: runs.append((start, x_)); start = None
inner = sorted([r for r in runs if r[0] > 0], key=lambda r: r[1] - r[0], reverse=True)[:2]
cuts = sorted([(r[0] + r[1]) // 2 for r in inner])
variants = {'a': crop_alpha(sheet[:, :cuts[0]]), 'b': crop_alpha(sheet[:, cuts[0]:cuts[1]]), 'c': crop_alpha(sheet[:, cuts[1]:])}

def seat_raft(spr):
    """lift the top faces ~15 %, darken the front edge where the logs meet the water (30 % multiply)."""
    s = spr.copy(); h = s.shape[0]
    t = np.linspace(0, 1, h)[:, None]
    lift = 1 + 0.15 * np.clip((0.72 - t) / 0.12, 0, 1)            # full lift above 60 % of the height
    front = 1 - 0.30 * np.clip((t - 0.86) / 0.14, 0, 1)            # bottom 14 %: down to x0.70
    s[..., :3] = np.clip(s[..., :3] * (lift * front)[..., None], 0, 255)
    return s
variants = {k: seat_raft(v) for k, v in variants.items()}

boat = crop_alpha(loada('k_boat_a.png'))
_b = boat[..., :3]; _m = _b.mean(-1, keepdims=True)
boat[..., :3] = np.clip((_m + (_b - _m) * 1.12) * 1.08, 0, 255)

# chest regrade: honey wood, gold coins, iron bands untouched
chest = crop_alpha(loada('k_chest.png'))
ch, cw_ = chest.shape[:2]
c = chest[..., :3]; al = chest[..., 3] > 128
R, G, B = c[..., 0], c[..., 1], c[..., 2]
lum = 0.299 * R + 0.587 * G + 0.114 * B
sat = c.max(-1) - c.min(-1)
fy = np.linspace(0, 1, ch)[:, None] * np.ones((1, cw_)); fx = np.ones((ch, 1)) * np.linspace(0, 1, cw_)[None]
iron = al & (sat < 28) & (lum < 120)
coin_zone = (fy > 0.50) & (fy < 0.80) & (fx > 0.10) & (fx < 0.90)
coins = al & coin_zone & (R > G) & (G > B) & (R - B > 55) & (lum > 80)
gems = al & coin_zone & ~coins & (sat > 60)
wood = al & ~iron & ~coins & ~gems & (R >= G) & (G >= B * 0.9)
brass = wood & (R - B > 70) & (lum > 110)                       # brass caps / lock: keep, do not re-wood them
wood &= ~brass
lid_int = wood & (fy < 0.46)
body = wood & (fy >= 0.46)
out = c.copy()
for m, tgt in [(lid_int, (130, 80, 45)), (body, (170, 110, 60))]:
    mean = c[m].mean(0); g = np.clip(np.array(tgt) / np.maximum(mean, 1), 0.6, 2.4)
    out[m] = np.clip(c[m] * g, 0, 255)
# coins: luminance -> gold ramp (dark 196,132,40 / mid 250,215,110 / high 255,245,190)
l = np.clip((lum[coins] - lum[coins].min()) / (np.ptp(lum[coins]) + 1e-6), 0, 1)[:, None]
dark, mid, high = np.array([196, 132, 40.]), np.array([250, 215, 110.]), np.array([255, 245, 190.])
out[coins] = np.where(l < 0.55, dark + (mid - dark) * (l / 0.55), mid + (high - mid) * ((l - 0.55) / 0.45))
# warm rim light on the lid's top edge
top = np.zeros_like(al); rows_top = np.argmax(al, axis=0)
for x_ in range(cw_):
    if al[:, x_].any(): top[rows_top[x_]:rows_top[x_] + max(3, ch // 90), x_] = True
out[top & al] = np.clip(out[top & al] * np.array([1.25, 1.15, 1.0]), 0, 255)
chest[..., :3] = out

# ---------------- placement ----------------
geo = {'F': F, 'anchor': [AX, AY], 'rafts': {}, 'boats': {}, 'chest': None}
placed = []                                                  # (sprite_rgba_float, cx, cy) after rotation
def rot(spr, deg, mirror=False):
    im = to_pil(spr)
    if mirror: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im = im.rotate(deg, resample=Image.BICUBIC, expand=True)
    return np.array(im).astype(np.float32)

for n in range(1, 41):
    if n in PICKS or n == HIT: continue
    bx, by, bw, bh = Tbox(rects[str(n)]['raft'])
    spr = variants[cells[str(n)][4]]
    s = min(bw / spr.shape[1], bh / spr.shape[0])              # uniform fit inside the preview box: no stretch
    nw, nh = int(round(spr.shape[1] * s)), int(round(spr.shape[0] * s))
    deg = float(rng.uniform(-2, 2)); dx = int(rng.integers(-2, 3)); dy = int(rng.integers(-2, 3))
    if n <= 8: dy = max(dy, 1)                                   # row 1: never lift toward the ship hulls
    small = np.array(to_pil(spr).resize((nw, nh), Image.LANCZOS)).astype(np.float32)
    r = rot(small, deg)
    cx, cy = bx + bw / 2 + dx, by + bh - nh / 2 + dy           # bottom-centre anchored in the box
    placed.append((r, cx, cy))
    geo['rafts'][n] = dict(box=[round(v, 1) for v in (bx, by, bw, bh)], size=[nw, nh], deg=round(deg, 2), dx=dx, dy=dy,
                           aspect_err=round(abs((nw / nh) / (spr.shape[1] / spr.shape[0]) - 1), 4))
for n in PICKS:
    hx, hy, hw, hh = rects[str(n)]['hull']; rx, ry, rw, rh = rects[str(n)]['rig']
    x0, y0, x1, y1 = min(hx, rx), min(hy, ry), max(hx + hw, rx + rw), max(hy + hh, ry + rh)
    bx, by, bw, bh = Tbox([x0, y0, x1 - x0, y1 - y0])
    nh = int(round(bh)); nw = int(round(nh * boat.shape[1] / boat.shape[0]))
    deg = float(rng.uniform(-2, 2))
    small = np.array(to_pil(boat).resize((nw, nh), Image.LANCZOS)).astype(np.float32)
    r = rot(small, deg, n in MIRROR)
    cx, cy = bx + bw / 2, by + nh / 2
    placed.append((r, cx, cy))
    geo['boats'][n] = dict(box=[round(v, 1) for v in (bx, by, bw, bh)], size=[nw, nh], deg=round(deg, 2), mirrored=n in MIRROR)
chA = loada('M_chest.png'); chA[:, :1045] = 0; chA[:595] = 0; chA[705:] = 0; chA[:, 1148:] = 0
ys, xs = np.nonzero(chA[..., 3] > 20)
bx, by, bw, bh = Tbox([xs.min(), ys.min(), xs.max() - xs.min() + 1, ys.max() - ys.min() + 1])
nh = int(round(bh)); nw = int(round(nh * chest.shape[1] / chest.shape[0]))
chest_s = np.array(to_pil(chest).resize((nw, nh), Image.LANCZOS)).astype(np.float32)
ccx, ccy = bx + bw / 2, by + nh / 2
CBY, CNW, CNH = by, nw, nh
geo['chest'] = dict(box=[round(v, 1) for v in (bx, by, bw, bh)], size=[nw, nh])

# ---------------- contact shadows + foam hugging the logs ----------------
shadow = np.zeros((H, W), np.float32); foam = np.zeros((H, W), np.float32)
def contact(cx, bot, w, h, kind):
    if kind == 'raft': fy_, ax, ay = bot - 0.30 * h, 0.56 * w, 0.36 * h
    elif kind == 'boat': fy_, ax, ay = bot - 0.13 * h, 0.44 * w, 0.12 * h
    else: fy_, ax, ay = bot - 0.15 * h, 0.54 * w, 0.17 * h
    cv2.ellipse(shadow, (int(cx + 5), int(fy_ + 5)), (int(ax * 1.07), int(ay * 1.1)), 0, 0, 360, 1.0, -1)
    ring = np.zeros_like(foam)
    fa = max(2, int(0.05 * h))                                 # foam arc: lowest point 1 px above the object's bottom edge
    cv2.ellipse(ring, (int(cx), int(bot - 1 - fa)), (int(0.50 * w), fa), 0, 12, 168, 1.0, 2)
    x0_, x1_ = max(0, int(cx - w)), min(W, int(cx + w)); y0_, y1_ = max(0, int(bot - h)), min(H, int(bot + 12))
    nz = cv2.GaussianBlur(rng.random((y1_ - y0_, x1_ - x0_)).astype(np.float32), (0, 0), 4)
    nz = (nz - nz.min()) / (np.ptp(nz) + 1e-6)
    keep = np.zeros_like(ring); keep[y0_:y1_, x0_:x1_] = np.clip((nz - 0.3) * 4, 0, 1)
    np.maximum(foam, ring * keep, out=foam)
for n, g in geo['rafts'].items():
    bx, by, bw, bh = g['box']; contact(bx + bw / 2 + g['dx'], by + bh + g['dy'], g['size'][0], g['size'][1], 'raft')
for n, g in geo['boats'].items():
    bx, by, bw, bh = g['box']; contact(bx + bw / 2, by + g['size'][1], g['size'][0], g['size'][1], 'boat')
contact(ccx, CBY + CNH, CNW, CNH, 'chest')
img = plate.copy()
sh = cv2.GaussianBlur(shadow, (0, 0), 6) * 0.35
img = img * (1 - sh[..., None]) + img * (np.array([30, 70, 80], np.float32) / 255) * sh[..., None]
fo = cv2.GaussianBlur(foam, (0, 0), 0.9) * 0.55
img = img * (1 - fo[..., None]) + np.array([234, 246, 242], np.float32) * fo[..., None]

# gold light pool on the water in front of / under the chest (target luma >= 215 just below the chest)
pool = np.zeros((H, W), np.float32)
cv2.ellipse(pool, (int(ccx), int(CBY + CNH * 0.95)), (int(CNW * 1.0), int(CNH * 0.46)), 0, 0, 360, 1.0, -1)
pool = cv2.GaussianBlur(pool, (0, 0), 14)
pw = (np.clip(pool * 1.35, 0, 1) * 0.93)[..., None]
img = img * (1 - pw) + np.array([255, 224, 146], np.float32) * pw

def paste(dst, spr, cx, cy):
    h, w = spr.shape[:2]; x0 = int(round(cx - w / 2)); y0 = int(round(cy - h / 2))
    a = spr[..., 3:4] / 255
    dst[y0:y0 + h, x0:x0 + w] = dst[y0:y0 + h, x0:x0 + w] * (1 - a) + spr[..., :3] * a
    return x0, y0
alpha_total = np.zeros((H, W), np.float32); obj_alpha = {}
for i, (spr, cx, cy) in enumerate(placed):
    x0, y0 = paste(img, spr, cx, cy)
    m = np.zeros((H, W), np.float32); m[y0:y0 + spr.shape[0], x0:x0 + spr.shape[1]] = spr[..., 3] / 255; obj_alpha[i] = m
x0c, y0c = paste(img, chest_s, ccx, ccy)
chest_alpha = np.zeros((H, W), np.float32); chest_alpha[y0c:y0c + CNH, x0c:x0c + CNW] = chest_s[..., 3] / 255

# coin glow: additive radial r 45 px, 35 %, at the coin heap (review point 1098,655 in the x1.00 frame)
gx, gy = T(1098, 655)
glow = np.exp(-(((xx - gx) ** 2 + (yy - gy) ** 2) / (2 * (45 * F / 2) ** 2)))
img += glow[..., None] * np.array([255, 210, 120], np.float32) * 0.35

# vignette
r = np.hypot(xx - 960, yy - 660); t = np.clip((r - 500) / (np.hypot(960, 660) - 500), 0, 1); t = t * t * (3 - 2 * t)
img *= (1 - 0.20 * t)[..., None]

# ---------------- numerals LAST (DPR-1.12 capture = the same frame, crisp), raft numerals follow their raft offset -------------
N = loada('N_nums.png')
ox, oy = int(round(AX * F - AX)), int(round(AY * F - AY))       # 115, 110: CSS p*1.12 -> screen T(p)
nums = N[oy:oy + H, ox:ox + W].copy()
moved = np.zeros_like(nums); mask = np.zeros((H, W), bool)
for n, g in geo['rafts'].items():
    x, y, w, h, _ = cells[str(n)]
    bx, by = T(x - 6, y - 30); ex, ey = T(x + w + 6, y + h + 4)
    bx, by, ex, ey = int(bx), int(by), int(ex), int(ey)
    piece = nums[by:ey, bx:ex].copy(); mask[by:ey, bx:ex] = True
    dx, dy = g['dx'], g['dy']
    tgt = moved[by + dy:ey + dy, bx + dx:ex + dx]
    moved[by + dy:ey + dy, bx + dx:ex + dx] = np.where(piece[..., 3:4] > tgt[..., 3:4], piece, tgt)
nums[mask] = 0
nums = np.where(moved[..., 3:4] > nums[..., 3:4], moved, nums)
a = nums[..., 3:4] / 255
board = img * (1 - a) + nums[..., :3] * a
Image.fromarray(board.clip(0, 255).astype(np.uint8)).save('r3_board.png')
Image.fromarray(nums.clip(0, 255).astype(np.uint8), 'RGBA').save('r3_numlayer.png')

# ---------------- UI: warm slate #2A2622 + brass 1 px rim #B8904A, PLAY stays cyan ----------------
ui = loada('game_ui_after_alpha.png')
u = ui[..., :3]; ua = ui[..., 3]
ul = 0.299 * u[..., 0] + 0.587 * u[..., 1] + 0.114 * u[..., 2]; us = u.max(-1) - u.min(-1)
panel = (ua > 0) & (us < 30) & (ul < 80)
lbg = float(np.median(ul[panel & (ua > 200)]))
u[panel] = np.array([42, 38, 34], np.float32) * (ul[panel] / lbg)[:, None]
ua[panel & (ua > 150)] = np.maximum(ua[panel & (ua > 150)], 248)   # opaque enough that the warm slate reads over the water
for y0_, y1_ in [(0, 90), (925, 1040)]:                          # marquee + bottom bar: outer rim
    band = np.zeros((H, W), np.uint8); band[y0_:y1_] = (ua[y0_:y1_] > 128)
    n_, lab, st, _ = cv2.connectedComponentsWithStats(band, 8)
    big = 1 + int(np.argmax(st[1:, 4]))
    shape = (lab == big).astype(np.uint8)
    shape = cv2.morphologyEx(shape, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
    shape = cv2.dilate(shape, np.ones((3, 3), np.uint8))
    rim = (shape - cv2.erode(shape, np.ones((3, 3), np.uint8))) > 0
    u[rim] = (184, 144, 74); ua[rim] = 255
ui[..., :3] = u; ui[..., 3] = ua
Image.fromarray(ui.clip(0, 255).astype(np.uint8), 'RGBA').save('r3_ui_warm.png')
a = ui[..., 3:4] / 255
final = board * (1 - a) + ui[..., :3] * a
Image.fromarray(final.clip(0, 255).astype(np.uint8)).save('r3_final.png')

# cells file for finalize.py (scaled cell rects + raft offsets)
cs = {}; offs = {}
for n in range(1, 41):
    x, y, w, h, v = cells[str(n)]; x0, y0 = T(x, y); cs[str(n)] = [x0, y0, w * F, h * F, v]
    g = geo['rafts'].get(n); offs[str(n)] = [g['dx'], g['dy'], 'r3'] if g else [0, 0, 'r3']
json.dump(cs, open('cells_r3.json', 'w')); json.dump(offs, open('sel3_offsets.json', 'w'))
geo['glow_at'] = [round(gx, 1), round(gy, 1)]
json.dump(geo, open('r3_geometry.json', 'w'), indent=1, default=str)
np.save('r3_chest_alpha.npy', chest_alpha)
order = [n for n in range(1, 41) if n not in PICKS and n != HIT] + PICKS
np.savez_compressed('r3_obj_alpha.npz', **{str(order[i]): (obj_alpha[i] > 0.5) for i in obj_alpha})
print('rafts', len(geo['rafts']), 'boats', len(geo['boats']), 'chest', geo['chest'], 'max aspect err',
      max(g['aspect_err'] for g in geo['rafts'].values()), 'glow', geo['glow_at'], 'ui panel bg luma', round(float(lbg), 1))

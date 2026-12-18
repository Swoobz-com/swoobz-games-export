"""S11 · round-3 ship layer + composite (artotty r2 blocker 2). Usage: python _s11/ships_r3.py <graded_env.png> <out.png>
1. Ship layer (sheet px, art/s11/work/ships_a_rgba.png) colour-corrected: hull wood gain (1.08, 1.04, 0.95); cream sails (left ship)
   luma 102..223 -> 132..246 (gamma 0.6) in warm cream, shaded side cooler; dark sails (right ship) luma 44..102 -> 38..125, skull untouched.
   The two stern pennants are removed (alpha 0 in their boxes, poles kept).
2. Skull flag: cut from the env take at plate (888,66)-(964,130) (the wall flag that was painted out of the env), scale 0.8,
   left ship flies LEFT from its stern pole (plate knob ~ 831,132), right ship flies RIGHT from its pole (~ 1903,128):
   both outside the d1440 marquee rect in plate px [856,27,1896,121].
3. Composite as round 2 (0.346, hull bottoms y 448, short reflection, contact shadow, foam) but ON the graded env, ungraded."""
import sys, json, numpy as np, cv2
from PIL import Image
S = np.array(Image.open('art/s11/work/ships_a_rgba.png')).astype(np.float32); C, A = S[..., :3].copy(), S[..., 3] / 255
Hs, Ws = A.shape; yy = np.mgrid[0:Hs, 0:Ws][0]
hsv = cv2.cvtColor(C.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue = hsv[..., 0] * 360 / 256; sat = hsv[..., 1] / 255
L = C @ np.array([.299, .587, .114], np.float32)
BOX = {'L': (168, 211, 1226, 1409), 'R': (1466, 250, 2417, 1359)}
for k, (x0, y0, x1, y1) in BOX.items():
    m = np.zeros_like(A, bool); m[y0:y1, x0:x1] = A[y0:y1, x0:x1] > 0.02
    wood = m & (hue > 5) & (hue < 50) & (sat > 0.3)
    C[wood] = np.clip(C[wood] * np.array([1.08, 1.04, 0.95]), 0, 255)
    upper = m & (yy < y0 + 0.72 * (y1 - y0)) & ~wood
    if k == 'L':
        sail = upper & (sat < 0.45) & (L > 80)
        nl = 132 + 114 * ((np.clip(L[sail], 102, 223) - 102) / 121) ** 0.6
        t = np.clip((nl - 132) / 114, 0, 1)[:, None]
        ratio = np.array([1.07, 1.0, 0.84]) * t + np.array([1.0, 0.99, 0.97]) * (1 - t)     # warm lit side, neutral-cool shade
        C[sail] = np.clip(nl[:, None] * ratio / (ratio @ [.299, .587, .114])[:, None], 0, 255)
    else:
        sail = upper & (L < 110) & (sat < 0.45)
        nl = 38 + (np.clip(L[sail], 44, 102) - 44) * (87 / 58)
        C[sail] = np.clip(C[sail] * (nl / np.maximum(L[sail], 1))[:, None], 0, 255)
for (x0, y0, x1, y1) in [(333, 485, 458, 568), (2283, 448, 2402, 520)]:   # stern pennants out (poles kept, x0 right of the pole)
    A[y0:y1, x0:x1] = 0
# ---- skull flag from the env take ----
E = np.array(Image.open('art/s11/work/r2d1_b_reg.png').convert('RGB')).astype(np.float32)
fx0, fy0, fx1, fy1 = 888, 66, 964, 130; F = E[fy0:fy1, fx0:fx1]; FL = F @ np.array([.299, .587, .114], np.float32)
fm = (FL < 105).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(fm); fm = (lab == 1 + np.argmax(st[1:, 4])).astype(np.uint8)
ff = fm.copy(); msk = np.zeros((fm.shape[0] + 2, fm.shape[1] + 2), np.uint8); cv2.floodFill(ff, msk, (0, 0), 2); fm = (ff != 2).astype(np.float32)   # skull holes filled
fm = cv2.GaussianBlur(fm, (0, 0), 0.6)
FLAG = np.dstack([F, fm * 255])
def scale(a, k): return cv2.resize(a, (int(a.shape[1] * k), int(a.shape[0] * k)), interpolation=cv2.INTER_AREA)
FLAG = scale(FLAG, 0.8)
# ---- composite (round-2 geometry) ----
ENV = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); H, W = ENV.shape[:2]
K = 0.346; PLACE = {'L': {'x0': 780, 'bottom': 448}, 'R': {'x1': 1950, 'bottom': 448}}
out = ENV.copy(); log = {}; SHIPA = np.zeros((H, W), np.float32)
SA = np.dstack([C, A * 255])
for k, p in PLACE.items():
    x0s, y0s, x1s, y1s = BOX[k]; crop = SA[y0s:y1s, x0s:x1s]
    w, h = int(round((x1s - x0s) * K)), int(round((y1s - y0s) * K)); c = cv2.resize(crop, (w, h), interpolation=cv2.INTER_AREA)
    px = p['x0'] if 'x0' in p else p['x1'] - w; py = p['bottom'] - h
    rgb, a = c[..., :3], c[..., 3:] / 255
    hull_h = int(h * 0.45); hull = c[h - hull_h:][::-1]; rh = min(60, hull_h // 2)
    refl = cv2.GaussianBlur(cv2.resize(hull, (w, rh), interpolation=cv2.INTER_AREA), (0, 0), 2.2)
    yv = np.arange(rh)[:, None]; ra = (refl[..., 3:] / 255) * ((1 - yv / rh) * 0.22 * (0.65 + 0.35 * (np.sin(yv * 1.3) > -0.2)))[..., None]
    reg = out[py + h:py + h + rh, px:px + w]; reg[:] = reg * (1 - ra) + refl[..., :3] * 0.85 * ra
    mask = np.zeros((H, W), np.float32); mask[py:py + h, px:px + w] = a[..., 0]
    band = cv2.dilate((mask > 0.5).astype(np.uint8), np.ones((9, 25), np.uint8)).astype(np.float32) - (mask > 0.5)
    bottom = np.zeros_like(mask); bottom[py + int(h * 0.75):py + h + 14] = band[py + int(h * 0.75):py + h + 14]
    sh = cv2.GaussianBlur(bottom, (0, 0), 5) * 0.35; out = out * (1 - sh[..., None]) + np.array([20, 50, 70], np.float32) * sh[..., None]
    hb = np.zeros_like(bottom); hb[py + h - 26:py + h + 10] = bottom[py + h - 26:py + h + 10]
    foam = cv2.GaussianBlur(hb, (0, 0), 2.2); rng = np.random.default_rng(11 if k == 'L' else 12)
    nz = cv2.GaussianBlur(rng.random((H, W)).astype(np.float32), (0, 0), 9); nz = (nz - nz.min()) / (np.ptp(nz) + 1e-6)
    foam = foam * np.clip((nz - 0.35) * 3, 0, 1) * 0.42; out = out * (1 - foam[..., None]) + 245 * foam[..., None]
    reg = out[py:py + h, px:px + w]; reg[:] = reg * (1 - a) + rgb * a
    SHIPA[py:py + h, px:px + w] = np.maximum(SHIPA[py:py + h, px:px + w], a[..., 0])
    ys_, xs_ = np.where(a[..., 0] > 0.5); log[k] = {'bbox_plate': [int(px + xs_.min()), int(py + ys_.min()), int(px + xs_.max()), int(py + ys_.max())]}
# flags: left flies left from (831,132), right flies right from (1905,128)
fh, fw = FLAG.shape[:2]
for k, (ax, ay, flip) in {'L': (829, 134, True), 'R': (1906, 130, False)}.items():
    f = FLAG[:, ::-1] if flip else FLAG; fx = ax - fw if flip else ax
    fa = f[..., 3:] / 255; reg = out[ay:ay + fh, fx:fx + fw]; reg[:] = reg * (1 - fa) + f[..., :3] * fa
    SHIPA[ay:ay + fh, fx:fx + fw] = np.maximum(SHIPA[ay:ay + fh, fx:fx + fw], fa[..., 0])
    log[k]['flag_plate'] = [int(fx), int(ay), int(fx + fw), int(ay + fh)]
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(sys.argv[2])
Image.fromarray((SHIPA * 255).astype(np.uint8)).save('art/s11/work/ships_alpha_plate_r3.png')
Image.fromarray(np.dstack([C, A * 255]).astype(np.uint8), 'RGBA').save('art/s11/layers/ships_r3_sheet_rgba.png')
json.dump(log, open('art/s11/layers/ships_r3_placement.json', 'w'), indent=1); print(log)

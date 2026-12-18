"""S11 · round-3 grade of the registered, SHIP-FREE env plate (ships are composited AFTER this, ungraded).
Usage: python _s11/grade_plate3.py <env_in.png> <out.png>
Changes vs grade_plate.py (round 2), per artotty r2 blockers:
- B1 halos: the open sea outside the fort = the WATER_MASK components that are not the harbour (d14 geometry; the take sits
  <= 0.22 px on it), upscaled smoothly and snapped to the picture with a guided filter. The new sea luma is a SEA-ONLY normalised
  convolution (no stone in the average), so nothing lifts next to towers/walls. Dehaze uses a LAND-ONLY normalised blur.
- B5 caustics: water luma soft knee 215 -> cap 235; fine sparkle damped in the board zone (hf = L - G(L, sigma 5), std <= 2.2).
Everything else (relight targets, hue, vignette) as round 2. All constants below; nothing reads the game."""
import sys, numpy as np, cv2
from PIL import Image
BOARD = (877, 470, 1875, 1270)
T_IN, T_EDGE, FALL = 210.0, 101.0, 380.0
KNEE, CAP, HF_BLEND = 215.0, 235.0, 0.55
I = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); H, W = I.shape[:2]
L = I @ np.array([.299, .587, .114], np.float32)
hsv = cv2.cvtColor(I.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue = hsv[..., 0] * 360 / 256; sat = hsv[..., 1] / 255
WMa = Image.open('C:/Users/Erstr/swoobz-archive/keno-s11-art/water_mask_d14.png').getchannel('A')
WM = np.array(WMa.resize((W, H), Image.NEAREST)) >= 128
_n, _lab = cv2.connectedComponents(WM.astype(np.uint8), connectivity=4); HARB = _lab == _lab[900, 1376]
def ncblur(v, m, s): return cv2.GaussianBlur(v * m, (0, 0), s) / (cv2.GaussianBlur(m, (0, 0), s) + 1e-4)
def guided(g, p, r, eps):
    k = (2 * r + 1, 2 * r + 1); mI = cv2.boxFilter(g, -1, k); mp = cv2.boxFilter(p, -1, k)
    a = (cv2.boxFilter(g * p, -1, k) - mI * mp) / (cv2.boxFilter(g * g, -1, k) - mI * mI + eps); b = mp - a * mI
    return cv2.boxFilter(a, -1, k) * g + cv2.boxFilter(b, -1, k)
# ---- harbour water (as round 2) ----
HARB_S = cv2.resize(cv2.GaussianBlur(HARB.astype(np.float32)[::4, ::4], (0, 0), 1.0), (W, H), interpolation=cv2.INTER_LINEAR) > 0.5
near_h = cv2.dilate(HARB.astype(np.uint8), np.ones((121, 121), np.uint8)).astype(bool)
water = HARB_S | (near_h & (hue > 160) & (hue < 225) & (sat > 0.18)) | (near_h & (hue > 70) & (hue < 225) & (sat < 0.40) & (L > 95) & (np.arange(H)[:, None] > 380))   # + the pale green shallow on the old hull strip
water = cv2.morphologyEx(water.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
water = cv2.morphologyEx(water, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)).astype(np.float32)
water = water * (cv2.GaussianBlur(cv2.dilate(HARB.astype(np.uint8), np.ones((41, 41), np.uint8)).astype(np.float32), (0, 0), 6) > 0.5)
# ---- open sea outside the fort (B1) ----
_o = (WM & ~HARB).astype(np.uint8); _no, _lo = cv2.connectedComponents(_o, connectivity=4)
_edge = set(np.unique(np.r_[_lo[0], _lo[-1], _lo[:, 0], _lo[:, -1]]).tolist()) - {0}
OUT0 = np.isin(_lo, list(_edge)).astype(np.float32)          # the open sea = only components that reach the image border
OUT0 = cv2.resize(cv2.GaussianBlur(OUT0[::4, ::4], (0, 0), 0.8), (W, H), interpolation=cv2.INTER_LINEAR)
gray = L / 255.0
wout = np.clip(guided(gray, OUT0, 6, 2e-3), 0, 1)
wout = np.clip((wout - 0.25) / 0.5, 0, 1)                                      # sharpen the snapped edge (1-2 px ramp)
greenw = cv2.GaussianBlur(((hue > 60) & (hue < 150) & (sat > 0.28)).astype(np.float32), (0, 0), 1.0)
# the picture's sea reaches past d14's coarse land mask (around palms, battlement tops): add px within 25 px of the sea whose
# ORIGINAL colour matches the local original sea colour (sea-only normalised mean), never greens
seam0 = (wout > 0.6).astype(np.float32)
seacol = np.stack([ncblur(I[..., c], seam0, 14) for c in range(3)], -1)
dist = np.abs(I - seacol).max(-1)
nearS = cv2.dilate(seam0.astype(np.uint8), np.ones((51, 51), np.uint8)).astype(np.float32)
ext = nearS * np.clip((26 - dist) / 10, 0, 1)
ext = cv2.GaussianBlur(ext, (0, 0), 0.8)
wout = np.maximum(wout, ext)
wout = wout * (1 - greenw) * (1 - water)
wsoft = cv2.GaussianBlur(water, (0, 0), 2.5)
# 1. relight harbour water
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dx = np.maximum(0, np.maximum(BOARD[0] - xx, xx - BOARD[2])); dy = np.maximum(0, np.maximum(BOARD[1] - yy, yy - BOARD[3])); d = np.hypot(dx, dy)
s = np.clip(d / FALL, 0, 1); s = s * s * (3 - 2 * s)
cx, cy = (BOARD[0] + BOARD[2]) / 2, (BOARD[1] + BOARD[3]) / 2
inner = 1 - 0.035 * np.clip(np.hypot((xx - cx) / 500, (yy - cy) / 400), 0, 1)
T = (T_IN * inner) * (1 - s) + T_EDGE * s
G = np.clip(T / np.maximum(ncblur(L, water, 45), 1), 0.55, 1.9); G = cv2.GaussianBlur(G, (0, 0), 12)
Wt = I * G[..., None]
r, g, b = Wt[..., 0], Wt[..., 1], Wt[..., 2]; g2 = g * 0.965; b2 = np.maximum(b * 1.02, g2)
Wt = np.stack([r * 0.97, g2, b2], -1); mw = Wt.mean(-1, keepdims=True); Wt = mw + (Wt - mw) * 1.12
# B5: soft knee + cap on water luma, then damp fine sparkle inside the board zone
Lw = Wt @ np.array([.299, .587, .114], np.float32)
Lc = np.where(Lw > KNEE, KNEE + (CAP - KNEE) * (1 - np.exp(-(Lw - KNEE) / (CAP - KNEE))), Lw)
Wt = Wt * (Lc / np.maximum(Lw, 1))[..., None]
bz = np.zeros((H, W), np.float32); bz[BOARD[1]:BOARD[3], BOARD[0]:BOARD[2]] = 1; bz = cv2.GaussianBlur(bz, (0, 0), 40)
Wt = Wt * (1 - HF_BLEND * bz[..., None]) + cv2.GaussianBlur(Wt, (0, 0), 1.6) * (HF_BLEND * bz[..., None])
Wt = np.minimum(Wt, 250)
# 3. land dehaze, edge-aware (land-only blur) + saturation
land = np.clip(1 - wsoft - wout, 0, 1)
Lb = ncblur(L, land, 60); Ln = L + 0.30 * (L - Lb)
N = I * (np.maximum(Ln, 1) / np.maximum(L, 1))[..., None]
m = N.mean(-1, keepdims=True); N = m + (N - m) * 1.20
O = N * (1 - wsoft[..., None]) + Wt * wsoft[..., None]
# open sea: deep teal, luma from a SEA-ONLY local mean (no halo), detail kept
seam = (wout > 0.5).astype(np.float32)
det = np.clip(L / np.maximum(ncblur(L, seam, 30), 1), 0.8, 1.25)
seaT = np.array([34, 118, 148], np.float32)[None, None, :] * 1.22 * det[..., None]
O = O * (1 - wout[..., None]) + seaT * wout[..., None]
# 4. vignette + top-left dim (smooth fields, no masks)
rx, ry = (xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2); rr = np.sqrt(rx ** 2 + ry ** 2) / np.sqrt(2)
O = O * (1 - 0.08 * np.clip((rr - 0.45) / 0.55, 0, 1) ** 1.6)[..., None]
tl = np.exp(-(((xx - 0) / 820) ** 2 + ((yy - 0) / 560) ** 2)); O = O * (1 - 0.24 * tl)[..., None]
Image.fromarray(np.clip(O, 0, 255).astype(np.uint8)).save(sys.argv[2])
Image.fromarray((wout * 255).astype(np.uint8)).save('art/s11/work/r3_outer_sea_alpha.png')

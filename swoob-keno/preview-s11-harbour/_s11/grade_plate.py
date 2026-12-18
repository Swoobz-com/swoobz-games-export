"""S11 · $0 grade of a registered desktop env plate toward artotty's round-1 acceptance (items 1-4, 7).
Usage: python _s11/grade_plate.py <in.png> <out.png>
1. Water relight: the low-frequency water luma is replaced by a target field (bright calm centre over the board zone,
   falling to ~110 along the walls and frame), detail kept (gain field on luma, colour ratios kept) -> removes the dark
   cast-shadow ghosts in the play zone, gives the water gradient and the symmetric wall-water level.
2. Water hue toward 184 deg with B >= G (small B lift, G trim) on water only.
3. Non-water: dehaze = large-radius local contrast on luma (+30 %) and saturation x1.10 (the modelling stays, the veil goes).
4. Symmetric elliptical vignette on everything + the peach top-left sky cooled and darkened (corners <= 130).
All constants below; nothing reads the game."""
import sys, numpy as np, cv2
from PIL import Image
BOARD = (877, 470, 1875, 1270)          # backdrop px: the union of both desktop board envelopes + coin spray (layout/SUMMARY*.json)
T_IN, T_EDGE, FALL = 210.0, 101.0, 380.0  # water luma: inside the board zone / far from it / fall-off distance px
I = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); H, W = I.shape[:2]
L = I @ np.array([.299, .587, .114], np.float32)
hsv = cv2.cvtColor(I.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue = hsv[..., 0] * 360 / 256; sat = hsv[..., 1] / 255
WM = np.array(Image.open('C:/Users/Erstr/swoobz-archive/keno-s11-art/water_mask_d14.png').getchannel('A').resize((W, H), Image.NEAREST)) >= 128
# WATER_MASK marks every non-land px as water, the open sea OUTSIDE the fort included: the harbour = its component under the board
_n, _lab = cv2.connectedComponents(WM.astype(np.uint8), connectivity=4); HARB = _lab == _lab[900, 1376]
HARB_S = cv2.resize(cv2.GaussianBlur(HARB.astype(np.float32)[::4, ::4], (0, 0), 1.0), (W, H), interpolation=cv2.INTER_LINEAR) > 0.5   # smooth edge, no 4 px steps
near_h = cv2.dilate(HARB.astype(np.uint8), np.ones((121, 121), np.uint8)).astype(bool)   # the old hull strip (y 454-526) is 'land' in the mask but water in the picture
water = HARB_S | (near_h & (hue > 160) & (hue < 225) & (sat > 0.18))
water = cv2.morphologyEx(water.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
water = cv2.morphologyEx(water, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)).astype(np.float32)
import os
if os.path.exists('art/s11/work/ships_alpha_plate.png') and os.environ.get('S11_SHIPS', '1') == '1':   # the composited ships are never water (no relight halo)
    SA_ = np.array(Image.open('art/s11/work/ships_alpha_plate.png')).astype(np.float32) / 255
    water = water * (1 - np.clip(cv2.dilate(SA_, np.ones((5, 5), np.uint8)) * 1.5, 0, 1))
# the top-left open sea (outside the fort) is a peach sun-glare in the take: never 'water' here (no relight band), and it is
# tinted to deep teal by a CONTINUOUS weight (bright + low-saturation + not green), inside a soft hand polygon; no hard mask edge
TLP = (np.array([(0,0),(690,0),(690,65),(530,105),(380,160),(360,120),(300,105),(190,120),(150,200),(60,280),(0,300)], np.float32) * 1.376).astype(np.int32)
tlm = np.zeros((H, W), np.float32); cv2.fillPoly(tlm, [TLP], 1.0)
water = water * (1 - tlm)
sm = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
wsea = cv2.GaussianBlur(tlm, (0, 0), 10) * sm(L, 85, 130) * (1 - sm(sat, 0.38, 0.52)) * (1 - ((hue > 60) & (hue < 150) & (sat > 0.2)))
wsea = cv2.GaussianBlur(wsea, (0, 0), 1.2)
WMd = cv2.GaussianBlur(cv2.dilate(HARB.astype(np.uint8), np.ones((31, 31), np.uint8)).astype(np.float32), (0, 0), 8)
huew = np.maximum(sm(hue, 150, 165) * (1 - sm(hue, 215, 230)) * sm(sat, 0.10, 0.20) * sm(L, 60, 90),
                  sm(hue, 55, 70) * (1 - sm(hue, 215, 230)) * (1 - sm(sat, 0.20, 0.28)) * sm(L, 140, 170))   # + pale sunlit sea (hue 60-90, sat < 0.2)
greenw = ((hue > 60) & (hue < 150) & (sat > 0.28)).astype(np.float32)
wout = np.maximum(wsea, cv2.GaussianBlur(huew, (0, 0), 1.2) * (1 - WMd) * (1 - greenw))   # open sea outside the fort, soft (no morphology)
water = water * (1 - (wout > 0.35)) * (cv2.GaussianBlur(cv2.dilate(HARB.astype(np.uint8), np.ones((41, 41), np.uint8)).astype(np.float32), (0, 0), 6) > 0.5)   # relight = harbour water only
wsoft = cv2.GaussianBlur(water, (0, 0), 2.5)
# 1. relight water
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dx = np.maximum(0, np.maximum(BOARD[0] - xx, xx - BOARD[2])); dy = np.maximum(0, np.maximum(BOARD[1] - yy, yy - BOARD[3])); d = np.hypot(dx, dy)
s = np.clip(d / FALL, 0, 1); s = s * s * (3 - 2 * s)
cx, cy = (BOARD[0] + BOARD[2]) / 2, (BOARD[1] + BOARD[3]) / 2
inner = 1 - 0.035 * np.clip(np.hypot((xx - cx) / 500, (yy - cy) / 400), 0, 1)     # centre slightly brightest
T = (T_IN * inner) * (1 - s) + T_EDGE * s
num = cv2.GaussianBlur(L * water, (0, 0), 45); den = cv2.GaussianBlur(water, (0, 0), 45) + 1e-4
low = num / den
G = np.clip(T / np.maximum(low, 1), 0.55, 1.9)
G = cv2.GaussianBlur(G, (0, 0), 12)
Wt = I * G[..., None]
# 2. hue toward blue-teal on water: B >= G
r, g, b = Wt[..., 0], Wt[..., 1], Wt[..., 2]
g2 = g * 0.965; b2 = np.maximum(b * 1.02, g2 * 1.0)
Wt = np.stack([r * 0.97, g2, b2], -1)
mw = Wt.mean(-1, keepdims=True); Wt = mw + (Wt - mw) * 1.12
# 3. non-water dehaze + saturation
Lb = cv2.GaussianBlur(L, (0, 0), 60); Ln = L + 0.30 * (L - Lb)
N = I * (np.maximum(Ln, 1) / np.maximum(L, 1))[..., None]
m = N.mean(-1, keepdims=True); N = m + (N - m) * 1.20
O = N * (1 - wsoft[..., None]) + Wt * wsoft[..., None]
seaT = np.array([34, 118, 148], np.float32)[None, None, :] * np.clip(L / np.maximum(cv2.GaussianBlur(L, (0, 0), 30), 1), 0.75, 1.3)[..., None] * 1.1
O = O * (1 - wout[..., None]) + seaT * wout[..., None]
# 4. vignette (elliptical, symmetric) + cool/darken the top-left sky blob
rx, ry = (xx - W / 2) / (W / 2), (yy - H / 2) / (H / 2); rr = np.sqrt(rx ** 2 + ry ** 2) / np.sqrt(2)
v = 1 - 0.08 * np.clip((rr - 0.45) / 0.55, 0, 1) ** 1.6
tl = np.exp(-(((xx - 0) / 820) ** 2 + ((yy - 0) / 560) ** 2))
O = O * v[..., None]
O = O * (1 - 0.24 * tl)[..., None]   # the top-left sun glare stays warm (the sun is up there) but is dimmed to <= 130 luma: no masks, no halo
Image.fromarray(np.clip(O, 0, 255).astype(np.uint8)).save(sys.argv[2])

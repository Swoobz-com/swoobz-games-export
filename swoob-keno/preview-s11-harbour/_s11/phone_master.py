"""S11 · phone portrait layout master (round 2) from the graded desktop plate. Usage: python _s11/phone_master.py <desktop.png>
Window = backdrop x 1028-1724, y 289-1536 (9:16) at 2.207 plate px per backdrop px (js/board-fx.js PHONE_PLATE).
Composition per artotty r1 item 6 (iPhone CSS -> backdrop px through the measured xf s 0.7282, ox -805.5, oy -266.5;
Pixel 7 s 0.7815, ox -869.4, oy -285.5 gives the same window within 6 px):
- top strip CSS y 55-100 = beach front: the desktop beach, scaled 0.80, its front edge put at backdrop y 496 (CSS y 95);
- side margins CSS x 0-64 / 329-393 = backdrop x < 1180 / > 1572: wall-shadowed deep water + one jetty end per side;
- bottom-left = the phone rig's own bastion sprite (drawn by the game over the plate), bottom-right = under the plaque."""
import sys, json, numpy as np, cv2
from PIL import Image
D = Image.open(sys.argv[1]).convert('RGB'); Dn = np.array(D)
X0, Y0, W, H = 1028, 289, 696, 1247; K = 1536 / W; PW, PH = 1536, 2752
P = lambda bx, by: ((bx - X0) * K, (by - Y0) * K)
base = np.array(D.crop((X0, Y0, X0 + W, Y0 + H)).resize((PW, PH), Image.LANCZOS)).astype(np.float32)
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
def feather(h, w, f):
    y = np.minimum(np.arange(h), np.arange(h)[::-1]); x = np.minimum(np.arange(w), np.arange(w)[::-1]); return np.clip(np.minimum.outer(y, x) / f, 0, 1)
# 1. beach band
S_B, FRONT = 0.80, 496
src = Dn[150:440, 1000:1775].astype(np.float32); bw, bh = int(775 * S_B * K), int(290 * S_B * K)
src = cv2.resize(src, (bw, bh), interpolation=cv2.INTER_LANCZOS4)
fx, fy = int(P(1066, 0)[0]), int(P(0, FRONT)[1] - (418 - 150) * S_B * K)
m = np.ones((bh, bw), np.float32); fade = int(20 * K); m[-fade:, :] *= np.linspace(1, 0, fade)[:, None]; m[:, :30] *= np.linspace(0, 1, 30)[None, :]; m[:, -30:] *= np.linspace(1, 0, 30)[None, :]
y0, y1, x0, x1 = max(0, fy), min(PH, fy + bh), max(0, fx), min(PW, fx + bw)
mm = m[y0 - fy:y1 - fy, x0 - fx:x1 - fx][..., None]; base[y0:y1, x0:x1] = base[y0:y1, x0:x1] * (1 - mm) + src[y0 - fy:y1 - fy, x0 - fx:x1 - fx] * mm
# 2. side margins: wall-shadowed deep water
lx, rx, top = P(1180, 0)[0], P(1572, 0)[0], P(0, 505)[1]
d = np.maximum(np.clip((lx - xx) / (55 * K), 0, 1), np.clip((xx - rx) / (55 * K), 0, 1)) * np.clip((yy - top) / (40 * K), 0, 1)
base = base * (1 - 0.70 * d[..., None]) + np.array([20, 86, 122], np.float32) * (0.70 * d[..., None])
# 3. one jetty end per side (inside the margins only)
jet = Dn[735:860, 330:610].astype(np.float32); jw = int((1180 - 1106 + 40) * K * 1.35); jh = int(jet.shape[0] * jw / jet.shape[1])
J = cv2.resize(jet, (jw, jh), interpolation=cv2.INTER_LANCZOS4)
for side, by in (('L', 820), ('R', 1030)):
    Jm = J if side == 'L' else J[:, ::-1]
    jx = int(P(1180, 0)[0]) - jw if side == 'L' else int(P(1572, 0)[0])
    jy = int(P(0, by)[1]); f = feather(jh, jw, 10)[..., None]
    xa, xb = max(0, jx), min(PW, jx + jw)
    base[jy:jy + jh, xa:xb] = base[jy:jy + jh, xa:xb] * (1 - f[:, xa - jx:xb - jx]) + Jm[:, xa - jx:xb - jx] * f[:, xa - jx:xb - jx]
Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save('art/s11/masters/phone-layout-master-r2.png')
json.dump({'window_backdrop': [X0, Y0, W, H], 'beach_front_backdrop_y': FRONT, 'margins_backdrop_x': [1180, 1572], 'jetty_ends_backdrop_y': {'L': 820, 'R': 1030}, 'source': sys.argv[1]},
          open('art/s11/masters/phone-layout-master-r2.json', 'w'), indent=1)

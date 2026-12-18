"""S11 · round-3 phone plate fixes (artotty r2 blocker 3). Usage: python _s11/phone_r3.py <phone_in.png> <out.png>
1. The two floating jetties are dropped: their boxes (phone px, padded 30) are refilled with the water 260 px above (Poisson clone).
2. The dark side bands are lifted: per-column luma target = max(own, 0.93 x centre) over the water rows, smoothed (sigma 50),
   gain on those rows only (ramped in over 60 px below the beach front), so the side margins read as open water (>= 160)."""
import sys, numpy as np, cv2
from PIL import Image
P = np.array(Image.open(sys.argv[1]).convert('RGB')); H, W = P.shape[:2]
TOP = int((505 - 289) * 2.2069)                          # beach front + foam in phone px
for (x0, y0, x1, y1) in [(0, 1140, 370, 1360), (1170, 1600, 1536, 1820)]:   # jetty L / R (+30 px pad)
    m = np.zeros((H, W), np.uint8); m[y0:y1, x0:x1] = 255
    src = np.roll(P, 260, axis=0); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    cx = min(max(cx, (x1 - x0) // 2 + 1), W - (x1 - x0) // 2 - 1)
    P = cv2.seamlessClone(src, P, m, (cx, cy), cv2.NORMAL_CLONE)
I = P.astype(np.float32); L = I @ np.array([.299, .587, .114], np.float32)
prof = L[TOP + 40:2650].mean(0); centre = prof[500:1036].mean()
tgt = cv2.GaussianBlur(np.maximum(prof, 0.93 * centre)[None, :].astype(np.float32), (0, 0), 50)[0]
gain = np.clip(tgt / np.maximum(cv2.GaussianBlur(prof[None, :].astype(np.float32), (0, 0), 8)[0], 1), 0.9, 1.7)
ramp = np.clip((np.arange(H) - TOP) / 60, 0, 1)[:, None]
G = 1 + (gain[None, :] - 1) * ramp
O = np.clip(I * G[..., None], 0, 250)
Image.fromarray(O.astype(np.uint8)).save(sys.argv[2])
Lo = O @ np.array([.299, .587, .114])
for nm, (a, b) in {'iPhone L css0-64': (172, 366), 'iPhone R css329-393': (1170, 1364), 'Pixel7 L css0-60': (185, 355), 'Pixel7 R css352-412': (1188, 1350), 'centre': (500, 1036)}.items():
    print(nm, 'luma before', round(float(L[TOP + 40:2650, a:b].mean()), 1), 'after', round(float(Lo[TOP + 40:2650, a:b].mean()), 1))

"""S11 · $0 gate for a generated desktop take: ECC-register to the layout master (affine), then local checks.
Usage: python _s11/check_take.py <take.png> <out_registered.png>
Prints: global cc + warp, per-region residual translation (rig boxes, beach, jetties, ships, bastion faces), the lowest
non-water row per column inside the ship-free band (x 860-1890), water colour stats, and a green-water share."""
import sys, json, numpy as np, cv2
from PIL import Image
import os
MASTER = os.environ.get('S11_MASTER', 'art/s11/masters/desktop-layout-master.png')
A = np.array(Image.open(MASTER).convert('RGB')); B = np.array(Image.open(sys.argv[1]).convert('RGB'))
if B.shape != A.shape: B = cv2.resize(B, (A.shape[1], A.shape[0]), interpolation=cv2.INTER_LANCZOS4)
g = lambda x: cv2.cvtColor(x, cv2.COLOR_RGB2GRAY).astype(np.float32) / 255
def ecc(a, b, w, scale, mode=cv2.MOTION_AFFINE):
    sa = cv2.resize(a, None, fx=1 / scale, fy=1 / scale, interpolation=cv2.INTER_AREA); sb = cv2.resize(b, None, fx=1 / scale, fy=1 / scale, interpolation=cv2.INTER_AREA)
    w = w.copy(); w[:, 2] /= scale
    cc, w = cv2.findTransformECC(sa, sb, w, mode, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-7), None, 5); w[:, 2] *= scale; return cc, w
ga, gb = g(A), g(B)
cc, w = ecc(ga, gb, np.eye(2, 3, dtype=np.float32), 4); cc, w = ecc(ga, gb, w, 2)
R = cv2.warpAffine(B, w, (A.shape[1], A.shape[0]), flags=cv2.INTER_LANCZOS4 | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
Image.fromarray(R).save(sys.argv[2])
out = {'globalCC': round(float(cc), 4), 'warp': w.round(5).tolist()}
gr = g(R); loc = {}
for name, (x0, y0, x1, y1) in {'rig_bl': (100, 1080, 430, 1400), 'rig_br': (2340, 1080, 2680, 1400), 'bastion_bl_face': (0, 1250, 400, 1536), 'bastion_br_face': (2350, 1250, 2752, 1536),
                                'beach': (1030, 195, 1745, 418), 'jetty_L': (330, 730, 600, 850), 'jetty_R': (2150, 650, 2460, 900), 'ship_L': (714, 0, 1140, 460), 'ship_R': (1616, 16, 2008, 455),
                                'wall_L': (150, 450, 450, 1000), 'wall_R': (2300, 450, 2650, 1000)}.items():
    try:
        c, t = cv2.findTransformECC(ga[y0:y1, x0:x1], gr[y0:y1, x0:x1], np.eye(2, 3, dtype=np.float32), cv2.MOTION_TRANSLATION, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 200, 1e-6), None, 5)
        loc[name] = {'cc': round(float(c), 3), 'dx': round(float(t[0, 2]), 2), 'dy': round(float(t[1, 2]), 2)}
    except Exception as e: loc[name] = {'fail': str(e)[:60]}
out['local'] = loc
hsv = cv2.cvtColor(R, cv2.COLOR_RGB2HSV_FULL); hue = hsv[..., 0].astype(np.float32) * 360 / 256; sat = hsv[..., 1]
water = (hue > 165) & (hue < 215) & (sat > 70)
band = water[300:620, 860:1890]; low = []
for x in range(band.shape[1]):
    nw = np.where(~band[:, x])[0]; low.append(int(nw.max()) + 300 if len(nw) else None)
arr = np.array([v if v is not None else 0 for v in low])
out['shipFreeBand'] = {'maxNonWaterRow_x860_1890': int(arr.max()), 'at_x': int(860 + arr.argmax()), 'columnsBelow455': int((arr > 455).sum()),
                       'worst10': sorted([(int(860 + i), int(v)) for i, v in enumerate(arr)], key=lambda t: -t[1])[:10]}
WM = np.array(Image.open('C:/Users/Erstr/swoobz-archive/keno-s11-art/water_mask_d14.png').getchannel('A').resize((2752, 1536), Image.NEAREST)) >= 128
st = {}
for nm, sl in [('nearBeach y460-600', np.s_[460:600, 1100:1650]), ('underBoard y700-1100', np.s_[700:1100, 900:1850]), ('low y1300-1500', np.s_[1300:1500, 900:1850]), ('alongWallL x450-700', np.s_[500:900, 450:700]), ('alongWallR x2050-2300', np.s_[700:1000, 2050:2300])]:
    m = WM[sl]; px = R[sl][m].astype(np.float32); hh = hue[sl][m]
    st[nm] = {'rgb': px.mean(0).round(0).tolist(), 'hue': round(float(hh.mean()), 1), 'luma': round(float((px @ [.299, .587, .114]).mean()), 1), 'greenShare(G>B+8)': round(float((px[:, 1] > px[:, 2] + 8).mean()), 3)}
out['water'] = st
print(json.dumps(out, indent=1))

"""S11 · composite the keyed round-2 ships onto the (registered, ungraded) env plate, with contact shadow, a broken
foam line and a SHORT reflection (<= 60 px, <= 22 % opacity, ripple bands). Usage: python _s11/composite_ships.py <env.png> <out.png>
Placement (backdrop px) is fixed below: hull bottoms at y 448 (rule: <= 455 inside x 860-1890), sterns off the
palisades (left ship x >= 780, right ship x <= 1950), flags below y 121 inside the d1440 marquee band x 856-1896."""
import sys, json, numpy as np, cv2
from PIL import Image
S = Image.open('art/s11/work/ships_a_rgba.png'); SA = np.array(S).astype(np.float32)
ENV = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); H, W = ENV.shape[:2]
K = 0.346                                   # sheet (2.6x d14) -> plate: 0.9x the d14 ship size
PLACE = {'L': {'sheet': (168, 211, 1226, 1409), 'x0': 780, 'bottom': 448}, 'R': {'sheet': (1466, 250, 2417, 1359), 'x1': 1950, 'bottom': 448}}
out = ENV.copy(); log = {}; SHIPA = np.zeros((H, W), np.float32)
for k, p in PLACE.items():
    x0s, y0s, x1s, y1s = p['sheet']; crop = SA[y0s:y1s, x0s:x1s]
    w, h = int(round((x1s - x0s) * K)), int(round((y1s - y0s) * K))
    c = cv2.resize(crop, (w, h), interpolation=cv2.INTER_AREA)
    px = p['x0'] if 'x0' in p else p['x1'] - w; py = p['bottom'] - h
    rgb, a = c[..., :3], c[..., 3:] / 255
    # 1. reflection: the lowest 45 % of the ship flipped about the waterline, squashed x0.5, blurred, faded over 60 px, ripple bands
    hull_h = int(h * 0.45); hull = c[h - hull_h:][::-1]
    rh = min(60, hull_h // 2); refl = cv2.resize(hull, (w, rh), interpolation=cv2.INTER_AREA); refl = cv2.GaussianBlur(refl, (0, 0), 2.2)
    yy = np.arange(rh)[:, None]; fade = (1 - yy / rh) * 0.22; bands = 0.65 + 0.35 * (np.sin(yy * 1.3) > -0.2)
    ra = (refl[..., 3:] / 255) * (fade * bands)[..., None]
    ys, xs = py + h, px
    reg = out[ys:ys + rh, xs:xs + w]; reg[:] = reg * (1 - ra) + refl[..., :3] * 0.85 * ra
    # 2. contact shadow: soft dark band hugging the hull bottom
    mask = np.zeros((H, W), np.float32); mask[py:py + h, px:px + w] = a[..., 0]
    bottom = np.zeros_like(mask); band = cv2.dilate((mask > 0.5).astype(np.uint8), np.ones((9, 25), np.uint8)).astype(np.float32) - (mask > 0.5)
    bottom[py + int(h * 0.75):py + h + 14] = band[py + int(h * 0.75):py + h + 14]
    sh = cv2.GaussianBlur(bottom, (0, 0), 5) * 0.35
    out = out * (1 - sh[..., None]) + np.array([20, 50, 70], np.float32) * sh[..., None]
    # 3. broken foam line along the waterline
    hullband = np.zeros_like(bottom); hullband[py + h - 26:py + h + 10] = bottom[py + h - 26:py + h + 10]   # only along the waterline, not the bowsprit
    foam = cv2.GaussianBlur(hullband, (0, 0), 2.2); rng = np.random.default_rng(11 if k == 'L' else 12)
    noise = cv2.GaussianBlur(rng.random((H, W)).astype(np.float32), (0, 0), 9); noise = (noise - noise.min()) / (np.ptp(noise) + 1e-6)
    foam = foam * np.clip((noise - 0.35) * 3, 0, 1) * 0.42
    out = out * (1 - foam[..., None]) + 245 * foam[..., None]
    # 4. the ship
    reg = out[py:py + h, px:px + w]; reg[:] = reg * (1 - a) + rgb * a
    SHIPA[py:py + h, px:px + w] = np.maximum(SHIPA[py:py + h, px:px + w], a[..., 0])
    ys_, xs_ = np.where(a[..., 0] > 0.5)
    log[k] = {'bbox_plate': [int(px + xs_.min()), int(py + ys_.min()), int(px + xs_.max()), int(py + ys_.max())], 'scale_vs_sheet': K}
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(sys.argv[2])
Image.fromarray((SHIPA * 255).astype(np.uint8)).save('art/s11/work/ships_alpha_plate.png')
json.dump(log, open('art/s11/work/ships_placement.json', 'w'), indent=1); print(log)

"""S11 · round-3 post (B4): warm the cyan fire core. Usage: python _s11/post_r3.py <in.png> <out.png> x0 y0 x1 y1
Inside the box, px with hue 150-230 deg and luma > 150 become warm fire white ~(255,235,180) by their cyan share (soft)."""
import sys, numpy as np, cv2
from PIL import Image
I = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(np.float32); x0, y0, x1, y1 = map(int, sys.argv[3:7])
S = I[y0:y1, x0:x1]; hsv = cv2.cvtColor(S.astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue = hsv[..., 0] * 360 / 256
L = S @ np.array([.299, .587, .114], np.float32)
w = ((hue > 150) & (hue < 230)).astype(np.float32) * np.clip((L - 130) / 40, 0, 1) * np.clip((hsv[..., 1] / 255 - 0.05) / 0.15, 0, 1)
w = cv2.GaussianBlur(w, (0, 0), 1.2)[..., None]
warm = np.array([255, 235, 180], np.float32) * np.clip(L / 225, 0.75, 1.05)[..., None]
I[y0:y1, x0:x1] = S * (1 - w) + warm * w
print('px changed (w>0.5):', int((w[..., 0] > 0.5).sum()), 'cyan px left:', int((((hue > 150) & (hue < 230)) & (L > 150) & (w[..., 0] < 0.5)).sum()))
Image.fromarray(np.clip(I, 0, 255).astype(np.uint8)).save(sys.argv[2])

# S13-T3 · the pennant skull decal texture (cream skull + crossbones, alpha), 256 px. Run from preview-s11-harbour/.
import numpy as np, cv2
S = 256; img = np.zeros((S, S, 4), np.float32); m = np.zeros((S, S), np.float32)
def line(p, q, t):
    cv2.line(m, p, q, 1.0, t, cv2.LINE_AA); cv2.circle(m, p, int(t * 0.8), 1.0, -1, cv2.LINE_AA); cv2.circle(m, q, int(t * 0.8), 1.0, -1, cv2.LINE_AA)
line((48, 150), (208, 232), 20); line((208, 150), (48, 232), 20)          # crossbones
cv2.ellipse(m, (128, 104), (72, 66), 0, 0, 360, 1.0, -1, cv2.LINE_AA)     # cranium
cv2.rectangle(m, (92, 140), (164, 190), 1.0, -1, cv2.LINE_AA)             # jaw
h = np.zeros((S, S), np.float32)
cv2.ellipse(h, (100, 112), (20, 22), 0, 0, 360, 1.0, -1, cv2.LINE_AA); cv2.ellipse(h, (156, 112), (20, 22), 0, 0, 360, 1.0, -1, cv2.LINE_AA)
cv2.fillPoly(h, [np.array([[128, 134], [118, 154], [138, 154]], np.int32)], 1.0, cv2.LINE_AA)
for x in (110, 128, 146): cv2.line(h, (x, 172), (x, 192), 1.0, 5, cv2.LINE_AA)
a = cv2.GaussianBlur(np.clip(m - h, 0, 1), (0, 0), 1.0)
img[..., 0] = 236 / 255; img[..., 1] = 226 / 255; img[..., 2] = 200 / 255; img[..., 3] = a
cv2.imwrite('art/s11/objects/tripo/inputs/pennant_skull.png', (img[..., [2, 1, 0, 3]] * 255).astype(np.uint8))
print('pennant_skull.png written')

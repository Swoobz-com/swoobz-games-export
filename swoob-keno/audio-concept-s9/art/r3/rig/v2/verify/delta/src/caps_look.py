import os, numpy as np, cv2
from PIL import Image
from rast3 import *
CON = np.asarray(Image.open(os.path.join(KENO, 'art', 'directions', 'd14.jpg')).convert('RGB')).astype(np.float32) / 255
print('d14.jpg', CON.shape)
tiles = []
for (p0, p1), box in ((((190, 1205), (400, 1105)), (120, 1020, 480, 1300)), (((2575, 1215), (2350, 1110)), (2270, 1020, 2630, 1300))):
    m = np.zeros(CON.shape[:2], np.uint8); cv2.line(m, p0, p1, 1, 64)
    v = CON.copy(); e = cv2.morphologyEx(m, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0; v[e] = [0, 1, 1]
    x0, y0, x1, y1 = box; tiles.append(np.hstack([CON[y0:y1, x0:x1], v[y0:y1, x0:x1]]))
save(os.path.join(HERE, 'look_caps_d14.png'), np.kron(np.vstack(tiles), np.ones((2, 2, 1))))
for g in ('bl', 'br'):
    b = np.asarray(Image.open(os.path.join(RIG, 'images', f'barrel_{g}.png')).convert('RGBA'))
    print(g, b.shape)

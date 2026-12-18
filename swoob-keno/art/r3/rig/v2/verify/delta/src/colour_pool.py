"""gateotty v2 - d14 barrel reference sensitivity: my capsules vs plateotty's capsules (barrel_bronze_r2.D14_CAPS), per gun and pooled; mean-colour dE00."""
import json, os
import numpy as np, cv2
from PIL import Image
from skimage.color import rgb2lab, deltaE_ciede2000
from rast3 import *
CON = np.asarray(Image.open(os.path.join(KENO, 'art', 'directions', 'd14.jpg')).convert('RGB')).astype(np.float32) / 255
def samp(p0, p1, r):
    m = np.zeros(CON.shape[:2], np.uint8); cv2.line(m, p0, p1, 1, 2 * r); p = CON[m > 0]
    h = cv2.cvtColor((p * 255).astype(np.uint8).reshape(-1, 1, 3), cv2.COLOR_RGB2HSV_FULL).reshape(-1, 3).astype(np.float32)
    H, S = h[:, 0] * 360 / 256, h[:, 1] / 255
    return rgb2lab(p[(S > 0.15) & (S < 0.65) & (H < 45)].reshape(-1, 1, 3)).reshape(-1, 3)
mine = {'bl': samp((165, 1205), (405, 1092), 20), 'br': samp((2585, 1212), (2345, 1092), 20)}
plat = {'bl': samp((190, 1205), (400, 1105), 32), 'br': samp((2575, 1215), (2350, 1110), 32)}
res = {}
for g in ('bl', 'br'):
    b = np.asarray(Image.open(os.path.join(RIG, 'images', f'barrel_{g}.png')).convert('RGBA')).astype(np.float32) / 255
    n, labs, st, _ = cv2.connectedComponentsWithStats((b[..., 3] > 0.5).astype(np.uint8), 8); big = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
    B = rgb2lab(b[..., :3][(labs == big) & (b[..., 3] >= 0.99)].reshape(-1, 1, 3)).reshape(-1, 3).mean(0)
    d = lambda R: round(float(deltaE_ciede2000(B[None], R.mean(0)[None])[0]), 2)
    res[g] = {'mine_own_gun': d(mine[g]), 'mine_pooled': d(np.vstack([mine['bl'], mine['br']])), 'plateotty_caps_own_gun': d(plat[g]), 'plateotty_caps_pooled': d(np.vstack([plat['bl'], plat['br']]))}
print(json.dumps(res, indent=1)); json.dump(res, open(os.path.join(HERE, 'numbers_colour_pool.json'), 'w'), indent=1)

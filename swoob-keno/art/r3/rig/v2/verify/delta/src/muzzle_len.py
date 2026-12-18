"""gateotty v2 - muzzle F0 vs F1 length (RULING-GUNS R2 residual 3: F0 >= 0.75 x F1). Plates are side-on (+x), mouth at the
attachment pivot. Three masks: alpha>0.5 extent, flame (H 15-60, S>=.45 or L709>200) extent, and flame area."""
import json, os
import numpy as np, cv2
from PIL import Image
from rast3 import *
res = {}
for i in (0, 1, 2):
    p = np.asarray(Image.open(os.path.join(RIG, 'images', f'muzzle_flash_{i}.png')).convert('RGBA')).astype(np.float32) / 255
    a = p[..., 3] > 0.5
    h = cv2.cvtColor((p[..., :3] * 255).astype(np.uint8), cv2.COLOR_RGB2HSV_FULL).astype(np.float32); H = h[..., 0] * 360 / 256; S = h[..., 1] / 255
    flame = a & (((H >= 15) & (H <= 60) & (S >= 0.45)) | (lum(p[..., :3]) * 255 > 200) & (S > 0.15))
    xs = np.nonzero(a.any(0))[0]; fx = np.nonzero(flame.any(0))[0]
    res[f'F{i}'] = {'alpha_x_extent': [int(xs.min()), int(xs.max())] if len(xs) else None, 'flame_x_extent': [int(fx.min()), int(fx.max())] if len(fx) else None,
                    'flame_len_px': int(fx.max() - fx.min() + 1) if len(fx) else 0, 'flame_area_px': int(flame.sum())}
res['F0_over_F1_flame_len'] = round(res['F0']['flame_len_px'] / res['F1']['flame_len_px'], 3)
res['F0_over_F1_flame_area'] = round(res['F0']['flame_area_px'] / res['F1']['flame_area_px'], 3)
print(json.dumps(res)); json.dump(res, open(os.path.join(HERE, 'numbers_muzzle_len.json'), 'w'), indent=1)

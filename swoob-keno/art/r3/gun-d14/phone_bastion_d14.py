"""phone_bastion_d14.py - phone has NO painted gun on screen (portrait 50% 34% / cover shows backdrop x ~1028-1724 only).
Placement proposal with d14 pixels only: each lower tower top, cut from the base-patched plate (carriage removed),
water keyed out, shipped as a corner sprite the phone layout pins to the bottom-left / bottom-right; the rig draws the
same carriage/occluder (and optional barrel) layers on it at the same relative offsets.

  python phone_bastion_d14.py -> phone/bastion_{bl,br}.png, phone/bastion_meta.json, qa/phone_bastion_preview.png
"""
import json, os
import numpy as np, cv2
from PIL import Image
from cut_gun_d14 import OUT, largest, fill_holes

BASE = np.array(Image.open(os.path.join(OUT, 'qa', 'base_patched_preview_QA_ONLY.png')).convert('RGB'))
RECT = {'bl': (0, 1030, 540, 1536), 'br': (2212, 1030, 2752, 1536)}


def main():
    meta = {}
    prev = []
    for name, (x0, y0, x1, y1) in RECT.items():
        c = BASE[y0:y1, x0:x1]
        hsv = cv2.cvtColor(c, cv2.COLOR_RGB2HSV_FULL).astype(np.float32)
        H = hsv[..., 0] * 360 / 256; S = hsv[..., 1] / 255; V = hsv[..., 2] / 255
        water = (H > 165) & (H < 215) & (S > 0.30) & (V > 0.30)
        land = largest(cv2.morphologyEx((~water).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
        # fill holes with a zero border so the flood starts in water even when the crop's corner is land
        land = fill_holes(np.pad(land, 1))[1:-1, 1:-1]
        a = cv2.GaussianBlur(land.astype(np.float32), (0, 0), 0.7)
        rgba = np.dstack([c, (a * 255).round()]).astype(np.uint8)
        Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, 'phone', f'bastion_{name}.png'))
        meta[name] = dict(png=f'phone/bastion_{name}.png', backdrop_rect=[x0, y0, x1, y1],
                          anchor='bottom-left corner of the sprite = screen bottom-left' if name == 'bl' else 'bottom-right corner = screen bottom-right',
                          layer_offset_rule='carriage/occluder/barrel/basepatch keep their backdrop offsets minus (x0, y0)',
                          water_keyed_pct=round(float((land == 0).mean() * 100), 1))
        chk = np.where(((np.indices(a.shape).sum(0) // 12) % 2 == 0)[..., None], 40, 120).astype(np.float32)
        prev.append((c * a[..., None] + chk * (1 - a[..., None])).astype(np.uint8))
    Image.fromarray(np.hstack(prev)).save(os.path.join(OUT, 'qa', 'phone_bastion_preview.png'))
    json.dump(meta, open(os.path.join(OUT, 'phone', 'bastion_meta.json'), 'w'), indent=1)
    print(json.dumps(meta, indent=1))


if __name__ == '__main__':
    main()

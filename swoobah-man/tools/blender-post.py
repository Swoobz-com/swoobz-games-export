"""blender-post.py -- Blender frames -> bloom -> the keyed-frame layout tools/build-sheets.py reads.

    python tools/blender-post.py <who> [D,U,L,R] [--bloom 0.55] [--radius 7]

Reads output/blender/<who>/<DIR>/fNNN.png (512 RGBA, straight alpha, no bloom), adds a soft bloom around
emissive pixels (the STYLE-FORMULA's "soft bloom on any bright accent"; Blender 5.2's compositor glare is
a node-group API this pipeline does not depend on), and writes output/fal/<who><DIR>/fNNN-k.png so
`build-sheets.py --every 1 --frames 30 --D <who>D --U <who>U --L <who>L` builds the engine sheets.
"""
import sys, os, glob
import numpy as np
from PIL import Image, ImageFilter

who = sys.argv[1]; dirs = (sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else 'D,U,L,R').split(',')
def opt(n, d): a = sys.argv; return float(a[a.index(n) + 1]) if n in a else d
BLOOM, RAD = opt('--bloom', 0.55), int(opt('--radius', 7))
LIFT, GAMMA = opt('--lift', 1.0), opt('--gamma', 1.0)   # --lift 1.25 --gamma 0.85 brightens a dark cloak toward the 2.0 contrast floor

for d in dirs:
    src = sorted(glob.glob(f'output/blender/{who}/{d}/f[0-9][0-9][0-9].png'))
    od = f'output/fal/{who}{d}'; os.makedirs(od, exist_ok=True)
    for p in src:
        im = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
        rgb, a = im[..., :3], im[..., 3:4]
        if LIFT != 1.0 or GAMMA != 1.0: rgb = np.clip(rgb * LIFT, 0, 1) ** GAMMA
        lum = rgb.max(axis=2, keepdims=True) * a
        bright = np.clip((lum - 0.75) / 0.25, 0, 1) * rgb * a          # premultiplied bright pass
        bl = Image.fromarray((np.dstack([bright, np.clip(lum - 0.75, 0, 1) * 4]) * 255).clip(0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(RAD))
        b = np.asarray(bl).astype(np.float32) / 255
        # screen the bloom over the premultiplied image, extend alpha under it
        pre = rgb * a
        out_pre = 1 - (1 - pre) * (1 - b[..., :3] * BLOOM)
        out_a = np.clip(a[..., 0] + b[..., 3] * BLOOM, 0, 1)
        out_rgb = np.where(out_a[..., None] > 0, out_pre / np.maximum(out_a[..., None], 1e-4), 0)
        Image.fromarray((np.dstack([out_rgb.clip(0, 1), out_a]) * 255).round().astype(np.uint8), 'RGBA').save(os.path.join(od, os.path.basename(p).replace('.png', '-k.png')))
    print(f'{who}{d}: {len(src)} frames -> {od}')

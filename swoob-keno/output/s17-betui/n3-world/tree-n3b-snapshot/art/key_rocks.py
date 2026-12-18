"""Green-screen key for the fal rock plates (alpha-keying discipline: chroma distance -> soft alpha, spill
suppression, measured residue). Also crops the chosen backdrop to 16:9 (already) + a 9:16 portrait crop and
measures mean L of the playfield band (the ladder floor)."""
import json, numpy as np
from PIL import Image
def key(src, dst):
    im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    # chroma key on green dominance
    dom = g - np.maximum(r, b)
    a = np.clip((0.18 - dom) / 0.18, 0, 1)                   # dom >= 0.18 fully transparent, <= 0 opaque
    a = a ** 1.4
    # spill: pull green down to the max of r,b where it dominates, only on semi/opaque pixels
    spill = np.clip(g - np.maximum(r, b), 0, None)
    g2 = g - spill * 0.9
    out = np.dstack([r, g2, b, a])
    # erode the fringe: shrink alpha by one pixel of the soft edge
    from PIL import ImageFilter
    A = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    out[..., 3] = np.asarray(A).astype(np.float32) / 255
    Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), 'RGBA').save(dst)
    body = out[..., 3] > 0.5; rgb = out[..., :3][body]
    residue = float(((rgb[:, 1] - np.maximum(rgb[:, 0], rgb[:, 2])) > 0.12).mean() * 100)
    return {'bodyPx': int(body.sum()), 'greenResiduePct': round(residue, 2), 'meanL': round(float(rgb.mean() * 255), 1)}
log = {}
for k in ('a', 'b'):
    log['rock_' + k] = key(f'fal/rock_{k}.jpg', f'sprites/rock_{k}.png')
# backdrop b: keep 16:9, make a 9:16 portrait crop centred on the moon side, measure the playfield band L
im = Image.open('fal/backdrop_b.jpg').convert('RGB'); W, H = im.size
im.save('sprites/backdrop_landscape.jpg', quality=88)
pw = int(H * 9 / 16); x0 = W - pw - 120; im.crop((x0, 0, x0 + pw, H)).save('sprites/backdrop_portrait.jpg', quality=88)
arr = np.asarray(im).astype(np.float32); band = arr[int(H * 0.35):int(H * 0.85), int(W * 0.2):int(W * 0.8)]
L = (0.2126 * band[..., 0] + 0.7152 * band[..., 1] + 0.0722 * band[..., 2]).mean()
log['backdrop_b'] = {'size': [W, H], 'playfieldMeanL': round(float(L), 1), 'portraitCrop': [x0, 0, x0 + pw, H]}
json.dump(log, open('sprites/key-log.json', 'w'), indent=1); print(json.dumps(log))

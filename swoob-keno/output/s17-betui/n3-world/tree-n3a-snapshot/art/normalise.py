"""Crop Blender renders to their alpha bbox, pad, and resize to the target box. Area-normalised per class:
boats share one scale so tiers keep relative size; turret layers share one crop so Spine offsets stay valid."""
import json, os
import numpy as np
from PIL import Image
B = 'blender'; O = 'sprites'; log = {}
def bbox(im):
    a = np.asarray(im)[..., 3]; ys, xs = np.where(a > 8)
    return (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)
def union(boxes): return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))
def crop_pad_resize(im, box, size, pad=0.08):
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0; s = int(max(w, h) * (1 + 2 * pad)); cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    canvas = Image.new('RGBA', (s, s), (0, 0, 0, 0)); canvas.paste(im.crop((cx - s // 2, cy - s // 2, cx - s // 2 + s, cy - s // 2 + s)), (0, 0))
    return canvas.resize((size, size), Image.LANCZOS)
# boats: one union box across all six renders → same scale for all tiers
boats = {f[:-4]: Image.open(f'{B}/{f}').convert('RGBA') for f in os.listdir(B) if f.startswith('boat_')}
ub = union([bbox(im) for im in boats.values()])
for k, im in boats.items():
    out = crop_pad_resize(im, ub, 128); out.save(f'{O}/{k}.png')
    a = np.asarray(out); body = a[..., 3] > 128; rgb = a[..., :3][body]
    log[k] = {'bodyPx': int(body.sum()), 'meanBrightest': round(float(rgb.max(axis=1).mean()), 1)}
# turret: base + gun share the idle's union box
tur = {k: Image.open(f'{B}/turret_{k}.png').convert('RGBA') for k in ('idle', 'base', 'gun')}
ub = bbox(tur['idle'])
for k, im in tur.items():
    out = crop_pad_resize(im, ub, 256); out.save(f'{O}/turret_{k}.png')
    a = np.asarray(out); body = a[..., 3] > 128; rgb = a[..., :3][body]
    log['turret_' + k] = {'bodyPx': int(body.sum()), 'meanBrightest': round(float(rgb.max(axis=1).mean()), 1)}
json.dump(log, open(f'{O}/manifest.json', 'w'), indent=1); print(json.dumps(log))

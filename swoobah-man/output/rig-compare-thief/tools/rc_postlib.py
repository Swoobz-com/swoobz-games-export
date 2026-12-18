"""Adapted copy of tools/blender-post.py: the same bloom/lift/gamma maths as a function (in -> out file)."""
import numpy as np
from PIL import Image, ImageFilter


def post(src, dst, lift=1.22, gamma=0.88, bloom=0.4, rad=7):
    im = np.asarray(Image.open(src).convert('RGBA')).astype(np.float32) / 255
    rgb, a = im[..., :3], im[..., 3:4]
    if lift != 1.0 or gamma != 1.0: rgb = np.clip(rgb * lift, 0, 1) ** gamma
    lum = rgb.max(axis=2, keepdims=True) * a
    bright = np.clip((lum - 0.75) / 0.25, 0, 1) * rgb * a
    bl = Image.fromarray((np.dstack([bright, np.clip(lum - 0.75, 0, 1) * 4]) * 255).clip(0, 255).astype(np.uint8), 'RGBA').filter(ImageFilter.GaussianBlur(rad))
    b = np.asarray(bl).astype(np.float32) / 255
    pre = rgb * a
    out_pre = 1 - (1 - pre) * (1 - b[..., :3] * bloom)
    out_a = np.clip(a[..., 0] + b[..., 3] * bloom, 0, 1)
    out_rgb = np.where(out_a[..., None] > 0, out_pre / np.maximum(out_a[..., None], 1e-4), 0)
    out = Image.fromarray((np.dstack([out_rgb.clip(0, 1), out_a]) * 255).round().astype(np.uint8), 'RGBA')
    if dst: out.save(dst)
    return out

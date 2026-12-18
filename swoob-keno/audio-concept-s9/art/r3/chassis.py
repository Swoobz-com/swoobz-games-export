"""Turn a shipped chassis SCREENSHOT into an overlay so a backdrop can be composited behind it.

This is a MOCK, not the shipped DOM. The rule, stated so the mock's honesty can be checked:
the DS ground is coal #07090d (L 8.4) and every panel / cell / glyph the cabinet paints is
brighter than it. So alpha = clip((L - 12) / 6, 0, 1): fully transparent at L <= 12 (ground),
fully opaque at L >= 18 (every panel, the board cells at L 31, all text). Consequence to keep in
mind when reading any composite: a real translucent DS surface is rendered here as fully opaque,
so this mock UNDER-states how much art the player sees, never over-states it.
"""
import sys
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image


def overlay(shot_path):
    rgb = np.asarray(Image.open(shot_path).convert("RGB")).astype(np.float32)
    L = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
    a = np.clip((L - 12.0) / 6.0, 0, 1) * 255.0
    out = np.dstack([rgb, a]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def ground_fraction(shot_path):
    im = overlay(shot_path)
    a = np.asarray(im)[..., 3].astype(np.float32) / 255.0
    return float((1.0 - a).mean())


if __name__ == "__main__":
    for p in sys.argv[1:]:
        print(p, "ground (art-visible) fraction", round(ground_fraction(p), 4))

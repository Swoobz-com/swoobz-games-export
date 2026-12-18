"""plates-v4 measuring helpers on 12 px-per-game-px renders (rig_render.mjs output). x = + backward (screen right) in the side skin."""
from p4lib import *


def mask(out, key, th=128):
    return rgba(out, key)[..., 3] >= th


def protrusion(tip, others):
    """P = rear-most tip px minus rear-most px of every other slot over the rows the tip covers (game px, alpha masks at 12x)"""
    rows = np.nonzero(tip.any(1))[0]
    tx = np.nonzero(tip.any(0))[0].max()
    ox = np.nonzero(others[rows].any(0))[0].max()
    return (tx - ox) / SS


def exposed_area(tip, others):
    return float((tip & ~others).sum()) / SS ** 2

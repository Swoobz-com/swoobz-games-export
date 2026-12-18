"""gateotty proof-r3 verify: shared loader for MY renders (render_r3v.mjs). Units: SS hi-res px per game px (12)."""
import json, gzip
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


class RD:
    def __init__(self, d):
        self.d = Path(d); st = json.loads((self.d / 'stats.json').read_text())
        self.st = st; self.SS = st['SS']; self.W, self.H, self.RX, self.RY, self.UNIT = st['W'], st['H'], st['RX'], st['RY'], st['UNIT']
        self.slots = st['slots']; self.sidx = {n: i for i, n in enumerate(self.slots)}; self.rec = st['rec']
        self._c = {}

    def rgba(self, key):
        return np.asarray(Image.open(self.d / f'{key}.png').convert('RGBA'))

    def alpha(self, key):
        return self.rgba(key)[..., 3]

    def bits(self, key):
        if key in self._c: return self._c[key]
        raw = gzip.decompress((self.d / f'{key}.bits.gz').read_bytes()); N = self.W * self.H
        b128 = np.frombuffer(raw[:4 * N], np.uint32).reshape(self.H, self.W)
        b64 = np.frombuffer(raw[4 * N:8 * N], np.uint32).reshape(self.H, self.W)
        top = np.frombuffer(raw[8 * N:9 * N], np.int8).reshape(self.H, self.W)
        fl = np.frombuffer(raw[9 * N:10 * N], np.uint8).reshape(self.H, self.W)
        self._c = {key: (b128, b64, top, fl)}
        return self._c[key]

    def m(self, b, names):
        mask = np.uint32(0)
        for n in names:
            if n in self.sidx: mask |= np.uint32(1 << self.sidx[n])
        return (b & mask) != 0

    def mnot(self, b, names):
        mask = np.uint32(0)
        for n in names:
            if n in self.sidx: mask |= np.uint32(1 << self.sidx[n])
        return (b & ~mask) != 0

    def to_img(self, x, y):
        return self.RX + x * self.UNIT, self.RY - y * self.UNIT

    def bone(self, key, name):
        return self.rec[key]['bones'][name]


def down(img, SS=12, ph=(0, 0)):
    """box-down to 1x at a sub-px phase (px, py) in hi-res px; premultiplied RGB, returns float (H, W, 4) with straight RGB."""
    a = img[ph[1]:, ph[0]:].astype(np.float32)
    H2, W2 = a.shape[0] // SS, a.shape[1] // SS
    a = a[:H2 * SS, :W2 * SS]
    al = a[..., 3:4] / 255.0
    pm = np.concatenate([a[..., :3] * al, a[..., 3:4]], -1)
    g = pm.reshape(H2, SS, W2, SS, 4).mean((1, 3))
    out = g.copy(); A = np.maximum(g[..., 3:4] / 255.0, 1e-6); out[..., :3] = np.where(g[..., 3:4] > 0, g[..., :3] / A, 0)
    return out


def components(mask):
    lab, n = ndi.label(mask, structure=np.ones((3, 3)))
    if n == 0: return lab, n, np.zeros(0)
    return lab, n, ndi.sum(mask, lab, range(1, n + 1))


def rows_extreme(mask, fn):
    """per row: min or max x of mask (nan where empty)."""
    H, W = mask.shape; xs = np.arange(W)
    any_ = mask.any(1)
    if fn == 'min':
        v = np.where(mask, xs[None, :], W + 10).min(1).astype(float)
    else:
        v = np.where(mask, xs[None, :], -10).max(1).astype(float)
    v[~any_] = np.nan
    return v

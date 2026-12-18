"""plateotty plates-v2 shared helpers (2026-09-24): load rig_render.mjs outputs, colour maths, compositing."""
import json, gzip, os, re
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))   # swoobah-man/
CE = os.path.join(ROOT, 'output', 'cast-expressive-20260924')
V2 = os.path.join(CE, 'plates-v2')
TMP = os.environ.get('PV2_TMP', r'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/356b5ff3-4c6a-47fe-85f4-7e9438b76690/scratchpad/pv2')


class Render:
    def __init__(self, d, key):
        self.log = json.load(open(os.path.join(d, 'log.json')))
        L = self.log
        self.SS, self.U, self.RX, self.RY = L['SS'], L['unit'], L['RX'], L['RY']
        self.rgba = np.asarray(Image.open(os.path.join(d, key + '__full.png')).convert('RGBA')).astype(np.float32)
        self.H, self.W = self.rgba.shape[:2]
        p = os.path.join(d, key + '__bits.bin.gz')
        self.bits = np.frombuffer(gzip.decompress(open(p, 'rb').read()), dtype=np.uint32).reshape(self.H, self.W) if os.path.exists(p) else None
        self.bones = L['poses'][key]['bones']

    def slots(self, pattern):
        m = np.zeros((self.H, self.W), bool)
        for i, n in enumerate(self.log['slots']):
            if re.search(pattern, n):
                m |= ((self.bits >> np.uint32(i)) & 1) > 0
        return m

    def game(self, s=None):
        s = s or self.SS
        a = self.rgba[..., 3:4] / 255.0
        pm = np.concatenate([self.rgba[..., :3] * a, a], -1)
        H2, W2 = self.H // s, self.W // s
        g = pm[:H2 * s, :W2 * s].reshape(H2, s, W2, s, 4).mean((1, 3))
        out = np.zeros_like(g); out[..., 3] = g[..., 3] * 255
        nz = g[..., 3] > 1e-6
        out[..., :3][nz] = g[..., :3][nz] / g[..., 3:4][nz]
        return out


# ---- colour ----------------------------------------------------------------------------------------------
def srgb_to_lin(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

def lin_to_srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055) * 255.0

_M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
_Mi = np.linalg.inv(_M)
_WN = np.array([0.95047, 1.0, 1.08883])

def rgb2lab(rgb):
    xyz = srgb_to_lin(rgb) @ _M.T / _WN
    f = np.where(xyz > 216 / 24389, np.cbrt(xyz), (24389 / 27 * xyz + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)

def lab2rgb(lab):
    fy = (lab[..., 0] + 16) / 116; fx = fy + lab[..., 1] / 500; fz = fy - lab[..., 2] / 200
    f = np.stack([fx, fy, fz], -1)
    xyz = np.where(f ** 3 > 216 / 24389, f ** 3, (116 * f - 16) / (24389 / 27)) * _WN
    return lin_to_srgb(xyz @ _Mi.T)


# ---- compositing (straight alpha, float 0..255) --------------------------------------------------------------
def over(dst, src):
    """src over dst, both HxWx4 float straight alpha 0..255 -> new array"""
    sa = src[..., 3:4] / 255; da = dst[..., 3:4] / 255
    oa = sa + da * (1 - sa)
    rgb = np.where(oa > 1e-6, (src[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6), 0)
    return np.concatenate([rgb, oa * 255], -1)

def box_down(rgba, s):
    """premultiplied box downsample by integer s"""
    a = rgba[..., 3:4] / 255.0
    pm = np.concatenate([rgba[..., :3] * a, a], -1)
    H2, W2 = rgba.shape[0] // s, rgba.shape[1] // s
    g = pm[:H2 * s, :W2 * s].reshape(H2, s, W2, s, 4).mean((1, 3))
    out = np.zeros_like(g); out[..., 3] = g[..., 3] * 255
    nz = g[..., 3] > 1e-6
    out[..., :3][nz] = g[..., :3][nz] / g[..., 3:4][nz]
    return out

def resize_rgba(rgba, size, resample=Image.LANCZOS):
    """premultiplied resize to (w,h)"""
    a = rgba[..., 3:4] / 255.0
    out = []
    for ch in range(3):
        out.append(np.asarray(Image.fromarray((rgba[..., ch] * a[..., 0]).astype(np.float32), 'F').resize(size, resample)))
    A = np.asarray(Image.fromarray(rgba[..., 3].astype(np.float32), 'F').resize(size, resample))
    A = np.clip(A, 0, 255)
    rgb = np.stack(out, -1)
    rgb = np.where(A[..., None] > 0.5, rgb / np.maximum(A[..., None] / 255, 1e-6), 0)
    return np.concatenate([np.clip(rgb, 0, 255), A[..., None]], -1)

def load_rgba(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)

def save_rgba(arr, p):
    Image.fromarray(np.clip(np.round(arr), 0, 255).astype(np.uint8), 'RGBA').save(p)

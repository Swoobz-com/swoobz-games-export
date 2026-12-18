"""gateotty shared loaders for the pose-board verify (2026-09-24). Reads MY renders (render_verify.mjs) only."""
import json, gzip, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SCR = os.environ.get('GV_SCR', r'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/356b5ff3-4c6a-47fe-85f4-7e9438b76690/scratchpad')
_logs = {}

def log(rig):
    if rig not in _logs:
        _logs[rig] = json.load(open(os.path.join(SCR, rig, 'log.json')))
    return _logs[rig]

def slot_index(rig, name):
    return log(rig)['slots'].index(name)

class Pose:
    def __init__(self, rig, anim, view):
        L = log(rig); self.rig, self.anim, self.view = rig, anim, view
        self.SS, self.U, self.RX, self.RY = L['SS'], L['unit'], L['RX'], L['RY']
        base = os.path.join(SCR, rig, f'{anim}__{view}')
        self.rgba = np.asarray(Image.open(base + '__full.png').convert('RGBA')).astype(np.float32)
        self.H, self.W = self.rgba.shape[:2]
        self.bits = np.frombuffer(gzip.decompress(open(base + '__bits.bin.gz', 'rb').read()), dtype=np.uint32).reshape(self.H, self.W)
        idp = np.asarray(Image.open(base + '__id.png').convert('RGBA'))
        self.top = idp[..., 0].astype(np.int16) - 1
        self.expo = idp[..., 1] > 127
        self.cutedge = idp[..., 2] > 127
        self.bones = L['poses'][f'{anim}__{view}']['bones']
    @property
    def alpha(self):
        return self.rgba[..., 3]
    def mask(self, thr=128):
        return self.alpha > thr
    def slot(self, name):
        i = slot_index(self.rig, name)
        return (self.bits >> np.uint32(i)) & 1 > 0
    def slots(self, pattern):
        import re
        m = np.zeros((self.H, self.W), bool)
        for i, n in enumerate(log(self.rig)['slots']):
            if re.search(pattern, n):
                m |= (self.bits >> np.uint32(i)) & 1 > 0
        return m
    def top_is(self, pattern):
        import re
        ids = [i for i, n in enumerate(log(self.rig)['slots']) if re.search(pattern, n)]
        return np.isin(self.top, ids)
    # coordinates: hi-res px -> game px (x right, y UP from the root/ground)
    def to_game(self, x, y):
        return (np.asarray(x) + 0.5 - self.RX) / self.SS, (self.RY - (np.asarray(y) + 0.5)) / self.SS
    def rig_to_px(self, X, Y):
        return self.RX + X * self.U, self.RY - Y * self.U
    def game(self):
        """box-downsample (premultiplied) to game size: returns rgba float, alpha 0..255"""
        s = self.SS; a = self.rgba[..., 3:4] / 255.0
        pm = np.concatenate([self.rgba[..., :3] * a, a], -1)
        H2, W2 = self.H // s, self.W // s
        g = pm[:H2 * s, :W2 * s].reshape(H2, s, W2, s, 4).mean((1, 3))
        out = np.zeros_like(g); out[..., 3] = g[..., 3] * 255
        nz = g[..., 3] > 1e-6
        out[..., :3][nz] = g[..., :3][nz] / g[..., 3:4][nz]
        return out

def boxdown(mask_or_alpha, s):
    H2, W2 = mask_or_alpha.shape[0] // s, mask_or_alpha.shape[1] // s
    return mask_or_alpha[:H2 * s, :W2 * s].reshape(H2, s, W2, s).mean((1, 3))

def contour(m):
    return m & ~ndi.binary_erosion(m)

def hausdorff(a, b, roi=None):
    """max over contour(a) of distance to contour(b) and vice versa (hi-res px). roi restricts the contour points."""
    ca, cb = contour(a), contour(b)
    if roi is not None:
        ca, cbr = ca & roi, cb & roi
    else:
        cbr = cb
    da = ndi.distance_transform_edt(~cb); db = ndi.distance_transform_edt(~ca if roi is None else ~contour(a))
    h1 = da[ca].max() if ca.any() else 0.0
    h2 = db[cbr].max() if cbr.any() else 0.0
    return max(h1, h2)

def iou(a, b):
    u = (a | b).sum(); return float((a & b).sum() / u) if u else 1.0

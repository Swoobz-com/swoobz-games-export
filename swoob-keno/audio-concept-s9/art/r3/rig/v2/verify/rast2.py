"""gateotty v2 - own rasteriser for spine-core quad dumps (verify/quads/*.json).
Atlas = the SHIPPED swoob_rig_v2.png (straight alpha, pma false) premultiplied here; cv2 affine per quad,
pixel-edge convention converted to cv2's pixel-centre convention; normal = over, additive = rgb add.
Read-only on the rig."""
import json, os
import numpy as np, cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RIG = os.path.dirname(HERE)
KENO = os.path.abspath(os.path.join(RIG, '..', '..', '..', '..'))
_A = np.asarray(Image.open(os.path.join(RIG, 'swoob_rig_v2.png')).convert('RGBA')).astype(np.float32) / 255.0
ATLAS = np.concatenate([_A[..., :3] * _A[..., 3:], _A[..., 3:]], -1)  # premultiplied
AH, AW = ATLAS.shape[:2]
L709 = np.array([0.2126, 0.7152, 0.0722], np.float32)


def quads(name):
    return json.load(open(os.path.join(HERE, 'quads', name + '.json')))


def _aff(src, dst):
    s = np.float32(src[:3]); d = np.float32(dst[:3])
    M = cv2.getAffineTransform(s, d)
    # edge convention -> centre convention: x_c' = M (x_c + .5) - .5
    M2 = M.copy(); M2[:, 2] = M[:, 2] + M[:, :2].sum(1) * 0.5 - 0.5
    return M2


def raster(frame_quads, view, W, H, ss=1, skip=None, only=None, base=None):
    """view: (sx, sy, tx, ty) world->screen x' = sx*x+tx, y' = sy*y+ty. Returns premult RGBA float32 (H,W,4) at 1x.
    base: optional straight RGB (H,W,3) host drawn first (alpha 1) - needed for additive blending."""
    sx, sy, tx, ty = view
    Ws, Hs = W * ss, H * ss
    out = np.zeros((Hs, Ws, 4), np.float32)
    if base is not None:
        b = cv2.resize(base.astype(np.float32), (Ws, Hs), interpolation=cv2.INTER_NEAREST) if ss != 1 else base.astype(np.float32)
        out[..., :3] = b; out[..., 3] = 1
    for q in frame_quads:
        if skip and skip(q['slot']): continue
        if only and not only(q['slot']): continue
        a = min(1.0, q['alpha'])
        if a <= 0: continue
        uv = q['uvs']; v = q['verts']
        us = [uv[i] * AW for i in (0, 2, 4, 6)]; vs = [uv[i] * AH for i in (1, 3, 5, 7)]
        x0, y0 = int(np.floor(min(us))), int(np.floor(min(vs))); x1, y1 = int(np.ceil(max(us))), int(np.ceil(max(vs)))
        reg = ATLAS[y0:y1, x0:x1]
        src = [(us[i] - x0, vs[i] - y0) for i in range(4)]
        dst = [((sx * v[2 * i] + tx) * ss, (sy * v[2 * i + 1] + ty) * ss) for i in range(4)]
        M = _aff(src, dst)
        w = cv2.warpAffine(reg, M, (Ws, Hs), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0)) * a
        if q['blend'] == 1:
            out[..., :3] += w[..., :3]
        else:
            out[..., :3] = w[..., :3] + out[..., :3] * (1 - w[..., 3:])
            out[..., 3] = w[..., 3] + out[..., 3] * (1 - w[..., 3])
    if ss != 1:
        out = out.reshape(H, ss, W, ss, 4).mean((1, 3))
    return out


def over_rgb(base_rgb, prem):
    return prem[..., :3] + base_rgb * (1 - prem[..., 3:])


def lum(rgb):
    return (rgb * L709).sum(-1)


def save(path, arr):
    arr = np.clip(arr, 0, 1)
    Image.fromarray((arr * 255 + 0.5).astype(np.uint8)).save(path)

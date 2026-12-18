"""plateotty plates-v4 (2026-09-25) shared paths/helpers. Reads plates-v2/-v3 and proof-r2 READ-ONLY; writes only under plates-v4/
(and the session scratch TMP, cleaned by the caller)."""
import os, sys, json, shutil, subprocess, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
V4 = os.path.dirname(HERE)
CE = os.path.dirname(V4)
V2 = os.path.join(CE, 'plates-v2')
V3 = os.path.join(CE, 'plates-v3')
R2 = os.path.join(CE, 'proof-r2')
R2DOC = os.path.join(R2, 'rigs', 'thief', 'thief-proof.json')
R2IMG = os.path.join(R2, 'rigs', 'thief', 'images')
SWM = os.path.dirname(os.path.dirname(CE))
TMP = os.environ.get('PV4_TMP', r'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/5cde898f-aba8-4949-843b-415ed10cb25d/scratchpad/pv4')
sys.path.insert(0, os.path.join(V3, 'tools'))
QUIET = os.path.join(CE, '..', 'perf-s45-20260913', 'round20', 'QUIET-BOX-CONFIRMED.txt')
K = 496.0 / 55.0          # thief plate px per rig unit
GPX = K * 55.0 / 45.0     # plate px per game px = 11.02
SS = 12
UNIT = SS * 45.0 / 55.0   # render px per rig unit (12 px per game px)


def quiet():
    return os.path.exists(QUIET)


def load(p):
    return np.asarray(Image.open(p).convert('RGBA')).astype(np.float32)


def save(a, p):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    Image.fromarray(np.clip(np.round(a), 0, 255).astype(np.uint8)).save(p)


def bleed(arr):
    """key-colour / stale RGB under alpha 0 -> nearest opaque colour (straight alpha, no halo when filtered)"""
    from scipy import ndimage
    arr = arr.copy(); a = arr[..., 3]
    if (a == 0).any() and (a > 0).any():
        _, (iy, ix) = ndimage.distance_transform_edt(a < 8, return_indices=True)
        for c in range(3):
            arr[..., c] = np.where(a < 8, arr[..., c][iy, ix], arr[..., c])
    return arr


def images_dir(overrides):
    """scratch copy of the R2 rig images with v4 plates dropped in. overrides = {'side/hood-tip.png': abs_path}"""
    d = os.path.join(TMP, 'img_r2v4')
    if os.path.exists(d): shutil.rmtree(d)
    shutil.copytree(R2IMG, d)
    for rel, src in overrides.items():
        shutil.copy(src, os.path.join(d, rel))
    return d


def render(out, poses, overrides=None, patch=None, W=84, H=86, rx=42, ry=74, anims=()):
    if quiet():
        raise SystemExit('QUIET-BOX-CONFIRMED present: stop')
    job = {'doc': R2DOC, 'imagesDir': images_dir(overrides or {}) if overrides else R2IMG, 'out': out, 'SS': SS, 'W': W, 'H': H,
           'rx': rx, 'ry': ry, 'unit': UNIT, 'singleAll': True, 'keepAnimations': ['setup'] + list(anims), 'patch': patch or {}, 'poses': poses}
    os.makedirs(TMP, exist_ok=True)
    jp = os.path.join(TMP, 'job_v4.json'); json.dump(job, open(jp, 'w'))
    r = subprocess.run(['node', os.path.join(V2, 'tools', 'rig_render.mjs'), jp], capture_output=True, text=True)
    if r.returncode:
        print(r.stdout[-500:], r.stderr[-2000:])
        raise SystemExit(f'render rc {r.returncode}')
    return json.load(open(os.path.join(out, 'log.json')))


def rgba(out, key):
    return load(os.path.join(out, key + '__full.png'))


def down(img, f=SS):
    """box-downsample a straight-alpha RGBA render to 1x (premultiplied average)"""
    H, W = img.shape[:2]; H2, W2 = H // f, W // f
    a = img[:H2 * f, :W2 * f, 3:] / 255.0
    pm = np.concatenate([img[:H2 * f, :W2 * f, :3] * a, a], -1).reshape(H2, f, W2, f, 4).mean((1, 3))
    al = pm[..., 3:]
    rgb = np.where(al > 1e-5, pm[..., :3] / np.maximum(al, 1e-5), 0)
    return np.concatenate([rgb, al * 255], -1)


def lab(rgb):
    import cv2
    x = np.clip(rgb, 0, 255).astype(np.float32) / 255.0
    return cv2.cvtColor(x.reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(rgb.shape)


def components(mask):
    from scipy import ndimage
    lab_, n = ndimage.label(mask, structure=np.ones((3, 3)))
    return lab_, n


def harmonic(val, hole, known):
    """Laplace fill of `hole` from `known` neighbours (copied from plates-v3 cut34.py)"""
    from scipy import sparse
    from scipy.sparse.linalg import spsolve
    H, W = hole.shape; idx = -np.ones((H, W), np.int64); ys, xs = np.nonzero(hole); n = len(ys)
    if n == 0: return val.copy()
    idx[ys, xs] = np.arange(n); C = val.shape[2]; rows, cols, data = [], [], []; b = np.zeros((n, C)); diag = np.full(n, 1e-6)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        y2, x2 = ys + dy, xs + dx; ok = (y2 >= 0) & (y2 < H) & (x2 >= 0) & (x2 < W)
        y2c, x2c = np.clip(y2, 0, H - 1), np.clip(x2, 0, W - 1)
        inh = ok & hole[y2c, x2c]; isk = ok & ~hole[y2c, x2c] & known[y2c, x2c]
        diag += inh | isk; r = np.nonzero(inh)[0]; rows.append(r); cols.append(idx[y2c[r], x2c[r]]); data.append(-np.ones(len(r)))
        k = np.nonzero(isk)[0]; b[k] += val[y2c[k], x2c[k]]
    rows.append(np.arange(n)); cols.append(np.arange(n)); data.append(diag)
    A = sparse.csr_matrix((np.concatenate(data), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))
    out = val.copy(); out[ys, xs] = spsolve(A.tocsc(), b).reshape(n, C); return out


def one_component(rgba_, th=16):
    """keep only the largest 8-connected component at alpha >= th (others -> alpha 0); returns (arr, n_removed, px_removed)"""
    from scipy import ndimage
    a = rgba_[..., 3]; m = a >= th
    lab_, n = ndimage.label(m, structure=np.ones((3, 3)))
    if n <= 1: return rgba_, 0, 0
    sz = ndimage.sum(m, lab_, range(1, n + 1)); main = int(np.argmax(sz)) + 1
    # every px (any alpha) not attached to the main component through alpha > 0 is dropped as well
    lab0, n0 = ndimage.label(a > 0, structure=np.ones((3, 3)))
    keep0 = lab0 == lab0[lab_ == main][0]
    drop = (a > 0) & ~(keep0 & ~(m & (lab_ != main)))
    out = rgba_.copy(); out[..., 3] = np.where(drop, 0, a)
    return out, n - 1, int((m & (lab_ != main)).sum())


def n_components(a, th=16):
    from scipy import ndimage
    return int(ndimage.label(a >= th, structure=np.ones((3, 3)))[1])


def region_att(path, ox, oy, w, h, bone_world):
    """region attachment for a plate placed at plate-canvas (ox, oy) in the RIGHT-view plate frame (root x 174.5, ROOT_Y 504)"""
    cx, cy = (ox + w / 2 - 174.5) / K, (504.0 - (oy + h / 2)) / K
    return {'path': path, 'x': round(cx - bone_world[0], 4), 'y': round(cy - bone_world[1], 4), 'scaleX': round(1 / K, 6),
            'scaleY': round(1 / K, 6), 'width': int(w), 'height': int(h)}

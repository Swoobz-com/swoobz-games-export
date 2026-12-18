"""plateotty plates-v2: thief part-set loader + posed compositor (plate px, straight alpha).
A part set = a folder <set>/<view>/<part>.png + the geometry of thief-parts/parts.json (bbox_plate_px, pivot_plate_px, draw_order)."""
import json, os, numpy as np
from scipy import ndimage as ndi
from plib import CE, load_rgba, over

PARTS_JSON = os.path.join(CE, 'thief-parts', 'parts.json')
SRC_SET = os.path.join(CE, 'thief-parts', 'images')
VIEWS = ['front', 'left', 'back', 'right']
_meta = None

def meta():
    global _meta
    if _meta is None: _meta = json.load(open(PARTS_JSON))
    return _meta

def load_set(folder, view):
    V = meta()['views'][view]; parts = {}
    over_bb = {}
    for j in ('repair.json', 'parts.json'):
        pj = os.path.join(folder, j)
        if folder != SRC_SET and os.path.exists(pj):
            J = json.load(open(pj))
            if j == 'repair.json': over_bb = J.get(view, {}).get('_bbox', {})
            else: over_bb = {p: q['bbox_plate_px'] for p, q in J['views'][view]['parts'].items()}
            break
    for p, d in V['parts'].items():
        parts[p] = dict(img=load_rgba(os.path.join(folder, view, p + '.png')), bbox=over_bb.get(p, d['bbox_plate_px']), pivot=d['pivot_plate_px'])
    return V, parts

def place(img, bbox, canvas_hw):
    H, W = canvas_hw; out = np.zeros((H, W, 4), np.float32)
    x, y, w, h = bbox; out[y:y + h, x:x + w] = img[:h, :w]
    return out

def transform(canvas_img, pivot, rot_deg=0.0, dx=0.0, dy=0.0):
    """rotate (screen: +deg = counter-clockwise as seen, y down plate) about pivot and translate; bilinear on premultiplied"""
    if rot_deg == 0 and dx == 0 and dy == 0: return canvas_img
    th = np.deg2rad(rot_deg); c, s = np.cos(th), np.sin(th)
    # output (y,x) -> input: p_in = R^-1 (p_out - pivot - t) + pivot ; screen CCW with y down: x' = c x + s y, y' = -s x + c y
    px, py = pivot
    Minv = np.array([[c, -s], [s, c]])          # inverse of [[c, s], [-s, c]] in (x, y)
    # affine_transform works in (row=y, col=x): in = A @ out + off
    A = np.array([[Minv[1, 1], Minv[1, 0]], [Minv[0, 1], Minv[0, 0]]])
    o = np.array([py + dy, px + dx]); pv = np.array([py, px])
    off = pv - A @ o
    a = canvas_img[..., 3:4] / 255.0; pm = np.concatenate([canvas_img[..., :3] * a, a], -1)
    res = np.stack([ndi.affine_transform(pm[..., k], A, offset=off, order=1, mode='constant', cval=0.0) for k in range(4)], -1)
    out = np.zeros_like(canvas_img); A_ = np.clip(res[..., 3], 0, 1); out[..., 3] = A_ * 255
    nz = A_ > 1e-6; out[..., :3][nz] = res[..., :3][nz] / A_[nz][:, None]
    return out

def compose(V, parts, pose=None, only=None):
    """pose: {part: (rot_deg, dx, dy)}; returns plate-canvas RGBA and per-part placed layers"""
    W, H = V['canvas']; cv = np.zeros((H, W, 4), np.float32); layers = {}
    for p in V['draw_order']:
        if p not in parts or (only and p not in only): continue
        L = place(parts[p]['img'], parts[p]['bbox'], (H, W))
        r, dx, dy = (pose or {}).get(p, (0, 0, 0))
        L = transform(L, parts[p]['pivot'], r, dx, dy)
        layers[p] = L; cv = over(cv, L)
    return cv, layers

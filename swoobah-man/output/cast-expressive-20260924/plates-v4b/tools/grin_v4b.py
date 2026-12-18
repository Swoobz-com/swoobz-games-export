"""plates-v4b cyan GRIN plate (ruling R2): same shape, same plate size, same attachment offsets as plates-v3 mouth-grin(-side);
only the COLOURING changes so the open grin reads at 1x (45 px figure). $0, numpy.
Shape functions are copied verbatim from plates-v3/tools/cyan_mouths.py (grid, down, grin_inside, grin_tongue, side_map/inv) with its SHAPE['grin'].
New colouring (rig units; 1 rig unit = 0.5 game px):
  rim     : outer 0.9 rig (0.45 game px) of the D, RIM (5,30,40)            -> crisp dark edge against the teal body
  interior: TOP (8,40,51) -> BOT (14,52,63), darker than v3 (15,64,75)->(27,80,89)
  teeth   : an upper-teeth strip hanging under the top lip: inset 0.45 rig from the top edge, 3.0 rig (1.5 game px) thick at the centre,
            tapering with (1-|u|^2.2), ends at |u| = 0.86; colour = the cyan's own eye white (236,239,242) (no new palette entry)
  tongue  : same ellipse as v3, colour (22,74,86) (v3 (52,140,150) sat close to the body and hid the lower half of the D)
Chosen over 4 variants at 1x on the board (g1 dark D no teeth / g2 teeth 1.8 / g3 teeth 3.0 / g4 teeth 3.0 no inset; PACK-LOG): g3's teeth
survive every sub-px phase as a light row, a 1.8-rig strip turns grey at phase (6,6).
usage: python grin_v4b.py <out dir> [overrides json]"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
DENS = 97 / 10.092; SS = 6; SIDE_X = 3.5
SHAPE = {'grin': dict(hw=8.0, top_mid=0.9, top_rise=1.7, depth=7.2, rim=1.4, tongue=(0.6, -5.4, 4.6, 2.9))}
RIM, TOP, BOT = np.array([5, 30, 40.]), np.array([8, 40, 51.]), np.array([14, 52, 63.])
TEETH, TONGUE = np.array([236, 239, 242.]), np.array([22, 74, 86.])
RIM_W, T_INSET, T_THICK, T_END = 0.9, 0.45, 3.0, 0.86
def side_map(x): return x * (0.92 - 0.07 * np.tanh(x / 3.0))
def side_inv(x):
    xs = np.linspace(-14, 14, 8001); return np.interp(x, side_map(xs), xs)
def grid(x0, x1, y0, y1):
    W = int(np.ceil((x1 - x0) * DENS)); H = int(np.ceil((y1 - y0) * DENS))
    xs = x0 + (np.arange(W * SS) + 0.5) / (SS * DENS); ys = y1 - (np.arange(H * SS) + 0.5) / (SS * DENS)
    X, Y = np.meshgrid(xs, ys); return X, Y, W, H
def down(m, W, H): return m.reshape(H, SS, W, SS).mean((1, 3))
def grin_inside(X, Y):
    p = SHAPE['grin']; u = np.clip(X / p['hw'], -1, 1)
    top = p['top_mid'] + p['top_rise'] * u ** 2
    bot = top - p['depth'] * np.sqrt(np.clip(1 - u ** 2, 0, 1)) ** 0.9
    return (np.abs(X) <= p['hw']) & (Y <= top) & (Y >= bot)
def grin_tongue(X, Y, inside):
    p = SHAPE['grin']; tx, ty, rx, ry = p['tongue']
    er = ndi.binary_erosion(inside, iterations=int(round(p['rim'] * DENS * SS)))
    return er & ((((X - tx) / rx) ** 2 + ((Y - ty) / ry) ** 2) <= 1)
def make(side):
    x0, x1, y0, y1 = (-9.2, 9.2, -8.0, 4.0)
    X, Y, W, H = grid(x0, x1, y0, y1); Xd = side_inv(X) if side else X
    ins = grin_inside(Xd, Y); p = SHAPE['grin']; u = np.clip(Xd / p['hw'], -1, 1)
    top = p['top_mid'] + p['top_rise'] * u ** 2
    rimw = int(round(RIM_W * DENS * SS)); core = ndi.binary_erosion(ins, iterations=rimw)
    th = T_THICK * np.clip(1 - np.abs(u / T_END) ** 2.2, 0, 1)
    teeth = core & (Y <= top - T_INSET) & (Y >= top - T_INSET - th) & (np.abs(u) < T_END)
    tongue = grin_tongue(Xd, Y, ins) & ~teeth
    yt, yb = Y[ins].max(), Y[ins].min(); f = np.clip((yt - Y) / max(yt - yb, 1e-6), 0, 1)[..., None]
    col = TOP * (1 - f) + BOT * f
    col = np.where(core[..., None], col, RIM)
    col = np.where(tongue[..., None], TONGUE, col)
    col = np.where(teeth[..., None], TEETH, col)
    a = down(ins.astype(np.float32), W, H)
    # premultiplied box-down so the 6x colours average correctly inside each texel
    rgb = np.stack([down(col[..., c] * ins, W, H) for c in range(3)], -1) / np.maximum(a[..., None], 1e-6)
    rgba = np.concatenate([rgb, a[..., None] * 255], -1)
    has = rgba[..., 3] > 0
    _, (iy, ix) = ndi.distance_transform_edt(~has, return_indices=True); rgba[..., :3] = rgba[..., :3][iy, ix]
    return np.clip(np.round(rgba), 0, 255).astype(np.uint8)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); info = {}
    if len(sys.argv) > 2:   # variant overrides (exploration): json {"TONGUE": [r,g,b], "T_THICK": x, ...}
        for k, v in json.loads(sys.argv[2]).items(): globals()[k] = np.array(v, float) if isinstance(v, list) else v
    for side in (False, True):
        r = make(side); f = 'mouth-grin' + ('-side' if side else '') + '.png'
        Image.fromarray(r, 'RGBA').save(os.path.join(out, f), optimize=True); info[f] = list(r.shape[:2][::-1])
    print(json.dumps(info))

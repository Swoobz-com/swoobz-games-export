"""plateotty plates-v3 (2026-09-24): cyan mouth swap set, $0, procedural.
Shapes are drawn in RIG units about the mouth bone (face-local (0.052, -14.462); 1 rig unit = 0.5 game px at the 45 px pin),
supersampled 6x and box-averaged to the S46 mouth texel density (97 px / 10.092 rig = 9.612 px per rig unit).
Colours are the S46 mouth's own: interior top (15,64,75) -> bottom (27,80,89); tongue = a mid teal between that interior
and the body teal it sits on (the S46 "o" shows the body through its bite; body under the mouth = (88,190,192)).
  mouth-o     : the S46 mouth mask, cleaned (binary staircase -> smooth 6x-resampled edge), own RGB kept
  mouth-smile : closed smile, a thick crescent stroke (1.85 game px at the centre, round caps)
  mouth-grin  : open D grin with a tongue in the lower half and a dark rim >= 0.7 game px
Side variants: the side skin turns the face toward screen-right (eyes +3.5, pupils +6), so the far (right) half is
foreshortened more: x' = x * (0.92 - 0.07 tanh(x / 3)), overall width ~0.93 like the side eyes."""
import json
import numpy as np
from scipy import ndimage as ndi
from p3lib import *

DENS = 97 / 10.092
SS = 6
BONE = [0.052, -14.462]
S46 = os.path.join(RIGS, 'cyan', 'images', 'mouth.png')
OUTD = os.path.join(V3, 'cyan', 'images')
TOP, BOT = np.array([15, 64, 75.]), np.array([27, 80, 89.])
TONGUE = np.array([52, 140, 150.])
SIDE_X = 3.5
SHAPE = {  # rig units
    'smile': dict(hw=6.0, y_mid=-1.6, rise=3.0, t_mid=1.85, t_taper=0.45),
    'grin': dict(hw=8.0, top_mid=0.9, top_rise=1.7, depth=7.2, rim=1.4, tongue=(0.6, -5.4, 4.6, 2.9)),
}


def side_map(x):
    return x * (0.92 - 0.07 * np.tanh(x / 3.0))


def side_inv(x):
    xs = np.linspace(-14, 14, 8001)
    return np.interp(x, side_map(xs), xs)


def grid(x0, x1, y0, y1):
    W = int(np.ceil((x1 - x0) * DENS)); H = int(np.ceil((y1 - y0) * DENS))
    xs = x0 + (np.arange(W * SS) + 0.5) / (SS * DENS); ys = y1 - (np.arange(H * SS) + 0.5) / (SS * DENS)
    X, Y = np.meshgrid(xs, ys)
    return X, Y, W, H


def down(m, W, H):
    return m.reshape(H, SS, W, SS).mean((1, 3))


def smile_inside(X, Y):
    p = SHAPE['smile']; s = np.linspace(-1, 1, 241)
    cx = s * p['hw']; cy = p['y_mid'] + p['rise'] * s ** 2
    t = p['t_mid'] * (1 - p['t_taper'] * s ** 2)
    d = np.full(X.shape, 1e9, np.float32)
    for i in range(len(s)):
        d = np.minimum(d, np.hypot(X - cx[i], Y - cy[i]) - t[i])
    return d <= 0


def grin_inside(X, Y):
    p = SHAPE['grin']; u = np.clip(X / p['hw'], -1, 1)
    top = p['top_mid'] + p['top_rise'] * u ** 2
    bot = top - p['depth'] * np.sqrt(np.clip(1 - u ** 2, 0, 1)) ** 0.9
    return (np.abs(X) <= p['hw']) & (Y <= top) & (Y >= bot)


def grin_tongue(X, Y, inside):
    p = SHAPE['grin']; tx, ty, rx, ry = p['tongue']
    er = ndi.binary_erosion(inside, iterations=int(round(p['rim'] * DENS * SS)))
    return er & ((((X - tx) / rx) ** 2 + ((Y - ty) / ry) ** 2) <= 1)


def make(kind, side):
    x0, x1, y0, y1 = {'smile': (-8.2, 8.2, -4.6, 4.8), 'grin': (-9.2, 9.2, -8.0, 4.0)}[kind]
    X, Y, W, H = grid(x0, x1, y0, y1)
    Xd = side_inv(X) if side else X
    ins = (smile_inside if kind == 'smile' else grin_inside)(Xd, Y)
    a = down(ins.astype(np.float32), W, H)
    yy = down(Y, W, H)
    yt, yb = Y[ins].max(), Y[ins].min()
    f = np.clip((yt - yy) / max(yt - yb, 1e-6), 0, 1)[..., None]
    rgb = TOP * (1 - f) + BOT * f
    if kind == 'grin':
        tg = down(grin_tongue(Xd, Y, ins).astype(np.float32), W, H)
        cov = np.where(a > 1e-6, np.clip(tg / np.maximum(a, 1e-6), 0, 1), 0)[..., None]
        rgb = rgb * (1 - cov) + TONGUE * cov
    rgba = np.concatenate([rgb, a[..., None] * 255], -1)
    att = {'x': round(x0 + W / (2 * DENS) + (SIDE_X if side else 0.0), 4), 'y': round(y1 - H / (2 * DENS), 4),
           'width': round(W / DENS, 4), 'height': round(H / DENS, 4)}
    return rgba, att


def clean_o(side):
    P = load(S46)
    H, W = P.shape[:2]
    m = (P[..., 3] >= 128).astype(np.float32)
    big = ndi.gaussian_filter(ndi.zoom(m, SS, order=1), SS * 0.9)
    if side:
        xr = ((np.arange(W * SS) + 0.5) / SS - W / 2) / DENS
        src = side_inv(xr) * DENS * SS + W * SS / 2 - 0.5
        rows = np.repeat(np.arange(H * SS)[:, None], W * SS, 1)
        big = ndi.map_coordinates(big, [rows, np.repeat(src[None, :], H * SS, 0)], order=1)
    a = (big >= 0.5).reshape(H, SS, W, SS).mean((1, 3))
    has = P[..., 3] >= 128
    _, (iy, ix) = ndi.distance_transform_edt(~has, return_indices=True)
    rgb = P[..., :3][iy, ix]
    if side:
        xr = ((np.arange(W) + 0.5) - W / 2) / DENS
        src = side_inv(xr) * DENS + W / 2 - 0.5
        rows = np.repeat(np.arange(H)[:, None], W, 1)
        rgb = np.stack([ndi.map_coordinates(rgb[..., c], [rows, np.repeat(src[None, :], H, 0)], order=1, mode='nearest') for c in range(3)], -1)
    rgba = np.concatenate([rgb, a[..., None] * 255], -1)
    return rgba, {'x': SIDE_X if side else 0.0, 'y': 0.0, 'width': 10.092, 'height': 8.636}


def bleed(rgba):
    has = rgba[..., 3] > 0
    if has.any() and not has.all():
        _, (iy, ix) = ndi.distance_transform_edt(~has, return_indices=True)
        rgba[..., :3] = rgba[..., :3][iy, ix]
    return rgba


if __name__ == '__main__':
    meta = {'slot': 'mouth', 'bone': 'mouth', 'bone_setup_face_local': BONE, 'texel_density_px_per_rig': round(DENS, 4),
            'game_px_per_rig_unit': 0.5, 'shapes_rig_units': SHAPE, 'colours': {'top': TOP.tolist(), 'bottom': BOT.tolist(), 'tongue': TONGUE.tolist()},
            'note': 'x, y = region centre relative to the mouth bone (rig units), same convention as the S46 mouth (0,0 front / 3.5,0 side). '
                    'Keep the attachment NAME per skin; the side skin points the same name at the -side png.',
            'attachments': {}}
    for kind in ('o', 'smile', 'grin'):
        for side in (False, True):
            rgba, att = clean_o(side) if kind == 'o' else make(kind, side)
            name = 'mouth-' + kind; f = name + ('-side' if side else '')
            save(bleed(rgba), os.path.join(OUTD, f + '.png'))
            h, w = rgba.shape[:2]
            att.update({'path': f, 'plate_px': [w, h]})
            meta['attachments'].setdefault(name, {})['side' if side else 'front'] = att
    json.dump(meta, open(os.path.join(V3, 'cyan', 'mouths.json'), 'w'), indent=1)
    print(json.dumps(meta['attachments']))

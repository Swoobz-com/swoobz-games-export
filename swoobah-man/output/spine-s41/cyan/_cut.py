"""S41 §0 - the CUT for cyan, from output/cast-s40r/final/cyan.png + eyes.json.

Every layer is a transparent PNG on the SAME canvas as the tile, so a layer's position is its own
pixels and nothing has to be re-registered.

Reassembly is exact by construction:
  * the feature layers (eye / pupil / mouth / highlight) are cut OUT of body, and each hole is
    inpainted on the layer underneath, so a layer that moves does not reveal a hole;
  * the wave overlap carries the SAME RGB on both layers, so any alpha blend in the 6 px zone
    returns the original pixel exactly.

eyelid-L/R are PAINTED (not cut) from the body colour around each eye plus the tile's own outline
ink, and are HIDDEN in setup pose - blink is a slot-visibility key on track 1.
"""
import json, os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from skimage import color as skcolor

FIGURE = 'cyan'                       # ONE variable; violet is this line (S42)
SRC = 'output/cast-s40r/final/%s.png' % FIGURE
OUT = 'output/spine-s41/' + FIGURE
RIG_H = 90                       # 2x the 45 px board scale
WAVE_FRAC = 0.25                 # the bottom-wave is the lowest ~25 % of the figure
FEATHER = 6                      # px of overlap owned by BOTH body and bottom-wave

os.makedirs(f'{OUT}/parts', exist_ok=True)
t = np.asarray(Image.open(SRC).convert('RGBA')).astype(np.uint8)
H, W = t.shape[:2]
A = t[..., 3]
opaque = A > 200
body_any = A > 40
lab = skcolor.rgb2lab(t[..., :3] / 255.0)
L, Cc = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2])
E = json.load(open('output/cast-s40r/eyes.json'))[FIGURE]


def comps(mask, minpx):
    lbl, n = ndimage.label(mask)
    out = []
    for i in range(1, n + 1):
        m = lbl == i
        if m.sum() >= minpx:
            out.append(m)
    return sorted(out, key=lambda m: -m.sum())


def box(m):
    ys, xs = np.where(m)
    return int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)


def inpaint(rgb, hole, donor, iters=220):
    """DIFFUSION fill of `hole` from `donor`. Nearest-neighbour was tried first and it paints a
    radial starburst into a round hole (visible as a fan across the sclera), because every hole
    pixel copies its single closest edge pixel. Diffusion averages the whole rim instead."""
    src = donor & ~hole
    if not src.any() or not hole.any():
        return rgb
    cur = rgb.astype(np.float64).copy()
    _, idx = ndimage.distance_transform_edt(~src, return_indices=True)
    cur[hole] = cur[idx[0][hole], idx[1][hole]]        # seed, then smooth it out
    k = np.ones((3, 3)) / 9.0
    for _ in range(iters):
        sm = np.dstack([ndimage.convolve(cur[..., c], k, mode='nearest') for c in range(3)])
        cur[hole] = sm[hole]
    out = rgb.copy()
    out[hole] = np.clip(cur[hole], 0, 255).astype(np.uint8)
    return out


# ---------------------------------------------------------------- features
ex, ey, ew, eh = E['eyes']['tile']
eyebox = np.zeros((H, W), bool)
eyebox[max(0, ey - 20):ey + eh + 20, max(0, ex - 20):ex + ew + 20] = True

def disc(r):
    y, x = np.ogrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y) <= r * r


def reconstruct(seed, mask):
    """morphological reconstruction of seed under mask"""
    cur = seed & mask
    while True:
        nxt = ndimage.binary_dilation(cur, np.ones((3, 3))) & mask
        if (nxt == cur).all():
            return cur
        cur = nxt


sclera = comps(opaque & eyebox & (L > 78) & (Cc < 14), 800)[:2]
sclera.sort(key=lambda m: box(m)[0])                       # left first
darks = comps(opaque & eyebox & (L < 40), 200)
eyes, pupils = [], []
for s in sclera:
    near = ndimage.binary_dilation(s, np.ones((31, 31)))
    # In this art the sclera is a CRESCENT, not a ring: the pupil sits beside the white, and the
    # pupil and the eye's dark outline are ONE connected component. So the eye is the crescent
    # plus that component, and the pupil is separated from the thin outline by an opening -
    # a disc that fits the pupil cannot fit the outline - then reconstructed back to full size.
    dk = np.zeros((H, W), bool)
    for d in darks:
        if (d & near).sum() / d.sum() > 0.15:
            dk |= d
    eye = ndimage.binary_fill_holes(ndimage.binary_closing(s | dk, np.ones((7, 7))))
    # a plain OPENING, not a reconstruction: reconstruction propagates back through the pixel
    # where pupil and outline touch and returns the whole component again.
    op = ndimage.binary_opening(dk, disc(13))
    pup = ndimage.binary_fill_holes(comps(op, 500)[0]) & eye if comps(op, 500) else np.zeros((H, W), bool)
    eyes.append(eye)
    pupils.append(pup)

mx, my, mw, mh = E['mouth']['tile']
mbox = np.zeros((H, W), bool)
mbox[max(0, my - 14):my + mh + 14, max(0, mx - 14):mx + mw + 14] = True
mouth = comps(opaque & mbox & (L < np.percentile(L[opaque], 50) - 14), 500)[0]
mouth = ndimage.binary_fill_holes(ndimage.binary_closing(mouth, np.ones((5, 5))))

top = np.zeros((H, W), bool)
top[:int(0.30 * H)] = True
glint = comps(opaque & top & ~eyebox & (L > 82) & (Cc < 16), 200)
highlight = ndimage.binary_fill_holes(glint[0]) if glint else np.zeros((H, W), bool)

# ---------------------------------------------------------------- the wave cut
rows = np.where(body_any.any(axis=1))[0]
y0, y1 = int(rows.min()), int(rows.max())
figh = y1 - y0 + 1
waveY = y1 - int(WAVE_FRAC * figh)
half = FEATHER // 2
yy = np.arange(H)[:, None].repeat(W, 1)
ramp = np.clip((yy - (waveY - half)) / float(FEATHER), 0.0, 1.0)   # 0 above the zone, 1 below

feat = eyes[0] | eyes[1] | pupils[0] | pupils[1] | mouth | highlight
body_mask = body_any & (yy <= waveY + half)        # NOT minus feat: the socket must be filled,
wave_mask = body_any & (yy >= waveY - half)        # otherwise a moving eye reveals a hole

# ---------------------------------------------------------------- inpaint under the movers
rgb = t[..., :3].astype(np.uint8)
rgb_body = inpaint(rgb, feat & body_any, body_any & ~feat)         # body under eyes/mouth/glint
rgb_eye = rgb.copy()
for i in (0, 1):
    rgb_eye = inpaint(rgb_eye, pupils[i], eyes[i] & ~pupils[i])    # sclera under each pupil

layers = {}


def emit(name, mask, rgbsrc, alpha=None, z=0):
    a = (A.astype(float) if alpha is None else alpha) * mask
    ys, xs = np.where(a > 0.5)
    if len(ys) == 0:
        print(f'  !! {name} empty')
        return
    out = np.dstack([rgbsrc, np.clip(a, 0, 255)]).astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(f'{OUT}/parts/{name}.png')
    layers[name] = dict(mask=mask, z=z, bbox=(int(xs.min()), int(ys.min()),
                                              int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)))


emit('body', body_mask, rgb_body, z=0)
emit('bottom-wave', wave_mask, rgb_body, alpha=A.astype(float) * ramp, z=1)
emit('eye-L', eyes[0], rgb_eye, z=2)      # eyes[i] already includes the pupil footprint
emit('eye-R', eyes[1], rgb_eye, z=3)
emit('pupil-L', pupils[0], rgb, z=4)
emit('pupil-R', pupils[1], rgb, z=5)
emit('mouth', mouth, rgb, z=6)
emit('highlight', highlight, rgb, z=7)

# ---------------------------------------------------------------- painted eyelids
ink = rgb[opaque & (L < 30)].reshape(-1, 3).mean(axis=0) if (opaque & (L < 30)).any() else np.array([30, 20, 35])
for i, tag in ((0, 'eyelid-L'), (1, 'eyelid-R')):
    shape = ndimage.binary_dilation(eyes[i], np.ones((3, 3))) & body_any
    donor = ndimage.binary_dilation(shape, np.ones((41, 41))) & body_any & ~feat
    filled = inpaint(rgb, shape, donor)                    # body colour AND its local shading
    im = Image.fromarray(np.dstack([filled, (A.astype(float) * shape)]).astype(np.uint8), 'RGBA')
    bx, by, bw, bh = box(shape)
    d = ImageDraw.Draw(im)
    d.line([(bx + int(0.06 * bw), by + int(0.66 * bh)), (bx + bw // 2, by + int(0.80 * bh)),
            (bx + bw - int(0.06 * bw), by + int(0.66 * bh))],
           fill=tuple(int(v) for v in ink) + (255,), width=max(3, bh // 12), joint='curve')
    a2 = np.asarray(im).copy()
    a2[..., 3] = (a2[..., 3] * shape).astype(np.uint8)
    im = Image.fromarray(a2, 'RGBA').filter(ImageFilter.SMOOTH)
    a3 = np.asarray(im).copy()
    a3[..., 3] = (A * shape).astype(np.uint8)
    Image.fromarray(a3, 'RGBA').save(f'{OUT}/parts/{tag}.png')
    layers[tag] = dict(mask=shape, z=8 + i, bbox=box(shape))

# ---------------------------------------------------------------- parts.json, root at the ground line
cols = np.where(body_any.any(axis=0))[0]
rootx = (int(cols.min()) + int(cols.max()) + 1) / 2.0
wy = np.where(wave_mask.any(axis=1))[0]
rooty = float(wy.max() + 1)                                # bottom of bottom-wave in setup
scale = RIG_H / float(figh)
parts = {}
for name, d in layers.items():
    x, y, w, h = d['bbox']
    parts[name] = dict(file=f'{OUT}/parts/{name}.png', x=round(x - rootx, 2), y=round(rooty - y, 2),
                       w=w, h=h, z=d['z'],
                       pivot=[round(x + w / 2 - rootx, 2), round(rooty - (y + h / 2), 2)],
                       visible_in_setup=not name.startswith('eyelid'))
eye_ref = {}
for tag, ref in (('eye-L', 'eye_L'), ('eye-R', 'eye_R')):
    bx, by, bw, bh = layers[tag]['bbox']
    rx0, ry0, rw, rh = E[ref]['tile']
    kk = scale / 2.0
    eye_ref[tag] = dict(cut_tile=[bx, by, bw, bh], eyes_json_tile=[rx0, ry0, rw, rh],
                        delta_board_px=[round((bx - rx0) * kk, 3), round((by - ry0) * kk, 3),
                                        round((bw - rw) * kk, 3), round((bh - rh) * kk, 3)],
                        note='the cut box includes the eye outline, which eyes.json (bright sclera '
                             'only) does not - that is the whole delta')
json.dump(dict(figure=FIGURE, source=SRC, eye_ref=eye_ref, tile=[W, H], figure_rows=[y0, y1], figure_h=figh,
               board_px=45, rig_height_px=RIG_H, scale_tile_to_rig=round(scale, 6),
               root=dict(x_tile=round(rootx, 2), y_tile=round(rooty, 2),
                         note='origin = ground line (bottom of bottom-wave in setup), mid-figure; '
                              'x right-positive, y UP-positive'),
               wave=dict(cut_row=int(waveY), feather_px=FEATHER,
                         overlap_rows=[int(waveY - half), int(waveY + half)],
                         note='the overlap belongs to BOTH body and bottom-wave, same RGB on each'),
               parts=parts), open(f'{OUT}/parts.json', 'w'), indent=1)
print(f'tile {W}x{H}  figure rows {y0}..{y1} (h {figh})  wave cut row {waveY} '
      f'(+-{half})  root ({rootx:.1f},{rooty:.1f})  scale {scale:.6f}')
for n in sorted(parts, key=lambda k: parts[k]['z']):
    p = parts[n]
    print(f"  z{p['z']} {n:12s} {p['w']:4d}x{p['h']:4d} at x{p['x']:+8.2f} y{p['y']:+8.2f}"
          f"{'' if p['visible_in_setup'] else '   [hidden in setup]'}")

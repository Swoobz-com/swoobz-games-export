"""F-N1: key the chosen fal.ai generation (black background), drop the ground disc, scale to the painted
family's cap size, place on the right apron, cut into stems + caps (cap parent = stem), append to manifest.
Source generation: fal-ai/nano-banana/edit request 01a0f959-a1af-7643-9a47-ae3c46f34cd6 image[0] (SPEND.md)."""
import os, sys, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut_zone1_lib import *
from scipy import ndimage as ndi
from PIL import Image

EVI = os.path.dirname(os.path.abspath(__file__))
OUT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1'
SRC = f'{EVI}/fn1_source.png'          # copy of the accepted generation (1024x1024)
ROOT_CX, ROOT_Y = 2415, 690            # ZONE-1.md: roots 2385,690 / 2415,695 / 2445,680 -> group centred 2415, feet on 690
TARGET_BIG_CAP_PX = 32                 # F-B big cap (C) is 30 px wide incl. its lobe; F-A ~ 30
CORNERS = [(577, 164), (2225, 192), (2612, 1431), (149, 1419)]


def solveH(dst):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = dst
    dx1, dx2, dx3 = x1 - x2, x3 - x2, x0 - x1 + x2 - x3
    dy1, dy2, dy3 = y1 - y2, y3 - y2, y0 - y1 + y2 - y3
    den = dx1 * dy2 - dx2 * dy1
    g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den
    return np.array([[x1 - x0 + g * x1, x3 - x0 + h * x3, x0], [y1 - y0 + g * y1, y3 - y0 + h * y3, y0], [g, h, 1.0]])


HI = np.linalg.inv(solveH(CORNERS))


def depth_row(x, y):
    p = HI @ np.array([x, y, 1.0]); return round(float(p[1] / p[2] * 29), 2)


im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32) / 255
mx = im.max(-1)
# key from black: alpha = brightest channel / 0.55 (the bloom becomes a soft translucent skirt), unpremultiply
alpha = np.clip(mx / 0.55, 0, 1)
rgb = np.where(alpha[..., None] > 0.01, np.clip(im / np.maximum(alpha[..., None], 1e-3), 0, 1), 0)
GAIN = 0.76   # F-N1 caps keyed at 208-224 brightest channel vs F-B 147-176: match the painted family's level
rgb = np.clip(rgb * GAIN, 0, 1)
# ground disc: dark purple-grey mass under the stems (b >= g, r < 0.6, not orange) in the lower part of the group
ys, xs = np.nonzero(alpha > 0.3)
gy0, gy1 = ys.min(), ys.max()
purple = (im[..., 2] >= im[..., 1] * 0.95) & (im[..., 0] < 0.62) & (alpha > 0.05)
disc = purple & (np.arange(im.shape[0])[:, None] > gy1 - 0.16 * (gy1 - gy0))
disc = ndi.binary_closing(disc, structure=disk(4)); disc = largest_cc(disc)
disc = ndi.binary_dilation(disc, structure=disk(2))
alpha[disc] = 0
# stems' feet: the lowest orange pixels become the root line; trim a soft 2 px at the cut
ys, xs = np.nonzero(alpha > 0.3)
gy1 = ys.max(); gx0, gx1 = xs.min(), xs.max()
print('group after disc cut', gx0, ys.min(), gx1, gy1)
# caps vs stems at 1024: caps = red-orange saturated blobs that survive an opening of r 14; stems = the rest
capm = (im[..., 0] > 0.55) & (im[..., 1] < 0.6) & (mx > 0.55)
caps = ndi.binary_opening(capm, structure=disk(14))
caps = ndi.binary_dilation(caps, structure=disk(3)) & capm
lab, ncap = ndi.label(caps)
sizes = ndi.sum(caps, lab, range(1, ncap + 1))
keep = [i + 1 for i, s in enumerate(sizes) if s > 600]
print('caps', len(keep), sorted([int(sizes[i - 1]) for i in keep], reverse=True))
capmask = ndi.binary_fill_holes(np.isin(lab, keep))
for i in keep:
    lab[ndi.binary_fill_holes(lab == i) & (lab == 0)] = i
body = (alpha > 0.3)
stems_all = body & ~ndi.binary_dilation(capmask, structure=disk(2))
# scale factor from the biggest cap width
widths = []
for i in keep:
    c = lab == i; xx = np.nonzero(c)[1]; widths.append(xx.max() - xx.min() + 1)
S = TARGET_BIG_CAP_PX / max(widths)
print('scale', round(S, 4), 'group size at plate', round((gx1 - gx0) * S), round((gy1 - ys.min()) * S))


def down(a):
    """box-filter downsample of a float array by S (area average), via PIL on 16-bit-ish floats."""
    h, w = a.shape[:2]
    nh, nw = int(round(h * S)), int(round(w * S))
    if a.ndim == 2:
        return np.asarray(Image.fromarray((a * 65535).astype(np.uint16)).resize((nw, nh), Image.BOX)).astype(np.float32) / 65535
    return np.stack([down(a[..., c]) for c in range(a.shape[-1])], -1)


# premultiplied downsample per layer, then unpremultiply
def layer_rgba(mask_float):
    a = alpha * mask_float
    pm = rgb * a[..., None]
    pa = down(a); prgb = down(pm)
    out = np.where(pa[..., None] > 1e-4, prgb / np.maximum(pa[..., None], 1e-4), 0)
    return np.clip(out, 0, 1), np.clip(pa, 0, 1)


# per mushroom: stems split by geodesic proximity to each cap (watershed inside the stem mask; the
# stems all touch at the root, so connected components cannot separate them)
from skimage.segmentation import watershed
markers = np.zeros(alpha.shape, np.int32)
for n, i in enumerate(keep, 1):
    markers[ndi.binary_dilation(lab == i, structure=disk(4)) & ~capmask] = n
    markers[lab == i] = n
region = stems_all | capmask
ws = watershed(np.zeros_like(alpha), markers=markers, mask=region)
mush = []
for n, i in enumerate(keep, 1):
    c = lab == i
    cy, cx = [float(v.mean()) for v in np.nonzero(c)]
    cbot = np.nonzero(c)[0].max()
    stm = (ws == n) & stems_all
    mush.append({"cap": c, "stem": stm, "cx": cx, "cy": cy, "cbot": cbot})
claimed = np.zeros_like(stems_all)
for m in mush:
    claimed |= m["stem"]
leftover = stems_all & ~claimed
print('leftover stem px (no cap)', int(leftover.sum()))
# soft masks (feather 2 px at 1024 = ~0.3 px at plate) and hidden material: stem extended 40 px (1024) up under its cap
H, W = alpha.shape
yy, xx = np.mgrid[0:H, 0:W]
man = json.load(open(f'{OUT}/manifest.json'))
man["layers"] = [l for l in man["layers"] if l.get("group") != "F-N1"]
man["cleanPatches"] = [c for c in man["cleanPatches"] if c["id"] != "F-N1-apron"]
# placement: plate x = ROOT_CX + (px - group_cx) * S ; plate y = ROOT_Y + (py - gy1) * S
gcx = 0.5 * (gx0 + gx1)
report = {"scale": S, "caps": len(keep), "group_plate_box": None, "parts": []}
ext_up = int(round(6 / S))
glow = ndi.gaussian_filter(alpha, 1.5)
k = 0
sheet_rgb = np.zeros((H, W, 3), np.float32); sheet_a = np.zeros((H, W), np.float32)
for m in sorted(mush, key=lambda m: m["cx"]):
    k += 1
    cap, stem = m["cap"], m["stem"]
    if not stem.any():
        continue
    sy, sx = np.nonzero(stem)
    root = (float(sx[sy >= sy.max() - 3].mean()), float(sy.max()))
    # stem soft mask: stem dilated 2 (keeps its own edge glow) + extension under the cap
    stem_rgb = rgb.copy()
    band = stem & (yy < sy.min() + ext_up)
    stem_full = stem.copy()
    for dy in range(1, ext_up + 1):
        sh = np.roll(band, -dy, axis=0) & cap
        stem_full |= sh
        stem_rgb[sh] = rgb[np.clip(yy + dy, 0, H - 1), xx][sh]
    smask = ndi.gaussian_filter(ndi.binary_dilation(stem_full, structure=disk(2)).astype(np.float32), 1.5)
    smask = np.clip(smask * 1.4, 0, 1)
    # cap mask: the cap + its bloom skirt (alpha beyond the body), minus the stem
    skirt = ndi.binary_dilation(cap, structure=disk(30)) & ~ndi.binary_dilation(stems_all & ~cap, structure=disk(3))
    cmask = ndi.gaussian_filter(skirt.astype(np.float32), 8); cmask[cap] = 1.0
    cmask = np.clip(cmask * 1.2, 0, 1) * (1 - smask * (~cap))
    # resolve overlaps between caps: a pixel belongs to the cap it is inside
    for o in mush:
        if o is not m:
            cmask[o["cap"]] = 0
    # render stem layer
    for kind, msk, src_rgb, pivot in (("stem", smask, stem_rgb, root), ("cap", cmask, rgb, (m["cx"], float(m["cbot"])))):
        a = alpha * msk
        pm = src_rgb * a[..., None]
        pa = down(a); prgb = down(pm)
        lrgb = np.where(pa[..., None] > 1e-4, prgb / np.maximum(pa[..., None], 1e-4), 0)
        lrgb = np.clip(lrgb, 0, 1); pa = np.clip(pa, 0, 1)
        if (pa > 1 / 255).sum() == 0:
            continue
        ys_, xs_ = np.nonzero(pa > 1 / 255)
        bx0, by0, bx1, by1 = xs_.min(), ys_.min(), xs_.max() + 1, ys_.max() + 1
        crop_rgb = lrgb[by0:by1, bx0:bx1]; crop_a = pa[by0:by1, bx0:bx1]
        # bleed fill RGB under alpha 0
        op = crop_a > 0.02
        if (~op).any() and op.any():
            idx = ndi.distance_transform_edt(~op, return_distances=False, return_indices=True)
            crop_rgb = crop_rgb[idx[0], idx[1]]
        # plate position of this crop's top-left
        px = ROOT_CX + (bx0 / S - gcx) * S; py = ROOT_Y + (by0 / S - gy1) * S
        px, py = int(round(px)), int(round(py))
        pad = 6
        full = np.zeros((crop_a.shape[0] + 2 * pad, crop_a.shape[1] + 2 * pad, 4), np.float32)
        full[pad:-pad, pad:-pad, :3] = crop_rgb; full[pad:-pad, pad:-pad, 3] = crop_a
        # bleed into the pad
        op = full[..., 3] > 0.02
        idx = ndi.distance_transform_edt(~op, return_distances=False, return_indices=True)
        full[..., :3] = full[..., :3][idx[0], idx[1]]
        fid = f'FN1-{kind}{k}'
        fn = f'layers/{fid}.png'
        Image.fromarray((full * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{OUT}/{fn}')
        pv = [round(ROOT_CX + (pivot[0] - gcx) * S, 1), round(ROOT_Y + (pivot[1] - gy1) * S, 1)]
        rx, ry = ROOT_CX + (root[0] - gcx) * S, ROOT_Y + (root[1] - gy1) * S
        entry = {"id": fid, "file": fn, "x": px - pad, "y": py - pad, "w": full.shape[1], "h": full.shape[0], "pivot": pv,
                 "kind": kind, "group": "F-N1", "parent": None if kind == "stem" else f'FN1-stem{k}', "pass": "back",
                 "depthRow": depth_row(rx, ry),
                 "motion": {"amp_px": 3.0, "period_s": 7.0, "hidden_px_under_cap": 6} if kind == "stem" else {"lag_ms": 170, "glow_breathe_L": 4}}
        man["layers"].append(entry)
        report["parts"].append({"id": fid, "px": int((pa > 0.5).sum()), "pivot": pv})
        sheet_rgb = sheet_rgb * (1 - (alpha * msk)[..., None]) + src_rgb * (alpha * msk)[..., None]
        sheet_a = np.maximum(sheet_a, alpha * msk)
json.dump(man, open(f'{OUT}/manifest.json', 'w'), indent=1)
# whole keyed group at plate scale for evidence
pa = down(alpha); prgb = down(rgb * alpha[..., None])
whole = np.concatenate([np.where(pa[..., None] > 1e-4, prgb / np.maximum(pa[..., None], 1e-4), 0), pa[..., None]], -1)
Image.fromarray((np.clip(whole, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(f'{EVI}/fn1_keyed_plate_scale.png')
report["group_plate_box"] = [round(ROOT_CX + (gx0 - gcx) * S), round(ROOT_Y + (ys.min() - gy1) * S), round(ROOT_CX + (gx1 - gcx) * S), ROOT_Y]
json.dump(report, open(f'{EVI}/fn1_report.json', 'w'), indent=1, default=float)
print(json.dumps(report, default=float)[:1500])

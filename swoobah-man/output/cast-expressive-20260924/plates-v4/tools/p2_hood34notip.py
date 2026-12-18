"""plates-v4 P2 (spec v4 §1.4 D-6 / §5): side/hood-34-notip = plates-v3 side/hood-34 with its painted tip removed, so S_hood-tip (v4)
stays shown through the look-ahead (LA-S-cam) without a pop. $0, procedural.
hood-34 came from a nano-banana edit: its top edge near the tip sits ~2 plate px lower and its rear edge ~2-3 px further forward than
hood-notip. Cutting its own tip would leave the v4 tip (whose base overlap carries the ORIGINAL hood px) hanging on a different rim.
So, around the tip only, hood-34 is morphed onto hood-notip:
  w = 1 within R1 plate px of the v4 tip's rest footprint, smoothstep to 0 at R2;
  alpha = hood-34's own where w = 0, hood-notip's own where w = 1, and in between the AA edge of the blended signed distance field
  (so the outline slides from one rim to the other, never a double edge); RGB = (1 - w) * hood-34 + w * hood-notip (both bled).
Canvas and placement unchanged (297 x 263 at plate (25, 8), attachment offsets as hood-34). One component at alpha >= 16.
usage: python p2_hood34notip.py"""
from p4lib import *
from scipy import ndimage as ndi

H, W = 349, 512
R1, R2 = 8.0, 30.0
O34 = (25, 8)


def canv(im, x, y):
    c = np.zeros((H, W, 4), np.float32); h, w = im.shape[:2]; c[y:y + h, x:x + w] = im; return c


def sdf(a):
    m = a >= 128
    return (ndi.distance_transform_edt(m) - ndi.distance_transform_edt(~m)).astype(np.float32)


def ss(x):
    x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)


def build():
    h34 = load(os.path.join(V3, 'thief', 'side', 'hood-34.png')); hh, ww = h34.shape[:2]
    A = canv(bleed(h34), *O34); A[..., 3] = canv(h34, *O34)[..., 3]
    nt = load(os.path.join(V4, 'thief', 'side', 'hood-notip.png'))
    B = canv(bleed(nt), 32, 3); B[..., 3] = canv(nt, 32, 3)[..., 3]
    tm = json.load(open(os.path.join(HERE, '_p1_meta.json'))); ox, oy = tm['canvas_origin_hood_frame']
    tip = canv(load(os.path.join(V4, 'thief', 'side', 'hood-tip.png')), ox, oy)
    foot = tip[..., 3] > 0
    d = ndi.distance_transform_edt(~foot)
    w = 1.0 - ss((d - R1) / (R2 - R1))
    sd = (1 - w) * sdf(A[..., 3]) + w * sdf(B[..., 3])
    a_sdf = np.clip(0.5 + sd, 0, 1) * 255.0
    alpha = np.where(w <= 1e-4, A[..., 3], np.where(w >= 1 - 1e-4, B[..., 3], a_sdf))
    rgb = (1 - w[..., None]) * A[..., :3] + w[..., None] * B[..., :3]
    out = np.concatenate([rgb, alpha[..., None]], -1)
    outside = out[..., 3] > 0
    outside[O34[1]:O34[1] + hh, O34[0]:O34[0] + ww] = False
    crop = out[O34[1]:O34[1] + hh, O34[0]:O34[0] + ww].copy()
    crop, nrm, pxrm = one_component(crop)
    crop = bleed(crop)
    meta = {'source': 'plates-v3/thief/side/hood-34.png (canvas 297 x 263 at plate (25, 8)); tip zone morphed onto plates-v4 side/hood-notip',
            'R1_R2_plate_px': [R1, R2], 'px_lost_outside_canvas': int(outside.sum()), 'minor_components_removed': nrm,
            'zone_px_w_gt_0': int((w > 1e-4).sum()), 'attachment': 'S_hood hood-34-notip: same x, y, scale, size as hood-34 (plates-v3 attachments.json)'}
    return crop, meta


if __name__ == '__main__':
    crop, meta = build()
    save(crop, os.path.join(V4, 'thief', 'side', 'hood-34-notip.png'))
    json.dump(meta, open(os.path.join(HERE, '_p2_meta.json'), 'w'), indent=1); print(meta)

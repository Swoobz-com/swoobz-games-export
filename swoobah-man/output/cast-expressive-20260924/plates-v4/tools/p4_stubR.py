"""plates-v4 P4 (spec v4 §1.2 / §5): side/stub-R = the FAR arm, derived at $0 from side/stub-L (the near stub, R2 rig image =
plates-v2 C right/stub-R.png, canvas 114 x 167, pivot at plate px (53.9, 16.0) = the top of the teardrop).
 1. body only: the near stub carries its own AO ring + cast shadow as soft alpha (43 alpha>=16 specks). The far stub is drawn BEHIND the
    body and peeks 1-2 px in FRONT of the silhouette, where that soft dark halo would print as a smudge on the board. Keep the teardrop:
    alpha >= 128, holes filled, largest component, contour smoothed (Gaussian sigma 1.0 on the mask, re-thresholded to a 1.2 px AA ramp).
 2. content x 0.92 about the pivot (same canvas, pivot unchanged), premultiplied bilinear.
 3. far-panel form shadow: RGB x F so the mean luma (Rec.709 on sRGB values, alpha >= 128 px) sits 17.5 % below the near stub's teardrop
    (spec: 15-20 %). Hue kept. Straight alpha, RGB bled under alpha 0.
usage: python p4_stubR.py"""
import cv2
from p4lib import *
from scipy import ndimage as ndi

PIVOT = (149.9 - 96, 300.0 - 284)      # plates-v2 parts.json right stub-R pivot_plate_px - bbox origin
SCALE = 0.92
TARGET = 0.825
BONE_WORLD = (-4.0, 21.0)


def luma(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def build():
    src = load(os.path.join(R2IMG, 'side', 'stub-L.png')); H, W = src.shape[:2]
    m = ndi.binary_fill_holes(src[..., 3] >= 128)
    lab_, n = ndi.label(m); m = lab_ == (1 + int(np.argmax(ndi.sum(m, lab_, range(1, n + 1)))))
    sdf = ndi.distance_transform_edt(m) - ndi.distance_transform_edt(~m)
    sdf = ndi.gaussian_filter(sdf.astype(np.float32), 1.0)
    alpha = np.clip(0.5 + sdf / 1.2, 0, 1) * 255.0
    body = bleed(np.concatenate([src[..., :3], np.where(m, 255.0, 0)[..., None]], -1))       # RGB of the teardrop, bled outward
    body[..., 3] = alpha
    pm = np.concatenate([body[..., :3] * alpha[..., None] / 255.0, alpha[..., None]], -1)
    Mx = np.float32([[SCALE, 0, PIVOT[0] * (1 - SCALE)], [0, SCALE, PIVOT[1] * (1 - SCALE)]])
    out = cv2.warpAffine(pm, Mx, (W, H), flags=cv2.INTER_LINEAR, borderValue=0)
    a = out[..., 3]; rgb = np.where(a[..., None] > 1e-3, out[..., :3] / np.maximum(a[..., None], 1e-3) * 255.0, 0)
    res = np.concatenate([rgb, a[..., None]], -1); res[..., 3] = np.where(res[..., 3] < 2, 0, res[..., 3])
    near = src[..., 3] >= 128
    ref = float(luma(src[..., :3])[near & m].mean())
    cur = float(luma(res[..., :3])[res[..., 3] >= 128].mean())
    F = TARGET * ref / cur
    res[..., :3] = np.clip(res[..., :3] * F, 0, 255)
    res, nrm, _ = one_component(res)
    res = bleed(res)
    got = float(luma(res[..., :3])[res[..., 3] >= 128].mean())
    ys, xs = np.nonzero(res[..., 3] >= 128); ys0, xs0 = np.nonzero(src[..., 3] >= 128)
    meta = {'source': 'proof-r2/rigs/thief/images/side/stub-L.png (= plates-v2 C right/stub-R.png)', 'canvas': [W, H],
            'pivot_plate_px': [round(PIVOT[0], 2), round(PIVOT[1], 2)], 'scale': SCALE, 'rgb_factor': round(F, 4),
            'luma_near_teardrop': round(ref, 2), 'luma_far': round(got, 2), 'luma_ratio_far_over_near': round(got / ref, 4),
            'content_a128_px': [int(np.ptp(xs) + 1), int(np.ptp(ys) + 1)], 'near_content_a128_px': [int(np.ptp(xs0) + 1), int(np.ptp(ys0) + 1)],
            'minor_components_removed': nrm, 'slot': {'name': 'S_stub-R', 'bone': 'S_stub-R', 'attachment': 'stub-R', 'draw': 'FIRST in the side skin (below S_body)'},
            'region': {'path': 'side/stub-R', 'x': round((W / 2 - PIVOT[0]) / K, 4), 'y': round(-(H / 2 - PIVOT[1]) / K, 4), 'scaleX': round(1 / K, 6),
                       'scaleY': round(1 / K, 6), 'width': W, 'height': H, 'note': 'plate pivot (top of the teardrop) ON the S_stub-R bone, as the near stub on S_stub-L'}}
    return res, meta


if __name__ == '__main__':
    res, meta = build()
    save(res, os.path.join(V4, 'thief', 'side', 'stub-R.png'))
    json.dump(meta, open(os.path.join(HERE, '_p4_meta.json'), 'w'), indent=1); print(json.dumps(meta))

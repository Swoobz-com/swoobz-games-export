# -*- coding: utf-8 -*-
"""plateotty v5: paint the plate's OWN light rim onto the hidden ROOT edge of front/stub-L (the plates-v4c method, paint_rim.py, with a
wider safety set). RGB only; the alpha channel is copied verbatim, so size, silhouette, pivot and offsets cannot move.
Domain  = texels with alpha > 0 that are (a) within the rim depth of the alpha outline, (b) near the located root-cut texels (gateotty's run
          definition on every raised pose, locate5.py), and (c) SAFE: the potential footprint map of EVERY protected front pose (all front poses
          outside the four raised-arm records, 12x gateotty canvas AND the SS 4 sheet canvas; Tr of the layers above, 2 x 2 bilinear footprint)
          is 0 after a 3 x 3 max filter (one texel of margin for the canvas filter).
Weight  = g * s(depth) * w(dist to the root-cut texels);  s = 1.0 / 0.55 / 0.2 for depth 1 / 2 / 3 (EDT inside alpha >= 100),
          w = clip((R - dist) / 3, 0, 1) so the rim tapers out past both ends of the cut.
Colour  = orig + weight * (RIM - orig), RIM = the plate's own light rim: median RGB of its outline texels (depth <= 1, alpha >= 128) with luma >= 165.
paint(src_png, safe, run_texels, g, out_png) -> log dict"""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def paint(src_png, safe, run_texels, g, out_png, R=5.0):
    im = np.asarray(Image.open(src_png).convert('RGBA')).astype(np.float64); a = im[..., 3]
    assert safe.shape == a.shape
    Lm = 0.299 * im[..., 0] + 0.587 * im[..., 1] + 0.114 * im[..., 2]
    depth = ndi.distance_transform_edt(a >= 100)
    run = np.zeros(a.shape, bool)
    for x, y in run_texels:
        run[y, x] = True
    dist = ndi.distance_transform_edt(~run)
    rimsel = (ndi.distance_transform_edt(a >= 128) <= 1) & (a >= 128) & (Lm >= 165)
    RIM = np.median(im[rimsel][:, :3], 0)
    s = np.select([depth <= 1, depth <= 2, depth <= 3], [1.0, 0.55, 0.2], 0.0)
    w = np.clip((R - dist) / 3, 0, 1)
    wt = np.clip(g * s * w, 0, 1) * ((a > 0) & safe)
    out = im.copy()
    out[..., :3] = im[..., :3] + wt[..., None] * (RIM[None, None, :] - im[..., :3])
    out = np.clip(np.round(out), 0, 255).astype(np.uint8); out[..., 3] = im[..., 3].astype(np.uint8)
    Image.fromarray(out, 'RGBA').save(out_png)
    chg = np.any(out[..., :3] != im[..., :3].astype(np.uint8), -1)
    ys, xs = np.nonzero(chg)
    return {'g': g, 'R': R, 'RIM_rgb': [round(float(v), 1) for v in RIM], 'rim_source_texels': int(rimsel.sum()),
            'weighted_texels': int((wt > 0).sum()), 'rgb_changed_texels': int(chg.sum()), 'changed_but_unsafe': int((chg & ~safe).sum()),
            'run_texels': int(run.sum()), 'run_texels_painted': int((run & (wt > 0)).sum()),
            'run_texels_unsafe': int((run & ~safe).sum()),
            'changed_bbox_xyxy': [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())] if chg.any() else None,
            'alpha_identical': True}

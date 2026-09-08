"""rope-silhouette.py -- THE SILHOUETTE TEST, run BEFORE any material is chosen.

    python tools/rope-silhouette.py output/rope-s38/raw-s38-r1.png s38-r1
    python tools/rope-silhouette.py output/rope-s38/raw-s37.png     s37

taste-guardian's law after S37: "a re-render is not a fix -- silhouette-test props at target size
before shading." A shaded coil reads as a teapot; the shading was never the problem and no amount
of re-lighting it was going to be the fix. So this takes a 512 render, throws the COLOUR away, and
asks the only question that matters: does the black shape read as a rope at the size the engine
actually draws it?

THE SCALE IS NOT A GUESS. The engine draws this object so that its own ink is
ROPE_ART_COIL_CELLS = 1.35 squares wide (js/xlplay.js), so px-per-cell in the 512 render is
(the ink's measured width) / 1.35, and the delivered picture is that render resampled to
27.5 px/cell (desktop 1600x900) and to 17 px/cell (412x915 portrait, the primary surface).
Both are written out at 1x and at 4x nearest-neighbour, because 1x is the honest test and 4x is
where a defect can be named.

Alpha is thresholded at 0.5 -- ANY translucent trace is dropped, so what comes out is only the
part of the object that is actually opaque on the board.
"""
import os, sys
import numpy as np
from PIL import Image

COIL_CELLS = 1.35          # js/xlplay.js ROPE_ART_COIL_CELLS
SIZES = (('30px', 27.5), ('17px', 17.0))
OUT = 'output/rope-s38'


def main(src, tag):
    os.makedirs(OUT, exist_ok=True)
    a = np.asarray(Image.open(src).convert('RGBA'))
    al = a[..., 3].astype(np.float32) / 255.0
    solid = al >= 0.5
    ys, xs = np.where(solid)
    if not len(xs):
        print('no opaque ink in', src); return
    # px per cell: the ink's own width IS 1.35 cells by the engine's contract
    px_per_cell = (xs.max() - xs.min() + 1) / COIL_CELLS
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    sub = solid[y0:y1, x0:x1]
    print('%-10s ink %dx%d px in the 512 render · %.2f px/cell · object is %.2f x %.2f cells'
          % (tag, x1 - x0, y1 - y0, px_per_cell, (x1 - x0) / px_per_cell, (y1 - y0) / px_per_cell))
    for name, ppc in SIZES:
        w = max(1, int(round((x1 - x0) * ppc / px_per_cell)))
        h = max(1, int(round((y1 - y0) * ppc / px_per_cell)))
        # premultiplied-equivalent area resample of the MASK, then re-threshold at 0.5: this is
        # what the browser's own high-quality downscale does to the alpha channel.
        m = Image.fromarray((sub * 255).astype(np.uint8), 'L').resize((w, h), Image.LANCZOS)
        m = (np.asarray(m).astype(np.float32) / 255.0 >= 0.5)
        # black shape on white, so the silhouette is judged and not the background
        img = np.where(m[..., None], np.uint8(0), np.uint8(255)).repeat(3, axis=2)
        p = '%s/silhouette-%s-%s.png' % (OUT, tag, name)
        Image.fromarray(img, 'RGB').save(p)
        big = Image.fromarray(img, 'RGB').resize((w * 4, h * 4), Image.NEAREST)
        big.save(p.replace('.png', '-4x.png'))
        # how many countable lumps: count sign changes of the top edge along the widest band
        cols = m.any(0)
        top = np.array([np.argmax(m[:, i]) if cols[i] else -1 for i in range(w)], float)
        v = top[cols]
        d = np.diff(v)
        lumps = int(((d[:-1] < 0) & (d[1:] >= 0)).sum()) if len(d) > 2 else 0
        print('    %-5s %3d x %3d px · top-edge minima (countable lumps across the width): %d'
              % (name, w, h, lumps))
    return


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else 'x')

"""lift.py -- re-measure *_ART_LIFT_CELLS after a shared bbox moves, the way S35 documented it.

    python output/s35/lift.py <old_tile.png> <new_tile.png> <BOX_old> <BOX_new> <R_old> <R_new> <lift_old>

The engine draws a tile so that BOX px span 2*R squares, with the BOX CENTRE sitting `lift` squares
above the character's cell. So a tile row ty lands at

    y_squares = -lift + (ty - BOX/2) * 2R / BOX

and holding a physical feature (the alpha top row, the bottom row, the vertical centroid of D frame 0)
at the same place on screen gives

    lift_new = lift_old + (ty_n - BOX_n/2)*2R_n/BOX_n - (ty_o - BOX_o/2)*2R_o/BOX_o
"""
import sys
import numpy as np
from PIL import Image


def rows(p, box):
    a = np.asarray(Image.open(p).convert('RGBA'))[:box, :box, 3]
    ys, xs = np.where(a > 8)
    return float(ys.min()), float(ys.max() + 1), float((ys * a[a > 8]).sum() / a[a > 8].sum())


def main(op, np_, bo, bn, ro, rn, lo):
    to = rows(op, bo); tn = rows(np_, bn)
    outs = []
    for nm, yo, yn in zip(('top', 'bottom', 'centroid'), to, tn):
        d = (yn - bn / 2) * 2 * rn / bn - (yo - bo / 2) * 2 * ro / bo
        outs.append(d)
        print('  %-9s old row %7.2f -> new %7.2f    lift correction %+.4f cells' % (nm, yo, yn, d))
    m = float(np.mean(outs))
    print('  mean correction %+.4f  ->  lift %.4f -> %.4f' % (m, lo, lo + m))
    return lo + m


if __name__ == '__main__':
    a = sys.argv[1:]
    main(a[0], a[1], int(a[2]), int(a[3]), float(a[4]), float(a[5]), float(a[6]))

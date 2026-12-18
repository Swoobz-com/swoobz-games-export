"""probe.py -- measure a SINGLE posted render frame exactly the way tools/art-qc.py measures a
shipped sheet, so the material/light iteration does not need a full sheet build every round.

    python output/s35/probe.py <falTag> <x0,y0,x1,y1> <box> <label> [--hem #rrggbb] [--frame 0]

Reads output/fal/<falTag>/f<frame>-k.png (blender-post's output), crops it to the family's SHARED
bbox, scales it into a <box> tile with build-sheets.py's own premultiplied LANCZOS, and prints the
docs/ART-QC-S35.md A8 axes plus the WCAG contrast against the GRADED lane #612c41.
"""
import os, sys, glob, importlib.util
import numpy as np
from PIL import Image

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(SM, 'tools'))


def _load(name, fn):
    spec = importlib.util.spec_from_file_location(name, os.path.join(SM, 'tools', fn))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


BS = _load('bs', 'build-sheets.py')
AQ = _load('aq', 'art-qc.py')
LANE = '#612c41'          # the GRADED lane cobble (docs/ART-QC-S35.md B8)


def tile(path, bbox, box):
    a = np.asarray(Image.open(path).convert('RGBA')).copy()
    X0, Y0, X1, Y1 = bbox
    crop = a[Y0:Y1, X0:X1]
    fit = (box * 221 + 128) // 256
    side = max(X1 - X0, Y1 - Y0); s = fit / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    t = BS.premul_resize(crop, (tw, th))
    im = np.zeros((box, box, 4), np.uint8)
    ox, oy = (box - tw) // 2, (box - th) // 2
    im[oy:oy + th, ox:ox + tw] = t
    return im


def report(tag, bbox, box, label, hem=None, frame=0):
    p = os.path.join(SM, 'output', 'fal', tag, 'f%03d-k.png' % frame)
    if not os.path.exists(p):
        print('MISSING', p); return
    im = tile(p, bbox, box)
    rgb = im[..., :3].astype(np.float32) / 255
    m = im[..., 3] > 200
    px = AQ.measure(rgb, m, label)
    lane = np.array(AQ.hexrgb01(LANE))
    wc = AQ.contrast(px['mean_rgb'], lane)
    out = dict(label=label, n=px['n'], hex=px['hex'], L=px['L'], S=px['S'], H=px['H'],
               dark=px['dark'], rim=px['rim'], edge=px['edge'], b=px['b*'], L90=px['L90'],
               hiBody=px.get('hiBody', float('nan')), blobB=px.get('blobBody', -1),
               p99=px.get('L90body', float('nan')), wcag=wc, lightTB=px['lightTB'])
    # rim RING colour vs the lane (A7 asks the warden's rim to clear 3.0:1 on its own)
    out['rimWcag'] = AQ.contrast(px['rim_rgb'], lane) if px['rim_rgb'] is not None else float('nan')
    out['rimHex'] = AQ.hexof(px['rim_rgb']) if px['rim_rgb'] is not None else '-'
    if os.environ.get('S35_REF'):
        from skimage import color as skcolor
        r1 = skcolor.rgb2lab(px['mean_rgb'].reshape(1, 1, 3))
        r2 = skcolor.rgb2lab(np.array(AQ.hexrgb01(os.environ['S35_REF'])).reshape(1, 1, 3))
        out['dE'] = float(skcolor.deltaE_ciede2000(r1, r2)[0, 0])
        print('        dE00 vs %s = %.2f' % (os.environ['S35_REF'], out['dE']))
    if hem:
        from skimage import color as skcolor
        lab = skcolor.rgb2lab(rgb)
        ref = skcolor.rgb2lab(np.array(AQ.hexrgb01(hem)).reshape(1, 1, 3))
        de = skcolor.deltaE_ciede2000(lab, np.broadcast_to(ref, lab.shape))
        out['hemPx'] = int(((de < 12) & m).sum())
    # count how many DISTINCT specular blobs >= 150 px on the BODY mask (A8: exactly one).
    # The body mask is art-qc.measure()'s own: alpha, minus the eye sclera and the pupil.
    from scipy import ndimage
    from skimage import color as skcolor
    H_, S_, L_ = AQ.hsl(rgb)
    labf = skcolor.rgb2lab(rgb)

    def near(hexc, tol):
        ref = skcolor.rgb2lab(np.array(AQ.hexrgb01(hexc)).reshape(1, 1, 3))
        return skcolor.deltaE_ciede2000(labf, np.broadcast_to(ref, labf.shape)) < tol
    body = m & ~near('#f0ece0', 16) & ~near('#202020', 16)
    hib = (L_ > 0.85) & body
    lb, nb = ndimage.label(hib)
    sizes = np.bincount(lb.ravel())[1:] if nb else np.array([])
    out['blobs150'] = int((sizes >= 150).sum())
    print('%-16s n%-6d %s  L %.3f L90 %.3f  S %.3f  H %5.1f  b* %+5.1f  dark %.3f  hiBody %.4f  blobB %5d '
          'blobs>=150 %d  p99 %.3f  rim %+.3f (%s %.2f:1)  edge %.1f  WCAG %.2f:1  lightTB %+.3f%s'
          % (label, out['n'], out['hex'], out['L'], out['L90'], out['S'], out['H'], out['b'], out['dark'],
             out['hiBody'], out['blobB'], out['blobs150'], out['p99'], out['rim'], out['rimHex'],
             out['rimWcag'], out['edge'], out['wcag'], out['lightTB'],
             ('  hemPx %d' % out['hemPx']) if hem else ''))
    return out


if __name__ == '__main__':
    a = sys.argv
    def o(n, d):
        return a[a.index(n) + 1] if n in a else d
    report(a[1], tuple(int(v) for v in a[2].split(',')), int(a[3]), a[4],
           o('--hem', None), int(o('--frame', 0)))

"""measure.py -- the S37 tuning instrument: measure a PROBE render (one posted frame per body)
exactly the way the shipped tile will be measured, without building the 2 466-frame set first.

    python output/s37/measure.py [tagsuffix]

It reproduces tools/build-sheets.py's tile arithmetic on the single posted frame (crop to the
family's shared bbox, premultiplied LANCZOS so max(w,h) = FIT inside BOX), then runs the same
measurements tools/art-qc.py runs, plus the two S37 axes:

  b*top3 / b*bot3   CIE Lab b* of the top and bottom THIRD of the body -- "is this body lit from the
                    magma?" is a temperature question, and the mean b* hides it
  Ltop3 / Lbot3     the same split in lightness; lightTB3 = top - bottom, NEGATIVE = lit from below
  sclera%           fraction of the body's drawn area that is eye white at L >= 0.90 (item 4)
  visor%            for the thief: fraction that is his cyan glasses (item 5)
"""
import os, sys, glob
import numpy as np
from PIL import Image
from skimage import color as skcolor

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
sys.path.insert(0, os.path.join(SM, 'tools'))
import importlib.util
_spec = importlib.util.spec_from_file_location('artqc', os.path.join(SM, 'tools', 'art-qc.py'))
AQ = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(AQ)

S = sys.argv[1] if len(sys.argv) > 1 else 'p'
LANE = np.array(AQ.hexrgb01('#602b41'))

FAM = {
    'thief':  dict(tag='s37%s_thief' % S,  box=128, fit=111, bbox=(91, 0, 415, 432)),
    'warden': dict(tag='s37%s_warden' % S, box=128, fit=111, bbox=None),
    'cyan':   dict(tag='s37%s_cyan' % S,   box=256, fit=221, bbox=(18, 36, 494, 497)),
    'violet': dict(tag='s37%s_violet' % S, box=256, fit=221, bbox=(18, 36, 494, 497)),
    'pink':   dict(tag='s37%s_pink' % S,   box=256, fit=221, bbox=(18, 36, 494, 497)),
    'white':  dict(tag='s37%s_white' % S,  box=256, fit=221, bbox=(18, 36, 494, 497)),
}


def premul_resize(rgba, size):
    f = rgba.astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); al2 = p[..., 3:4] / 255
    un = np.where(al2 > 0, p[..., :3] / np.maximum(al2, 1e-6), 0)
    return np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8)


def tile_of(F):
    ps = sorted(glob.glob('output/fal/%sD/f[0-9][0-9][0-9]-k.png' % F['tag']))
    if not ps: return None, None, None
    a = np.asarray(Image.open(ps[0]).convert('RGBA'))
    ys, xs = np.where(a[..., 3] > 8)
    own = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
    X0, Y0, X1, Y1 = F['bbox'] or own
    side = max(X1 - X0, Y1 - Y0); s = F['fit'] / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    t = premul_resize(a[Y0:Y1, X0:X1], (tw, th))
    im = np.zeros((F['box'], F['box'], 4), np.uint8)
    ox, oy = (F['box'] - tw) // 2, (F['box'] - th) // 2
    im[oy:oy + th, ox:ox + tw] = t
    f = im.astype(np.float32) / 255
    return f[..., :3], f[..., 3] > 200 / 255, own


def thirds(rgb, m):
    ys, _ = np.where(m)
    y0, y1 = ys.min(), ys.max() + 1
    h = y1 - y0
    out = {}
    for name, sl in (('top3', slice(y0, y0 + h // 3)), ('bot3', slice(y1 - h // 3, y1))):
        mm = np.zeros_like(m); mm[sl] = m[sl]
        if mm.sum() < 20: continue
        lab = skcolor.rgb2lab(rgb[mm].reshape(-1, 1, 3))
        out['b*' + name] = float(lab[..., 2].mean())
        out['L' + name] = float(lab[..., 0].mean() / 100)
    return out


def near(rgb, hexc, tol):
    lab = skcolor.rgb2lab(rgb)
    ref = skcolor.rgb2lab(np.array(AQ.hexrgb01(hexc)).reshape(1, 1, 3))
    return skcolor.deltaE_ciede2000(lab, np.broadcast_to(ref, lab.shape)) < tol


HDR = '%-8s %8s %6s %6s %6s %6s %7s %7s %6s %7s %7s %6s %6s %6s %7s %7s %6s' % (
    'body', 'hex', 'L', 'S', 'H', 'dark', 'hiBody', 'blobB', 'rim', 'b*', 'b*top3', 'b*bot3',
    'Ltop3', 'Lbot3', 'lightTB', 'sclera%', 'WCAG')

if __name__ == '__main__':
    print(HDR); print('-' * len(HDR))
    smalls = {}
    for name, F in FAM.items():
        rgb, m, own = tile_of(F)
        if rgb is None: print('%-8s MISSING' % name); continue
        px = AQ.measure(rgb, m, name)
        t = thirds(rgb, m)
        sc = (near(rgb, "#eef2ff", 15) & m & (AQ.hsl(rgb)[2] > 0.88)).sum() / max(m.sum(), 1)
        vs = (near(rgb, '#40e0e0', 26) & m).sum() / max(m.sum(), 1)
        print('%-8s %8s %6.3f %6.3f %6.1f %6.3f %7.3f %7d %6.3f %7.1f %7.1f %6.1f %6.3f %6.3f %7.3f %7.3f %6.2f' % (
            name, px['hex'], px['L'], px['S'], px['H'], px['dark'], px.get('hiBody', float('nan')),
            px.get('blobBody', -1), px['rim'], px['b*'], t.get('b*top3', float('nan')), t.get('b*bot3', float('nan')),
            t.get('Ltop3', float('nan')), t.get('Lbot3', float('nan')), px['lightTB'],
            sc if name != 'thief' else vs, AQ.contrast(px['mean_rgb'], LANE)))
        if name == 'thief':
            ref = skcolor.rgb2lab(np.array(AQ.hexrgb01('#b9814f')).reshape(1, 1, 3))
            cur = skcolor.rgb2lab(px['mean_rgb'].reshape(1, 1, 3))
            print('         thief dE00 vs the S35 reference #b9814f: %.2f' % float(skcolor.deltaE_ciede2000(ref, cur)[0, 0]))
        if name == 'warden':
            print('         warden own bbox %s  (w %d h %d)  rim_rgb %s' % (
                list(own), own[2] - own[0], own[3] - own[1],
                AQ.hexof(px['rim_rgb']) if px['rim_rgb'] is not None else '-'))
            print('         rim contrast vs lane %.2f:1' % AQ.contrast(px['rim_rgb'], LANE))
        if name in ('cyan', 'violet', 'pink', 'white'):
            im = Image.fromarray((np.dstack([rgb, m.astype(np.float32)]) * 255).astype(np.uint8), 'RGBA')
            h = premul_resize(np.asarray(im), (128, 128))
            q = np.asarray(Image.fromarray(h, 'RGBA').resize((40, 40), Image.LANCZOS)).astype(np.float32) / 255
            r2, m2 = q[..., :3], q[..., 3] > 0.78
            L2 = (r2.max(-1) + r2.min(-1)) / 2
            b2 = m2 & (L2 > 0.10) & (L2 < 0.92)
            smalls[name] = r2[b2].mean(0) if b2.sum() else np.zeros(3)
    if len(smalls) == 4:
        print('\n40 px separability (band: every pair >= 20)')
        cols = ('cyan', 'violet', 'pink', 'white'); worst = 1e9
        for i, a in enumerate(cols):
            for b in cols[i + 1:]:
                la = skcolor.rgb2lab(smalls[a].reshape(1, 1, 3)); lb = skcolor.rgb2lab(smalls[b].reshape(1, 1, 3))
                de = float(skcolor.deltaE_ciede2000(la, lb)[0, 0]); worst = min(worst, de)
                print('  %-7s vs %-7s dE00 %6.2f  dL* %6.2f  %s' % (a, b, de, float(la[0, 0, 0] - lb[0, 0, 0]),
                                                                    'ok' if de >= 20 else 'FAIL'))
        print('  worst %.2f' % worst)
        for c in cols:
            print('  %-7s small %s  WCAG %.2f:1' % (c, AQ.hexof(smalls[c]), AQ.contrast(smalls[c], LANE)))

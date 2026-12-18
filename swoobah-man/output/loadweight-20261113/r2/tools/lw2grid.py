# lw2grid.py - load weight r2 (2026-11-14). MEASURE ONLY, writes nothing into the game tree.
# For every PNG the page requests (r1 cap/png-list.json), encode it at a grid of settings and record, per setting:
# the WebP bytes, the ALPH / VP8 chunk sizes, and the visual delta against the PNG in premultiplied 8-bit RGB over
# visible pixels at three scales: 1/1 (file pixels), 1/2 (2x2 box: about the phone's draw scale) and 1/4 (4x4 box:
# about the desktop draw scale). The allocation (lw2alloc.py) picks from this table.
# Settings: lossy qNN (alpha lossless, exact, method 6, the r1 recipe); LL = lossless; NLs = this script's near-lossless:
# visible RGB rounded to multiples of s (max error s/2), alpha and fully transparent pixels untouched, then lossless.
# L-mode images are grey data masks: lossless in every setting, as in r1.
# usage: python lw2grid.py <game root> <png-list.json> <out json>
import io, json, os, struct, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image

LOSSY = [20, 30, 40, 50, 60, 70, 80, 85, 90, 95, 100]
NL = [4, 8]
NO_LL = ('characterpacman/board-plate-XL.png', 'assets/rope/')   # lossless is out of reach for these; skip the slow encode


def chunks(b):
    out = {}; i = 12
    while i + 8 <= len(b):
        k = b[i:i + 4].decode('latin1'); n = struct.unpack('<I', b[i + 4:i + 8])[0]; out[k] = n; i += 8 + n + (n & 1)
    return out


def premul(a):
    a = a.astype(np.float64); o = a.copy(); o[..., :3] = a[..., :3] * a[..., 3:4] / 255.0; return o


def box(p, k):
    H, W = p.shape[0] // k * k, p.shape[1] // k * k
    return p[:H, :W].reshape(H // k, k, W // k, k, 4).mean(axis=(1, 3))


def dstats(ref, got, k):
    r = box(ref, k) if k > 1 else ref
    g = box(got, k) if k > 1 else got
    vis = r[..., 3] > 0
    d = np.abs(g - r)[..., :3].max(axis=2)[vis]
    da = np.abs(g - r)[..., 3]
    if d.size == 0:
        return {'max': 0, 'p99': 0, 'mean': 0, 'amax': 0}
    return {'max': round(float(d.max()), 2), 'p99': round(float(np.percentile(d, 99)), 2),
            'mean': round(float(d.mean()), 3), 'amax': round(float(da.max()), 2)}


def nl_quant(A, s):
    B = A.copy()
    vis = A[..., 3] > 0
    q = np.clip(np.round(A[..., :3].astype(np.float64) / s) * s, 0, 255).astype(np.uint8)
    B[..., :3][vis] = q[vis]
    return B


def work(item):
    root, rel = item
    im0 = Image.open(os.path.join(root, rel)); im0.load()
    mode0 = im0.mode
    rgba = im0.convert('RGBA'); A = np.asarray(rgba)
    has_alpha = bool((A[..., 3] < 255).any())
    ref = premul(A)
    res = {'path': rel, 'w': im0.size[0], 'h': im0.size[1], 'mode': mode0, 'alpha': has_alpha,
           'png': os.path.getsize(os.path.join(root, rel)), 'set': {}}
    settings = []
    if mode0 == 'L':
        settings = [('LL', None)]
    else:
        settings = [('q%d' % q, q) for q in LOSSY]
        if not rel.startswith(NO_LL):
            settings.append(('LL', None))
            if has_alpha:
                settings += [('NL%d' % s, s) for s in NL]
    for name, v in settings:
        if mode0 == 'L':
            enc, kw = im0.convert('RGB'), dict(lossless=True, quality=100, method=6)
        elif name == 'LL':
            enc, kw = (rgba if has_alpha else rgba.convert('RGB')), dict(lossless=True, quality=100, method=6, exact=True)
        elif name.startswith('NL'):
            enc, kw = Image.fromarray(nl_quant(A, v), 'RGBA'), dict(lossless=True, quality=100, method=6, exact=True)
        elif has_alpha:
            enc, kw = rgba, dict(quality=v, method=6, alpha_quality=100, exact=True)
        else:
            enc, kw = rgba.convert('RGB'), dict(quality=v, method=6)
        buf = io.BytesIO(); enc.save(buf, 'WEBP', **kw); data = buf.getvalue()
        back = premul(np.asarray(Image.open(io.BytesIO(data)).convert('RGBA')))
        res['set'][name] = {'bytes': len(data), 'chunks': chunks(data),
                            'd1': dstats(ref, back, 1), 'd2': dstats(ref, back, 2), 'd4': dstats(ref, back, 4)}
    return res


if __name__ == '__main__':
    root, lst, outp = sys.argv[1], sys.argv[2], sys.argv[3]
    items = [(root, e['path'].lstrip('/')) for e in json.load(open(lst))]
    items.sort(key=lambda i: -os.path.getsize(os.path.join(root, i[1])))   # big first: better packing
    with Pool(10) as p:
        rows = p.map(work, items, chunksize=1)
    rows.sort(key=lambda r: r['path'])
    json.dump(rows, open(outp, 'w'), indent=0)
    print('files', len(rows))

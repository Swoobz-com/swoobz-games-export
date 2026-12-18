# lwencode.py - r1 load-weight encoder (2026-11-13). Additive only: writes <dir>/_img/<tier>/<name>.webp next to
# every PNG the board requests (list from a real network capture, cap/png-list.json) and the sd dims table
# assets/_img/sd-dims.json. Refuses to overwrite any file that already exists. Also measures, per file and tier,
# the visual delta of the WebP against the PNG.
#
# Encoder: Pillow 12.2.0 with libwebp 1.6.0 (no installs). Settings:
#   RGBA with real alpha : lossy, quality=Q, method=6, alpha_quality=100 (lossless alpha plane), exact=True
#   opaque (RGB / RGBA all 255) : lossy, quality=Q, method=6, encoded as RGB
#   L (grey masks, data not pictures) : lossless, method=6, full resolution in EVERY tier (sd included)
#   sd tiers : resized to round(W/2) x round(H/2) with LANCZOS in premultiplied space (RGBa), then as above
# usage: python lwencode.py <game root> <png-list.json> <out metrics json> [--dry]
import io, json, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image

TIERS = [('webp90', 90, False), ('webp80', 80, False), ('webp70', 70, False), ('sd90', 90, True), ('sd80', 80, True)]


def tier_path(root, rel, tier):
    d, b = os.path.split(rel)
    return os.path.join(root, d, '_img', tier, b[:-4] + '.webp')


def premul(a):
    a = a.astype(np.float64)
    out = a.copy()
    out[..., :3] = a[..., :3] * a[..., 3:4] / 255.0
    return out


def edge_band(alpha):
    vis = alpha > 0
    part = (alpha > 0) & (alpha < 255)
    er = vis.copy()
    er[1:, :] &= vis[:-1, :]; er[:-1, :] &= vis[1:, :]; er[:, 1:] &= vis[:, :-1]; er[:, :-1] &= vis[:, 1:]
    return part | (vis & ~er)


def stats(v):
    if v.size == 0:
        return {'max': 0, 'p99': 0, 'mean': 0}
    return {'max': round(float(v.max()), 2), 'p99': round(float(np.percentile(v, 99)), 2), 'mean': round(float(v.mean()), 3)}


def work(item):
    root, rel, dry = item
    src = os.path.join(root, rel)
    im0 = Image.open(src); im0.load()
    mode0 = im0.mode
    W, H = im0.size
    is_mask = mode0 == 'L'
    rgba = im0.convert('RGBA')
    A = np.asarray(rgba)
    has_alpha = bool((A[..., 3] < 255).any())
    ref = premul(A)
    vis = A[..., 3] > 0
    edge = edge_band(A[..., 3]) if has_alpha else np.zeros(vis.shape, bool)
    res = {'path': rel, 'w': W, 'h': H, 'mode': mode0, 'alpha': has_alpha, 'png': os.path.getsize(src), 'tiers': {}}
    for tier, q, sd in TIERS:
        out = tier_path(root, rel, tier)
        if is_mask:
            enc = im0.convert('RGB'); kw = dict(lossless=True, quality=100, method=6); size = (W, H)
        else:
            base = rgba
            if sd:
                size = (max(1, round(W / 2)), max(1, round(H / 2)))
                base = rgba.convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')
            else:
                size = (W, H)
            if has_alpha:
                enc = base; kw = dict(quality=q, method=6, alpha_quality=100, exact=True)
            else:
                enc = base.convert('RGB'); kw = dict(quality=q, method=6)
        buf = io.BytesIO(); enc.save(buf, 'WEBP', **kw); data = buf.getvalue()
        if not dry:
            if os.path.exists(out):
                raise SystemExit('refusing to overwrite ' + out)
            os.makedirs(os.path.dirname(out), exist_ok=True)
            with open(out, 'xb') as f:
                f.write(data)
        back = Image.open(io.BytesIO(data)).convert('RGBA')
        if back.size != (W, H):
            back = back.convert('RGBa').resize((W, H), Image.LANCZOS).convert('RGBA')
        B = np.asarray(back)
        d = np.abs(premul(B) - ref)
        dc = d[..., :3].max(axis=2)
        da = d[..., 3]
        res['tiers'][tier] = {
            'bytes': len(data), 'size': list(size),
            'rgb_visible': stats(dc[vis]), 'alpha': stats(da),
            'rgb_edge': stats(dc[edge]) if has_alpha else None, 'alpha_edge': stats(da[edge]) if has_alpha else None,
            'mean_all': round(float(d.mean()), 3),
        }
    return res


if __name__ == '__main__':
    root, lst, outp = sys.argv[1], sys.argv[2], sys.argv[3]
    dry = '--dry' in sys.argv
    items = [(root, e['path'].lstrip('/'), dry) for e in json.load(open(lst))]
    only = [a[len('--only='):] for a in sys.argv if a.startswith('--only=')]
    if only:
        items = [i for i in items if any(o in i[1] for o in only)]
    with Pool(10) as p:
        rows = p.map(work, items, chunksize=1)
    rows.sort(key=lambda r: r['path'])
    if not dry and not only:
        dims = {r['path']: [r['w'], r['h']] for r in rows}
        dp = os.path.join(root, 'assets', '_img', 'sd-dims.json')
        if os.path.exists(dp):
            raise SystemExit('refusing to overwrite ' + dp)
        os.makedirs(os.path.dirname(dp), exist_ok=True)
        with open(dp, 'x', newline='\n') as f:
            json.dump(dims, f, separators=(',', ':'))
    json.dump(rows, open(outp, 'w'), indent=1)
    tot = {'png': sum(r['png'] for r in rows)}
    for t, _, _ in TIERS:
        tot[t] = sum(r['tiers'][t]['bytes'] for r in rows)
    print('files', len(rows), {k: round(v / 1048576, 2) for k, v in tot.items()})

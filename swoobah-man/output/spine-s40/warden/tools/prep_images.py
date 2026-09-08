"""S40 warden rig - phase A: cut the rig parts from the APPROVED assembled art.

The S40 segmenter's warden parts are geometric chunks with wrong labels (see the
session report). This rebuilds a rig-usable, MUTUALLY EXCLUSIVE part set straight
off `assembled.png` so the union is pixel-identical to the approved figure.
Reads output/cast-s40/** only; writes output/spine-s40/warden/images/**.
"""
import json, os, numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
SRC = os.path.join(ROOT, 'output', 'cast-s40', 'warden')
DST = os.path.join(ROOT, 'output', 'spine-s40', 'warden')
IMG = os.path.join(DST, 'images')

# head = everything above the collar cut line (component containing the crown).
# The segmenter's 'helmet'/'head'/'eyes-*'/'mouth' labels are all wrong on this
# figure (see report) so no part label is trusted for the head.
HEAD_CUT = {'front': 96, 'side': 96, 'back': 100}
HEAD_TAB = 6   # rig px the head piece reaches BELOW the collar cut, hidden behind
               # the body: the overlap that keeps the neck filled when the head moves
MIRROR = {'side'}  # the S39 side plate faces LEFT; the contract wants side facing RIGHT


def load_mask(path):
    return np.array(Image.open(path).convert('RGBA'))[:, :, 3] > 8


def place(ms, x, y, W, H, xoff):
    m = np.zeros((H, W), bool)
    h, w = ms.shape
    ix, iy = int(round(x + xoff)), int(round(H - y))
    x0, y0 = max(0, ix), max(0, iy)
    x1, y1 = min(W, ix + w), min(H, iy + h)
    if x1 <= x0 or y1 <= y0:
        return m
    m[y0:y1, x0:x1] = ms[y0 - iy:y1 - iy, x0 - ix:x1 - ix]
    return m


def runs(row):
    idx = np.flatnonzero(row)
    if idx.size == 0:
        return []
    br = np.flatnonzero(np.diff(idx) > 1)
    return [g for g in np.split(idx, br + 1) if g.size >= 3]


def main():
    out = {}
    for view in ('front', 'side', 'back'):
        P = json.load(open(os.path.join(SRC, view, 'parts.json')))
        asm = Image.open(os.path.join(SRC, view, 'assembled.png')).convert('RGBA')
        W, H = asm.size
        AF = np.array(asm)[:, :, 3] > 0   # full alpha incl. the soft key feather
        A = np.array(asm)[:, :, 3] > 8    # core alpha: every cut is decided on this

        raw = {n: load_mask(os.path.join(ROOT, d['file'])) for n, d in P['parts'].items()}
        best, xoff = -1e18, W // 2
        for off in range(W // 2 - 6, W // 2 + 7):
            u = np.zeros((H, W), bool)
            for n, d in P['parts'].items():
                u |= place(raw[n], d['x'], d['y'], W, H, off)
            sc = (u & A).sum() - 4 * (u & ~A).sum()
            if sc > best:
                best, xoff = sc, off

        pm = {n: place(raw[n], d['x'], d['y'], W, H, xoff) for n, d in P['parts'].items()}
        if view in MIRROR:
            A = A[:, ::-1].copy()
            AF = AF[:, ::-1].copy()
            asm = asm.transpose(Image.FLIP_LEFT_RIGHT)
            pm = {n: m[:, ::-1].copy() for n, m in pm.items()}
            xoff = W - xoff
        Z = np.zeros((H, W), bool)

        lant = ndi.binary_dilation(pm.get('lantern', Z), np.ones((3, 3))) & A

        cut = HEAD_CUT[view]

        def above(c):
            M = A.copy()
            M[H - c:] = False
            lab, n = ndi.label(M)
            sizes = ndi.sum(M, lab, range(1, n + 1))
            return (lab == (int(np.argmax(sizes)) + 1)) & ~lant

        head_core = above(cut)              # what the head OWNS
        head = above(cut - HEAD_TAB)        # what the head DRAWS (core + hidden tab)

        hem = None
        for y in range(H - 1, H // 2, -1):
            g = runs(A[y] & ~lant[y])
            if len(g) >= 2 and sum(x.size for x in g) < 0.65 * W:
                hem = y
            elif hem is not None:
                break
        legparts = {}
        if hem is not None:
            legs0 = A.copy()
            legs0[:hem] = False
            legs0 &= ~lant
            # split on the ROOT midline, not on component centroids: the coat's
            # ragged hem merges the two boots on some views and a centroid split
            # then puts both boots in one part. The legs never move relative to
            # each other in this rig, so the midline split is exact enough and
            # deterministic.
            xs_grid = np.arange(W)[None, :] - xoff
            left = legs0 & (xs_grid < 0)
            right = legs0 & (xs_grid >= 0)
            if left.sum() >= 12:
                legparts['leg-L'] = left
            if right.sum() >= 12:
                legparts['leg-R'] = right
        legs = Z.copy()
        for c in legparts.values():
            legs |= c

        lock = pm.get('lock', Z) & A & ~head_core & ~legs & ~lant

        fists = {}
        if view == 'front':
            for k, s in (('arm-L', 'leg-L'), ('arm-R', 'leg-R')):
                m = pm.get(s, Z) & A & ~head_core & ~legs & ~lant & ~lock
                if m.sum() > 20:
                    fists[k] = m
        elif view == 'back':
            m = (pm.get('leg-L', Z) | pm.get('leg-R', Z)) & A & ~head_core & ~legs & ~lant & ~lock
            lb, nn = ndi.label(m)
            for i in range(1, nn + 1):
                c = lb == i
                if c.sum() < 20:
                    continue
                cx = np.argwhere(c)[:, 1].mean()
                k = 'arm-L' if cx < W / 2 else 'arm-R'
                fists[k] = fists.get(k, Z.copy()) | c

        body = A & ~head_core & ~lant & ~legs & ~lock
        for m in fists.values():
            body &= ~m

        pieces = {'head': head, 'body': body, 'lantern': lant, 'lock': lock}
        pieces.update(legparts)
        pieces.update(fists)
        pieces = {k: v for k, v in pieces.items() if v.sum() > 0}

        # hand the soft key feather (alpha 1..8) to the nearest piece so the
        # partition is lossless against the approved plate.
        names = sorted(pieces)
        idx = np.zeros((H, W), np.int32)
        for i, nm in enumerate(names):
            idx[pieces[nm]] = i + 1
        idx[head_core] = names.index('head') + 1
        feather = AF & ~A
        if feather.any():
            _, (iy, ix) = ndi.distance_transform_edt(idx == 0, return_indices=True)
            near = idx[iy, ix]
            for i, nm in enumerate(names):
                pieces[nm] = pieces[nm] | (feather & (near == i + 1))
        A = AF

        tab = pieces['head'] & ~head_core
        stack = sum(v.astype(int) for v in pieces.values())
        overlap = int(((stack > 1) & ~tab).sum())
        missing = int((A & (stack == 0)).sum())
        extra = int(((~A) & (stack > 0)).sum())

        vdir = os.path.join(IMG, view)
        os.makedirs(vdir, exist_ok=True)
        rgba = np.array(asm)
        meta = {}
        for name, m in pieces.items():
            ys, xs = np.nonzero(m)
            y0, y1, x0, x1 = int(ys.min()), int(ys.max()) + 1, int(xs.min()), int(xs.max()) + 1
            sub = rgba[y0:y1, x0:x1].copy()
            sub[..., 3] = np.where(m[y0:y1, x0:x1], sub[..., 3], 0)
            Image.fromarray(sub).save(os.path.join(vdir, name + '.png'))
            rx0 = x0 - xoff
            ry1 = H - y0
            meta[name] = {'file': 'images/%s/%s.png' % (view, name),
                          'x': float(rx0), 'y': float(ry1),
                          'w': x1 - x0, 'h': y1 - y0,
                          'pivot': [float(rx0 + (x1 - x0) / 2.0), float(ry1 - (y1 - y0) / 2.0)],
                          'px': int(m.sum())}
        out[view] = {'xoff': xoff, 'canvas': [W, H],
                     'hem_y_root': None if hem is None else H - hem, 'head_cut_y_root': cut, 'mirrored': view in MIRROR,
                     'overlap_px': overlap, 'missing_px': missing, 'extra_px': extra,
                     'figure_px': int(A.sum()), 'head_tab_px_rows': HEAD_TAB, 'tab_px': int(tab.sum()), 'parts': meta}
        print('%s: xoff=%d hem_root_y=%s parts=%s overlap=%d missing=%d extra=%d'
              % (view, xoff, None if hem is None else H - hem, sorted(pieces), overlap, missing, extra))
    json.dump(out, open(os.path.join(DST, 'rig-parts.json'), 'w'), indent=1)


main()

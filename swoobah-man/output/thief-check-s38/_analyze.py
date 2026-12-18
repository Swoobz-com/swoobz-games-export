import os, json, numpy as np
from PIL import Image
from scipy.signal import fftconvolve
from scipy import ndimage as ndi
from skimage import color as skcolor

ROOT = os.path.dirname(os.path.abspath(__file__))


def match(bL, cL):
    num = fftconvolve(bL, cL[::-1, ::-1], 'valid')
    b2 = fftconvolve(bL ** 2, np.ones_like(cL), 'valid')
    s = b2 - 2 * num + (cL ** 2).sum()
    i = np.unravel_index(np.argmin(s), s.shape)
    return int(i[1]), int(i[0]), float(s[i] / cL.size)


def locate(cap, board, names):
    bL = np.asarray(Image.open(board).convert('L'), float)
    out = {}
    for tag, f, z in names:
        p = os.path.join(cap, f + '.png')
        if not os.path.exists(p):
            continue
        im = Image.open(p).convert('L')
        if z != 1:
            im = im.resize((im.width // z, im.height // z), Image.BOX)
        c = np.asarray(im, float)
        x, y, ssd = match(bL, c)
        out[tag] = dict(cx=x + c.shape[1] / 2, cy=y + c.shape[0] / 2, ssd=round(ssd, 1))
    return out


def analyse(cap, tag, board_rect, anchors, scale=4):
    board = os.path.join(cap, 'board-full.png')
    im = Image.open(board).convert('RGB')
    W, H = im.size
    q = im.resize((W // scale, H // scale), Image.BOX)
    rgb = np.asarray(q, float) / 255
    lab = skcolor.rgb2lab(rgb)
    L = lab[..., 0]
    A = lab[..., 1]
    B = lab[..., 2]
    C = np.hypot(A, B)
    hue = (np.degrees(np.arctan2(B, A)) + 360) % 360

    x0, y0, x1, y1 = [v // scale for v in board_rect]
    inb = np.zeros(L.shape, bool)
    inb[y0:y1, x0:x1] = True

    res = dict(tag=tag, size=[W, H], scale=scale, board_rect=list(board_rect))
    aq = {k: (v['cx'] / scale, v['cy'] / scale, v.get('ssd')) for k, v in anchors.items()}

    def ident(cy, cx, Lp, Cp, hp):
        best, bd = None, 1e9
        for k, (ax, ay, _) in aq.items():
            d = np.hypot(cx - ax, cy - ay)
            if d < bd:
                bd, best = d, k
        if bd <= (7 if best != 'rope' else 10):
            return best + (' (d=%.0fpx)' % (bd * scale))
        warm = (hp < 75 or hp > 330)
        if warm and Cp >= 42:
            return 'lava field'
        if Lp >= 62 and Cp < 42:
            return 'pellet cluster'
        if warm and Cp >= 28:
            return 'lava rim / hot stone'
        return 'plate / ruin'

    tables = {}
    for key, M in (('L', L), ('C', C)):
        thr = np.percentile(M[inb], 99.0)
        mask = (M >= thr) & inb
        lbl, n = ndi.label(mask, np.ones((3, 3)))
        rows = []
        for i in range(1, n + 1):
            sel = lbl == i
            a = int(sel.sum())
            if a < 2:
                continue
            ys, xs = np.nonzero(sel)
            cy, cx = ys.mean(), xs.mean()
            Lp = float(np.percentile(L[sel], 90))
            Cp = float(np.percentile(C[sel], 90))
            hp = float(np.median(hue[sel]))
            rows.append(dict(area_px=a * scale * scale, cx=round(cx * scale), cy=round(cy * scale),
                             L90=round(Lp, 1), C90=round(Cp, 1), hue=round(hp),
                             peak=round(float(M[sel].max()), 1),
                             who=ident(cy, cx, Lp, Cp, hp)))
        rows.sort(key=lambda r: -r['peak'])
        tables[key] = dict(threshold=round(float(thr), 1), n_blobs=n, top=rows[:14])
    res['tables'] = tables

    yy, xx = np.mgrid[0:L.shape[0], 0:L.shape[1]]
    subj = {}
    for k, (ax, ay, ssd) in aq.items():
        d = np.hypot(xx - ax, yy - ay) <= (14 / scale)
        subj[k] = dict(x=round(ax * scale), y=round(ay * scale), ssd=ssd,
                       L_p90=round(float(np.percentile(L[d], 90)), 1),
                       L_p50=round(float(np.percentile(L[d], 50)), 1),
                       C_p90=round(float(np.percentile(C[d], 90)), 1),
                       C_p50=round(float(np.percentile(C[d], 50)), 1))
    res['subjects'] = subj

    warm = inb & ((hue < 75) | (hue > 330)) & (C >= 45) & (L >= 35)
    res['lava'] = dict(frac_of_board=round(float(warm.sum()) / inb.sum(), 3),
                       L_p50=round(float(np.percentile(L[warm], 50)), 1),
                       L_p90=round(float(np.percentile(L[warm], 90)), 1),
                       L_p99=round(float(np.percentile(L[warm], 99)), 1),
                       C_p50=round(float(np.percentile(C[warm], 50)), 1),
                       C_p90=round(float(np.percentile(C[warm], 90)), 1),
                       C_p99=round(float(np.percentile(C[warm], 99)), 1))
    pel = inb & (L >= 62) & (C < 42)
    if pel.sum() > 20:
        res['pellets'] = dict(frac=round(float(pel.sum()) / inb.sum(), 4),
                              L_p50=round(float(np.percentile(L[pel], 50)), 1),
                              L_p90=round(float(np.percentile(L[pel], 90)), 1),
                              C_p50=round(float(np.percentile(C[pel], 50)), 1))
    res['board_baseline'] = dict(L_p50=round(float(np.percentile(L[inb], 50)), 1),
                                 L_p90=round(float(np.percentile(L[inb], 90)), 1),
                                 L_p99=round(float(np.percentile(L[inb], 99)), 1),
                                 C_p50=round(float(np.percentile(C[inb], 50)), 1),
                                 C_p90=round(float(np.percentile(C[inb], 90)), 1),
                                 C_p99=round(float(np.percentile(C[inb], 99)), 1))

    sig = 24.0 / scale
    den = np.maximum(ndi.gaussian_filter(inb.astype(float), sig), 1e-6)
    Lb = ndi.gaussian_filter(L * inb, sig) / den
    Cb = ndi.gaussian_filter(C * inb, sig) / den
    sq = {}
    for k, (ax, ay, _) in aq.items():
        iy, ix = int(round(ay)), int(round(ax))
        vL, vC = float(Lb[iy, ix]), float(Cb[iy, ix])
        sq[k] = dict(blurL=round(vL, 1), pctL=round(float((Lb[inb] < vL).mean() * 100), 1),
                     blurC=round(vC, 1), pctC=round(float((Cb[inb] < vC).mean() * 100), 1))
    res['squint'] = sq
    return res, dict(im=im, L=L, C=C, aq=aq, scale=scale, inb=inb)


CAPD = os.path.normpath(os.path.join(ROOT, '..', 'cohesion-s38'))
namesD = [('thief', 'thief-1x', 1), ('warden', 'warden-approach-1x', 1), ('rope', 'rope-live-1x', 1),
          ('ghost-cyan', 'ghost-cyan-2x', 2), ('ghost-violet', 'ghost-violet-2x', 2),
          ('ghost-pink', 'ghost-pink-2x', 2), ('ghost-white', 'ghost-white-2x', 2)]
ancD = locate(CAPD, os.path.join(CAPD, 'board-full.png'), namesD)
OFF = (16, 56)
meta = json.load(open(os.path.join(CAPD, '_meta.json')))
p = meta['parked']
ancD['thief'] = dict(cx=739 + OFF[0], cy=505 + OFF[1], ssd=0.0)
for i, k in enumerate(['ghost-cyan', 'ghost-violet', 'ghost-pink', 'ghost-white']):
    g = p['ghosts'][i]
    ancD[k] = dict(cx=g['screen'][0] + OFF[0], cy=g['screen'][1] + OFF[1], ssd=None)
ancD['rope'] = dict(cx=365 + OFF[0], cy=195 + OFF[1], ssd=None)
ancD['warden'] = dict(cx=798 + OFF[0], cy=108 + OFF[1], ssd=None)
resD, ctxD = analyse(CAPD, 'desktop', (16, 56, 1584, 802), ancD)

CAPM = os.path.normpath(os.path.join(ROOT, '..', 'cohesion-s38-mobile'))
ancM = locate(CAPM, os.path.join(CAPM, 'board-full.png'), namesD)
imM = Image.open(os.path.join(CAPM, 'board-full.png'))
resM, ctxM = analyse(CAPM, 'mobile', (0, 0, imM.width, imM.height), ancM)

json.dump(dict(desktop=resD, mobile=resM), open(os.path.join(ROOT, 'saliency.json'), 'w'), indent=1)
for r in (resD, resM):
    print('=' * 78)
    print(r['tag'], r['size'])
    print(' baseline', r['board_baseline'])
    print(' lava    ', r['lava'])
    print(' pellets ', r.get('pellets'))
    for k in ('L', 'C'):
        t = r['tables'][k]
        print(' --- TOP BLOBS by %s   (thr p99 = %s, %d blobs)' % (k, t['threshold'], t['n_blobs']))
        for i, row in enumerate(t['top'], 1):
            print('  %2d %-26s peak %5.1f  L90 %5.1f  C90 %5.1f  hue %3d  area %6d px  @(%d,%d)' %
                  (i, row['who'], row['peak'], row['L90'], row['C90'], row['hue'], row['area_px'], row['cx'], row['cy']))
    print(' subjects:')
    for k, v in r['subjects'].items():
        print('   %-14s %s' % (k, v))
    print(' squint (24px blur, percentile within board):')
    for k, v in r['squint'].items():
        print('   %-14s %s' % (k, v))

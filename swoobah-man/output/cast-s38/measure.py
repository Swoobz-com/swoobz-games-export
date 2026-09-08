"""measure.py -- S38 white-ghost probe measurement.

    python output/cast-s38/measure.py <whitetag|--assets>

The white ghost comes from a PROBE render (output/fal/s38<tag>_white<DIR>/f000-k.png); cyan, violet,
pink, the thief and the warden come from the SHIPPED sheets, because they are not being re-rendered
in this pass and the shipped sheet IS the truth for them. `--assets` reads white from the sheets too
and is the calibration control: probe(shipped pigment) must reproduce assets(white) closely, or the
probe is not measuring the same thing the sheet ships.

Every number is taken on the DRAWN sprite (drawn.py's instrument): the tile is premultiplied-LANCZOS
resampled to the engine's own drawn box (2 * R_CELLS * cell) and composited over the graded lane, then
measured where alpha > 0.5. Two cell sizes: phone 7.23 px (body ~12 px) and desktop 27.51 px (~40 px).
"""
import os, sys, importlib.util
import numpy as np

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
_s = importlib.util.spec_from_file_location('drawnmod', os.path.join(SM, 'output', 's37', 'drawn.py'))
D = importlib.util.module_from_spec(_s); _s.loader.exec_module(D)

TAG = sys.argv[1] if len(sys.argv) > 1 else '--assets'
WHITE_FROM_ASSETS = TAG == '--assets'
COLS = ('cyan', 'violet', 'pink', 'white')


def tile(who, fam, d):
    if who == 'white' and not WHITE_FROM_ASSETS:
        import glob as _g
        import numpy as _np
        from PIL import Image as _I
        ps = sorted(_g.glob('output/fal/s38%s_white%s/f000-k.png' % (TAG, d)))
        if not ps: raise SystemExit('missing probe frames for tag %s facing %s' % (TAG, d))
        a = _np.asarray(_I.open(ps[0]).convert('RGBA'))
        X0, Y0, X1, Y1 = D.BBOX[fam]
        side = max(X1 - X0, Y1 - Y0); sc = D.FIT[fam] / side
        tw, th = round((X1 - X0) * sc), round((Y1 - Y0) * sc)
        t = D.premul_resize(a[Y0:Y1, X0:X1], (tw, th))
        box = D.BOXSZ[fam]
        im = _np.zeros((box, box, 4), _np.uint8)
        ox, oy = (box - tw) // 2, (box - th) // 2
        im[oy:oy + th, ox:ox + tw] = t
        return im
    D.ASSETS = True
    return D.tile_asset(who, fam, d)


def row(who, fam, cell, d='D'):
    out, m = D.drawn(tile(who, fam, d), fam, cell)
    return D.stats(out, m), out, m


print('white source: %s' % ('assets/ghost-white' if WHITE_FROM_ASSETS else 'output/fal/s38%s_white*' % TAG))
worst = {}
for cell, label in ((D.CELL_PHONE, 'PHONE 12 px'), (D.CELL_DESK, 'DESKTOP 40 px')):
    print('\n=== %s ===' % label)
    means = {}
    print('%-8s %8s %6s %6s %6s' % ('ghost', 'hex', 'L', 'S', 'hue'))
    for c in COLS:
        st, _, _ = row(c, 'ghost', cell)
        means[c] = st['mean']
        print('%-8s %8s %6.3f %6.3f %6.1f' % (c, st['hex'], st['L'], st['S'], st['H']))
    w = 9e9
    for i, a in enumerate(COLS):
        for b in COLS[i + 1:]:
            dd = D.de(means[a], means[b]); w = min(w, dd)
            print('    %-7s vs %-7s %6.2f  %s' % (a, b, dd, 'ok' if dd >= 20 else 'FAIL'))
    print('  worst %.2f  %s' % (w, 'PASS' if w >= 20 else 'FAIL'))
    worst[label] = w

print('\n=== HIERARCHY (desktop cell) ===')
rows = []
st, _, _ = row('thief', 'thief', D.CELL_DESK); rows.append(('THIEF', st))
for c in COLS:
    st, _, _ = row(c, 'ghost', D.CELL_DESK); rows.append((c, st))
for n, st in rows:
    print('  %-8s L %.3f  S %.3f  hue %5.1f  %s' % (n, st['L'], st['S'], st['H'], st['hex']))
th = rows[0][1]
okL = all(th['L'] > r['L'] for _, r in rows[1:])
okS = all(th['S'] > r['S'] for _, r in rows[1:])
gap = min(abs(((th['H'] - r['H'] + 180) % 360) - 180) for n, r in rows[1:] if n == 'white')
print('  thief strictly brightest: %s   strictly most saturated: %s' % ('ok' if okL else 'FAIL', 'ok' if okS else 'FAIL'))
print('  thief hue %.1f  white hue %.1f  GAP %.1f deg' % (th['H'], rows[-1][1]['H'], gap))

print('\n=== WHITE SCLERA PER FACING (band >= 6 %) ===')
vals = []
for d in 'DULR':
    out, m = D.drawn(tile('white', 'ghost', d), 'ghost', D.CELL_DESK)
    H, S, L = D.AQ.hsl(out)
    sc = (D.near(out, '#eef2ff', 15) & m & (L > 0.80)).sum() / max(int(m.sum()), 1)
    vals.append(100 * sc)
print('  white  D %.1f%%  U %.1f%%  L %.1f%%  R %.1f%%' % tuple(vals))

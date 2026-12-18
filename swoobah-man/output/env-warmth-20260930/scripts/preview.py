"""preview.py -- ONE low-cost native-size check before the 12 s batch: a few representative clocks, glowOFF vs glowON vs current (livelier
lossless), 1x crops + numbers (warmth wash, face/lower spread, spark core over hot). Writes media/keyframes/preview-*, evidence/preview.json."""
import os, sys
sys.dont_write_bytecode = True
if os.environ.get('PYTHONDONTWRITEBYTECODE') != '1':
    raise SystemExit('set PYTHONDONTWRITEBYTECODE=1')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import wm_common as L
import json, time
import numpy as np
from PIL import Image, ImageDraw

t0 = time.time()
I3 = L.load_candidate()
C, M1, B2 = I3.C, I3.M1, I3.B2
import warmth as WM
WM.install_warm(I3)
B2.globals2()
amb = B2.Ambient2('desktop'); cast = M1.Cast('desktop'); pel = B2.Pellets('desktop', cast); cave = C.Cave('desktop')
warm = WM.Warm(cave)
KS = [0, 153, 160, 180, 190, 219, 540]
lossless = L.LIVE / 'media' / 'lossless' / 'livelier-desktop-10s.ffv1.mkv'
cur = {}
for k, f in enumerate(L.decode_lossless(lossless, 1568, 846)):
    if k in KS:
        cur[k] = f.copy()
    if k >= max(KS):
        break
res = {}
KF = L.LV / 'media' / 'keyframes'
for k in KS:
    L.stop_check('preview/%d' % k)
    clock = k * 1000.0 / 60
    ov = cast.overlay(k)
    b2, own = cave.apply(amb.frame(clock), clock)
    off = M1.composite(pel.apply(b2, k), ov)
    on = warm.cast(M1.composite(pel.apply(warm.board(b2, clock), k), ov), ov)
    Lf, Ln = warm.Lof(warm.lin(off)), warm.Lof(warm.lin(on))
    dL = Ln - Lf
    cg = warm.last_cast_gain
    castm = np.zeros(dL.shape, bool)
    for rgb, a, (dx, dy) in ov[2]:
        h, w = a.shape; ya, xa = max(0, dy), max(0, dx); yb, xb = min(846, dy + h), min(1568, dx + w)
        if yb > ya and xb > xa:
            castm[ya:yb, xa:xb] |= a[ya - dy:yb - dy, xa - dx:xb - dx] > 0.5
    res[k] = {'dL_mean_frame': round(float(dL.mean()), 3), 'px_dL>2_share': round(float((dL > 2).mean()), 4), 'dL_max': round(float(dL.max()), 2),
              'px_changed_outside_support_or_cast': int((np.abs(on.astype(int) - off).max(-1)[~(warm.support | castm)] > 0).sum()),
              'cast_dL_max': round(float(dL[castm].max()), 2) if castm.any() else None,
              'sparks': cave.last_sparks, 'k_cur_equal_off_outside_new': None}
    if k in cur:
        d = np.abs(cur[k].astype(int) - off).max(-1) > 0
        res[k]['px_off_vs_current_differ'] = int(d.sum())
    for name, box in (('route-right', (1000, 0, 1368, 458)), ('E1', (1096, 330, 1192, 446)), ('lowerleft', (0, 500, 360, 720))):
        x0, y0, x1, y1 = box
        tiles = [('current', cur.get(k)), ('glowOFF', off), ('glowON', on)]
        S = Image.new('RGB', (3 * (x1 - x0 + 4), y1 - y0 + 12)); d = ImageDraw.Draw(S)
        for i, (lab, im) in enumerate(tiles):
            if im is not None:
                S.paste(Image.fromarray(im[y0:y1, x0:x1]), (i * (x1 - x0 + 4), 12))
            d.text((i * (x1 - x0 + 4) + 2, 0), '%s %d ms' % (lab, round(clock)), fill=(230, 230, 230))
        S.save(KF / ('preview-%s-f%04d-1x.png' % (name, k)))
(L.LV / 'evidence' / 'preview.json').write_text(json.dumps(res, indent=1, default=float), encoding='utf8')
print(json.dumps({k: {a: b for a, b in v.items() if a != 'sparks'} | {'n_sparks': len(v['sparks']), 'hot_core': [s['core_on_hot'] for s in v['sparks']],
                  'emit': [s['core_emitted_mean_dRGB'] for s in v['sparks']]} for k, v in res.items()}, indent=1, default=float))
print('s', round(time.time() - t0, 1))

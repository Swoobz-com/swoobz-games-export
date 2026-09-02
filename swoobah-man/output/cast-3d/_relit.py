
import sys, os
import numpy as np
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)

# "dark basalt tone, not black" - the board's own cooled-stone value from
# js/game.js PAL.floor #2b2329.
BASALT = np.array([43.0, 35.0, 41.0])
RIM_K  = 0.70
TOP_GAIN, BOT_GAIN = 1.18, 0.50

def smoothstep(t):
    return t * t * (3.0 - 2.0 * t)

report = []
for who in ('main', 'chaser'):
    for d in ('U', 'D', 'L', 'R'):
        name = who + '_' + d
        im = Image.open(os.path.join(src, name + '.png')).convert('RGBA')
        a = np.asarray(im).astype(np.float64)
        alpha = a[..., 3]
        m = alpha > 8
        if not m.any():
            raise SystemExit('empty alpha: ' + name)
        ys, xs = np.nonzero(m)
        y0, y1, x0, x1 = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
        H, W = a.shape[:2]
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float64)
        u = np.clip((xx - x0) / max(1, (x1 - x0)), 0.0, 1.0)
        v = np.clip((yy - y0) / max(1, (y1 - y0)), 0.0, 1.0)
        t = smoothstep((u + v) * 0.5)
        gain = TOP_GAIN + (BOT_GAIN - TOP_GAIN) * t
        rgb = a[..., :3] * gain[..., None]

        # 1-px inner rim, only where the alpha edge FACES bottom-right.
        tr  = np.zeros_like(m); tr[:, :-1]   = ~m[:, 1:]
        tb  = np.zeros_like(m); tb[:-1, :]   = ~m[1:, :]
        tbr = np.zeros_like(m); tbr[:-1, :-1] = ~m[1:, 1:]
        rim = m & (tr | tb | tbr)
        rgb[rim] = rgb[rim] * (1.0 - RIM_K) + BASALT * RIM_K

        out = np.concatenate([np.clip(rgb, 0, 255), alpha[..., None]], axis=2).astype(np.uint8)
        big = Image.fromarray(out, 'RGBA')
        big.save(os.path.join(dst, name + '.png'))

        # _96: premultiplied LANCZOS, the same contract optA/optB ship.
        p = np.asarray(big).astype(np.float64)
        al = p[..., 3:4] / 255.0
        pm = np.concatenate([p[..., :3] * al, p[..., 3:4]], axis=2).astype(np.uint8)
        sm = np.asarray(Image.fromarray(pm, 'RGBA').resize((96, 96), Image.LANCZOS)).astype(np.float64)
        sa = np.clip(sm[..., 3:4], 0, 255)
        sr = np.where(sa > 0, sm[..., :3] * 255.0 / np.maximum(sa, 1e-6), 0.0)
        fin = np.concatenate([np.clip(sr, 0, 255), sa], axis=2).astype(np.uint8)
        Image.fromarray(fin, 'RGBA').save(os.path.join(dst, name + '_96.png'))
        report.append('%s bbox %d,%d-%d,%d' % (name, x0, y0, x1, y1))
print('\n'.join(report))

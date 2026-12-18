# vplates.py (verotty): plate variants for the LB5 noise-sensitivity test. Writes only into <out>/<tag>.webp (my scratch).
import sys, os, io, numpy as np
from PIL import Image
W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man'
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
im = Image.open(W + '/characterpacman/board-plate-XL.png'); print('plate', im.size, im.mode)
rgb = im.convert('RGB'); A = np.asarray(rgb)
def save(tag, img, **kw):
    b = io.BytesIO(); img.save(b, 'WEBP', **kw); open(os.path.join(out, tag + '.webp'), 'wb').write(b.getvalue()); print(tag, len(b.getvalue()))
for q in (60, 70, 80, 85, 90, 95, 100):
    save('q%d' % q, rgb, quality=q, method=6)
save('lossless', rgb, lossless=True, quality=100, method=6)
for s in (1, 2, 3):
    rng = np.random.default_rng(s)
    n = rng.integers(-1, 2, size=A.shape)
    P = np.clip(A.astype(np.int16) + n, 0, 255).astype(np.uint8)
    d = np.abs(P.astype(int) - A.astype(int)).max()
    save('q90n%d' % s, Image.fromarray(P, 'RGB'), quality=90, method=6)
    print('  noise max delta', d)
sh = open(W + '/characterpacman/_img/ship/board-plate-XL.webp', 'rb').read()
print('shipped plate bytes', len(sh), 'identical to my q90 re-encode:', sh == open(os.path.join(out, 'q90.webp'), 'rb').read())

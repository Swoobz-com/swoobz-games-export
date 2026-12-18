from thief_lib import *
from plib import *
import sys
def crop(im, cx, cy):
    bg = np.full_like(im, [70, 70, 70, 255]); c = over(bg, im)[..., :3]
    c = np.pad(c, ((200, 200), (200, 200), (0, 0)), constant_values=70)
    return c[cy + 200 - 90:cy + 200 + 120, cx + 200 - 110:cx + 200 + 110]
rows = []
spec = [('front', 'stub-L', 1), ('front', 'stub-R', -1), ('back', 'stub-L', -1), ('back', 'stub-R', 1)]
for view, st, sg in spec:
    for folder in [SRC_SET, sys.argv[1]]:
        V, P = load_set(folder, view); rest, L = compose(V, P)
        cx, cy = int(P[st]['pivot'][0]), int(P[st]['pivot'][1])
        t = [crop(L[st], cx, cy), crop(rest, cx, cy)]
        for ang in [90, 140, 180]:
            cv, _ = compose(V, P, {st: (sg * ang, 0, 0)}); t.append(crop(cv, cx, cy))
        rows.append(np.concatenate(t, 1))
im = np.concatenate(rows, 0)
Image.fromarray(im.astype(np.uint8)).save(sys.argv[2]); print(im.shape)

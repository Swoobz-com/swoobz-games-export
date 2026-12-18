from thief_lib import *
from plib import *
import sys
rows = []
for folder in [SRC_SET, sys.argv[1]]:
    V, P = load_set(folder, 'back'); rest, L = compose(V, P)
    t = [over(np.full_like(rest, [70, 70, 70, 255]), rest)[..., :3][150:330]]
    for r in [10, -10, 5]:
        cv, _ = compose(V, P, {'hood': (r, 0, 0)}); t.append(over(np.full_like(cv, [70, 70, 70, 255]), cv)[..., :3][150:330])
    rows.append(np.concatenate(t, 1))
    rows.append(np.concatenate([over(np.full_like(rest, [255, 0, 255, 255]), L[p])[..., :3][150:330] for p in ['cloak-L', 'cloak-R', 'hood', 'body']], 1))
im = np.concatenate(rows, 0); Image.fromarray(im.astype(np.uint8)).save(sys.argv[2]); print(im.shape)

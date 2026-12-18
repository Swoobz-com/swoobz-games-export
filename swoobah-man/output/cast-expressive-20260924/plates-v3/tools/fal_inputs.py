"""Build the nano-banana-pro/edit inputs: the grade-C rest composite (plates-v2 C-sunlit-form, parts composed by thief_lib)
on flat grey 128, padded 40 px, upscaled 2x (same prep as thief-parts E1/E2)."""
import numpy as np
from PIL import Image
from p3lib import *
from thief_lib import load_set, compose
out = {}
for v in ('right', 'front'):
    V, P = load_set(os.path.join(V2, 'thief', 'C-sunlit-form'), v)
    comp, _ = compose(V, P)
    save(comp, os.path.join(V3, '_fal', f'comp_{v}.png'))
    g = on_grey(comp)
    H, W = g.shape[:2]
    c = np.full((H + 2 * PAD, W + 2 * PAD, 3), 128.0); c[PAD:PAD + H, PAD:PAD + W] = g
    im = Image.fromarray(np.clip(np.round(c), 0, 255).astype(np.uint8)).resize(((W + 2 * PAD) * 2, (H + 2 * PAD) * 2), Image.LANCZOS)
    p = os.path.join(V3, '_fal', f'in_{v}.png'); im.save(p); out[v] = (p, im.size, os.path.getsize(p))
print(out)

"""plateotty plates-v3 (2026-09-24): remove the teardrop GHOST under the side near stub (rig S_cloak-L = plates-v2 C right/cloak-R.png).
The E2b nub removal left a faint outline (thief-parts: ghost -1.06 L*) and grade C's local-contrast term (sigma 9, x0.8) sharpened it;
it shows as soon as the stub swings (spec v3: near arm rf +-28). Region = the painted ghost (an ellipse read off a 3x crop) + the stub's rest footprint (alpha > 0), dilated 5 px, inside
the cloak's opaque interior. Fill = harmonic continuation of the cloak px around it + the cloak's own grain (high-pass of the
same cloak 110 px toward the back, opaque interior only), so the patch is not smoother than the cloth.
Rest change: only where the stub's soft rim / AO lets the cloak through (reported by the gates)."""
import numpy as np
from scipy import ndimage as ndi
from p3lib import *
from cut34 import harmonic

CANVAS = (512, 349)
CLOAK_BB = [3, 192, 343, 317]
STUB_BB = [96, 284, 114, 167]
SRC = os.path.join(V2, 'thief', 'C-sunlit-form', 'right')
GRAIN_DX = 110          # grain source: the same cloak 110 px toward the back (plain fabric, no hem, no collar)
DIL = 5
GHOST = (153.0, 362.0, 46.0, 64.0)   # canvas px: centre x, y, radius x, y


def place(img, bb):
    H, W = CANVAS; out = np.zeros((H, W, 4), np.float32); x, y, w, h = bb; out[y:y + h, x:x + w] = img[:h, :w]; return out


def fix():
    cloak = place(load(os.path.join(SRC, 'cloak-R.png')), CLOAK_BB)
    stub = place(load(os.path.join(SRC, 'stub-R.png')), STUB_BB)
    yy, xx = np.mgrid[:CANVAS[0], :CANVAS[1]]
    ghost = ((xx - GHOST[0]) / GHOST[2]) ** 2 + ((yy - GHOST[1]) / GHOST[3]) ** 2 <= 1      # the painted teardrop, read off a 3x crop
    R = ndi.binary_dilation((stub[..., 3] > 0) | ghost, iterations=DIL) & ndi.binary_erosion(cloak[..., 3] >= 254.5, iterations=2)
    known = (cloak[..., 3] >= 254.5) & ~R
    base = harmonic(cloak[..., :3].astype(np.float64), R, known)
    hp = cloak[..., :3] - ndi.gaussian_filter(cloak[..., :3], (3, 3, 0))
    src_ok = np.roll(ndi.binary_erosion(cloak[..., 3] >= 254.5, iterations=8), -GRAIN_DX, axis=1)
    grain = np.roll(hp, -GRAIN_DX, axis=1) * src_ok[..., None]
    w = ndi.gaussian_filter(R.astype(np.float32), 1.5)[..., None]
    out = cloak.copy()
    out[..., :3] = np.where(R[..., None], np.clip(base + grain, 0, 255), cloak[..., :3])
    out[..., :3] = w * out[..., :3] + (1 - w) * cloak[..., :3]
    x, y, ww, hh = CLOAK_BB
    return cloak, stub, out, R, out[y:y + hh, x:x + ww]


if __name__ == '__main__':
    cloak, stub, out, R, crop = fix()
    save(crop, os.path.join(V3, 'thief', 'side', 'cloak-L.png'))
    np.save(os.path.join(TMP, 'cloakfix_R.npy'), R)
    print('patched px', int(R.sum()))

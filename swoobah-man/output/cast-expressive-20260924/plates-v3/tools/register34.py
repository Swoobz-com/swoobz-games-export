"""Register a nano-banana-pro 3/4-head edit back onto its plate canvas (same method as thief-parts/register_fal.py):
M0 from the size ratio (input = plate on grey 128, padded 40, 2x), then ECC (similarity, then affine) on an ANCHOR region
that the edit was told to keep: the lower cloak + hem + stubs (plate y >= y_anchor), eroded 4 px.
usage: python register34.py <tag> <view: right|front> [y_anchor]  -> _fal/<tag>_reg.png (plate canvas RGB) + _fal/<tag>_reg.json"""
import sys, json, numpy as np, cv2
from PIL import Image
from scipy import ndimage
from p3lib import *


def register(tag, view, y_anchor=330, motion=cv2.MOTION_AFFINE):
    P = load(os.path.join(V3, '_fal', f'comp_{view}.png'))
    H, W = P.shape[:2]
    pg = on_grey(P)
    E = np.asarray(Image.open(os.path.join(V3, '_fal', f'{tag}_nbpro.png')).convert('RGB')).astype(np.float32)
    inW, inH = (W + 2 * PAD) * 2, (H + 2 * PAD) * 2
    sx, sy = E.shape[1] / inW, E.shape[0] / inH
    M0 = np.array([[2 * sx, 0, 2 * sx * PAD], [0, 2 * sy, 2 * sy * PAD]], np.float32)
    yy = np.arange(H)[:, None] * np.ones((1, W))
    anchor = (ndimage.binary_erosion(P[..., 3] > 250, iterations=4) & (yy >= y_anchor)).astype(np.uint8)
    tmpl = cv2.cvtColor(pg.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)

    def warp(M):
        return cv2.warpAffine(E, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    M = M0.copy()
    for blur in (6, 4, 2, 1):
        g = cv2.GaussianBlur(tmpl, (0, 0), blur)
        Ew = cv2.GaussianBlur(cv2.cvtColor(warp(M).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32), (0, 0), blur)
        C = np.eye(2, 3, dtype=np.float32)
        try:
            _, C = cv2.findTransformECC(g, Ew, C, motion, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-6), anchor, 5)
        except cv2.error as e:
            print('ECC failed at blur', blur, str(e)[:120]); break
        M = (np.vstack([M, [0, 0, 1]]) @ np.vstack([C, [0, 0, 1]]))[:2].astype(np.float32)
    R = warp(M)
    res = np.abs(R - pg).mean(-1); m = anchor > 0
    r0 = np.abs(warp(M0) - pg).mean(-1)
    out = {'tag': tag, 'view': view, 'M0': M0.tolist(), 'M': M.tolist(), 'anchor_px': int(m.sum()),
           'anchor_mean_abs_d_M0': float(r0[m].mean()), 'anchor_mean_abs_d': float(res[m].mean()), 'anchor_p90': float(np.percentile(res[m], 90))}
    Image.fromarray(np.clip(np.round(R), 0, 255).astype(np.uint8)).save(os.path.join(V3, '_fal', f'{tag}_reg.png'))
    json.dump(out, open(os.path.join(V3, '_fal', f'{tag}_reg.json'), 'w'), indent=1)
    print(json.dumps(out))
    return out


if __name__ == '__main__':
    register(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 330)

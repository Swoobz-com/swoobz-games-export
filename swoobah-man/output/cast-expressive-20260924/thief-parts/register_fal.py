"""Register a nano-banana-pro edit back onto its 512 plate (ECC affine on the UNCHANGED region).
Input to fal = plate on grey 128, padded 40 px, upscaled 2x. The edit returns a slightly different size,
so the initial guess maps edit px -> input px by the size ratio, then ECC refines an affine.
Writes _fal/<tag>_reg.png (plate-sized RGB) and prints the residual on the anchor region."""
import sys, json, numpy as np, cv2
from PIL import Image
from scipy import ndimage
ROOT = 'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/'
VIEWS = ROOT + 'assets/skins/thief/views/'
OUT = ROOT + 'output/cast-expressive-20260924/thief-parts/'
PAD = 40

def register(view, tag, anchor_fn):
    P = np.asarray(Image.open(VIEWS + view + '_512.png').convert('RGBA')).astype(np.float32)
    H, W = P.shape[:2]
    a = P[..., 3:] / 255.0
    plate_on_grey = P[..., :3] * a + 128 * (1 - a)
    E = np.asarray(Image.open(OUT + '_fal/%s_nbpro.png' % tag).convert('RGB')).astype(np.float32)
    inW, inH = (W + 2 * PAD) * 2, (H + 2 * PAD) * 2
    sx, sy = E.shape[1] / inW, E.shape[0] / inH
    # plate (x,y) -> edit (u,v): u = sx*2*(x+PAD)
    M0 = np.array([[2 * sx, 0, 2 * sx * PAD], [0, 2 * sy, 2 * sy * PAD]], np.float32)
    anchor = anchor_fn(P).astype(np.uint8)
    tmpl = cv2.cvtColor(plate_on_grey.astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    def warp(M):
        return cv2.warpAffine(E, M, (W, H), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    M = M0.copy()
    for blur in (5, 3, 1):
        g = cv2.GaussianBlur(tmpl, (0, 0), blur)
        # ECC on the edit warped into plate space: estimate a correction C so that edit(C*M) ~ plate
        Ew = cv2.cvtColor(warp(M).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
        Ew = cv2.GaussianBlur(Ew, (0, 0), blur)
        C = np.eye(2, 3, dtype=np.float32)
        try:
            _, C = cv2.findTransformECC(g, Ew, C, cv2.MOTION_AFFINE,
                                        (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 300, 1e-6), anchor, 5)
        except cv2.error as e:
            print('ECC failed at blur', blur, e); break
        # compose: plate p -> C p -> M (C p)
        C3 = np.vstack([C, [0, 0, 1]]); M3 = np.vstack([M, [0, 0, 1]])
        M = (M3 @ C3)[:2].astype(np.float32)
    R = warp(M)
    res = np.abs(R - plate_on_grey).mean(-1)
    m = anchor > 0
    print(tag, 'M0', M0.round(4).tolist(), '\n   M', M.round(4).tolist())
    print('   anchor mean|d| %.2f  p90 %.2f  (anchor px %d)' % (res[m].mean(), np.percentile(res[m], 90), m.sum()))
    Image.fromarray(np.clip(R, 0, 255).astype(np.uint8)).save(OUT + '_fal/%s_reg.png' % tag)
    return M, float(res[m].mean())

def anchor_front(P):
    # hood fabric only: opaque, not the dark face, above y 250, eroded
    from skimage import color
    L = color.rgb2lab(P[..., :3] / 255)[..., 0]
    op = ndimage.binary_erosion(P[..., 3] > 250, iterations=4)
    yy = np.arange(P.shape[0])[:, None] * np.ones((1, P.shape[1]))
    return op & (L > 35) & (yy < 250)

def anchor_left(P):
    from skimage import color
    L = color.rgb2lab(P[..., :3] / 255)[..., 0]
    op = ndimage.binary_erosion(P[..., 3] > 250, iterations=4)
    yy, xx = np.mgrid[:P.shape[0], :P.shape[1]]
    stub = ((xx - 196) / 55.0) ** 2 + ((yy - 365) / 75.0) ** 2 < 1
    return op & (L > 35) & ~stub & (xx < 262)

def front_by_template(tag='E1_front'):
    """E1 redrew the hood rims, so ECC does not converge from the size-ratio guess. A multi-scale template
    search of the hood dome (plate y 5..250) gives the similarity transform; the body is used only as texture
    under a Lab offset pinned to the plate's visible core, so +-2 px here does not reach the shipped pixels."""
    P = np.asarray(Image.open(VIEWS + 'front_512.png').convert('RGBA')).astype(np.float32)
    a = P[..., 3:] / 255.0
    pg = (P[..., :3] * a + 128 * (1 - a)).astype(np.uint8)
    E = np.asarray(Image.open(OUT + '_fal/%s_nbpro.png' % tag).convert('RGB'))
    crop = cv2.cvtColor(pg[5:250, 40:390], cv2.COLOR_RGB2GRAY)
    Eg = cv2.cvtColor(E, cv2.COLOR_RGB2GRAY)
    best = None
    for s in np.arange(1.40, 2.20, 0.01):
        t = cv2.resize(crop, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
        if t.shape[0] >= Eg.shape[0] or t.shape[1] >= Eg.shape[1]:
            continue
        r = cv2.matchTemplate(Eg, t, cv2.TM_CCOEFF_NORMED); _, mx, _, loc = cv2.minMaxLoc(r)
        if best is None or mx > best[0]:
            best = (mx, s, loc)
    mx, s, (u, v) = best
    M = np.array([[s, 0, u - s * 40], [0, s, v - s * 5]], np.float32)
    R = cv2.warpAffine(E.astype(np.float32), M, (P.shape[1], P.shape[0]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    Image.fromarray(np.clip(R, 0, 255).astype(np.uint8)).save(OUT + '_fal/%s_reg.png' % tag)
    print(tag, 'template ncc %.3f scale %.2f' % (mx, s))
    return M, float(mx)


if __name__ == '__main__':
    out = {}
    out['E1_front'] = front_by_template('E1_front')
    out['E2_left'] = register('left', 'E2_left', anchor_left)
    out['E2b_left'] = register('left', 'E2b_left', anchor_left)
    json.dump({k: {'M_plate_to_edit': v[0].tolist(), 'score (ECC: anchor mean|d|; E1: template ncc)': v[1]} for k, v in out.items()},
              open(OUT + '_fal/registration.json', 'w'), indent=1)

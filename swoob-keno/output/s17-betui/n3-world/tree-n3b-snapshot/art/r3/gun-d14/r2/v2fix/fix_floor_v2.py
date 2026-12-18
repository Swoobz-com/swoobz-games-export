"""plateotty v2fix (2026-09-23, $0) - revealed-floor re-grade for basepatch_bl/br + bastion_bl (phone).
Starts from the CLEAN inpaint (bl/br: r2/patch/pre-l-fix/, which removes the ragged footprint-shaped darkening that
lfix_r2 baked in; phone: r2/pre-v2fix/bastion_bl_r2.png). Inside the rest-covered gun footprint only (rest gun alpha
>= 0.999, so the rest composite cannot change), L*, a*, b* are each moved by (T - LP): LP = masked Gaussian low-pass of the plate's
own L*, T = harmonic (Laplace) fill of the low-pass L* of the UNSHADOWED floor around the footprint (plate px with rest
gun alpha < 0.01, >= MARGIN px from the gun, so no contact AO). Texture (X - LP) is kept. Weight ramps 0->1
over RAMP px from the footprint edge (smoothstep), so there is no step. Optional scalar BIAS (L*) per plate on top.
Same name, size, alpha as the input. Writes to the r2 plate paths; originals are in r2/pre-v2fix/."""
import os, sys, json, hashlib
os.environ.setdefault('PLATESET', 'pre')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'instr'))
import numpy as np, cv2
from PIL import Image
from scipy.sparse import lil_matrix, csr_matrix
from scipy.sparse.linalg import spsolve
from skimage.color import rgb2lab, lab2rgb
from rast2 import quads, raster
R2 = os.path.dirname(HERE)
seq = json.load(open(os.path.join(HERE, 'instr', 'numbers_cannon_seq.json')))
SIG, MARGIN, RAMP = 5.0, 5, float(os.environ.get("RAMP", 6))
BIAS_DEFAULT = {"bl": -5.0, "br": -5.0, "phone": -5.0}   # chosen 2026-09-23 (MODE bias, RAMP 6): seam D_unshadowed within +-3 on every frame, bl/br/phone
MODE = os.environ.get('MODE', 'bias')   # 'bias' = uniform L* offset only (shipped); 'harmonic' = rejected, see PACK-LOG
BIAS = json.loads(os.environ['BIAS']) if 'BIAS' in os.environ else BIAS_DEFAULT
JOBS = {'bl': ('basepatch', 'patch/pre-l-fix/basepatch_r2_bl.png', 'patch/basepatch_r2_bl.png'),
        'br': ('basepatch', 'patch/pre-l-fix/basepatch_r2_br.png', 'patch/basepatch_r2_br.png'),
        'phone': ('bastion', 'pre-v2fix/bastion_bl_r2.png', 'phone/bastion_bl_r2.png')}
md5 = lambda p: hashlib.md5(open(p, 'rb').read()).hexdigest()


def masked_lp(x, m, s):
    num = cv2.GaussianBlur(x * m, (0, 0), s); den = cv2.GaussianBlur(m.astype(np.float32), (0, 0), s)
    return num / np.maximum(den, 1e-6), den


def harmonic(val, known, solve):
    """Laplace fill: unknown px = mean of 4-neighbours inside (known|solve); known px fixed."""
    H, W = val.shape
    idx = -np.ones((H, W), np.int64); ys, xs = np.nonzero(solve); idx[ys, xs] = np.arange(len(ys))
    A = lil_matrix((len(ys), len(ys))); b = np.zeros(len(ys))
    for k, (y, x) in enumerate(zip(ys, xs)):
        n = 0
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W and (known[yy, xx] or solve[yy, xx]):
                n += 1
                if solve[yy, xx]: A[k, idx[yy, xx]] = -1
                else: b[k] += val[yy, xx]
        A[k, k] = max(n, 1)
    out = val.copy(); out[ys, xs] = spsolve(csr_matrix(A), b); return out


log = {}
for g, (slot, src, dst) in JOBS.items():
    X0, Y0, W, H = seq[g]['window']; view = (1, -1, -X0, -Y0)
    rq = quads(f'rest_{g}')[0]['quads']
    q = [q for q in rq if q['slot'] == slot][0]; v = q['verts']
    px, py = int(round(min(v[0::2]) - X0)), int(round(min(-y for y in v[1::2]) - Y0))
    P = np.asarray(Image.open(os.path.join(R2, src)).convert('RGBA')).astype(np.float32) / 255
    h, w = P.shape[:2]
    gunA = raster(rq, view, W, H, only=lambda s: s in ('carriage', 'barrel'))[..., 3][py:py + h, px:px + w]
    A = P[..., 3]
    lab = rgb2lab(P[..., :3]); L = lab[..., 0].astype(np.float32)
    near_gun = cv2.dilate((gunA > 0.01).astype(np.uint8), np.ones((2 * MARGIN + 1,) * 2, np.uint8)) > 0
    known = (A >= 0.98) & ~near_gun
    solve = (A >= 0.5) & ~known & near_gun
    E = (gunA >= 0.999) & (A >= 0.98)
    d = cv2.distanceTransform(E.astype(np.uint8), cv2.DIST_L2, 5)
    t = np.clip(d / RAMP, 0, 1); wgt = t * t * (3 - 2 * t)
    lab2 = lab.copy()
    for ch in (0, 1, 2):   # L*, a*, b*: the olive/brown stain under the barrel is a hue defect as much as an L* one
        X = lab[..., ch].astype(np.float32)
        LPk, _ = masked_lp(X, known.astype(np.float32), SIG)
        T = harmonic(np.where(known, LPk, 0).astype(np.float64), known, solve)
        LPc, _ = masked_lp(X, (A >= 0.5).astype(np.float32), SIG)
        field = (T - LPc) if MODE == 'harmonic' else 0.0
        dX = wgt * (field + (BIAS.get(g, 0.0) if ch == 0 else 0.0))
        lab2[..., ch] = X + dX
        if ch == 0: dL = dX
        if ch == 2: dB = dX
    lab2[..., 0] = np.clip(lab2[..., 0], 0, 100)
    rgb = np.clip(lab2rgb(lab2), 0, 1)
    out = P.copy(); out[..., :3] = np.where(E[..., None], rgb, P[..., :3])
    o8 = (out * 255 + 0.5).astype(np.uint8); o8[..., 3] = np.asarray(Image.open(os.path.join(R2, src)).convert('RGBA'))[..., 3]
    OUTP = os.path.join(os.environ['FLOOR_OUTDIR'], os.path.basename(dst)) if os.environ.get('FLOOR_OUTDIR') else os.path.join(R2, dst)
    Image.fromarray(o8, 'RGBA').save(OUTP)
    log[g] = {'plate': dst, 'from': src, 'size': [w, h], 'placement_window_px': [px, py], 'edited_px': int((np.abs(dL) * E > 0.05).sum()),
              'dL_in_edit_mean_min_max': [round(float(dL[E].mean()), 2), round(float(dL[E].min()), 2), round(float(dL[E].max()), 2)],
              'mode': MODE, 'ramp': RAMP, 'bias': BIAS.get(g, 0.0), 'db_in_edit_mean_min_max': [round(float(dB[E].mean()), 2), round(float(dB[E].min()), 2), round(float(dB[E].max()), 2)], 'known_px': int(known.sum()), 'solved_px': int(solve.sum()), 'md5': md5(OUTP)}
    print(g, log[g])
if not os.environ.get('FLOOR_OUTDIR'): json.dump({'params': {'sigma': SIG, 'margin': MARGIN, 'ramp': RAMP}, 'plates': log}, open(os.path.join(HERE, 'fix_floor_numbers.json'), 'w'), indent=1)

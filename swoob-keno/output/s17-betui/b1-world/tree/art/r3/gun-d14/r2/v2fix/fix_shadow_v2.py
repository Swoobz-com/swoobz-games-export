"""plateotty v2fix (2026-09-23, $0) - feather the moving shadow's edge (shadow_bl / shadow_br).
Shadow RGB is constant (bl 0,0,26 / br 0,0,17), so only alpha changes. Support S = alpha > 0.02; its contour is
smoothed (Gaussian sigma SM on the binary mask, re-thresholded at 0.5) so the ragged edge becomes a smooth one; alpha
is softened (Gaussian sigma AB) and multiplied by a smoothstep ramp over F px of distance inside the smoothed support,
and within 2F of the edge the alpha is blended toward a sigma-BB blur so its iso-lines are smooth too; alpha stays < 0.15 within ~2 px of the support edge. Same name/size; RGB of every px = the constant shadow colour.
Input: r2/pre-v2fix/shadow_<g>.png. Output: r2/patch/shadow_<g>.png."""
import os, json, hashlib
import numpy as np, cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); R2 = os.path.dirname(HERE)
SM, AB, F, BB = float(os.environ.get('SM', 8)), float(os.environ.get('AB', 1.5)), float(os.environ.get('F', 12)), float(os.environ.get('BB', 5))
TB = float(os.environ.get('TB', 15))   # half-width (px) of the top->bottom blend around the support centroid row
log = {}
for g in ('bl', 'br'):
    src = os.path.join(R2, 'pre-v2fix', f'shadow_{g}.png'); dst = os.path.join(R2, 'patch', f'shadow_{g}.png')
    P = np.asarray(Image.open(src).convert('RGBA')); a = P[..., 3].astype(np.float32) / 255
    rgb = P[..., :3][P[..., 3] > 0][0]
    S = (a > 0.02).astype(np.float32)
    Sm = (cv2.GaussianBlur(S, (0, 0), SM) > 0.5).astype(np.uint8)
    d = cv2.distanceTransform(Sm, cv2.DIST_L2, 5)
    t = np.clip(d / F, 0, 1); r = t * t * (3 - 2 * t)
    ab = cv2.GaussianBlur(a, (0, 0), AB)
    abig = cv2.GaussianBlur(a, (0, 0), BB)            # smooth iso-lines near the edge
    u = np.clip(d / (2 * F), 0, 1); wv = u * u * (3 - 2 * u)
    na = (wv * ab + (1 - wv) * abig) * r * Sm
    # TOP edge only (gateotty's 'exposed top' = contour above the support centroid): the bottom edge is the carriage's
    # contact shadow that grounds the gun at rest - feathering it lifted the rest composite by up to 112/255 under the wheels.
    cy = np.nonzero(S)[0].mean(); yy = np.arange(a.shape[0], dtype=np.float32)[:, None]
    u2 = np.clip((cy + TB - yy) / (2 * TB), 0, 1); wt = u2 * u2 * (3 - 2 * u2)
    na = wt * na + (1 - wt) * a
    out = np.zeros_like(P); out[..., :3] = rgb; out[..., 3] = np.clip(na * 255 + 0.5, 0, 255).astype(np.uint8)
    out[out[..., 3] == 0, :3] = rgb   # bleed-fill: transparent px carry the shadow colour, no key/black halo
    Image.fromarray(out, 'RGBA').save(dst)
    log[g] = {'params': {'support_smooth_sigma': SM, 'alpha_blur_sigma': AB, 'edge_ramp_px': F, 'edge_blur_sigma': BB, 'top_only_blend_halfwidth_px': TB}, 'rgb': [int(v) for v in rgb],
              'alpha_sum_before_after': [round(float(a.sum()), 1), round(float(na.sum()), 1)],
              'alpha_max_before_after': [int(P[..., 3].max()), int(out[..., 3].max())],
              'md5': hashlib.md5(open(dst, 'rb').read()).hexdigest()}
    print(g, log[g])
json.dump(log, open(os.path.join(HERE, 'fix_shadow_numbers.json'), 'w'), indent=1)

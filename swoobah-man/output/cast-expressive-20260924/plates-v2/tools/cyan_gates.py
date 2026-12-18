"""Cyan eye gates on rig_render.mjs outputs. Openness = gateotty c4_expression.py VERBATIM formula:
white = eye slot & ~pupil slot & ~lid slot & composite L>170 & sat<0.25 ; openness = white(game px^2) / (2*pi*5.5*3.7*sc^2),
sc = |eye-L bone scale| / |face bone scale|. Plus: pupil_out (pupil px outside the eye WHITE, game px^2), eye_out_dome (eye-slot
px outside the body+hem silhouette), h/w of the visible white (largest two blobs)."""
import sys, os, json, math, numpy as np
from scipy import ndimage as ndi
from plib import Render
def eye_row(r):
    em = r.slots('^eye-(L|R)$'); pm = r.slots('^pupil-'); lm = r.slots('^eyelid-')
    rgb = r.rgba[..., :3] / 255; Lm = rgb.mean(-1) * 255; sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1e-6)
    white = em & ~pm & ~lm & (Lm > 170) & (sat < 0.25)
    b = r.bones['eye-L']; f = r.bones['face']
    sc = math.hypot(b[2], b[4]) / math.hypot(f[2], f[4]); ell = 2 * math.pi * 5.5 * 3.7 * sc * sc
    s2 = r.SS * r.SS
    lab, n = ndi.label(white); hw = []
    if n:
        sizes = ndi.sum(white, lab, range(1, n + 1))
        for i in np.argsort(sizes)[::-1][:2] + 1:
            ys, xs = np.nonzero(lab == i)
            if len(ys) >= 10: hw.append((ys.max() - ys.min() + 1) / (xs.max() - xs.min() + 1))
    # pupil outside the painted white (a pupil px counts if it is not over the eye's white-or-ring area): use the eye slot minus ring
    body = r.slots('^(body|bottom-wave|body-skirt)$')
    return dict(white=round(white.sum() / s2, 2), openness=round(white.sum() / s2 / ell, 3), eye_scale=round(sc, 3),
                hw=round(float(np.mean(hw)), 3) if hw else 0.0, pupil_out=round(float((pm & ~em).sum() / s2), 2),
                eye_out_dome=round(float((em & ~body).sum() / s2), 2), lid=round(float((lm & em).sum() / max(1, em.sum())), 3))
if __name__ == '__main__':
    d = sys.argv[1]; keys = sorted(json.load(open(os.path.join(d, 'log.json')))['poses'])
    rows = {k: eye_row(Render(d, k)) for k in keys if not k.endswith('__B')}
    json.dump(rows, open(sys.argv[2], 'w'), indent=0)
    for k, v in rows.items(): print(k, v)

# CHECK 4: cyan expression range. Per pose (front + side), from MY rasterizer's slot coverage:
#   white     eye-slot px not covered by a pupil or lid slot AND painted white in the composite (L>170, sat<0.25) (game px^2, both eyes)
#   openness  white / the socket ellipse the rig card names (11.0 x 7.4 board px per eye, x eye-bone scale^2) -> 1.0 = a fully open eye
#   h/w       height / width of each eye's visible white (mean of both eyes); a round open eye = 7.4/11 = 0.67
#   lid       lid-slot px over the eye slot / eye-slot px
#   pupil_out pupil px outside the eye white (game px^2): dark pupil drawn on the dome above the crescent
# Reference: the LIVE default cyan (assets/ghosts-small/cyan_D.png f0, the Blender ghost) measured by colour (white = L>200 & sat<0.25
# inside the figure, eyes = the two largest such blobs in the upper half), scaled to board px (128 box drawn at 2 x 1.8889 cells x 27.5).
# Read classes (my thresholds, from the socket geometry): OPEN h/w >= 0.55 and openness >= 0.70 (eager / startled possible);
# HALF 0.40..0.55; SLEEPY h/w < 0.40 or openness < 0.50.
import json, numpy as np, math
from scipy import ndimage as ndi
from PIL import Image
from vlib import Pose, log
rows = []
def eye_stats(white, p):
    lab, n = ndi.label(white); sizes = ndi.sum(white, lab, range(1, n + 1)); idx = np.argsort(sizes)[::-1][:2] + 1
    hw = []
    for i in idx:
        ys, xs = np.nonzero(lab == i)
        if len(ys) < 10: continue
        hw.append(((ys.max() - ys.min() + 1) / (xs.max() - xs.min() + 1), (ys.max() - ys.min() + 1) / p.SS, (xs.max() - xs.min() + 1) / p.SS))
    return hw
for key in log('cyan')['poses']:
    a, v = key.split('__')
    if v == 'B': continue
    p = Pose('cyan', a, v)
    em = p.slots('^eye-(L|R)$'); pm = p.slots('^pupil-'); lm = p.slots('^eyelid-')
    rgb = p.rgba[..., :3] / 255; Lm = rgb.mean(-1) * 255; sat = (rgb.max(-1) - rgb.min(-1)) / np.maximum(rgb.max(-1), 1e-6)
    white = em & ~pm & ~lm & (Lm > 170) & (sat < 0.25)      # the painted WHITE only (the plate also carries a dark ring and a baked grey pupil shade)
    b = p.bones['eye-L']; sc = math.hypot(b[2], b[4]) / math.hypot(p.bones['face'][2], p.bones['face'][4])   # eye scale relative to the face
    ell = 2 * math.pi * 5.5 * 3.7 * sc * sc
    hw = eye_stats(white, p)
    r = dict(pose=a, view=v, white=round(white.sum() / 144, 2), openness=round(white.sum() / 144 / ell, 3), eye_scale=round(sc, 3),
             hw=round(float(np.mean([h[0] for h in hw])), 3), white_h=round(float(np.mean([h[1] for h in hw])), 2), white_w=round(float(np.mean([h[2] for h in hw])), 2),
             lid=round(float((lm & em).sum() / max(1, em.sum())), 3), pupil_out=round(float((pm & ~em).sum() / 144), 2))
    r['read'] = 'OPEN' if (r['hw'] >= 0.55 and r['openness'] >= 0.70) else ('SLEEPY' if (r['hw'] < 0.40 or r['openness'] < 0.50) else 'HALF')
    rows.append(r)
# live default cyan (Blender ghost) f0, D/L; board px scale = (2*1.8889*27.5)/128
live = {}
for k in 'DLU':
    im = np.asarray(Image.open(f'../../../../assets/ghosts-small/cyan_{k}.png').convert('RGBA')).astype(np.float32)[0:128, 0:128]
    al = im[..., 3] > 128; rgb = im[..., :3] / 255; mx = rgb.max(-1); mn = rgb.min(-1); L = rgb.mean(-1) * 255; sat = (mx - mn) / np.maximum(mx, 1e-6)
    ys, xs = np.nonzero(al); upper = np.zeros_like(al); upper[:int((ys.min() + ys.max()) / 2)] = True
    wm = al & (L > 200) & (sat < 0.25) & upper
    lab, n = ndi.label(wm); sizes = ndi.sum(wm, lab, range(1, n + 1)) if n else []
    s = (2 * 1.8889 * 27.5) / 128; eyes = []
    for i in (np.argsort(sizes)[::-1][:2] + 1 if n else []):
        # fill the pupil holes inside the white to get the eye socket, then aspect
        e = ndi.binary_fill_holes(lab == i); yy, xx = np.nonzero(e)
        eyes.append(dict(h_board=round((yy.max() - yy.min() + 1) * s, 2), w_board=round((xx.max() - xx.min() + 1) * s, 2), hw=round((yy.max() - yy.min() + 1) / (xx.max() - xx.min() + 1), 3),
                         white_board_px2=round(float((lab == i).sum() * s * s), 2)))
    live[k] = dict(fig_h_board=round((ys.max() - ys.min() + 1) * s, 1), eyes=eyes)
json.dump({'rig': rows, 'live_blender_cyan_f0': live}, open('../data/c4_expression.json', 'w'), indent=1)
print('live Blender cyan f0:', json.dumps(live))
for r in sorted(rows, key=lambda r: (r['view'], -r['openness'])):
    print(f"{r['pose']:14s} {r['view']} white {r['white']:5.1f} px2 open {r['openness']:.2f} h/w {r['hw']:.2f} (h {r['white_h']:.1f} w {r['white_w']:.1f}) lid {r['lid']:.2f} eye x{r['eye_scale']:.2f} pupil_out {r['pupil_out']:5.1f} -> {r['read']}")
print('reads:', {k: sum(1 for r in rows if r['read'] == k) for k in ('OPEN', 'HALF', 'SLEEPY')}, 'of', len(rows))

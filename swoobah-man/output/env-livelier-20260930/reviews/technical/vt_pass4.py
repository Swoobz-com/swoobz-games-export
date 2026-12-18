# verotty pass 4: per-frame spark core blobs across the hot streak + steam chroma on original-bake footprint + fE anchor detail. Writes ONLY reviews/technical/.
import os, sys
sys.dont_write_bytecode = True
assert os.environ.get('PYTHONDONTWRITEBYTECODE') == '1'
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
LV = Path(__file__).resolve().parents[2]; OUT = LV.parent; RT = LV / 'reviews' / 'technical'; TMP = RT / '_tmp'
def Lstar(u8):
    c = u8.astype(np.float32) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27).astype(np.float32)
def luma(u8):
    f = u8.astype(np.float32); return 0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]
ll = dict(np.load(TMP / 'crops-ll.npz')); lc = dict(np.load(TMP / 'crops-lc.npz'))
hot = np.load(OUT / 'env-motion-20260929' / 'build-r3' / 'hot-desktop.npy')[330:462, 1100:1180]
uc = np.load(LV / 'masks' / 'current-own-union-10s.npz'); ul = np.load(LV / 'masks' / 'livelier-own-union-10s.npz')
rk = (uc['rock'] | ul['rock'])[330:462, 1100:1180]
D = Lstar(ll['erupt']) - Lstar(lc['erupt']); D[:, rk] = 0
out = []
for k in range(150, 252):
    m = D[k] > 8
    lab, n = ndimage.label(m)
    fp = ndimage.binary_dilation(D[k] > 4, iterations=3)
    out.append([k, int(n), int((fp & hot).sum())])
print('k, blobs(dL>8), hot px within 3px of spark glow:', out)
seq = np.concatenate([np.pad(ll['erupt'][k, 10:90, 10:75], ((1, 1), (1, 1), (0, 0)), constant_values=255) for k in range(178, 196, 2)], 1)
hv = np.zeros_like(ll['erupt'][0, 10:90, 10:75]); hv[hot[10:90, 10:75]] = (0, 255, 255)
seq = np.concatenate([seq, np.pad(hv, ((1, 1), (1, 1), (0, 0)), constant_values=255)], 1)
im = Image.fromarray(seq); im.resize((im.width * 5, im.height * 5), Image.NEAREST).save(RT / 'seq-E1-livelier-f178-194-step2-plus-hotmask-x5.png')
P = np.load(LV / 'masks' / 'P1-livelier.npz'); px0, py0, px1, py1 = [int(v) for v in P['roi']]
plate = luma(np.asarray(Image.open(LV / 'masks' / 'P1-livelier-wall-plate.png').convert('RGB')))
still = np.asarray(Image.open(OUT / 'env-light-20260928' / 'img-r3' / 'board-desktop-C.png').convert('RGB'))
sc = still[py0:py1, px0:px1]; orig = (luma(sc) - plate) > 10
S = ll['steam'][:, py0 - 2:py1 - 2, px0 - 1280:px1 - 1280].astype(np.float32)
def nrgb(px):
    s = px.sum(-1, keepdims=True) + 1e-6; return [round(float(v), 4) for v in (px / s).reshape(-1, 3).mean(0)]
res = {'orig_bake_footprint_px': int(orig.sum()), 'still_nrgb_on_footprint': nrgb(sc[orig].astype(np.float32)),
       'liv_nrgb_on_footprint_f0_f150_f300_f450': [nrgb(S[k][orig]) for k in (0, 150, 300, 450)],
       'liv_mean_luma_on_footprint_min_over_600': float(min(luma(S[k])[orig].mean() for k in range(600))), 'still_mean_luma_on_footprint': float(luma(sc)[orig].mean())}
newpx = ((luma(S) - plate[None]) > 10).any(0) & ~orig
res['liv_new_px_outside_original_footprint_any_frame'] = int(newpx.sum())
ys, xs = np.nonzero(newpx); res['new_px_bbox_fullframe'] = [int(xs.min() + px0), int(ys.min() + py0), int(xs.max() + px0), int(ys.max() + py0)] if len(xs) else None
wall = S[:, newpx]; res['liv_nrgb_new_px_f300'] = nrgb(S[300][newpx]) if newpx.any() else None
res['plate_nrgb_new_px'] = nrgb(np.asarray(Image.open(LV / 'masks' / 'P1-livelier-wall-plate.png').convert('RGB')).astype(np.float32)[newpx]) if newpx.any() else None
print(json.dumps(res))
f = np.load(LV / 'masks' / 'fE-livelier.npz'); fx0, fy0 = int(f['roi'][0]), int(f['roi'][1])
A = ll['fe'][:, fy0 - 522:fy0 - 522 + 142, fx0 - 18:fx0 - 18 + 122].astype(np.int16)
anc = f['anchors']; tr = (A.max(0) - A.min(0)).max(-1)
ay, ax = np.nonzero(anc & (tr > 10))
s_near = [float(f['s'][max(0, y - 2):y + 3, max(0, x - 2):x + 3].max()) for y, x in zip(ay, ax)]
pc = f['pieces'].any(0); swept = f['swept_alpha_gt_0p02']
print('fE anchors with temporal range>10:', len(ay), 'of', int(anc.sum()), 'stems', sorted(set(int(v) for v in f['stem_anchor'][ay, ax])),
      'max s within 2px', max(s_near) if s_near else None, 'anchor in piece mask', int((anc & pc).sum()), 'anchor in swept', int((anc & swept).sum()))
print('coords(full):', [(int(x + fx0), int(y + fy0), int(tr[y, x])) for y, x in zip(ay, ax)][:30])
Cc = lc['fe'][:, fy0 - 522:fy0 - 522 + 142, fx0 - 18:fx0 - 18 + 122].astype(np.int16); trc = (Cc.max(0) - Cc.min(0)).max(-1)
print('same anchors current range:', [int(trc[y, x]) for y, x in zip(ay, ax)][:30])
json.dump({'spark_blobs': out, 'steam_chroma': res}, open(RT / 'vt_pass4.json', 'w'))

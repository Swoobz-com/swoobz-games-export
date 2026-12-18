# vscale.py (verotty): ship vs PNG (and webp70 vs PNG) at ON-SCREEN size. Premultiplied RGBA, same resampler for both.
# desktop: sprite/plate scale = cellPx/27.5 = 16.2/27.5 = 0.59 ; phone (390x844 @3x): 59.3/27.5 = 2.15 (measured with vprobe-scale.mjs)
import os, sys, json, collections
import numpy as np, cv2
from PIL import Image
W = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man'
dec = json.load(open('../vdecode.json'))
SC = {'desktop': 0.59, 'phone': 2.15}
def cls(p):
    for k, pre in [('thief-walk', 'assets/player/'), ('thief-clips', 'assets/player-clips/'), ('warden-walk', 'assets/hunter/'), ('warden-walk', 'assets/hunter-loom/'), ('warden-clips', 'assets/hunter-clips/'), ('ghost-walk', 'assets/ghosts-small/'), ('ghost-clips', 'assets/ghost-clips/'), ('dots', 'assets/pellets/'), ('hud-sign', 'output/rope-preview/'), ('zone-art', 'assets/env-world/'), ('rope', 'assets/rope/'), ('plate', 'characterpacman/')]:
        if p.startswith(pre): return k
    return '?'
def load(path):
    im = Image.open(path); im.load(); a = np.asarray(im.convert('RGBA')).astype(np.float32)
    a[..., :3] *= a[..., 3:4] / 255.0
    return a
def rs(a, s):
    h, w = a.shape[:2]; nw, nh = max(1, round(w * s)), max(1, round(h * s))
    return cv2.resize(a, (nw, nh), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
def stats(ref, got):
    vis = ref[..., 3] > 5.0
    if not vis.any(): return None
    d = np.abs(got - ref)[..., :3].max(axis=2)[vis]
    return [float(d.mean()), float(np.percentile(d, 99)), float(np.percentile(d, 99.9)), float(d.max()), float((d > 8).mean()), int(vis.sum())]
out = collections.defaultdict(lambda: collections.defaultdict(list)); per = []
for r in dec:
    rel = r['asset']; d, b = os.path.split(rel)
    png = W + '/' + rel
    ref0 = load(png)
    for tier in ('ship', 'webp70'):
        wp = W + '/' + d + '/_img/' + tier + '/' + b[:-4] + '.webp'
        if not os.path.exists(wp): continue
        got0 = load(wp)
        for sn, s in SC.items():
            ref, got = rs(ref0, s), rs(got0, s)
            st = stats(ref, got)
            if st: out[(cls(rel), tier, sn)]['v'].append(st); per.append({'asset': rel, 'class': cls(rel), 'tier': tier, 'scale': sn, 'mean': st[0], 'p99': st[1], 'p999': st[2], 'max': st[3], 'frac8': st[4], 'n': st[5]})
json.dump(per, open('../vscale.json', 'w'))
print('class         scale   tier    | n  | mean(avg over assets)  p99(worst asset)  p99.9(worst)  max(worst)  frac>8 (worst)')
for (c, t, sn), v in sorted(out.items(), key=lambda kv: (kv[0][0], kv[0][2], kv[0][1])):
    A = np.array(v['v']); print('%-13s %-7s %-7s | %3d | %6.2f  %6.1f  %6.1f  %6.1f  %6.3f' % (c, sn, t, len(A), A[:, 0].mean(), A[:, 1].max(), A[:, 2].max(), A[:, 3].max(), A[:, 4].max()))

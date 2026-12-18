import os, sys, json
sys.dont_write_bytecode = True
import numpy as np
from PIL import Image
from scipy import ndimage
W = os.path.dirname(os.path.abspath(__file__)); WORK = os.path.dirname(W); OUT = os.path.dirname(WORK)
MOT = os.path.join(OUT, 'env-motion-20260929'); LIGHT = os.path.join(OUT, 'env-light-20260928')
def rd(p): return np.asarray(Image.open(p).convert('RGB'))
def Lstar(u8):
    c = u8.astype(np.float64) / 255; c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    Y = 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]
    return np.where(Y > 216 / 24389, 116 * np.cbrt(Y) - 16, Y * 24389 / 27)
hot = np.load(os.path.join(MOT, 'build-r3', 'hot-desktop.npy')); hy, hx = np.nonzero(hot)
Ls = Lstar(rd(os.path.join(LIGHT, 'img-r3', 'board-desktop-C.png')))
ch = {k: [] for k in ('occ', 'own', 'rockop', 'erupt')}; guard = []
for c0 in range(0, 300, 60):
    z = np.load(os.path.join(WORK, 'build-r2', 'chunks', 'desktop-%04d.npz' % c0)); shp = tuple(z['shape'])
    for k in ch: ch[k] += [np.unpackbits(o)[:shp[0] * shp[1]].reshape(shp).astype(bool) for o in z[k]]
    guard += [list(g) for g in z['guard']]
R = {}; rows = []
for k in range(300):
    new = rd(os.path.join(WORK, 'frames-proof-r2', 'desktop-full', 'f%04d.png' % k))
    old = rd(os.path.join(MOT, 'frames-r3', 'desktop-full', 'f%04d.png' % k))
    Ln, Lr = Lstar(new[hy, hx]), Lstar(old[hy, hx]); st = Ls[hy, hx]
    ex = ndimage.binary_dilation(ch['occ'][k], iterations=1)[hy, hx]
    own = ch['own'][k][hy, hx]; rop = ch['rockop'][k][hy, hx]; er = ch['erupt'][k][hy, hx]
    dif = np.abs(new[hy, hx].astype(int) - old[hy, hx]).max(-1)
    for j in np.nonzero(~ex & (((Ln - Lr) > 0.5) | ((Ln - st) > 1.0)))[0]:
        rows.append((k, int(hx[j]), int(hy[j]), round(float(Ln[j] - Lr[j]), 2), round(float(Ln[j] - st[j]), 2), round(float(Lr[j] - st[j]), 2),
                     bool(own[j]), bool(rop[j]), bool(er[j]), int(dif[j])))
A = np.array([r[3:6] for r in rows]); flags = np.array([r[6:] for r in rows])
newcaused = (A[:, 0] > 0.5)
R['n_rows'] = len(rows)
R['vs_still>1_and_r3_itself>1(baseline)'] = int(((A[:, 1] > 1) & (A[:, 2] > 1)).sum())
R['vs_still>1_caused_by_new(r3<=1)'] = int(((A[:, 1] > 1) & (A[:, 2] <= 1)).sum())
R['vs_r3>0.5_total_rows'] = int(newcaused.sum())
R['vs_r3>0.5_and_vs_still<=0.9'] = int((newcaused & (A[:, 1] <= 0.9)).sum())
R['vs_r3>0.5_and_vs_still>0.9'] = int((newcaused & (A[:, 1] > 0.9)).sum())
R['vs_r3>0.5_in_own'] = int((newcaused & flags[:, 0]).sum()); R['vs_r3>0.5_NOT_in_own'] = int((newcaused & ~flags[:, 0].astype(bool)).sum())
R['vs_r3>0.5_in_rockopaque'] = int((newcaused & flags[:, 1].astype(bool)).sum())
R['vs_r3>0.5_in_erupt'] = int((newcaused & flags[:, 2].astype(bool)).sum())
R['worst_vs_r3'] = max(rows, key=lambda r: r[3]); R['worst_vs_still'] = max(rows, key=lambda r: r[4])
bad = [r for r in rows if r[4] > 0.9 and r[3] > 0.5]
R['new_caused_over_still+0.9_examples'] = sorted(bad, key=lambda r: -r[4])[:6]
R['new_caused_over_still+0.9_distinct_px'] = len({(r[1], r[2]) for r in bad})
R['guard_px_max'] = max(g[0] for g in guard); R['guard_excess_max'] = max(g[1] for g in guard)
R['row_fields'] = 'k,x,y,dL_vs_r3,dL_vs_still,r3_vs_still,in_own,in_rockopaque,in_erupt,maxRGBdiff_vs_r3'
json.dump(R, open(os.path.join(W, 't1_hotspot.json'), 'w'), indent=1, default=str)
print(json.dumps(R, default=str))

"""Cyan hem gate: length (game px) of the silhouette's lower outline owned by the BODY slot alone (the body plate's flat
bottom cut showing), plus the longest exactly-flat run of the bottom profile inside |x|<16 game px."""
import sys, json, os, numpy as np
from plib import Render
from scipy import ndimage as ndi
def hem_metrics(r):
    al = r.rgba[..., 3] > 128
    below = np.zeros_like(al); below[:-1] = ~al[1:]; below[-1] = True
    bnd = al & below                                   # lower boundary px (transparent below)
    body = r.slots('^body$'); hem = r.slots('^bottom-wave$'); sk = r.slots('^body-skirt')
    # a boundary px counts as "body cut" if only the body covers it (neither hem nor skirt) and it lies below the body's mid height
    ys, xs = np.nonzero(al); mid = (ys.min() + ys.max()) / 2
    cut = bnd & body & ~hem & ~sk
    cut[:int(mid)] = False
    cols = np.unique(np.nonzero(cut)[1])
    H, W = al.shape
    cc = [x for x in range(W) if al[:, x].any() and abs((x + 0.5 - r.RX) / r.SS) < 16]
    yb = np.array([H - 1 - np.argmax(al[::-1, x]) for x in cc]); runs = []; cur = 1
    for i in range(1, len(yb)):
        if yb[i] == yb[i - 1]: cur += 1
        else: runs.append(cur); cur = 1
    runs.append(cur)
    return dict(body_cut_outline_px=round(len(cols) / r.SS, 2), flat_run_px=round(max(runs) / r.SS, 2),
                lowest_y=round((r.RY - yb.max() - 1) / r.SS, 2))
if __name__ == '__main__':
    d = sys.argv[1]; keys = sorted(json.load(open(os.path.join(d, 'log.json')))['poses'])
    out = {k: hem_metrics(Render(d, k)) for k in keys}
    for k, v in out.items():
        if v['body_cut_outline_px'] > 0 or v['flat_run_px'] > 6: print(k, v)
    json.dump(out, open(sys.argv[2], 'w'), indent=0)

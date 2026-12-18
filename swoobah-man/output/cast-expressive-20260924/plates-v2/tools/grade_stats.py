"""Thief grade numbers at GAME SIZE (45 px figure, premultiplied Lanczos from the plate composite) and at plate size.
orange ladder = L* p10 / p50 / p90 over orange px (alpha>=200, Lab hue 25-95, C>12); chroma = median C of the same px;
clipped = % of figure px with any channel >= 250 ; blown = % of figure px with L* > 85 (plateotty G3's metric);
cyan = the visor/eye px (hue 150-230, C>12): median L*, C, and the brightest channel p95.
The live sheet = assets/player/walk_{D,R,U}.png frame 0 (the 128 box), scaled to the same 45 px figure height."""
import os, sys, json, numpy as np
from PIL import Image
from plib import *
from thief_lib import load_set, compose, SRC_SET

def to45(rgba, H=45):
    ys, xs = np.nonzero(rgba[..., 3] > 8); c = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    s = H / c.shape[0]; return resize_rgba(c, (max(1, round(c.shape[1] * s)), H))

def stats(rgba):
    a = rgba[..., 3] >= 200; lab = rgb2lab(rgba[..., :3]); C = np.hypot(lab[..., 1], lab[..., 2]); h = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    fig = rgba[..., 3] >= 128
    orr = a & (C > 12) & (h > 25) & (h < 95); cy = a & (C > 12) & (h > 150) & (h < 230)
    L = lab[..., 0]
    r = dict(orange_px=int(orr.sum()), L_p10=round(float(np.percentile(L[orr], 10)), 1), L_p50=round(float(np.percentile(L[orr], 50)), 1),
             L_p90=round(float(np.percentile(L[orr], 90)), 1), chroma_p50=round(float(np.median(C[orr])), 1), hue_p50=round(float(np.median(h[orr])), 1),
             clipped_pct=round(100 * float((rgba[..., :3].max(-1)[fig] >= 250).mean()), 2), blown_pct=round(100 * float((L[fig] > 85).mean()), 2))
    r['ladder_spread'] = round(r['L_p90'] - r['L_p10'], 1)
    if cy.sum() > 3:
        r.update(cyan_px=int(cy.sum()), cyan_L_p50=round(float(np.median(L[cy])), 1), cyan_C_p50=round(float(np.median(C[cy])), 1),
                 cyan_maxch_p95=round(float(np.percentile(rgba[..., :3].max(-1)[cy], 95)), 1), cyan_L_p95=round(float(np.percentile(L[cy], 95)), 1))
    return r

LIVE = {'front': 'walk_D.png', 'left': 'walk_R.png', 'back': 'walk_U.png'}
def live(view):
    im = load_rgba(os.path.join(ROOT, 'assets', 'player', LIVE[view]))[0:128, 0:128]; return im

if __name__ == '__main__':
    sets = {'clay (thief-parts, approved)': SRC_SET}
    for n in sys.argv[2:]: sets[os.path.basename(n)] = n
    out = {}
    for view in ('front', 'left', 'back'):
        out[view] = {'live walk sheet f0': dict(game45=stats(to45(live(view))))}
        for name, folder in sets.items():
            V, P = load_set(folder, view); cv, _ = compose(V, P)
            out[view][name] = dict(game45=stats(to45(cv)), plate=stats(cv))
    json.dump(out, open(sys.argv[1], 'w'), indent=1)
    for view, d in out.items():
        print('==', view)
        for n, s in d.items():
            g = s['game45']; print('  %-30s L10/50/90 %5.1f %5.1f %5.1f spread %5.1f  C %5.1f h %5.1f  clip %5.2f%% blown %5.2f%%  cyan L %s C %s maxch95 %s' % (
                n, g['L_p10'], g['L_p50'], g['L_p90'], g['ladder_spread'], g['chroma_p50'], g['hue_p50'], g['clipped_pct'], g['blown_pct'], g.get('cyan_L_p50'), g.get('cyan_C_p50'), g.get('cyan_maxch_p95')))

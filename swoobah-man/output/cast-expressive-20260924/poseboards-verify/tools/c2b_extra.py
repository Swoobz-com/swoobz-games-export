# CHECK 2b: tears my first pass could not see.
# (a) cyan: the body plate's INTERNAL bottom cut (hidden under bottom-wave at rest) exposed on the outer silhouette:
#     contour px in the lower 40 % of the figure whose top slot is 'body' (not 'bottom-wave'), minus the view's setup count; game px of outline
# (b) thief back: cloak exposure inside the collar band (rig y 24..32 = game y 19.6..26.2), game px^2 (the "collar flap")
# (c) ground: poses whose lowest row is below the root/ground line by > 0.5 game px
import json, numpy as np
from scipy import ndimage as ndi
from vlib import Pose, log, contour
out = {'cyan_body_cut': [], 'thief_collar': [], 'ground': []}
base = {}
for key in sorted(log('cyan')['poses'], key=lambda k: k.split('__')[0] != 'setup'):
    a, v = key.split('__'); p = Pose('cyan', a, v); m = p.mask(); c = contour(m)
    ys, xs = np.nonzero(m); ylim = ys.max() - 0.4 * (ys.max() - ys.min())
    sel = c.copy(); sel[:int(ylim)] = False
    n = int((sel & p.top_is('^body$')).sum())
    if a == 'setup': base[v] = n
    out['cyan_body_cut'].append(dict(pose=a, view=v, px=n, over_setup_game_px=round((n - base[v]) / p.SS, 2)))
for key in log('thief')['poses']:
    a, v = key.split('__'); p = Pose('thief', a, v); m = p.mask()
    gy = p.to_game(0, np.arange(m.shape[0]))[1]
    if v == 'B':
        band = ((gy >= 19.6) & (gy <= 26.2))[:, None] & np.ones_like(m)
        out['thief_collar'].append(dict(pose=a, px2=round(float((p.expo & m & band & p.top_is('_cloak')).sum() / 144), 2)))
for rig in ('thief', 'cyan'):
    for key in log(rig)['poses']:
        a, v = key.split('__'); p = Pose(rig, a, v); ys = np.nonzero(p.mask().any(1))[0]
        g = float(p.to_game(0, ys.max())[1]); lim = 0.0 if rig == 'thief' else -4.0   # cyan: the contract cell ends 4 game px under the root
        if g < lim - 0.5: out['ground'].append(dict(rig=rig, pose=a, view=v, lowest=round(g, 2), below_line=round(lim - g, 2)))
json.dump(out, open('../data/c2b_extra.json', 'w'), indent=0)
print('cyan body cut on the outline (game px over setup), top 12:', sorted([(r['over_setup_game_px'], r['pose'], r['view']) for r in out['cyan_body_cut']], reverse=True)[:12])
print('thief back collar flap px2:', sorted([(r['px2'], r['pose']) for r in out['thief_collar']], reverse=True)[:12])
print('below the line:', sorted([(r['below_line'], r['rig'], r['pose'], r['view']) for r in out['ground']], reverse=True)[:20], 'count', len(out['ground']))

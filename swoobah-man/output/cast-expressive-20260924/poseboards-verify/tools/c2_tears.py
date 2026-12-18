# CHECK 2: tears at the keyed values, per pose x view. MY renders; units: game px^2 (1 game px^2 = 16 px^2 at 4x = 144 hi-res px).
# holes    interior holes of the composite alpha>128 mask (binary_fill_holes minus mask)
# seams    px >= 3 hi-res px inside the filled silhouette whose composite alpha < 250 (a partially transparent line inside the body)
# notches  px a closing with a 1-game-px disc adds outside the mask (cracks < 2 game px wide), minus the same count at the view's setup
# exposure px whose TOP texel was not visible at the view's setup (my rasterizer, rest texel set dilated 3 texels), by top-slot class
# cutedge  exposed px whose top texel is on its part's own soft edge (alpha 26..229) and >= 3 hi-res px inside the silhouette:
#          a cut edge that was hidden at rest and now draws over another part
# ground   lowest silhouette row (game px, root = 0); < 0 = the figure sinks below its ground line
# cyan     pupil px outside the eye-white slots; eye px outside the dome (body + bottom-wave); cell overflow vs the 60x56 contract cell
import json, re, numpy as np
from scipy import ndimage as ndi
from vlib import Pose, log
DISC = None
def disc(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]; return (x * x + y * y) <= r * r
CLS = {'thief': [('stub', r'_stub-'), ('cloak', r'_cloak'), ('hood', r'_hood$'), ('visor', r'_visor$'), ('body', r'_body$')],
       'cyan': [('dome', r'^(body|bottom-wave)$'), ('face', r'^(eye-|pupil|mouth)'), ('highlight', r'^highlight$')]}   # eyelids have no setup attachment: excluded
rows = []; setup_notch = {}
for rig in ('thief', 'cyan'):
    L = log(rig); slots = L['slots']
    keys = sorted(L['poses'], key=lambda k: (k.split('__')[0] != 'setup'))
    for key in keys:
        anim, v = key.split('__'); p = Pose(rig, anim, v); s = p.SS
        m = p.mask(); fill = ndi.binary_fill_holes(m); holes = fill & ~m
        inner = ndi.distance_transform_edt(fill) >= 3
        seams = inner & (p.alpha < 250) & ~holes
        cl = ndi.binary_closing(m, structure=disc(s)); notch = int((cl & ~fill).sum())
        if anim == 'setup': setup_notch[(rig, v)] = notch
        r = dict(rig=rig, pose=anim, view=v, seams_abs=round(seams.sum() / 144, 2), holes=round(holes.sum() / 144, 2), holes_4x=round(holes.sum() / 9, 1), seams=round(seams.sum() / 144, 2),
                 notch_over_rest=round(max(0, notch - setup_notch[(rig, v)]) / 144, 2), ground=round(float(p.to_game(0, np.nonzero(m.any(1))[0].max())[1]), 2))
        ex = p.expo & m; ce = p.cutedge & inner
        for c, pat in CLS[rig]:
            sel = p.top_is(pat)
            r['expo_' + c] = round((ex & sel).sum() / 144, 2); r['cut_' + c] = round((ce & sel).sum() / 144, 2)
        if rig == 'cyan':
            if v in 'FS':
                pm = p.slots('^pupil-'); em = p.slots('^eye-(L|R)$'); dm = p.slots('^(body|bottom-wave)$')
                r['pupil_off_white'] = round((pm & ~em).sum() / 144, 2); r['eye_out_dome'] = round((em & ~dm).sum() / 144, 2)
            top = p.to_game(0, np.nonzero(m.any(1))[0].min())[1]
            r['cell_overflow'] = round(max(0.0, float(top) - 52.0), 2)   # contract cell 60x56, root at (30,52): 52 game px above the root
        rows.append(r)
json.dump(rows, open('../data/c2_tears.json', 'w'), indent=0)
def mx(rig, k, flt=lambda r: True):
    rr = [r for r in rows if r['rig'] == rig and k in r and flt(r)]
    b = max(rr, key=lambda r: r[k]); return b[k], f"{b['pose']}/{b['view']}"
for rig in ('thief', 'cyan'):
    print(rig, 'setup rows (validation, expect ~0 exposure):', [(r['view'], {k: v for k, v in r.items() if k.startswith(('expo', 'cut')) and v > 0}) for r in rows if r['rig'] == rig and r['pose'] == 'setup'])
    for k in ['holes', 'seams', 'notch_over_rest'] + [x for x in rows[-1 if rig == 'cyan' else 0].keys() if x.startswith(('expo', 'cut'))] + (['pupil_off_white', 'eye_out_dome', 'cell_overflow'] if rig == 'cyan' else []):
        try: print(f'  {k:18s} max', mx(rig, k))
        except ValueError: pass
    print('  ground (lowest)', min((r['ground'], r['pose'] + '/' + r['view']) for r in rows if r['rig'] == rig))

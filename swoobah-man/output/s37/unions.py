"""unions.py -- the union bbox of every POSTED frame of a family, and the radius that keeps the
VISIBLE size identical.

    python output/s35/unions.py

Each family's sets share ONE bbox (S34/S35: a clip that cuts in must not change the character's
size). The gloss lift and the Fresnel rim of S35 can push a few px of alpha past the old union --
blender-post also extends ALPHA under the bloom, and the bloom went 0.4/0.55 -> 0.62 -- so the union
is re-measured here over every frame of every set, exactly the way tools/build-sheets.py measures it
(alpha > 8), and the radius is re-derived with the arithmetic each SHARED-BBOX.json documents:

    hold  scale * 2R / BOX  constant,  scale = FIT / side,  side = max(w, h) of the union
    =>    R_new = C * side * BOX / (FIT * 2)
"""
import os, sys, glob, json
import numpy as np
from PIL import Image

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)

FAM = {
    'thief':  dict(box=128, fit=111, C=0.00661580, old=(93, 5, 415, 433), oldR=1.6326,
                   tags=['thiefglb_s37', 'thief_idle_break_s37', 'thief_hit72_s37', 'thief_celebrate_s37']),
    'warden': dict(box=128, fit=111, C=0.00773673, old=(39, 36, 430, 456), oldR=1.8736,
                   tags=['wardenglb_s37', 'wardenglb_s37_loom', 'warden_search_s37', 'warden_lunge60_s37',
                         'warden_caught_s37', 'warden_withdraw_s37']),
    'ghost':  dict(box=256, fit=221, C=None, old=(18, 36, 494, 497), oldR=1.85,
                   tags=sum([[w] + ['ghost_%s_%s_s37' % (c, k) for k in ('taunt', 'sprint', 'strike', 'spook')]
                             for c, w in (('cyan', 'ghost_s37_cyan'), ('violet', 'ghost_s37_violet'),
                                          ('pink', 'ghost_s37_pink'), ('white', 'ghost_s37_white'))], [])),
}
# the ghost constant, derived from the shipped set the same way the other two were written down
_o = FAM['ghost']['old']
FAM['ghost']['C'] = (FAM['ghost']['fit'] / max(_o[2] - _o[0], _o[3] - _o[1])) * 2 * FAM['ghost']['oldR'] / FAM['ghost']['box']


def union(tags, dirs='DULR'):
    x0 = y0 = 10 ** 9; x1 = y1 = -1; n = 0
    for t in tags:
        for d in dirs:
            for p in sorted(glob.glob('output/fal/%s%s/f[0-9][0-9][0-9]-k.png' % (t, d))):
                a = np.asarray(Image.open(p).convert('RGBA'))
                ys, xs = np.where(a[..., 3] > 8)
                if not len(ys): continue
                x0 = min(x0, int(xs.min())); y0 = min(y0, int(ys.min()))
                x1 = max(x1, int(xs.max()) + 1); y1 = max(y1, int(ys.max()) + 1)
                n += 1
    return (x0, y0, x1, y1), n


if __name__ == '__main__':
    out = {}
    for fam, F in FAM.items():
        u, n = union(F['tags'])
        if fam == 'ghost':                       # R is the mirror of L: keep the box symmetric about 256
            half = max(256 - u[0], u[2] - 256)
            u = (256 - half, u[1], 256 + half, u[3])
        side = max(u[2] - u[0], u[3] - u[1])
        R = F['C'] * side * F['box'] / (F['fit'] * 2)
        oside = max(F['old'][2] - F['old'][0], F['old'][3] - F['old'][1])
        print('%-7s frames %4d  union %s  (was %s, side %d -> %d)' % (fam, n, list(u), list(F['old']), oside, side))
        print('          scale %.4f (was %.4f)   R %.4f -> %.4f    visible check %.8f vs %.8f'
              % (F['fit'] / side, F['fit'] / oside, F['oldR'], R,
                 (F['fit'] / side) * 2 * R / F['box'], F['C']))
        out[fam] = dict(union=list(u), side=side, R=round(R, 4), scale=round(F['fit'] / side, 4),
                        old=list(F['old']), oldR=F['oldR'], C=F['C'], frames=n)
    json.dump(out, open('output/s37/unions.json', 'w'), indent=2)

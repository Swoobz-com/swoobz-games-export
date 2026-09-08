"""foot-lines.py -- THE ONE SHADOW RULE'S ONLY INPUT.  (S38)

    python tools/foot-lines.py            # print the table
    python tools/foot-lines.py --write    # rewrite the ART_FOOT_FRAC block in js/xlplay.js

WHY THIS EXISTS.  Every actor's contact shadow is an ellipse whose TOP EDGE is meant to sit on
the sprite's own foot line -- that is the rule the thief has always had (base 0.90 cells, shadow
top 0.92) and it is what makes him stand on the board.  It was hand-written as one constant per
actor, and every re-render since S35 has moved the foot line underneath it: after S37d moved
HUNTER_ART_LIFT_CELLS 0.440 -> 0.1595 and HUNTER_ART_RADIUS_CELLS 1.9092 -> 1.9806 the warden's
feet reach 0.90 cells and his shadow's TOP was still at 0.658, i.e. the whole ellipse was behind
his body and nothing landed on the stone (cohesion-qc ground.drop -0.005).

So the foot line is MEASURED off the shipped sheets instead, per set and per facing, and the
engine derives the drop:

    footCells = -LIFT + (2 * footFrac - 1) * RADIUS_CELLS       (the sheet's own bottom)
    DROP      = footCells + RY * SIZE_FRAC                       (top edge on the foot line)

FOOT DEFINITION.  alpha > 0.75, eroded 2 px, on the 128 source tile -- the same body cohesion-qc
cuts its silhouette with (it resizes to the drawn side and erodes 1 px there; the two agree to
+-0.012 of a tile across all nine of its subjects, which is 0.04 cells).  Per (set, facing) the
MEDIAN over the set's frames is taken: the shadow must not bob with the walk, so it cannot be a
per-frame number, and the median is the pose the set spends its time in.
"""
import os, sys, json, re
import numpy as np
from PIL import Image
from scipy import ndimage

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(SM, 'assets')
BOX, COLS = 128, 6
DIRS = ('U', 'D', 'L', 'R')

SETS = [
    ('player', 'player', 'walk_%s.png', 12),
    ('player.idle_break', 'player-clips/idle_break', 'walk_%s.png', 30),
    ('player.hit', 'player-clips/hit', 'walk_%s.png', 72),
    ('player.celebrate', 'player-clips/celebrate', 'walk_%s.png', 30),
    ('hunter', 'hunter', 'walk_%s.png', 12),
    ('hunter.loom', 'hunter-loom', 'walk_%s.png', 12),
    ('hunter.search', 'hunter-clips/search', 'walk_%s.png', 30),
    ('hunter.lunge', 'hunter-clips/lunge', 'walk_%s.png', 60),
    ('hunter.caught', 'hunter-clips/caught', 'walk_%s.png', 30),
    ('hunter.withdraw', 'hunter-clips/withdraw', 'walk_%s.png', 30),
]
for _c in ('cyan', 'violet', 'pink', 'white'):
    SETS.append(('ghost', 'ghosts-small', _c + '_%s.png', 12))
    for _cl, _n in (('taunt', 30), ('sprint', 12), ('strike', 12), ('spook', 24)):
        SETS.append(('ghost.' + _cl, 'ghost-clips/' + _c + '/' + _cl, 'small_%s.png', _n))


def foot_frac(png, n):
    """median over the set's frames of the alpha>0.75 / erode-2 body bottom, as a tile fraction."""
    a = np.asarray(Image.open(png).convert('RGBA'), float)[..., 3] / 255
    out = []
    for f in range(n):
        r, c = f // COLS, f % COLS
        t = a[r*BOX:(r+1)*BOX, c*BOX:(c+1)*BOX]
        b = ndimage.binary_erosion(t > 0.75, np.ones((3, 3)), iterations=2)
        ys, _ = np.nonzero(b)
        if len(ys):
            out.append((ys.max() + 1) / float(BOX))
    return (float(np.median(out)), float(min(out)), float(max(out)), len(out)) if out else (None,)*4


# THE ENGINE ONLY GETS THE THREE WALK SETS. A contact shadow marks where the actor's GROUND
# CONTACT is, and a clip that leaves the ground (taunt, spook, lunge, hit) does not move it -- so
# the drop is the walk's foot line for that actor and facing, and it does not change when a clip
# takes over. The clip rows are printed for the record: they say by how much each clip's own body
# leaves the standing foot line, which is the number to look at if a clip ever reads unmoored.
WRITE_SETS = ('player', 'hunter', 'ghost')


def table():
    """{ set: { facing: footFrac } } -- one entry per set, the four ghost colours pooled."""
    acc = {}
    for tag, sub, pat, n in SETS:
        for k in DIRS:
            p = os.path.join(A, sub, pat % k)
            if not os.path.exists(p):
                continue
            med, lo, hi, cnt = foot_frac(p, n)
            if med is None:
                continue
            acc.setdefault(tag, {}).setdefault(k, []).append((med, lo, hi, cnt, os.path.relpath(p, SM)))
    out = {}
    for tag, per in acc.items():
        out[tag] = {k: round(float(np.median([v[0] for v in rows])), 4) for k, rows in per.items()}
    return out, acc


if __name__ == '__main__':
    t, acc = table()
    for tag in sorted(acc):
        for k in DIRS:
            if k not in acc[tag]:
                continue
            rows = acc[tag][k]
            print('%-20s %s  med %.4f  span %.4f..%.4f  (%d sheets, %d frames)'
                  % (tag, k, t[tag][k], min(r[1] for r in rows), max(r[2] for r in rows), len(rows), sum(r[3] for r in rows)))
    if '--write' in sys.argv:
        js = os.path.join(SM, 'js', 'xlplay.js')
        src = open(js, encoding='utf-8').read()
        w = {k: v for k, v in t.items() if k in WRITE_SETS}
        body = json.dumps(w, indent=2, sort_keys=True).replace('"', "'")
        body = '\n'.join('  ' + l for l in body.split('\n')).strip()
        new = re.sub(r'(/\* @generated tools/foot-lines\.py \*/\n  var ART_FOOT_FRAC = )[\s\S]*?(;\n)',
                     lambda m: m.group(1) + body + m.group(2), src, count=1)
        if new == src:
            print('\n  !! ART_FOOT_FRAC block not found in js/xlplay.js -- nothing written')
            sys.exit(1)
        open(js, 'w', encoding='utf-8', newline='\n').write(new)
        print('\n  wrote ART_FOOT_FRAC -> js/xlplay.js')

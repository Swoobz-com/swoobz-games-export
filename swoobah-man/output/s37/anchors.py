"""anchors.py  (S37: R is a REAL rendered direction, so it is gated like the other three)
"""
""" -- re-prove S34's anchor laws BYTE-IDENTICALLY on the shipped S35 sheets.

    python output/s35/anchors.py

  1  every clip's f0 == its family's WALK f0          (a clip cutting in never pops)
  2  every one-shot's f0 == its own last frame        (it hands back to the walk)
     -- ghost `sprint` is excluded BY DESIGN (it is a held run loop, S34)
  3  warden lunge f_last == caught f0                 (the one place the anchor is a DIFFERENT pose)
  4  the four ghost colours are >= dE00 20 apart at 40 px on the shipped small sheets
"""
import os, sys, json
import numpy as np
from PIL import Image
from skimage import color as skcolor

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
COLS = 6
FAILS = []


def tile(path, n, box):
    im = Image.open(path).convert('RGBA')
    c, r = n % COLS, n // COLS
    return np.asarray(im.crop((c * box, r * box, (c + 1) * box, (r + 1) * box))).astype(int)


def frames_of(d):
    return json.load(open(os.path.join(d, 'manifest.json')))['frames']


def cmp(a, b, label, tol=0):
    d = int(np.abs(a - b).max())
    ok = d <= tol
    print('  %-52s max |diff| %3d/255  %s' % (label, d, 'OK' if ok else 'FAIL'))
    if not ok: FAILS.append(label)
    return d


def family(walk_dir, clip_root, clips, box, dirs='DULR', tol=0, prefix=''):
    for d in dirs:
        w0 = tile(os.path.join(walk_dir, 'walk_%s.png' % d), 0, box)
        for c in clips:
            cd = os.path.join(clip_root, c)
            if not os.path.isdir(cd): continue
            p = os.path.join(cd, 'walk_%s.png' % d)
            n = frames_of(cd)
            f0, fl = tile(p, 0, box), tile(p, n - 1, box)
            if c != 'sprint':
                cmp(f0, w0, '%s%s/%s %s  f0 == walk f0' % (prefix, os.path.basename(clip_root), c, d), tol)
                cmp(f0, fl, '%s%s/%s %s  f0 == f%d' % (prefix, os.path.basename(clip_root), c, d, n - 1), tol)


print('THIEF')
family('assets/player', 'assets/player-clips', ['idle_break', 'hit', 'celebrate'], 128)
print('WARDEN')
family('assets/hunter', 'assets/hunter-clips', ['search', 'withdraw'], 128)
for d in 'DULR':
    lp = 'assets/hunter-clips/lunge/walk_%s.png' % d
    cp = 'assets/hunter-clips/caught/walk_%s.png' % d
    nl, nc = frames_of('assets/hunter-clips/lunge'), frames_of('assets/hunter-clips/caught')
    cmp(tile(lp, 0, 128), tile('assets/hunter/walk_%s.png' % d, 0, 128), 'hunter-clips/lunge %s f0 == walk f0' % d)
    cmp(tile(lp, nl - 1, 128), tile(cp, 0, 128), 'hunter lunge f%d == caught f0  %s' % (nl - 1, d))
    cmp(tile(cp, 0, 128), tile(cp, nc - 1, 128), 'hunter caught %s f0 == f%d' % (d, nc - 1))
print('GHOSTS')
for c in ('cyan', 'violet', 'pink', 'white'):
    family('assets/ghost-%s' % c, 'assets/ghost-clips/%s' % c,
           ['taunt', 'sprint', 'strike', 'spook'], 256, prefix=c + ' ')
    family('assets/ghost-%s' % c, 'assets/ghost-clips/%s' % c,
           ['taunt', 'sprint', 'strike', 'spook'], 256, prefix=c + ' ')

print('\nGHOST SEPARABILITY at 40 px (assets/ghosts-small)')
cols = ('cyan', 'violet', 'pink', 'white')
means = {}
for c in cols:
    im = Image.open('assets/ghosts-small/%s_D.png' % c).convert('RGBA').crop((0, 0, 128, 128)).resize((40, 40), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32) / 255
    rgb, m = a[..., :3], a[..., 3] > 0.78
    L = (rgb.max(-1) + rgb.min(-1)) / 2
    body = m & (L > 0.10) & (L < 0.92)
    means[c] = rgb[body].mean(0)
    print('  %-7s %s' % (c, '#%02x%02x%02x' % tuple(int(round(v * 255)) for v in means[c])))
worst = 1e9
for i, a in enumerate(cols):
    for b in cols[i + 1:]:
        de = float(skcolor.deltaE_ciede2000(skcolor.rgb2lab(means[a].reshape(1, 1, 3)),
                                            skcolor.rgb2lab(means[b].reshape(1, 1, 3)))[0, 0])
        worst = min(worst, de)
        print('    %-7s vs %-7s  dE00 %6.2f  %s' % (a, b, de, 'OK' if de >= 20 else 'FAIL (>=20)'))
        if de < 20: FAILS.append('dE00 %s-%s' % (a, b))
print('\nworst pair dE00 %.2f' % worst)
print('\n%d FAILURES' % len(FAILS))
for f in FAILS: print('  ', f)
sys.exit(1 if FAILS else 0)

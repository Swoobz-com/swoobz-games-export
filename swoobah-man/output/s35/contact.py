"""contact.py -- the LOOK gate for the S35 material pass.

    python output/s35/contact.py

Writes to output/art-qc/:
  cast-final-<who>.png     one row per set (walk + every clip): f0, three mid frames, f_last, at
                           64 px AND at the character's TRUE on-screen size
  cast-final-ghosts.png    the four colours side by side, walk f0 + each clip's extreme, true size
  cast-final-board.png     all six characters standing on a crop of the GRADED plate, true size

Every tile is drawn over the graded lane colour so what you see is what the board shows.
"""
import os, json
import numpy as np
from PIL import Image, ImageDraw

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
OUT = 'output/art-qc'
os.makedirs(OUT, exist_ok=True)
CELL = 19.185
LANE = (0x61, 0x2c, 0x41)
PLATE = 'characterpacman/board-plate-XL.png'

WHO = {
    'thief':  dict(walk='assets/player', clips=[('idle_break', 'assets/player-clips/idle_break'),
                                                ('hit', 'assets/player-clips/hit'),
                                                ('celebrate', 'assets/player-clips/celebrate')],
                   R=None, key='PLAYER'),
    'warden': dict(walk='assets/hunter', clips=[('loom', 'assets/hunter-loom'),
                                                ('search', 'assets/hunter-clips/search'),
                                                ('lunge', 'assets/hunter-clips/lunge'),
                                                ('caught', 'assets/hunter-clips/caught'),
                                                ('withdraw', 'assets/hunter-clips/withdraw')],
                   R=None, key='HUNTER'),
}
for c in ('cyan', 'violet', 'pink', 'white'):
    WHO['ghost_' + c] = dict(walk='assets/ghost-%s' % c,
                             clips=[(k, 'assets/ghost-clips/%s/%s' % (c, k)) for k in ('taunt', 'sprint', 'strike', 'spook')],
                             R=None, key='GHOST')


def radii():
    src = open('js/xlplay.js', encoding='utf8').read()
    import re
    def g(n):
        return float(re.search(r'var %s = ([0-9.]+)' % n, src).group(1))
    return {'PLAYER': g('PLAYER_ART_RADIUS_CELLS'), 'HUNTER': g('HUNTER_ART_RADIUS_CELLS'),
            'GHOST': g('GHOST_ART_RADIUS_CELLS')}


R = radii()


def tiles(d, idxs=None):
    m = json.load(open(os.path.join(d, 'manifest.json')))
    box, cols, n = m['box'], m['cols'], m['frames']
    im = Image.open(os.path.join(d, 'walk_D.png')).convert('RGBA')
    if idxs is None:
        idxs = [0, n // 4, n // 2, (3 * n) // 4, n - 1]
    out = []
    for f in idxs:
        c, r = f % cols, f // cols
        out.append((f, im.crop((c * box, r * box, (c + 1) * box, (r + 1) * box))))
    return out, n


def row(sets, size, label_w=150):
    """sets = [(label, [(idx, tile), ...])] -> one PIL image."""
    ncol = max(len(t) for _, t in sets)
    W = label_w + ncol * (size + 8) + 8
    H = len(sets) * (size + 20) + 8
    im = Image.new('RGB', (W, H), LANE)
    d = ImageDraw.Draw(im)
    for r, (lbl, ts) in enumerate(sets):
        y = 8 + r * (size + 20)
        d.text((6, y + size // 2), lbl, fill=(255, 255, 255))
        for c, (i, t) in enumerate(ts):
            x = label_w + c * (size + 8)
            tt = t.resize((size, size), Image.LANCZOS)
            im.paste(tt, (x, y), tt)
            d.text((x, y + size + 4), 'f%d' % i, fill=(220, 200, 200))
    return im


for who, W in WHO.items():
    if not os.path.isdir(W['walk']): continue
    drawn = int(round(2 * R[W['key']] * CELL))
    sets64, setsT = [], []
    for lbl, d in [('walk', W['walk'])] + W['clips']:
        if not os.path.isdir(d): continue
        ts, n = tiles(d)
        sets64.append(('%s (%d f)' % (lbl, n), ts))
        setsT.append(('%s (%d f)' % (lbl, n), ts))
    a = row(sets64, 64); b = row(setsT, drawn)
    im = Image.new('RGB', (max(a.width, b.width), a.height + b.height + 6), LANE)
    im.paste(a, (0, 0)); im.paste(b, (0, a.height + 6))
    im.save('%s/cast-final-%s.png' % (OUT, who))
    print('wrote', who, 'drawn', drawn)

# the four colours side by side, walk f0 + each clip's mid extreme, at TRUE size x3 for the eye
gd = int(round(2 * R['GHOST'] * CELL))
rows = []
for k, idx in (('walk', 0), ('taunt', 14), ('sprint', 0), ('strike', 4), ('spook', 10)):
    ts = []
    for c in ('cyan', 'violet', 'pink', 'white'):
        d = 'assets/ghost-%s' % c if k == 'walk' else 'assets/ghost-clips/%s/%s' % (c, k)
        if not os.path.isdir(d): continue
        t, n = tiles(d, [min(idx, json.load(open(d + '/manifest.json'))['frames'] - 1)])
        ts.append((t[0][0], t[0][1]))
    rows.append((k, ts))
im = row(rows, gd)
im.resize((im.width * 3, im.height * 3), Image.NEAREST).save('%s/cast-final-ghosts.png' % OUT)
print('wrote ghosts')

# all six on a crop of the GRADED plate, true size
plate = Image.open(PLATE).convert('RGB').crop((900, 700, 1900, 1000))
cast = [('thief', 'assets/player', 'PLAYER'), ('warden', 'assets/hunter', 'HUNTER')] + \
       [('ghost ' + c, 'assets/ghost-%s' % c, 'GHOST') for c in ('cyan', 'violet', 'pink', 'white')]
x = 40
for lbl, d, key in cast:
    if not os.path.isdir(d): continue
    t, _ = tiles(d, [0])
    s = int(round(2 * R[key] * CELL))
    tt = t[0][1].resize((s, s), Image.LANCZOS)
    plate.paste(tt, (x, 150 - s // 2), tt)
    x += s + 60
plate.resize((plate.width * 2, plate.height * 2), Image.LANCZOS).save('%s/cast-final-board.png' % OUT)
print('wrote board composite')

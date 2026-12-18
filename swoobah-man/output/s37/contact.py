"""contact.py -- the LOOK gate for the S37 light pass.

    python output/s37/contact.py

Writes to output/art-qc/:
  cast-final-s37-<who>.png     one row per set (walk + every clip): f0, three mid frames, f_last, at
                               64 px AND at the character's TRUE on-screen size
  cast-final-s37-board.png     all six on a crop of the GRADED plate that has LAVA IN FRAME, at true
                               size. The lava has to be in the crop: the whole pass is "is this body
                               lit by the thing that lights the cobbles", and the cobbles' own warm
                               bounce is the only honest reference for it.
  ghost-white-vs-lava-2x.png   the white ghost one square from open lava -- the exact crop the
                               cohesion review used to say "not one photon of it lands on the ghost".
  taunt-reads-5f.png           four walk frames and ONE taunt frame, in a row, at true size. If the
                               taunt is not instantly the odd one out, item 4 is not done.
"""
import os, json, re
import numpy as np
from PIL import Image, ImageDraw

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
OUT = 'output/art-qc'
os.makedirs(OUT, exist_ok=True)
CELL = 19.185                      # plate px per board cell at plate scale (S35's number)
LANE = (0x61, 0x2c, 0x41)
PLATE = 'characterpacman/board-plate-XL.png'

WHO = {
    'thief':  dict(walk='assets/player', clips=[('idle_break', 'assets/player-clips/idle_break'),
                                                ('hit', 'assets/player-clips/hit'),
                                                ('celebrate', 'assets/player-clips/celebrate')], key='PLAYER'),
    'warden': dict(walk='assets/hunter', clips=[('loom', 'assets/hunter-loom'),
                                                ('search', 'assets/hunter-clips/search'),
                                                ('lunge', 'assets/hunter-clips/lunge'),
                                                ('caught', 'assets/hunter-clips/caught'),
                                                ('withdraw', 'assets/hunter-clips/withdraw')], key='HUNTER'),
}
for c in ('cyan', 'violet', 'pink', 'white'):
    WHO['ghost_' + c] = dict(walk='assets/ghost-%s' % c,
                             clips=[(k, 'assets/ghost-clips/%s/%s' % (c, k)) for k in ('taunt', 'sprint', 'strike', 'spook')],
                             key='GHOST')


def radii():
    src = open('js/xlplay.js', encoding='utf8').read()
    def g(n): return float(re.search(r'var %s = ([0-9.]+)' % n, src).group(1))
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
    ncol = max(len(t) for _, t in sets)
    im = Image.new('RGB', (label_w + ncol * (size + 8) + 8, len(sets) * (size + 20) + 8), LANE)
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


def lava_crop(w=1100, h=340, want=0.22):
    """Find a window of the graded plate whose lava fraction is closest to `want` -- so the contact
    sheet always has the world's own light source in the same picture as the cast."""
    im = Image.open(PLATE).convert('RGB')
    a = np.asarray(im).astype(np.float32) / 255
    mx, mn = a.max(-1), a.min(-1)
    L = (mx + mn) / 2
    d = mx - mn
    S = np.where(d < 1e-8, 0.0, d / np.maximum(1 - np.abs(2 * L - 1), 1e-8))
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    Hh = np.where((mx == r), ((g - b) / np.maximum(d, 1e-8)) % 6,
         np.where((mx == g), (b - r) / np.maximum(d, 1e-8) + 2, (r - g) / np.maximum(d, 1e-8) + 4)) * 60 % 360
    hot = ((Hh <= 45) & (S >= 0.45) & (L >= 0.20)).astype(np.float32)
    best, bx, by = 9.9, 900, 700
    for y in range(200, im.height - h, 60):
        for x in range(200, im.width - w, 80):
            f = float(hot[y:y + h, x:x + w].mean())
            if abs(f - want) < best: best, bx, by = abs(f - want), x, y
    return im.crop((bx, by, bx + w, by + h)), (bx, by), want + best


if __name__ == '__main__':
    for who, W in WHO.items():
        if not os.path.isdir(W['walk']): continue
        drawn = int(round(2 * R[W['key']] * CELL))
        sets = []
        for lbl, d in [('walk', W['walk'])] + W['clips']:
            if not os.path.isdir(d): continue
            ts, n = tiles(d)
            sets.append(('%s (%d f)' % (lbl, n), ts))
        a = row(sets, 64); b = row(sets, drawn)
        im = Image.new('RGB', (max(a.width, b.width), a.height + b.height + 6), LANE)
        im.paste(a, (0, 0)); im.paste(b, (0, a.height + 6))
        im.save('%s/cast-final-s37-%s.png' % (OUT, who))
        print('wrote', who, 'drawn', drawn, 'px')

    plate, at, frac = lava_crop()
    cast = [('thief', 'assets/player', 'PLAYER'), ('warden', 'assets/hunter', 'HUNTER')] + \
           [('ghost ' + c, 'assets/ghost-%s' % c, 'GHOST') for c in ('cyan', 'violet', 'pink', 'white')]
    x = 40
    for lbl, d, key in cast:
        if not os.path.isdir(d): continue
        t, _ = tiles(d, [0])
        s = int(round(2 * R[key] * CELL))
        tt = t[0][1].resize((s, s), Image.LANCZOS)
        plate.paste(tt, (x, 180 - s // 2), tt)
        x += s + 90
    plate.resize((plate.width * 2, plate.height * 2), Image.LANCZOS).save('%s/cast-final-s37-board.png' % OUT)
    print('wrote board composite at plate', at, 'lava fraction %.3f' % frac)

    # the white ghost next to open lava, 2x
    im = Image.open(PLATE).convert('RGB')
    a = np.asarray(im).astype(np.float32) / 255
    mx, mn = a.max(-1), a.min(-1)
    Ll = (mx + mn) / 2
    dd = mx - mn
    Ss = np.where(dd < 1e-8, 0.0, dd / np.maximum(1 - np.abs(2 * Ll - 1), 1e-8))
    r_, g_, b_ = a[..., 0], a[..., 1], a[..., 2]
    Hh = np.where((mx == r_), ((g_ - b_) / np.maximum(dd, 1e-8)) % 6,
         np.where((mx == g_), (b_ - r_) / np.maximum(dd, 1e-8) + 2, (r_ - g_) / np.maximum(dd, 1e-8) + 4)) * 60 % 360
    hot = (Hh <= 45) & (Ss >= 0.45) & (Ll >= 0.20)
    # a 260x260 window whose LEFT half is lava and whose right half is cobble
    best, bx, by = -1, 900, 700
    for y in range(200, im.height - 260, 40):
        for x in range(200, im.width - 260, 40):
            l = hot[y:y + 260, x:x + 130].mean(); rr = hot[y:y + 260, x + 130:x + 260].mean()
            sc = l - rr
            if sc > best: best, bx, by = sc, x, y
    crop = im.crop((bx, by, bx + 260, by + 260))
    t, _ = tiles('assets/ghost-white', [0])
    s = int(round(2 * R['GHOST'] * CELL))
    tt = t[0][1].resize((s, s), Image.LANCZOS)
    crop.paste(tt, (150 - s // 2, 130 - s // 2), tt)
    crop.resize((520, 520), Image.LANCZOS).save('%s/ghost-white-vs-lava-2x.png' % OUT)
    print('wrote white-vs-lava at', (bx, by), 'lava split %.2f' % best)

    # the taunt has to be the odd one out in five frames at true size
    gd = int(round(2 * R['GHOST'] * CELL))
    wt, _ = tiles('assets/ghost-cyan', [0, 3, 6, 9])
    tt5, _ = tiles('assets/ghost-clips/cyan/taunt', [14])
    seq = [wt[0], wt[1], tt5[0], wt[2], wt[3]]
    im = Image.new('RGB', (5 * (gd + 10) + 10, gd + 34), LANE)
    d = ImageDraw.Draw(im)
    for i, (fi, t) in enumerate(seq):
        x = 10 + i * (gd + 10)
        z = t.resize((gd, gd), Image.LANCZOS)
        im.paste(z, (x, 10), z)
        d.text((x, gd + 14), ['walk', 'walk', 'TAUNT', 'walk', 'walk'][i], fill=(230, 210, 210))
    im.resize((im.width * 4, im.height * 4), Image.NEAREST).save('%s/taunt-reads-5f.png' % OUT)
    print('wrote taunt strip, ghost drawn', gd, 'px')

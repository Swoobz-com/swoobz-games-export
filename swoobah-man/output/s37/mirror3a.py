"""mirror3a.py -- camera gate 3a, reproduced on the SHEETS.

    python output/s37/mirror3a.py [--before]

3a asks: is the L still, and the R still MIRRORED, the same picture on the body? It measures
mean |diff| of the drawn LUMINANCE over the intersection of the two body masks, with the mirror taken
about the box's TRUE (fractional) vertical axis and resampled linearly, so a half-pixel phase cannot
masquerade as a content difference. Floor: < 8.

This is the same arithmetic on the tile the engine blits, which is where the content actually lives:
  * luminance   0.2126 R + 0.7152 G + 0.0722 B of the UNPREMULTIPLIED tile
  * body        alpha > 200/255 on BOTH sides after the mirror (the gate's `mL & mRm`)
  * mirror axis the sub-pixel centroid of the L body's alpha, exactly the gate's `cxL` idea -- the
                sprite is drawn at a fractional x, and both sheets must be judged on the same axis
No Chrome: the gate photographs the board, this reads the source of those pixels.
"""
import os, sys, json, glob
import numpy as np
from PIL import Image

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
BEFORE = '--before' in sys.argv


def lum(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def mirror_about(im, cx):
    w = im.shape[1]
    j = np.arange(w)
    p = 2 * cx - j - 1
    p0 = np.floor(p).astype(int)
    f = (p - p0)
    f = f[None, :, None] if im.ndim == 3 else f[None, :]
    p0c = np.clip(p0, 0, w - 1); p1c = np.clip(p0 + 1, 0, w - 1)
    return im[:, p0c] * (1 - f) + im[:, p1c] * f


def tile(path, n, box):
    im = Image.open(path).convert('RGBA')
    c, r = n % 6, n // 6
    a = np.asarray(im.crop((c * box, r * box, (c + 1) * box, (r + 1) * box))).astype(np.float64)
    return a[..., :3], a[..., 3]


def pair(dirpath, n=0, before_key=None):
    if BEFORE and before_key:
        pL = 'output/s37/before-R/%s_L.png' % before_key
        pR = 'output/s37/before-R/%s_R.png' % before_key
        box = json.load(open(os.path.join(dirpath, 'manifest.json')))['box']
    else:
        pL, pR = os.path.join(dirpath, 'walk_L.png'), os.path.join(dirpath, 'walk_R.png')
        box = json.load(open(os.path.join(dirpath, 'manifest.json')))['box']
    if not (os.path.exists(pL) and os.path.exists(pR)): return None
    rgbL, aL = tile(pL, n, box)
    rgbR, aR = tile(pR, n, box)
    mL = aL > 200
    if not mL.any(): return None
    # THE MIRROR AXIS IS THE TILE'S DRAWN CENTRE, NOT THE BODY'S BBOX CENTRE. The gate takes it from
    # box_of(S['L']) -- the board SQUARE the sprite is drawn on -- and build-sheets.py pastes every
    # tile at ox = (BOX - tw)//2, so on the sheet that same axis is ox + tw/2. Using the body's own
    # bbox centre instead reads 20-42 mean|diff| and IoU 0.88 on sheets where R is literally a flipped
    # copy of L: a wrong axis manufactures the whole difference, which is worth knowing before
    # believing any number this script prints.
    man = json.load(open(os.path.join(dirpath, 'manifest.json')))
    tw = man['source']['L']['tile_wh'][0]
    ox = (box - tw) // 2
    cx = ox + tw / 2.0
    iRm = mirror_about(rgbR, cx)
    mRm = mirror_about((aR > 200).astype(np.float64), cx) > 0.5
    both = mL & mRm
    if not both.any(): return None
    d = float(np.mean(np.abs(lum(rgbL)[both] - lum(iRm)[both])))
    # silhouette agreement, the shape half of the question
    inter = (mL & mRm).sum(); union = (mL | mRm).sum()
    return d, float(inter) / float(union), int(both.sum())


def pair_files(pL, pR, box, tw):
    rgbL, aL = tile(pL, 0, box)
    rgbR, aR = tile(pR, 0, box)
    mL = aL > 200
    cx = (box - tw) // 2 + tw / 2.0
    iRm = mirror_about(rgbR, cx)
    mRm = mirror_about((aR > 200).astype(np.float64), cx) > 0.5
    both = mL & mRm
    if not both.any(): return 999.0, 0.0, 0.0, 0.0
    d = float(np.mean(np.abs(lum(rgbL)[both] - lum(iRm)[both])))
    iou = float((mL & mRm).sum()) / float((mL | mRm).sum())
    ysL, xsL = np.where(mL); ysR, xsR = np.where(mRm)
    dcx = abs(xsL.mean() - xsR.mean()); dcy = abs(ysL.mean() - ysR.mean())
    return d, iou, dcx, dcy


SETS = [('thief walk', 'assets/player', 'assets_player'),
        ('thief idle_break', 'assets/player-clips/idle_break', 'thief_idle_break'),
        ('thief hit', 'assets/player-clips/hit', 'thief_hit'),
        ('thief celebrate', 'assets/player-clips/celebrate', 'thief_celebrate'),
        ('warden walk', 'assets/hunter', 'assets_hunter'),
        ('warden loom', 'assets/hunter-loom', 'assets_hunter-loom'),
        ('warden search', 'assets/hunter-clips/search', 'warden_search'),
        ('warden lunge', 'assets/hunter-clips/lunge', 'warden_lunge'),
        ('warden caught', 'assets/hunter-clips/caught', 'warden_caught'),
        ('warden withdraw', 'assets/hunter-clips/withdraw', 'warden_withdraw')]
for c in ('cyan', 'violet', 'pink', 'white'):
    SETS.append(('ghost %s walk' % c, 'assets/ghost-%s' % c, 'assets_ghost-%s' % c))
    for k in ('taunt', 'sprint', 'strike', 'spook'):
        SETS.append(('ghost %s %s' % (c, k), 'assets/ghost-clips/%s/%s' % (c, k), 'ghost_%s_%s' % (c, k)))

print('3a ON THE SHEETS  ·  L vs MIRRORED R, frame 0, mean |luminance diff| on the shared body')
print('%-22s %10s %10s %9s' % ('set', 'mean|diff|', 'IoU', 'body px'))
print('-' * 56)
worst = 0.0; worstn = ''
rows = []
for name, d, key in SETS:
    r = pair(d, 0, key)
    if r is None:
        print('%-22s MISSING' % name); continue
    dd, iou, n = r
    rows.append((name, dd, iou))
    if dd > worst: worst, worstn = dd, name
    print('%-22s %10.2f %10.4f %9d' % (name, dd, iou, n))
print('-' * 56)
print('WORST  %.2f  (%s)   ·  gate 3a floor is < 8' % (worst, worstn))
print('walk sheets only: %s' % ' · '.join('%s %.2f' % (n.split()[0] + ('' if 'ghost' not in n else '/' + n.split()[1]), v)
                                          for n, v, _ in rows if n.endswith('walk')))
print('min IoU %.4f' % min(r[2] for r in rows))


# ---------------------------------------------------------------- the MUST-FAIL controls
# 3a exists to catch a BROKEN R sheet. With a directional rig the honest question is no longer
# "are L and mirrored R the same picture" (they are not, by design) but "is R the same CHARACTER,
# the same SIZE, in the same PLACE". These are the numbers a broken sheet actually produces.
print('')
print('MUST-FAIL CONTROLS  ·  what a WRONG R sheet measures')
print('%-46s %10s %8s %7s %7s' % ('control', 'mean|diff|', 'IoU', 'dcx', 'dcy'))
print('-' * 84)
import json as _json
_gm = _json.load(open('assets/ghost-cyan/manifest.json'))
_gbox, _gtw = _gm['box'], _gm['source']['L']['tile_wh'][0]
_pm = _json.load(open('assets/player/manifest.json'))
_pbox, _ptw = _pm['box'], _pm['source']['L']['tile_wh'][0]
for lbl, pL, pR, box, tw in (
        ('cyan L vs cyan R (the shipped pair)', 'assets/ghost-cyan/walk_L.png', 'assets/ghost-cyan/walk_R.png', _gbox, _gtw),
        ('cyan L vs PINK R (wrong colour)', 'assets/ghost-cyan/walk_L.png', 'assets/ghost-pink/walk_R.png', _gbox, _gtw),
        ('cyan L vs cyan U (wrong facing)', 'assets/ghost-cyan/walk_L.png', 'assets/ghost-cyan/walk_U.png', _gbox, _gtw),
        ('cyan L vs cyan D (wrong facing)', 'assets/ghost-cyan/walk_L.png', 'assets/ghost-cyan/walk_D.png', _gbox, _gtw),
        ('cyan L vs cyan SPRINT R (wrong clip)', 'assets/ghost-cyan/walk_L.png', 'assets/ghost-clips/cyan/sprint/walk_R.png', _gbox, _gtw),
        ('thief L vs thief R (the shipped pair)', 'assets/player/walk_L.png', 'assets/player/walk_R.png', _pbox, _ptw),
        ('thief L vs WARDEN R (wrong character)', 'assets/player/walk_L.png', 'assets/hunter/walk_R.png', _pbox, _ptw),
        ('thief L vs thief U (wrong facing)', 'assets/player/walk_L.png', 'assets/player/walk_U.png', _pbox, _ptw)):
    if not (os.path.exists(pL) and os.path.exists(pR)): continue
    d, iou, dcx, dcy = pair_files(pL, pR, box, tw)
    print('%-46s %10.2f %8.4f %7.2f %7.2f' % (lbl, d, iou, dcx, dcy))

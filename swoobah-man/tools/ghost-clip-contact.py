"""ghost-clip-contact.py -- the LOOK gate for the ghost clips (S34).

Reads the 128-box sheets the engine actually draws (assets/ghost-clips/<colour>/<clip>/small_<DIR>.png)
and lays out, per clip:

  row A   every 3rd D frame at 64 px box
  row B   the same frames at the TRUE on-screen box (57 px: the body fills 0.697 of the shared box, so
          a 57 px box is the ~40 px body the board shows -- the size every "does it read?" call is made at)
  row C   f0 next to the LAST frame (the anchor-lock panel: a one-shot must close on its own first frame)
  row D   f0 next to the WALK sheet's f0 (the hand-over panel: a clip that starts anywhere else pops)

and one cross-colour panel per clip (the same frame in cyan / violet / pink / white).

    python tools/ghost-clip-contact.py [clip ...]      -> output/blender/ghost_clips/contact-<clip>.png
                                                          output/blender/ghost_clips/colours-<clip>.png
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw

BOX = 128; COLS = 6
COLOURS = ['cyan', 'violet', 'pink', 'white']
FRAMES = {'taunt': 30, 'sprint': 12, 'strike': 12, 'spook': 24}
OUT = 'output/blender/ghost_clips'
BG = (26, 22, 32, 255)
TRUE_BOX = 57          # 0.697 body fill * 57 = 40 px body, the board's read size


def tile(path, i, size=None):
    im = Image.open(path).convert('RGBA')
    r, c = divmod(i, COLS)
    t = im.crop((c * BOX, r * BOX, c * BOX + BOX, r * BOX + BOX))
    return t.resize((size, size), Image.LANCZOS) if size and size != BOX else t


def strip(tiles, size, pad=6, labels=None):
    w = len(tiles) * (size + pad) + pad
    im = Image.new('RGBA', (w, size + pad * 2 + (12 if labels else 0)), BG)
    d = ImageDraw.Draw(im)
    for i, t in enumerate(tiles):
        x = pad + i * (size + pad)
        im.alpha_composite(t, (x, pad))
        if labels:
            d.text((x + 2, size + pad + 1), labels[i], fill=(200, 200, 210, 255))
    return im


def stack(rows, pad=8, titles=None):
    w = max(r.width for r in rows) + pad * 2
    h = sum(r.height + pad for r in rows) + pad + (14 * len(rows) if titles else 0)
    im = Image.new('RGBA', (w, h), BG)
    d = ImageDraw.Draw(im)
    y = pad
    for i, r in enumerate(rows):
        if titles:
            d.text((pad, y), titles[i], fill=(255, 210, 120, 255)); y += 14
        im.alpha_composite(r, (pad, y)); y += r.height + pad
    return im


def contact(clip):
    n = FRAMES[clip]
    src = f'assets/ghost-clips/cyan/{clip}/small_D.png'
    walk = 'assets/ghosts-small/cyan_D.png'
    idx = list(range(0, n, 3))
    if idx[-1] != n - 1: idx.append(n - 1)
    a = strip([tile(src, i, 64) for i in idx], 64, labels=['f%d' % i for i in idx])
    b = strip([tile(src, i, TRUE_BOX) for i in idx], TRUE_BOX, labels=['f%d' % i for i in idx])
    c = strip([tile(src, 0, 96), tile(src, n - 1, 96)], 96, labels=['f0', 'f%d' % (n - 1)])
    e = strip([tile(src, 0, 96), tile(walk, 0, 96)], 96, labels=['clip f0', 'walk f0'])
    im = stack([a, b, c, e], titles=[
        f'{clip}  D  every 3rd frame @ 64 px box',
        f'{clip}  D  TRUE on-screen ({TRUE_BOX} px box = ~40 px body)',
        'ANCHOR LOCK  f0 vs last frame',
        'HAND-OVER  clip f0 vs walk f0'])
    os.makedirs(OUT, exist_ok=True)
    im.convert('RGB').save(f'{OUT}/contact-{clip}.png')
    print('wrote', f'{OUT}/contact-{clip}.png')


def colours(clip, frame=None):
    n = FRAMES[clip]
    f = n // 2 if frame is None else frame
    have = [c for c in COLOURS if os.path.exists(f'assets/ghost-clips/{c}/{clip}/small_D.png')]
    row = strip([tile(f'assets/ghost-clips/{c}/{clip}/small_D.png', f, 96) for c in have], 96, labels=have)
    im = stack([row], titles=[f'{clip}  frame {f}  in all {len(have)} colours'])
    os.makedirs(OUT, exist_ok=True)
    im.convert('RGB').save(f'{OUT}/colours-{clip}.png')
    print('wrote', f'{OUT}/colours-{clip}.png')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    for clip in (args or list(FRAMES)):
        contact(clip); colours(clip)

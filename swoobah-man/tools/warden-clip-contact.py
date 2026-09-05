"""warden-clip-contact.py -- the LOOK gate for the warden's clips (S34 R6).

One contact sheet per clip, over the SHIPPED sheet (assets/hunter-clips/<clip>/walk_D.png), so what is
judged is the thing the engine draws and not a render:

  row 1  every 3rd D frame at 64 px          -- the beat, big enough to see what the pose is
  row 2  the same frames at 44 px            -- the TRUE on-screen size of the warden on this board
                                                (1.38 squares x ~32 px/square). The S32 law: a beat that
                                                does not read here does not exist.
  row 3  f0 | f29 | |f0-f29| x4              -- the anchor test, and its mean absolute difference
  row 4  clip f0 | walk f0 | |diff| x4       -- does the clip hand back to the walk sheet without a pop

    python tools/warden-clip-contact.py [clip ...]      -> output/blender/warden_clips/contact-<clip>.png
"""
import os, sys, json, io
import numpy as np
from PIL import Image, ImageDraw

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(SM, 'output', 'blender', 'warden_clips')
BOX, COLS = 256, 6
BIG, SMALL = 64, 44          # 44 px = the warden's real on-screen height on the 1600x900 board
PAD, MARGIN, LABEL = 6, 10, 16
BG = (26, 20, 30, 255)       # the board's own dark lane, so the alpha edge is judged over the real ground


def tiles(path):
    im = np.asarray(Image.open(path).convert('RGBA'))
    return [im[(i // COLS) * BOX:(i // COLS) * BOX + BOX, (i % COLS) * BOX:(i % COLS) * BOX + BOX] for i in range(30)]


def over_bg(a, size):
    t = Image.fromarray(a, 'RGBA').resize((size, size), Image.LANCZOS)
    bg = Image.new('RGBA', (size, size), BG)
    return Image.alpha_composite(bg, t)


def diff_panel(a, b, size):
    d = np.abs(a.astype(np.int16) - b.astype(np.int16)).sum(axis=2)
    d = np.clip(d * 4, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack([d, d, d, np.full_like(d, 255)]), 'RGBA').resize((size, size), Image.NEAREST)


def mad(a, b):
    return float(np.abs(a.astype(np.float64) - b.astype(np.float64)).mean())


def contact(clip):
    cl = tiles(os.path.join(SM, 'assets', 'hunter-clips', clip, 'walk_D.png'))
    wk = tiles(os.path.join(SM, 'assets', 'hunter', 'walk_D.png'))
    picks = list(range(0, 30, 3))
    w = MARGIN * 2 + max(len(picks) * (BIG + PAD), 6 * (BIG + PAD))
    rows = [BIG, BIG, BIG, BIG]
    h = MARGIN * 2 + sum(r + PAD + LABEL for r in rows)
    im = Image.new('RGBA', (w, h), (12, 10, 14, 255))
    dr = ImageDraw.Draw(im)
    y = MARGIN

    dr.text((MARGIN, y), f'{clip}  -  every 3rd D frame at {BIG} px', fill=(220, 210, 200))
    y += LABEL
    for i, f in enumerate(picks):
        im.paste(over_bg(cl[f], BIG), (MARGIN + i * (BIG + PAD), y))
        dr.text((MARGIN + i * (BIG + PAD) + 2, y + BIG - 11), f'{f}', fill=(255, 190, 120))
    y += BIG + PAD

    dr.text((MARGIN, y), f'the same frames at {SMALL} px  =  TRUE ON-SCREEN SIZE', fill=(220, 210, 200))
    y += LABEL
    for i, f in enumerate(picks):
        im.paste(over_bg(cl[f], SMALL), (MARGIN + i * (BIG + PAD), y + (BIG - SMALL) // 2))
    y += BIG + PAD

    m1 = mad(cl[0], cl[29])
    dr.text((MARGIN, y), f'ANCHOR  f0 | f29 | |f0-f29| x4      mean abs diff {m1:.4f}/255', fill=(220, 210, 200))
    y += LABEL
    im.paste(over_bg(cl[0], BIG), (MARGIN, y))
    im.paste(over_bg(cl[29], BIG), (MARGIN + BIG + PAD, y))
    im.paste(diff_panel(cl[0], cl[29], BIG), (MARGIN + 2 * (BIG + PAD), y))
    y += BIG + PAD

    m2 = mad(cl[0], wk[0])
    dr.text((MARGIN, y), f'HANDOFF  clip f0 | walk f0 | |diff| x4      mean abs diff {m2:.4f}/255', fill=(220, 210, 200))
    y += LABEL
    im.paste(over_bg(cl[0], BIG), (MARGIN, y))
    im.paste(over_bg(wk[0], BIG), (MARGIN + BIG + PAD, y))
    im.paste(diff_panel(cl[0], wk[0], BIG), (MARGIN + 2 * (BIG + PAD), y))

    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, f'contact-{clip}.png')
    im.save(p)
    return {'clip': clip, 'f0_vs_f29_mad': round(m1, 5), 'f0_vs_walk_f0_mad': round(m2, 5), 'sheet': p}


def anchors():
    """The anchor law as NUMBERS, in every direction, over the shipped sheets. 0.0 is byte-identical."""
    A = {}
    for d in 'DULR':
        cl = {c: tiles(os.path.join(SM, 'assets', 'hunter-clips', c, 'walk_%s.png' % d))
              for c in ('search', 'lunge', 'caught', 'withdraw')}
        wk = tiles(os.path.join(SM, 'assets', 'hunter', 'walk_%s.png' % d))
        A[d] = {
            'search f0==f29': round(mad(cl['search'][0], cl['search'][29]), 5),
            'caught f0==f29': round(mad(cl['caught'][0], cl['caught'][29]), 5),
            'withdraw f0==f29': round(mad(cl['withdraw'][0], cl['withdraw'][29]), 5),
            'lunge f29==caught f0': round(mad(cl['lunge'][29], cl['caught'][0]), 5),
            'search f0==walk f0': round(mad(cl['search'][0], wk[0]), 5),
            'lunge f0==walk f0': round(mad(cl['lunge'][0], wk[0]), 5),
            'withdraw f0==walk f0': round(mad(cl['withdraw'][0], wk[0]), 5),
        }
    return A


if __name__ == '__main__':
    clips = sys.argv[1:] or ['search', 'lunge', 'caught', 'withdraw']
    rep = {'sheets': [contact(c) for c in clips],
           'anchors_mean_abs_diff_per_255': anchors(),
           'note': ('lunge f0 is the walk rest pose and lunge f29 is the CAUGHT ANCHOR, which is why the '
                    'lunge is the one clip whose f0 and f29 differ: it hands over to the caught loop, and '
                    'that seam is the row that must read 0.0.')}
    print(json.dumps(rep, indent=1))
    with io.open(os.path.join(OUT, 'REPORT.json'), 'w', encoding='utf-8', newline=chr(10)) as f:
        f.write(json.dumps(rep, indent=1))

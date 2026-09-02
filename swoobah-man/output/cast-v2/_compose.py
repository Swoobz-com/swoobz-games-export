"""Compose the SESSION 30 cast boards from the camera output. Nothing resampled
except where a label says so; every board tile is pasted at its native size.

    python output/cast-v2/_compose.py

Writes:
  output/cast-v2/LINEUP.png      the six characters, front view, 256 px each, on basalt + on a board crop
  output/cast-v2/CAST-V2.png     rows per character: quad-near + quad-far at 0.70 (optD) and 0.91 (optD-x13),
                                 plus the Pixel 7 crop; the sprite contact sheet on the left
  output/cast-v2/CAST-V2-1x.png  desktop crop-near at TRUE 1:1 for main/chaser/ghost (4x zoom undone by BOX/4)
"""
import json, os
from PIL import Image, ImageDraw, ImageFont

OUT = 'output/cast-v2/'
D = OUT + 'optD/'
BG = (18, 16, 22, 255)
INK = (232, 228, 240, 255)
DIM = (150, 144, 165, 255)


def font(sz):
    for f in ('C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


def load(p):
    return Image.open(p).convert('RGBA')


def lineup():
    names = [('main', 'SWOOBAH MAN\nde speler'), ('chaser', 'THE BUSTER\nde hunter, loopt'),
             ('ghost1', 'MONSTER 1\ncyaan, vliegt'), ('ghost2', 'MONSTER 2\nviolet'),
             ('ghost3', 'MONSTER 3\nroze'), ('ghost4', 'MONSTER 4\nwit')]
    COL = 260; W = 1600; x_off = (W - 6 * COL) // 2
    STRIP = (0, 560, 1600, 860)   # a 300 px band of the desktop shot: lower ring road, lava, stone
    im = Image.new('RGBA', (W, 50 + 256 + 64 + 34 + 300 + 30), BG)
    d = ImageDraw.Draw(im)
    d.text((x_off, 12), 'DE CAST  -  front view, 256 px sprite-contract, dezelfde camera (60 graden van boven), een licht', font=font(22), fill=INK)
    for i, (n, lab) in enumerate(names):
        x = x_off + i * COL + 2
        im.alpha_composite(load(D + n + '_D.png'), (x, 50))
        d.multiline_text((x + 8, 50 + 256 + 4), lab, font=font(17), fill=DIM, spacing=2)
    y0 = 50 + 256 + 64
    d.text((x_off, y0 + 4), 'dezelfde zes op een strook van het echte bord, op 2x de bordmaat (76 px = HUD-portret) -- de bordmaat zelf staat op CAST-V2.png', font=font(15), fill=DIM)
    y0 += 34
    plate = load(OUT + 'optD-desktop.png').crop(STRIP)
    im.alpha_composite(plate, (0, y0))
    dia = 76
    for i, (n, lab) in enumerate(names):
        s = load(D + n + '_D.png').resize((dia, dia), Image.LANCZOS)
        im.alpha_composite(s, (x_off + i * COL + COL // 2 - dia // 2, y0 + 138 - dia // 2))
    im.save(OUT + 'LINEUP.png')
    return im.size


def measure(tag):
    m = json.load(open(OUT + tag + '-measure.json'))
    return {x['pos']: x for x in m['desktop']['measured']}, {x['pos']: x for x in m['pixel7']['measured']}


def cast_board():
    rows = [('main', 'near', 'far', 'SPELER  0.70 -> 0.91'),
            ('chaser', 'c-near', 'c-far', 'HUNTER  0.78 -> 1.01'),
            ('ghost1', 'g1-left', 'g4-top', 'MONSTER  cyaan (links) / wit (rechts)'),
            ('ghost2', 'g2-house', 'g3-right', 'MONSTER  violet / roze')]
    sheet = load(OUT + 'optD-sheet.png').resize((512, 768), Image.LANCZOS)
    tiles = []
    for who, p1, p2, lab in rows:
        r = []
        for tag in ('optD', 'optD-x13'):
            a = load(OUT + f'{tag}-quad-{p1}.png'); b = load(OUT + f'{tag}-quad-{p2}.png')
            r.append((tag, a, b))
        tiles.append((lab, r))
    md, mp = measure('optD'); xd, xp = measure('optD-x13')
    colw = max(t[1][0][1].width + t[1][0][2].width for t in tiles) + 40
    H = 60 + sum(max(t[1][0][1].height, t[1][0][2].height) * 2 + 80 for t in tiles) + 40
    W = 40 + 512 + 40 + colw + 40
    im = Image.new('RGBA', (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((40, 14), 'CAST-V2  -  quad = U D L R langs een laan, 4x nearest (wat op scherm staat)  |  links: het sprite-contact, rechts per rij: 0.70-schaal boven, 0.91-schaal (x1.3) onder', font=font(20), fill=INK)
    im.alpha_composite(sheet, (40, 60))
    y = 60
    x0 = 40 + 512 + 40
    for lab, r in tiles:
        d.text((x0, y), lab, font=font(20), fill=INK)
        y += 30
        for tag, a, b in r:
            sc = '0.70 (huidig)' if tag == 'optD' else '0.91 (x1.3, dot-budget plafond)'
            d.text((x0, y), sc, font=font(15), fill=DIM)
            y += 20
            im.alpha_composite(a, (x0, y)); im.alpha_composite(b, (x0 + a.width + 20, y))
            y += max(a.height, b.height) + 6
        y += 24
    # pixel 7 strip
    p1 = load(OUT + 'optD-pixel7-crop.png'); p2 = load(OUT + 'optD-x13-pixel7-crop.png')
    d.text((40, 60 + 768 + 20), 'Pixel 7, 4x  -  0.70 boven, 0.91 onder (10.7 / 13.9 CSS px)', font=font(16), fill=DIM)
    im.alpha_composite(p1.resize((512, int(512 * p1.height / p1.width)), Image.NEAREST), (40, 60 + 768 + 44))
    im.alpha_composite(p2.resize((512, int(512 * p2.height / p2.width)), Image.NEAREST), (40, 60 + 768 + 44 + int(512 * p1.height / p1.width) + 10))
    im.save(OUT + 'CAST-V2.png')
    return im.size


def true1x():
    """desktop crop at TRUE 1:1: the camera zooms 4x nearest, so BOX/4 is exact."""
    picks = [('optD', 'near', 'speler 0.70'), ('optD-x13', 'near', 'speler 0.91'),
             ('optD', 'c-near', 'hunter 0.78'), ('optD-x13', 'c-near', 'hunter 1.01'),
             ('optD', 'g1-left', 'monster 0.70'), ('optD-x13', 'g1-left', 'monster 0.91')]
    tiles = []
    for tag, pos, lab in picks:
        q = load(OUT + f'{tag}-quad-{pos}.png')
        t = q.resize((q.width // 4, q.height // 4), Image.BOX)
        tiles.append((lab, t))
    W = 40 + max(t.width for _, t in tiles) + 260
    H = 60 + sum(t.height + 34 for _, t in tiles) + 20
    im = Image.new('RGBA', (W, H), BG)
    d = ImageDraw.Draw(im)
    d.text((20, 12), 'TRUE 1:1  -  de maat die het oog ziet op 1600x900', font=font(20), fill=INK)
    y = 60
    for lab, t in tiles:
        d.text((20, y + t.height // 2 - 10), lab, font=font(18), fill=INK)
        im.alpha_composite(t, (240, y))
        y += t.height + 34
    im.save(OUT + 'CAST-V2-1x.png')
    return im.size


if __name__ == '__main__':
    print('LINEUP', lineup())
    print('CAST-V2', cast_board())
    print('CAST-V2-1x', true1x())

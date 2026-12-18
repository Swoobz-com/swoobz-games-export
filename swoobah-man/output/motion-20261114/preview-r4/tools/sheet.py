"""preview-r4 sheet: round 3 (left) vs round 4 (right), same seeded frame. python sheet.py [crop boxes as x0,y0,x1,y1 per row]"""
import os, sys
from PIL import Image, ImageDraw, ImageFont

D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'shots')
ROWS = [('approach', 'Bewaker komt eraan'), ('caught', 'Gepakt'), ('cash2', 'Uitbetaald')]
BOX = {'approach': (128, 56, 1156, 622), 'caught': (128, 56, 1156, 622), 'cash2': (128, 56, 1156, 622)}
for i, a in enumerate(sys.argv[1:]):
    BOX[ROWS[i][0]] = tuple(int(v) for v in a.split(','))
W = 760
def font(sz, bold=False):
    for n in (['segoeuib.ttf'] if bold else []) + ['segoeui.ttf', 'arial.ttf']:
        try:
            return ImageFont.truetype(n, sz)
        except OSError:
            pass
    return ImageFont.load_default()
F, FB = font(20), font(22, True)
tiles = []
for key, label in ROWS:
    b = BOX[key]
    h = round(W * (b[3] - b[1]) / (b[2] - b[0]))
    pair = [Image.open(os.path.join(D, f'{t}_{key}.png')).convert('RGB').crop(b).resize((W, h), Image.LANCZOS) for t in ('r3', 'r4')]
    tiles.append((label, pair, h))
PAD, HEAD, LAB = 20, 56, 40
H = HEAD + sum(LAB + h + PAD for _, _, h in tiles)
S = Image.new('RGB', (PAD * 3 + W * 2, H), (11, 10, 16))
d = ImageDraw.Draw(S)
d.text((PAD, 16), 'Ronde 3 (nu in de preview)', font=FB, fill=(160, 156, 178))
d.text((PAD * 2 + W, 16), 'Ronde 4 (impact + geluid)', font=FB, fill=(255, 198, 64))
y = HEAD
for label, pair, h in tiles:
    d.text((PAD, y + 6), label, font=F, fill=(232, 230, 240))
    y += LAB
    S.paste(pair[0], (PAD, y)); S.paste(pair[1], (PAD * 2 + W, y))
    y += h + PAD
out = os.path.join(D, '..', 'ronde3-vs-ronde4.png')
S.save(out)
print(os.path.abspath(out), S.size)

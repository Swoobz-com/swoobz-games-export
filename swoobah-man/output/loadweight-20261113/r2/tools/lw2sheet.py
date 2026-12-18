# lw2sheet.py - r2 comparison sheets (from r1 lwsheet.py): the SAME crops of the SAME pinned in-game frame as r1,
# PNG (?img=png) next to ship (the new default), plus a third column = |ship - png| x4 so the eye knows where to look.
# usage: python lw2sheet.py <cap dir> <out dir>      (reads <cap>/tier-{png,ship}-none.json and <cap>/tiers/*.png)
import json, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFont

cap, outd = sys.argv[1], sys.argv[2]
os.makedirs(outd, exist_ok=True)
TIERS = ['png', 'ship']
FONT = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 18)
FONT_S = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 15)
BG = (24, 22, 28)
FG = (235, 232, 240)


def mib(tier, case):
    return json.load(open(os.path.join(cap, f'tier-{tier}-none.json')))['cases'][case]['totalMiB']


def shot(tier, case):
    return Image.open(os.path.join(cap, 'tiers', f'{tier}-none-{case}.png')).convert('RGB')


def diff4(a, b):
    return ImageChops.difference(a, b).point(lambda v: min(255, v * 4))


def sheet(case, crops, scale, fname, title):
    imgs = {t: shot(t, case) for t in TIERS}
    heads = [f'png  {mib("png", case):.2f} MiB', f'ship  {mib("ship", case):.2f} MiB', '|ship - png| x4']
    pad, lab_w, head_h = 12, 150, 64
    col_w = max(max(w for _, (x, y, w, h) in crops) * scale, 230)
    rows_h = [h * scale for _, (x, y, w, h) in crops]
    W = lab_w + 3 * (col_w + pad) + pad
    H = head_h + sum(rh + pad for rh in rows_h) + pad + 30
    S = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(S)
    d.text((pad, 8), title, font=FONT, fill=FG)
    for i, t in enumerate(heads):
        d.text((lab_w + pad + i * (col_w + pad), 34), t, font=FONT, fill=FG)
    y = head_h
    for (name, (x, yy, w, h)), rh in zip(crops, rows_h):
        d.text((pad, y + 4), name, font=FONT_S, fill=FG)
        cs = [imgs[t].crop((x, yy, x + w, yy + h)) for t in TIERS]
        cs.append(diff4(cs[0], cs[1]))
        for i, c in enumerate(cs):
            if scale != 1:
                c = c.resize((w * scale, h * scale), Image.NEAREST)
            S.paste(c, (lab_w + pad + i * (col_w + pad), y))
        y += rh + pad
    d.text((pad, H - 26), 'MiB = everything the page downloaded for this URL and viewport (real capture, cache off). '
           'Crops are the pinned in-game frame (r1 rects), same rect in every column.', font=FONT_S, fill=(170, 165, 180))
    S.save(os.path.join(outd, fname))
    print('wrote', fname, S.size)


DESK = [('thief', (748, 474, 84, 84)), ('ghosts', (622, 258, 76, 96)), ('warden', (806, 428, 84, 84)),
        ('dot row', (296, 626, 240, 40)), ('lava', (330, 536, 140, 76)), ('zone 1 art', (1196, 36, 130, 110)),
        ('zone 2 art', (528, 36, 130, 110)), ('plate wall', (140, 210, 120, 110))]
if __name__ == '__main__':
    for case, tag in (('desktop-default', 'boardxl.html'), ('desktop-env', 'boardxl.html?env=new')):
        crops = DESK if case == 'desktop-env' else [c for c in DESK if not c[0].startswith('zone')]
        for sc in (1, 3):
            sheet(case, crops, sc, f'sheet-{case}-{sc}x.png', f'{tag}  desktop 1600x900  ·  crops at {sc}x')
    PH = [('thief', (420, 560, 330, 330)), ('dot row', (60, 1180, 330, 200))]
    for case, tag in (('phone-default', 'boardxl.html'), ('phone-env', 'boardxl.html?env=new')):
        sheet(case, PH, 1, f'sheet-{case}-1x.png', f'{tag}  phone 390x844 @3x  ·  device-pixel crops at 1x')
        imgs = {t: shot(t, case).resize((390, 547), Image.LANCZOS) for t in TIERS}
        W = 2 * 402 + 12
        S = Image.new('RGB', (W, 547 + 80), BG); d = ImageDraw.Draw(S)
        d.text((12, 8), f'{tag}  phone 390x844 @3x  ·  whole pinned frame at CSS size', font=FONT, fill=FG)
        for i, t in enumerate(TIERS):
            d.text((12 + i * 402, 36), f'{t}  {mib(t, case):.2f} MiB', font=FONT, fill=FG)
            S.paste(imgs[t], (12 + i * 402, 66))
        S.save(os.path.join(outd, f'sheet-{case}-frame.png')); print('wrote', f'sheet-{case}-frame.png', S.size)

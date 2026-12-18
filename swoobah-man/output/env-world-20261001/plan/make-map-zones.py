# make-map-zones.py : draws plan/MAP-ZONES.png and plan/zone-assignment.json from art/inventory.json + the plain plate. Read-only on inputs.
import json, os
from PIL import Image, ImageDraw, ImageFont

ENV = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLATE = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/characterpacman/board-plate-XL.png'
inv = json.load(open(os.path.join(ENV, 'art/inventory.json')))
items = {i['id']: i for i in inv['items']}
# zone envelope (plate px). Ownership is by object id, NOT by the box: boxes may overlap.
Z = {
    1: dict(name='Zone 1 klaar', box=[1790, 56, 2440, 950], col=(60, 220, 90), order=0),
    2: dict(name='Boven-midden', box=[860, 40, 1790, 395], col=(255, 215, 0), order=1),
    3: dict(name='Midden-oost', box=[1300, 395, 1910, 730], col=(0, 200, 255), order=2),
    6: dict(name='Hart-zuid', box=[870, 640, 1910, 1075], col=(255, 90, 200), order=3),
    8: dict(name='Zuid-oost', box=[1440, 905, 2620, 1340], col=(255, 140, 0), order=4),
    7: dict(name='Zuid-west', box=[0, 940, 1610, 1340], col=(170, 120, 255), order=5),
    4: dict(name='Boven-west', box=[140, 40, 940, 500], col=(120, 255, 200), order=6),
    5: dict(name='Midden-west', box=[140, 400, 1260, 930], col=(255, 255, 255), order=7),
    9: dict(name='Muren + bogen', box=None, col=(190, 190, 190), order=8),
}
own = {
    1: 'P03 P10 E1 S15 S10 S14 S08 S09 S11 S12 S13 S03 F-B F-N1 ST2 ST3 B03 A03',
    2: 'P02 P04 P05 S01 S02 E3 ST1 B07 X01 B02',
    3: 'P07 P08 S07 S36 V01 X02',
    4: 'P01 S04 F-A B08',
    5: 'P06 P09 S05 S06 B09',
    6: 'P11 P12 S16 S17 S18 S19 S20 S21 S22 S23 V05 B06',
    7: 'P13 P15 S27 S29 S31 S34 E2 E4 V02 V04 F-E A05 B05 X03',
    8: 'P14 P16 S24 S25 S26 S28 S30 S32 S33 S35 V03 V06 V07 B04',
    9: 'W01 W02 W03 W04 W05 W06a W06b W06c W06d W06e W07a W07b W07c W07d W07e W07f W08a W08b W08c W08d W08e F-C F-D A01 A02 A04',
}
owner = {}
for z, s in own.items():
    for i in s.split():
        assert i in items, i
        assert i not in owner, i
        owner[i] = z
shared = [i for i in items if i not in owner]
summary = {}
for z in Z:
    ids = [i for i in owner if owner[i] == z]
    c = {}
    for i in ids:
        c[items[i]['cls']] = c.get(items[i]['cls'], 0) + 1
    summary[z] = dict(name=Z[z]['name'], box=Z[z]['box'], order=Z[z]['order'], ids=ids, by_class=c,
                      pools=[i for i in ids if i.startswith('P') and i[1:].isdigit()],
                      loose_stones=[i for i in ids if i[0] == 'S' and i[1:].isdigit() and items[i]['cls'] == 'CUT'])
json.dump(dict(plate=[2752, 1536], rule='ownership by id; envelope boxes may overlap by up to ~120 px; shared (no zone): ' + ', '.join(shared), zones=summary),
          open(os.path.join(ENV, 'plan/zone-assignment.json'), 'w'), indent=1)

S = 2000 / 2752.0
im = Image.open(PLATE).convert('RGB')
im = im.resize((2000, round(1536 * S)), Image.LANCZOS)
ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
d = ImageDraw.Draw(ov)
try:
    FL = ImageFont.truetype('arialbd.ttf', 21)
    f = ImageFont.truetype('arial.ttf', 16)
except Exception:
    FL = f = ImageFont.load_default()


def sc(b):
    return [round(v * S) for v in b]


for z, zz in Z.items():
    if zz['box']:
        d.rectangle(sc(zz['box']), fill=zz['col'] + (60 if z == 1 else 34,))
for z, zz in Z.items():
    if not zz['box']:
        continue
    x0, y0, x1, y1 = sc(zz['box'])
    col = zz['col'] + (255,)
    if z == 1:
        for k in range(4):
            d.rectangle([x0 - k, y0 - k, x1 + k, y1 + k], outline=col)
    else:
        for k in range(2):
            for x in range(x0, x1, 22):
                d.line([x, y0 + k, min(x + 12, x1), y0 + k], fill=col)
                d.line([x, y1 - k, min(x + 12, x1), y1 - k], fill=col)
            for y in range(y0, y1, 22):
                d.line([x0 + k, y, x0 + k, min(y + 12, y1)], fill=col)
                d.line([x1 - k, y, x1 - k, min(y + 12, y1)], fill=col)
for i, z in owner.items():
    it = items[i]
    col = Z[z]['col'] + (255,)
    b = sc(it['box'])
    cx, cy = (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
    if i[0] == 'P' and i[1:].isdigit():
        d.rectangle(b, outline=col, width=3)
    elif i[0] == 'S' and i[1:].isdigit() and it['cls'] == 'CUT':
        d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], outline=col, width=3)
    elif i[0] == 'S' and i[1:].isdigit():
        d.line([cx - 9, cy, cx + 9, cy], fill=col, width=2)
    elif i[0] == 'F' or i.startswith('ST') or i[0] == 'E':
        d.rectangle(b, outline=col, width=2)
    elif i[0] == 'W' and z == 9:
        d.rectangle(b, outline=col, width=1)
for key, col in (('thief_route_plate', (255, 160, 20, 255)), ('cyan_route_plate', (0, 230, 255, 255))):
    r = inv.get(key)
    if r and isinstance(r[0], (list, tuple)):
        d.line([(round(x * S), round(y * S)) for x, y in r], fill=col, width=5)
ts = inv.get('thief_stand_plate')
if ts:
    x, y = round(ts[0] * S), round(ts[1] * S)
    d.ellipse([x - 12, y - 12, x + 12, y + 12], outline=(255, 160, 20, 255), width=4)
im = Image.alpha_composite(im.convert('RGBA'), ov)
d = ImageDraw.Draw(im)


def label(x, y, text, fnt, col):
    w = d.textlength(text, font=fnt)
    d.rectangle([x - 4, y - 2, x + w + 4, y + 26], fill=(0, 0, 0, 215))
    d.text((x, y), text, font=fnt, fill=col)


for z, zz in Z.items():
    if zz['box']:
        b = sc(zz['box'])
        t = 'Z1 KLAAR (a03c4249)' if z == 1 else 'Z%d  volgorde %d  %s' % (z, zz['order'], zz['name'])
        dy = {3: 34, 5: 34}.get(z, 0)
        label(b[0] + 8, b[1] + 8 + dy, t, FL, zz['col'] + (255,))
label(10, 560, 'Z9  volgorde 8  Muren + bogen (grijs)', FL, Z[9]['col'] + (255,))
label(10, 592, 'wandnaden W06-W08, bogen W04/W05, F-C/F-D, aprons', f, (255, 255, 255, 255))
lx, ly = 14, im.size[1] - 190
d.rectangle([lx - 6, ly - 6, lx + 760, ly + 182], fill=(0, 0, 0, 205))
rows = ['Ownership = per object-id (zone-assignment.json); de gestreepte boxen mogen ~120 px overlappen.',
        'Cirkel = losse steen (CUT), streep = rand/lip (REUSE), dik vierkant = pool, klein vierkant = plant/stoom/event.',
        'Oranje lijn = dief-route, cyaan lijn = cyaan-route, oranje cirkel = dief staat op (42,6).',
        'Volgorde: 1 Z2, 2 Z3, 3 Z6, 4 Z8, 5 Z7, 6 Z4, 7 Z5, 8 Z9 (PLAN-ZONES-AND-RE-LESSONS.md par. 1).',
        'Plaat: characterpacman/board-plate-XL.png (2752x1536), getoond op 72.7 %.',
        'Items per zone: ' + ' | '.join('Z%d %d' % (z, len(summary[z]['ids'])) for z in sorted(summary)) + ' ; gedeeld: ' + str(len(shared))]
for k, t in enumerate(rows):
    d.text((lx, ly + k * 28), t, font=f, fill=(255, 255, 255, 255))
im.convert('RGB').save(os.path.join(ENV, 'plan/MAP-ZONES.png'))
print('ok', im.size, {z: len(summary[z]['ids']) for z in summary}, 'shared', shared)
for z in summary:
    print(z, summary[z]['by_class'], summary[z]['pools'], summary[z]['loose_stones'])

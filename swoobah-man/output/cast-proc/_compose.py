"""Compose the procedural-cast boards from the camera frames.

    python output/cast-proc/_compose.py [tag]

Per placement: <tag>-<pos>.gif (quad, 4x nearest, 24 frames looping at 24 fps).
CAST-PROC.png: the still contact sheet — every placement's quad at frame 6 (mid-step), 4x,
plus the Pixel 7 crop of P1/P2/P3 and the true-1:1 strip. CAST-PROC-scene.gif: a 4x GIF of the
bottom ring road with P1, P2, P3 and H side by side. Nothing resampled but the labelled zooms.
"""
import sys, os, json
from PIL import Image, ImageDraw, ImageFont

TAG = sys.argv[1] if len(sys.argv) > 1 else 'proc'
OUT = 'output/cast-proc/'
BG = (18, 16, 22, 255); INK = (232, 228, 240, 255); DIM = (150, 144, 165, 255)


def font(sz):
    for f in ('C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, sz)
    return ImageFont.load_default()


m = json.load(open(OUT + TAG + '-measure.json'))
N = m['frames']
frames = [Image.open(OUT + f'{TAG}-f{i:02d}.png').convert('RGBA') for i in range(N)]
# the canvas offset inside the page: the camera composited the CANVAS, so rects are canvas px
# and the frame PNGs are canvas-sized too (no page chrome) -> no offset.
W, H = frames[0].size
assert [W, H] == m['desktop']['canvas'], (frames[0].size, m['desktop']['canvas'])


def crop4(img, rect, zoom=4):
    x, y, w, h = rect
    x = max(0, x); y = max(0, y); w = min(w, W - x); h = min(h, H - y)
    return img.crop((x, y, x + w, y + h)).resize((w * zoom, h * zoom), Image.NEAREST)


gifs = {}
for pl in m['desktop']['measured']:
    tiles = [crop4(f, pl['quad']) for f in frames]
    p = OUT + f'{TAG}-{pl["pos"]}.gif'
    pal = [t.convert('P', palette=Image.ADAPTIVE, colors=128) for t in tiles]
    pal[0].save(p, save_all=True, append_images=pal[1:], duration=1000 // 24, loop=0)
    gifs[pl['pos']] = (p, tiles)

# scene GIF: the bottom ring road, x from P1-near quad to H-near quad
near = [pl for pl in m['desktop']['measured'] if pl['pos'].endswith('-near')]
x0 = min(pl['quad'][0] for pl in near); x1 = max(pl['quad'][0] + pl['quad'][2] for pl in near)
y0 = min(pl['quad'][1] for pl in near); h = max(pl['quad'][3] for pl in near)
scene = [crop4(f, [x0, y0, x1 - x0, h], 3) for f in frames]
pal = [t.convert('P', palette=Image.ADAPTIVE, colors=128) for t in scene]
pal[0].save(OUT + 'CAST-PROC-scene.gif', save_all=True, append_images=pal[1:], duration=1000 // 24, loop=0)

# still contact sheet at frame 6 (mid-step) and frame 0 (grounded)
order = ['P1-near', 'P2-near', 'P3-near', 'H-near', 'P1-far', 'P2-far', 'P3-far', 'H-far', 'M1', 'M2', 'M3', 'M4']
labels = {'P1': 'P1 EMBER PEBBLE - basalt met gloeiende naden, de paarse bril', 'P2': 'P2 SWOOB MARK - de pluche als vier kleuren',
          'P3': 'P3 MAGMA DROP - de staart is de richting', 'H': 'H THE BUSTER - groen basaltblok, stampt', 'M': 'M MONSTERS - zweven, zoom golft'}
tiles = []
for pos in order:
    if pos not in gifs:
        continue
    t0 = gifs[pos][1][0]; t6 = gifs[pos][1][6]
    tiles.append((pos, t0, t6))
colw = max(t[1].width for t in tiles) * 2 + 60
rowh = max(t[1].height for t in tiles) + 50
sheet = Image.new('RGBA', (colw + 80, 70 + rowh * len(tiles) + 40), BG)
d = ImageDraw.Draw(sheet)
d.text((40, 14), f'CAST-PROC  -  procedureel, radius {m["radius"]}, 4x nearest  |  links frame 0 (op de grond), rechts frame 6 (midden in de stap)  |  U D L R langs de laan', font=font(20), fill=INK)
y = 70
for pos, t0, t6 in tiles:
    who = pos.split('-')[0]
    d.text((40, y), f'{pos}   {labels.get(who if who[0] != "M" else "M", "")}', font=font(16), fill=DIM)
    sheet.alpha_composite(t0, (40, y + 24)); sheet.alpha_composite(t6, (40 + t0.width + 20, y + 24))
    y += rowh
sheet.save(OUT + 'CAST-PROC.png')

# pixel 7 + true 1:1
p7 = [Image.open(OUT + f'{TAG}-pixel7-f{i:02d}.png').convert('RGBA') for i in range(6)]
pm = m['pixel7']
strip = Image.new('RGBA', (1400, 60 + 4 * 190), BG)
d = ImageDraw.Draw(strip)
d.text((20, 12), 'PIXEL 7 (DPR 2.625), 4x  -  P1 / P2 / P3 / H op de onderste ringweg, frame 3', font=font(18), fill=INK)
yy = 50
for pos in ['P1-near', 'P2-near', 'P3-near', 'H-near']:
    pl = [q for q in pm['measured'] if q['pos'] == pos][0]
    x, y0_, w, h = pl['quad']
    im = p7[3].crop((max(0, x), max(0, y0_), max(0, x) + w, max(0, y0_) + h)).resize((w * 4, h * 4), Image.NEAREST)
    im = im.resize((int(im.width * 170 / im.height), 170), Image.NEAREST)
    d.text((20, yy + 70), f'{pos} {pl["diameterCssPx"]} css px', font=font(14), fill=DIM)
    strip.alpha_composite(im, (220, yy)); yy += 190
strip.save(OUT + 'CAST-PROC-pixel7.png')

one = Image.new('RGBA', (900, 60 + 4 * 150), BG)
d = ImageDraw.Draw(one)
d.text((20, 12), 'TRUE 1:1  -  desktop 1600x900, frame 6', font=font(18), fill=INK)
yy = 50
for pos in ['P1-near', 'P2-near', 'P3-near', 'H-near']:
    pl = [q for q in m['desktop']['measured'] if q['pos'] == pos][0]
    x, y0_, w, h = pl['quad']
    im = frames[6].crop((max(0, x), max(0, y0_), max(0, x) + w, max(0, y0_) + h))
    d.text((20, yy + 50), f'{pos} {pl["diameterCssPx"]} px', font=font(14), fill=DIM)
    one.alpha_composite(im, (220, yy)); yy += 150
one.save(OUT + 'CAST-PROC-1x.png')
print(json.dumps({'gifs': len(gifs), 'sheet': sheet.size, 'scene_frames': len(scene)}))

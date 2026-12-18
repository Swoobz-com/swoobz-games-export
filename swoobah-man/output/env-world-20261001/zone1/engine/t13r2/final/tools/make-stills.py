"""make-stills.py <raw shots dir> <out dir>
Composes the labelled stills from the pinned shots of shots.cjs. Every panel is a crop of the REAL canvas at game size (1 canvas px = 1 px in the
file; the phone stills are the dpr-3 canvas, i.e. device pixels). Magnified insets are marked as such and are only for reading small effects."""
import sys, json, os
from PIL import Image, ImageDraw, ImageFont
raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
try:
    FONT = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 13)
    FONTB = ImageFont.truetype('C:/Windows/Fonts/consolab.ttf', 14)
except Exception:
    FONT = FONTB = ImageFont.load_default()

def shot(name):
    p = os.path.join(raw, name)
    return Image.open(p).convert('RGB'), json.load(open(p.replace('.png', '.json')))

def crop(name, box, zoom=1.0):
    im, j = shot(name); v = j['view']
    x0, y0, x1, y1 = [int(round(v['x'] + box[0] * v['s'])), int(round(v['y'] + box[1] * v['s'])), int(round(v['x'] + box[2] * v['s'])), int(round(v['y'] + box[3] * v['s']))]
    c = im.crop((max(0, x0), max(0, y0), min(j['cw'], x1), min(j['ch'], y1)))
    if zoom != 1: c = c.resize((int(c.width * zoom), int(c.height * zoom)), Image.LANCZOS)
    return c

def sheet(panels, title, path, cols=None, gap=8, cap_h=34):
    """panels: [(Image, caption)]"""
    cols = cols or len(panels)
    rows = (len(panels) + cols - 1) // cols
    cw = max(p[0].width for p in panels); ch = max(p[0].height for p in panels)
    W = cols * cw + (cols + 1) * gap; H = 30 + rows * (ch + cap_h) + (rows + 1) * gap
    im = Image.new('RGB', (W, H), (14, 10, 16)); d = ImageDraw.Draw(im)
    d.text((gap, 8), title, fill=(255, 190, 120), font=FONTB)
    for i, (p, cap) in enumerate(panels):
        x = gap + (i % cols) * (cw + gap); y = 30 + gap + (i // cols) * (ch + cap_h + gap)
        im.paste(p, (x, y)); d.text((x, y + p.height + 4), cap, fill=(220, 210, 200), font=FONT)
    im.save(os.path.join(out, path)); print(path, im.size)

ZONE = (1790, 56, 2440, 950)
# 1. old vs new, whole zone, desktop 1x
sheet([(crop('d-desktop-old-t8000.png', ZONE), 'OLD board (HEAD path)  1x'), (crop('d-desktop-new-t8000.png', ZONE), 'NEW (?env=new) t=8.0 s  1x')],
      'STILL 1  desktop 1600x900  zone 1 at game size: lava flow, warm halos, plants, steam, ST3 repaired, bank cobbles still (plate), S15 ring', '01-desktop-zone-old-vs-new-t8000.png')
# 2. E1 sequence
seq = [(3500, 'dome swelling (t=3.50 s)'), (4020, 'pop + ripple, crater, S15 nudged (4.02 s)'), (4200, 'sparks leave (4.20 s)'), (4700, 'sparks rising, slowing (4.70 s)')]
sheet([(crop('d-desktop-new-t%d.png' % t, ZONE), c) for t, c in seq], 'STILL 2  desktop 1x  E1 eruption event 0 (4 sparks), pinned env clock', '02-desktop-E1-eruption-sequence.png')
# 3. plants, extremes, 1x plus 3x inset
FB = (2268, 130, 2425, 282); FN = (2350, 575, 2480, 705)
pan = []
for t, nm in ((15100, 'F-B bend A'), (21900, 'F-B bend B')):
    pan.append((crop('d-desktop-new-t%d.png' % t, FB, 3.0), '%s %.1f s (3x inset)' % (nm, t / 1000)))
for t, nm in ((30800, "F-N1 lean A"), (34800, "F-N1 lean B")):
    pan.append((crop('d-desktop-new-t%d.png' % t, FN, 3.0), '%s %.1f s (3x inset)' % (nm, t / 1000)))
sheet(pan, 'STILL 3  desktop  rooted stems bend, rigid caps follow with lag (pinned extremes of the group mean)', '03-desktop-plants-F-B-F-N1-extremes.png', cols=4)
# 4. lava flow + bubble: P03 at three times, plus the amplified difference
P03 = (1868, 187, 2204, 430)
a = crop('d-desktop-new-t4600.png', P03, 1.6); b = crop('d-desktop-new-t8000.png', P03, 1.6); c = crop('d-desktop-new-t11000.png', P03, 1.6)
import numpy as np
da = np.abs(np.asarray(b).astype(int) - np.asarray(c).astype(int)).sum(2); dimg = Image.fromarray(np.clip(da * 4, 0, 255).astype(np.uint8)).convert('RGB')
sheet([(a, 't=4.6 s bubble swells'), (b, 't=8.0 s'), (c, 't=11.0 s'), (dimg, '|t8-t11| x4: vein motion')], 'STILL 4  desktop  P03 flow + bubble (1.6x inset of the 1x canvas)', '04-desktop-P03-flow-bubble.png', cols=4)
# 5-7 phone, native device pixels, cropped to the canvas (full height) at 1170 wide, shown at half size for the sheet but saved native
for nm, f, cap in (('05', 'pA-phone-new-t8000.png', 'STILL 5  phone 390x844@3  thief at (55,3): F-B + steam + F-N1 + P03 in the follow-cam  (t=8.0 s)'),
                   ('06', 'pB-phone-new-t4200.png', 'STILL 6  phone  thief at (49,13): E1 sparks rising, S15 with its ring  (t=4.2 s)'),
                   ('07', 'pC-phone-new-t11000.png', 'STILL 7  phone  thief at (47,6): P03 flow at his side  (t=11.0 s)')):
    im, j = shot(f)
    d = ImageDraw.Draw(im); d.rectangle((0, 0, 1169, 22), fill=(14, 10, 16)); d.text((6, 4), cap, fill=(255, 190, 120), font=FONT)
    im.save(os.path.join(out, '%s-phone-%s' % (nm, f.split('-', 1)[1].replace('phone-new-', '').replace('phone-', '')))); print(nm, im.size)

# 8. SN1: the Blender stone plays its 24 baked frames (period 8.4 s), ring under it, no procedural transform; S15 for scale
SN = (2030, 300, 2145, 405)
sheet([(crop('d-desktop-new-t%d.png' % t, SN, 3.5), 't=%.1f s' % (t / 1000)) for t in (1000, 3100, 5200, 7300)], 'STILL 8  desktop  SN1 (P03, baked Blender frames, 3.5x inset) at four times of its 8.4 s loop', '08-desktop-SN1-baked-motion.png')

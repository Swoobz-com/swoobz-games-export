"""Build deliverables 01-05 + contact sheet from a post.py result prefix.
usage: python finalize.py <prefix>
"""
import sys, json
from PIL import Image, ImageDraw, ImageFont

pre = sys.argv[1]
D = '../'
cells = json.load(open(sys.argv[2] if len(sys.argv) > 2 else 'cells.json'))
offs = json.load(open(pre + '_offsets.json'))
final = Image.open(pre + '_final.png').convert('RGB')
final.save(D + '01_target_desktop_1920x1080.png')
FONT = 'C:/Windows/Fonts/segoeuib.ttf'
def font(s): return ImageFont.truetype(FONT, s)

def label(img, text, sub=None):
    d = ImageDraw.Draw(img)
    f = font(22 if img.width > 900 else 16)
    tw = d.textlength(text, font=f)
    d.rectangle([10, 10, 30 + tw, 46], fill=(20, 24, 30))
    d.text((20, 13), text, fill=(246, 232, 198), font=f)
    if sub:
        fs = font(12); lines = sub.split(' | ')
        hh = 16 * len(lines) + 8
        sw = max(d.textlength(l, font=fs) for l in lines)
        d.rectangle([6, img.height - hh - 6, 18 + sw, img.height - 6], fill=(20, 24, 30))
        for i, l in enumerate(lines): d.text((12, img.height - hh - 2 + 16 * i), l, fill=(220, 220, 220), font=fs)
    return img

def crop2x(box, name, text):
    c = final.crop(box)
    c = c.resize((c.width * 2, c.height * 2), Image.LANCZOS)
    label(c, text, 'uitsnede uit 01_target_desktop_1920x1080.png | box %s, 2x opgeschaald (Lanczos)' % (box,))
    c.save(D + name)

def cbox(n, padx, top, bot):
    x, y, w, h, v = cells[str(n)]
    dx, dy = offs[str(n)][0], offs[str(n)][1]
    return (int(x + dx - padx), int(y + dy - top), int(x + w + dx + padx), int(y + h + dy + bot))

# 02: boat 13 with its neighbours 12 and 14 (a boat next to rafts)
b12, b14 = cbox(12, 10, 60, 20), cbox(14, 10, 60, 20)
crop2x((b12[0], b12[1], b14[2], b14[3]), '02_detail_boat_raft.png', 'DETAIL: boot 13 naast vlot 12 en 14')
# 03: open chest 22 with water around it
b = cbox(22, 130, 75, 70)
crop2x(b, '03_detail_open_chest.png', 'DETAIL: open kist 22 (treffer) + watercontact')

# 04 compare
cur = Image.open(D + '00_base_current_1920.png').convert('RGB')
W, H = 1920, 1080
cmp_ = Image.new('RGB', (W, H * 2 + 12), (20, 24, 30))
cmp_.paste(label(cur.copy(), 'HUIDIG (preview-s8 + productie-UI, zelfde trekking)'), (0, 0))
cmp_.paste(label(final.copy(), (sys.argv[3] if len(sys.argv) > 3 else 'DOELBEELD (CONCEPT)')), (0, H + 12))
cmp_.save(D + '04_compare_current_vs_target.png')

# 05 half size
final.resize((960, 540), Image.LANCZOS).save(D + '05_target_at_half.png')

# contact sheet: every cell 1-40 at 3x
tiles = []
for n in range(1, 41):
    bx = cbox(n, 8, 45, 6)
    t = final.crop(bx).resize(((bx[2] - bx[0]) * 3, (bx[3] - bx[1]) * 3), Image.LANCZOS)
    d = ImageDraw.Draw(t); d.rectangle([0, 0, 64, 34], fill=(0, 0, 0)); d.text((6, 2), 'pos %d' % n, fill=(255, 255, 0), font=font(20))
    tiles.append(t)
tw, th = tiles[0].size
sheet = Image.new('RGB', (tw * 8, th * 5), (0, 0, 0))
for i, t in enumerate(tiles):
    sheet.paste(t.resize((tw, th)), ((i % 8) * tw, (i // 8) * th))
sheet.save('contact_numerals.png')
print('done', tw, th)

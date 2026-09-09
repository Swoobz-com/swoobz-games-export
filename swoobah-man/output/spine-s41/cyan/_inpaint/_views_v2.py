import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
LANE = (22, 20, 30)
try: F = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 14); Fs = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 12)
except Exception: F = Fs = ImageFont.load_default()
mask = np.asarray(Image.open('_inpaint/mask-v2.png')) > 127
edge = ndimage.binary_dilation(mask, iterations=1) & ~ndimage.binary_erosion(mask, iterations=1)

def onbg(p, bg): 
    im = Image.open(p).convert('RGBA'); c = Image.new('RGBA', im.size, bg + (255,)); c.alpha_composite(im); return c.convert('RGB')
def backskin(p):
    c = Image.new('RGBA', (864, 865), (0, 0, 0, 0)); c.alpha_composite(Image.open(p).convert('RGBA'))
    for f in ('parts/bottom-wave.png', 'parts/highlight.png'):
        c.alpha_composite(Image.open(f).convert('RGBA'))
    b = Image.new('RGBA', c.size, LANE + (255,)); b.alpha_composite(c); return b.convert('RGB')
def px45(img): return img.resize((45, 45), Image.LANCZOS)

# ---------------- compare.png
rows = []
for nm, p in (('original body', 'parts/body.png'),
              ('REJECTED v1 (band Laplace)', '_inpaint/body-inpaint-v1-laplace.png'),
              ('v2 SHIPPED', 'parts/body-inpaint.png')):
    alone = px45(onbg(p, LANE)); back = px45(backskin(p))
    rows.append((nm, onbg(p, (238, 238, 242)).resize((180, 180), Image.LANCZOS),
                 alone.resize((360, 360), Image.NEAREST), alone,
                 back.resize((360, 360), Image.NEAREST), back))
maskimg = Image.fromarray((mask * 255).astype(np.uint8)).convert('RGB').resize((180, 180), Image.LANCZOS)
Wd, Hd = 180 + 360*2 + 90*2 + 6*24, len(rows)*380 + 70
sheet = Image.new('RGB', (Wd, Hd), (18, 18, 22)); d = ImageDraw.Draw(sheet)
d.text((16, 8), 'CYAN body inpaint v2  ·  body alone @45 board px and BACK SKIN (body+bottom-wave+highlight) on a dark lane', fill=(235,235,240), font=F)
d.text((16, 28), 'columns: layer @2x board  ·  body alone 45px @8x  ·  45px 1:1  ·  back skin 45px @8x  ·  45px 1:1', fill=(150,150,160), font=Fs)
for i, (nm, big, a8, a1, b8, b1) in enumerate(rows):
    y = 54 + i*380
    x = 16; sheet.paste(big, (x, y)); d.text((x, y+184), nm, fill=(235,235,240), font=Fs); x += 180+24
    sheet.paste(a8, (x, y)); x += 360+24
    sheet.paste(a1, (x+20, y+150)); x += 90+24
    sheet.paste(b8, (x, y)); x += 360+24
    sheet.paste(b1, (x+20, y+150))
sheet.paste(maskimg, (16, 54 + len(rows)*380 - 190)) if False else None
sheet.save('_inpaint/compare.png')
maskimg.resize((260,260)).save('_inpaint/mask-view.png')

# ---------------- seams.png : full-tile-resolution crop of every socket seam
BOX = {'eye-L': (302.5,204.,126.,124.), 'eye-R': (565.,204.,118.,124.), 'mouth': (436.5,377.,62.,66.)}
orig = onbg('parts/body.png', (128,128,128)); newi = onbg('parts/body-inpaint.png', (128,128,128))
marked = np.asarray(newi).copy(); marked[edge] = [255, 0, 0]; marked = Image.fromarray(marked)
cw = 300
sh = Image.new('RGB', (3*(cw+14)+14, 3*(cw+22)+40), (18,18,22)); d = ImageDraw.Draw(sh)
d.text((14, 8), 'socket seams · full tile resolution (~19x board px) · rows: original | v2 fill | v2 fill with the mask edge in red', fill=(235,235,240), font=F)
for j, src in enumerate((orig, newi, marked)):
    for i, (n, (cx, cy, rx, ry)) in enumerate(BOX.items()):
        m = int(max(rx, ry)) + 24
        c = src.crop((int(cx-m), int(cy-m), int(cx+m), int(cy+m))).resize((cw, cw), Image.LANCZOS)
        x, y = 14 + i*(cw+14), 30 + j*(cw+22)
        sh.paste(c, (x, y)); d.text((x+4, y+cw+3), f'{n} · {"original" if j==0 else "v2"}{" + mask edge" if j==2 else ""}', fill=(200,200,210), font=Fs)
sh.save('_inpaint/seams.png')
print('compare.png', sheet.size, ' seams.png', sh.size)

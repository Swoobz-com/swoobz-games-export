"""qa_montage.png: board rows at 3x (thief + cyan, lava cell) + 12x crops of the tip swing and the stub swing (current vs v3)."""
import numpy as np
from PIL import Image, ImageDraw
from p3lib import *
TR, TREF = os.path.join(TMP, 'tr'), os.path.join(TMP, 'tref')
def crop(d, k, box):
    a = Image.open(os.path.join(d, k + '__full.png')).convert('RGBA'); t = Image.new('RGBA', a.size, (70, 70, 80, 255)); t.alpha_composite(a); return t.crop(box)
rows = [Image.open(os.path.join(V3, 'board', 'thief-lava-3x.png')), Image.open(os.path.join(V3, 'board', 'cyan-lava-3x.png'))]
tipbox = (480, 300, 780, 560); stubbox = (300, 480, 700, 880)
tips = [('rest (tip+notip)', TR, 'S_notip_rest', tipbox), ('tip -14', TR, 'S_tip_m14', tipbox), ('tip -24', TR, 'S_tip_m24', tipbox), ('tip +2', TR, 'S_tip_p2', tipbox),
        ('tip +10 (outside spec)', TR, 'S_tip_p10', tipbox), ('stub -28 current', TREF, 'S_stub_m28', stubbox), ('stub -28 v3', TR, 'S_stub_m28', stubbox),
        ('stub +28 current', TREF, 'S_stub_p28', stubbox), ('stub +28 v3', TR, 'S_stub_p28', stubbox)]
ims = []
for n, d, k, b in tips:
    c = crop(d, k, b); c = c.resize((int(c.width * 260 / c.height), 260), Image.LANCZOS); dr = ImageDraw.Draw(c); dr.text((4, 4), n, fill=(255, 255, 255, 255)); ims.append(c)
strip = Image.new('RGBA', (sum(i.width for i in ims), 260)); x = 0
for i in ims: strip.paste(i, (x, 0)); x += i.width
rows.append(strip)
W = max(r.width for r in rows); H = sum(r.height for r in rows) + 10 * len(rows)
o = Image.new('RGB', (W, H), (0, 0, 0)); y = 0
for r in rows: o.paste(r.convert('RGB'), (0, y)); y += r.height + 10
o.save(os.path.join(V3, 'qa_montage.png')); print(o.size)

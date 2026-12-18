# t16 verotty: B3 look sheets from the real-loop screencast (normal play): bank crops over time + temporal motion map
import json, sys, os
from PIL import Image, ImageDraw
import numpy as np
C = sys.argv[1]
OUT = os.path.join(C, 'look')
for vp, left, top in (('desktop', 16, 56.375), ('phone', 0, 102.09375)):
    rec = json.load(open(os.path.join(C, 'cap', 'realloop-' + vp + '.json')))
    v = rec['view']; fr = rec['frames']
    im0 = Image.open(os.path.join(C, 'cap', 'rt-' + vp, fr[0]['fn']))
    W, H = im0.size
    dpr = 1 if vp == 'desktop' else 3
    css = (1600, 900) if vp == 'desktop' else (390, 844)
    k = W / css[0]  # screencast px per CSS px
    def to_px(px, py):
        return ((left + (v['x'] + px * v['scale']) / dpr) * k, (top + (v['y'] + py * v['scale']) / dpr) * k)
    x0, y0 = to_px(1860, 575); x1, y1 = to_px(2230, 760)
    box = tuple(int(round(a)) for a in (x0, y0, x1, y1))
    sel = fr[len(fr) // 8::max(1, len(fr) // 8)][:6]
    crops = [Image.open(os.path.join(C, 'cap', 'rt-' + vp, f['fn'])).convert('RGB').crop(box) for f in sel]
    cw, ch = crops[0].size
    up = 3 if vp == 'desktop' else 1
    sheet = Image.new('RGB', (cw * up * 3 + 20, ch * up * 2 + 10), (20, 20, 20))
    for i, c in enumerate(crops):
        sheet.paste(c.resize((cw * up, ch * up), Image.NEAREST), ((i % 3) * (cw * up + 10), (i // 3) * (ch * up + 10)))
    sheet.save(os.path.join(OUT, 'b3-bank-' + vp + '-6frames-x' + str(up) + '.png'))
    # motion map: per-pixel temporal std of luminance over the last 3 s of normal play frames (before the reduce toggles)
    stack = np.stack([np.asarray(Image.open(os.path.join(C, 'cap', 'rt-' + vp, f['fn'])).convert('L').crop(box), dtype=np.float32) for f in fr[-60:]])
    sd = stack.std(axis=0)
    m = np.clip(sd / 6.0 * 255, 0, 255).astype(np.uint8)
    base = crops[-1].convert('L').convert('RGB')
    heat = Image.merge('RGB', (Image.fromarray(m), Image.fromarray((m * 0.5).astype(np.uint8)), Image.fromarray(np.zeros_like(m))))
    blend = Image.blend(base, heat, 0.6).resize((cw * up, ch * up), Image.NEAREST)
    blend.save(os.path.join(OUT, 'b3-bank-' + vp + '-motionmap-x' + str(up) + '.png'))
    full = Image.open(os.path.join(C, 'cap', 'rt-' + vp, fr[-1]['fn'])).convert('RGB'); d = ImageDraw.Draw(full); d.rectangle(box, outline=(0, 255, 255), width=2)
    full.save(os.path.join(OUT, 'b3-context-' + vp + '.png'))
    print(vp, 'frameSize', (W, H), 'box', box, 'nframes', len(fr), 'sd>1.5 share', round(float((sd > 1.5).mean()), 3))

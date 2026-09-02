
import json, sys, os
from PIL import Image, ImageDraw, ImageFont

data = json.load(open(sys.argv[1], encoding='utf-8')); out = sys.argv[2]

def font(sz):
    for p in ('C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if os.path.exists(p):
            try: return ImageFont.truetype(p, sz)
            except Exception: pass
    return ImageFont.load_default()

GOLD = (255, 209, 102); RED = (255, 93, 93); COOL = (150, 220, 255); WARM = (255, 170, 110)

for e in data:
    im = Image.open(out + e['playing']).convert('RGBA')
    dsf = e['dsf']; vw = e['vw']; vh = e['vh']; r = e['arc_r'] * dsf
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    f = font(max(16, int(11 * dsf))); fs = font(max(13, int(9 * dsf)))

    # thumb reach arcs, semi-transparent, from the two bottom corners
    for cx, fill, line, lbl in ((vw * dsf, (90, 190, 255, 46), COOL, 'RIGHT THUMB'),
                                (0.0, (255, 150, 90, 42), WARM, 'LEFT THUMB')):
        cy = vh * dsf
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill,
                  outline=line + (210,), width=max(3, int(dsf)))
        t = '%s r=%.0f css px' % (lbl, e['arc_r'])
        tw = d.textlength(t, font=fs)
        tx = (cx - tw - 12) if cx > 0 else 12
        d.text((tx, cy - r - 10 * dsf), t, font=fs, fill=line + (255,))

    for c in e['controls']:
        x0, y0, x1, y1 = [v * dsf for v in c['rect']]
        col = GOLD if c['name'] != 'board' else RED
        d.rectangle([x0, y0, x1, y1], outline=col + (255,), width=max(2, int(dsf)))
        lab = '%s  %gx%g' % (c['name'].upper(), round(c['w']), round(c['h']))
        tw = d.textlength(lab, font=f); th = f.size + 6
        lx = max(2.0, min(x0 + 4, im.size[0] - tw - 6))
        ly = y0 - th - 2
        if ly < 2: ly = y0 + 4
        d.rectangle([lx - 4, ly - 2, lx + tw + 4, ly + th - 2], fill=(12, 10, 16, 225))
        d.text((lx, ly), lab, font=f, fill=col + (255,))

    hdr = '%s / %s   viewport %dx%d css   dsf %.3f' % (e['device'], e['variant'], vw, vh, dsf)
    tw = d.textlength(hdr, font=f)
    d.rectangle([6, 6, 14 + tw, 14 + f.size + 6], fill=(12, 10, 16, 230))
    d.text((10, 10), hdr, font=f, fill=(216, 214, 224, 255))

    Image.alpha_composite(im, ov).convert('RGB').save(out + e['map'])
    print('wrote ' + out + e['map'])

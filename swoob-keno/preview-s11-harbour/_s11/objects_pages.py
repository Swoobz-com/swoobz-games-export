"""S11b · compare page per layout + before/after crops from renders/objects(-old)/<layout>.png. Usage: python _s11/objects_pages.py
Page: per object a row = [game size, device px: OLD pair (nothing swapped)] [game size: NEW pair (right cell = S11 example)] [NEW pair zoomed to 3x CSS].
In the NEW render the LEFT cell of each pair still shows today's art (side by side in one frame, same light, same water)."""
import json, os
from PIL import Image, ImageDraw, ImageFont
try: F = ImageFont.truetype('arial.ttf', 22); Fs = ImageFont.truetype('arial.ttf', 15)
except Exception: F = Fs = ImageFont.load_default()
os.makedirs('compare/objects-crops', exist_ok=True)
for lay in ['d1920', 'd1440', 'pixel7', 'iphone14pro', 'phone360']:
    Jn = json.load(open('renders/objects/objects.json'))[lay]
    new = Image.open(f'renders/objects/{lay}.png').convert('RGB'); old = Image.open(f'renders/objects-old/{lay}.png').convert('RGB'); k = new.width / Jn['vw']
    rows = []
    for kind, label in [('raft', 'RAFT b'), ('boat', 'PLAY BOAT (picked)'), ('chestClosed', 'CHEST closed (lid frame 0)'), ('chestOpen', 'CHEST opened + gold (lid rest frame)')]:
        a, b = Jn['rects'][kind]; S = a['rect'][2] - a['rect'][0]
        box = tuple(int(v * k) for v in (a['rect'][0] - 0.1 * S, a['rect'][1] - 0.75 * S, b['rect'][2] + 0.1 * S, b['rect'][3] + 0.1 * S))
        o, n = old.crop(box), new.crop(box); z = 3 / k
        zoom = n.resize((int(n.width * z), int(n.height * z)), Image.LANCZOS)
        rows.append((kind, label, o, n, zoom))
        c = Image.new('RGB', (o.width * 2 + 10, o.height), (20, 20, 20)); c.paste(o, (0, 0)); c.paste(n, (o.width + 10, 0)); c.save(f'compare/objects-crops/{lay}-{kind}-before-after.png')
        c3 = c.resize((int(c.width * z), int(c.height * z)), Image.LANCZOS); c3.save(f'compare/objects-crops/{lay}-{kind}-before-after-3xCSS.png')
    pad = 16; cw = max(r[3].width for r in rows); W = 2 * cw + max(r[4].width for r in rows) + 4 * pad
    H = sum(max(r[4].height, r[3].height) + 46 for r in rows) + 70
    page = Image.new('RGB', (W, H), (24, 22, 20)); d = ImageDraw.Draw(page)
    d.text((pad, 10), f'{lay}  {Jn["vw"]}x{Jn["vh"]} CSS, DPR {k:g}', fill=(255, 230, 180), font=F)
    d.text((pad, 38), 'col 1: today (nothing swapped) · col 2: same scene, RIGHT cell of each pair = S11 example · col 3: col 2 at 3x CSS', fill=(220, 220, 220), font=Fs)
    y = 70
    for kind, label, o, n, zoom in rows:
        d.text((pad, y), label, fill=(255, 255, 255), font=Fs)
        page.paste(o, (pad, y + 20)); page.paste(n, (2 * pad + cw, y + 20)); page.paste(zoom, (3 * pad + 2 * cw, y + 20))
        y += max(zoom.height, n.height) + 46
    page.save(f'compare/objects-{lay}.png'); page.resize((page.width // 2, page.height // 2), Image.LANCZOS).save(f'compare/objects-{lay}-50pct.png')
print('ok')

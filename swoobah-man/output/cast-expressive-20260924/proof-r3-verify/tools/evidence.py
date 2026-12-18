"""gateotty evidence tiles: per item a row of [12x crop (hi-res, 1:1 of a 20 x 20 game px window, shown at 2x) with the flagged px tinted red |
12x crop without tint | the 1x frame of the same window x12 nearest | the 1x frame at 1:1 (true size, top-left corner)] on a dark board colour.
usage: evidence.py <scratch> <out.png> <spec.json>   spec = [{dir, pid, cx, cy (hi-res), flag: island64|cut|nearE|farE|none, label}]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down, components
S = Path(sys.argv[1]); OUTP = Path(sys.argv[2]); SPEC = json.loads(Path(sys.argv[3]).read_text())
BG = np.array([40, 44, 52], float); HALF = 10 * 12
rows = []
for it in SPEC:
    D = RD(S / 'r' / it['dir']); im = D.rgba(it['pid']).astype(float); a = im[..., 3]
    cx = int(it['cx']) // 12 * 12; cy = int(it['cy']) // 12 * 12
    y0, x0 = cy - HALF, cx - HALF
    win = im[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF]; al = win[..., 3:4] / 255
    rgb = win[..., :3] * al + BG * (1 - al)
    fl = np.zeros(a.shape, bool)
    if it['flag'] == 'island64':
        lab, n, sz = components(a >= 64)
        if n > 1: fl = (lab > 0) & (lab != int(np.argmax(sz)) + 1)
    elif it['flag'] == 'cut':
        b128, b64, top, f = D.bits(it['pid']); mk = a >= 128; fl = mk & ~ndi.binary_erosion(mk) & ((f & 2) > 0)
    elif it['flag'] == 'nearE':
        b128, b64, top, f = D.bits(it['pid']); fl = D.m(b128, ['S_stub-L']) & ~D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor'])
    elif it['flag'] == 'farE':
        b128, b64, top, f = D.bits(it['pid']); fl = D.m(b128, ['S_stub-R']) & ~D.mnot(b128, ['S_stub-R', 'bounds_anchor'])
    fw = fl[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF]
    t1 = rgb.copy(); t1[fw] = [255, 30, 30]
    A1 = Image.fromarray(np.clip(t1, 0, 255).astype(np.uint8)).resize((480, 480), Image.NEAREST)
    A2 = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((480, 480), Image.NEAREST)
    g = down(im.astype(np.uint8), 12)[cy // 12 - 10:cy // 12 + 10, cx // 12 - 10:cx // 12 + 10]
    ga = g[..., 3:4] / 255; g1 = np.clip(g[..., :3] * ga + BG * (1 - ga), 0, 255).astype(np.uint8)
    A3 = Image.fromarray(g1).resize((240, 240), Image.NEAREST)
    row = Image.new('RGB', (480 + 480 + 240 + 30, 500), (20, 20, 24)); row.paste(A1, (0, 20)); row.paste(A2, (480, 20)); row.paste(A3, (960, 20))
    row.paste(Image.fromarray(g1), (1205, 20))
    ImageDraw.Draw(row).text((4, 3), f"{it['label']}  [{it['dir']} {it['pid']}]  red = {it['flag']} ({int(fw.sum())} hi-res px)  |  12x no tint  |  1x x12  |  1x true size", fill=(255, 255, 0))
    rows.append(row)
sheet = Image.new('RGB', (rows[0].width, sum(r.height for r in rows)))
y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(OUTP); print(OUTP, sheet.size)

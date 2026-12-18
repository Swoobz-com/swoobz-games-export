"""gateotty r3c evidence: per row [12x crop of a 20x20 game px window with tint | 12x clean | 3x (box-down 4, x4 nearest) | 1x x12 nearest | 1x true].
tints for A7: main exposed piece red, other exposed pieces magenta, main base (E px 4-adjacent to fig) yellow; L2: run px cyan. BG = (40,44,52).
usage: evidence_r3c.py <scratch> <out.png> <spec.json>   spec = [{dir, pid, label, flag: a7|l2|none, cxy?}]"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down
S = Path(sys.argv[1]); SPEC = json.loads(Path(sys.argv[3]).read_text()); BG = np.array([40, 44, 52], float); HALF = 120; SS = 12
CR = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]); EI = np.ones((3, 3), bool); cache = {}; rows = []
for it in SPEC:
    D = cache.setdefault(it['dir'], RD(S / 'r' / it['dir'])); im = D.rgba(it['pid']).astype(float)
    t_main = t_oth = t_base = t_run = None
    if it['flag'] == 'a7':
        b128, b64, top, fl = D.bits(it['pid'])
    if it['flag'] == 'a7':
        near = D.m(b128, ['S_stub-L']); fig = D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor']); E = near & ~fig
        Bs = E & ndi.binary_dilation(fig, structure=CR); lB, nB = ndi.label(Bs, structure=EI); lE, nE = ndi.label(E, structure=EI)
        if nB:
            sz = [ (lB == i).sum() for i in range(1, nB + 1)]; mb = lB == (int(np.argmax(sz)) + 1); me = np.isin(lE, np.unique(lE[mb]))
            t_main, t_oth, t_base = me & ~mb, E & ~me, mb
        ys, xs = np.nonzero(near); cxy = (int(xs.min()) + 40, int(ys.mean()))
    elif it['flag'] == 'l2':
        a = D.alpha(it['pid']) if 'alpha_from' not in it else cache.setdefault(it['alpha_from'], RD(S / 'r' / it['alpha_from'])).alpha(it['pid'])
        Dg = cache[it.get('alpha_from', it['dir'])]; b128, b64, top, fl = Dg.bits(it['pid']); mk = a >= 128
        t_run = mk & ~ndi.binary_erosion(mk, structure=EI) & ((fl & 8) > 0) & (top == Dg.sidx['F_stub-L'])
        ys, xs = np.nonzero(t_run); cxy = (int(xs.mean()), int(ys.mean()))
    if 'cxy' in it: cxy = (int(D.RX + it['cxy'][0] * SS), int(D.RY - it['cxy'][1] * SS))
    cx, cy = cxy[0] // 12 * 12, cxy[1] // 12 * 12; y0, x0 = cy - HALF, cx - HALF
    win = im[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF]; al = win[..., 3:4] / 255; rgb = win[..., :3] * al + BG * (1 - al); t1 = rgb.copy()
    for m, col in ((t_main, [255, 40, 40]), (t_oth, [255, 0, 255]), (t_base, [255, 230, 0]), (t_run, [0, 255, 255])):
        if m is not None: t1[m[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF]] = col
    A1 = Image.fromarray(np.clip(t1, 0, 255).astype(np.uint8)).resize((480, 480), Image.NEAREST)
    A2 = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((480, 480), Image.NEAREST)
    def at(scale):
        g = down(im.astype(np.uint8), scale); k = SS // scale if False else None
        return g
    g3 = down(im[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF].astype(np.uint8), 4); ga = g3[..., 3:4] / 255; g3 = np.clip(g3[..., :3] * ga + BG * (1 - ga), 0, 255).astype(np.uint8)
    A3 = Image.fromarray(g3).resize((240, 240), Image.NEAREST)
    g1 = down(im.astype(np.uint8), 12)[cy // 12 - 10:cy // 12 + 10, cx // 12 - 10:cx // 12 + 10]; ga = g1[..., 3:4] / 255
    g1 = np.clip(g1[..., :3] * ga + BG * (1 - ga), 0, 255).astype(np.uint8); A4 = Image.fromarray(g1).resize((240, 240), Image.NEAREST)
    row = Image.new('RGB', (1500, 520), (20, 20, 24)); row.paste(A1, (0, 36)); row.paste(A2, (485, 36)); row.paste(A3, (970, 36)); row.paste(A4, (1215, 36)); row.paste(Image.fromarray(g1), (1465, 36))
    dr = ImageDraw.Draw(row); dr.text((4, 3), it['label'], fill=(255, 255, 0))
    dr.text((4, 18), f"[{it['dir']}:{it['pid']}] 12x tint | 12x clean | 3x (x4) | 1x (x12) | 1x true   window 20x20 game px; red main exposed, magenta other pieces, yellow main base, cyan L2 run", fill=(200, 200, 200))
    rows.append(row)
sheet = Image.new('RGB', (1500, sum(r.height for r in rows)))
y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(sys.argv[2]); print(sys.argv[2], sheet.size)

"""gateotty r3b evidence rows: [12x crop of a 20 x 20 game px window, flagged px tinted | 12x no tint | 1x x12 nearest | 1x true size].
flags: island128 · cut_top (R9 TOP reading, soft unseen texel on the a>=128 outline, top slot = slot) · cut_comp (COMP reading) · nearE (near stub
outside the figure, red) + neck (yellow, base of the exposed part) · texels:<view>:<src pid>:<slot> (cyan = px of THIS pose that sample the texels of
the src pose's flagged TOP run; a rest/idle pose shows where the edge sits at rest) · none.
usage: evidence_r3b.py <scratch> <out.png> <spec.json>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down, components
S = Path(sys.argv[1]); OUTP = Path(sys.argv[2]); SPEC = json.loads(Path(sys.argv[3]).read_text())
BG = np.array([40, 44, 52], float); HALF = 10 * 12; SS = 12
D = RD(S / 'r' / 'thief-ex')
def probe(view, pid, slot):
    d = S / 'r' / f'probe-{view}'; meta = json.loads((d / 'meta.json').read_text())
    return np.fromfile(d / f'{pid}__{slot}.f32', np.float32).reshape(-1, 5), meta['meta'][pid][slot]
def runmask(pid, slot, bit):
    a = D.alpha(pid); b128, b64, top, fl = D.bits(pid); mk = a >= 128
    outl = mk & ~ndi.binary_erosion(mk) & ((fl & bit) > 0)
    if slot: outl &= top == D.sidx[slot]
    lab, n = ndi.label(outl, structure=np.ones((3, 3))); keep = np.zeros_like(outl)
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 2 * SS: continue
        P = np.stack([xs, ys], 1).astype(float); P -= P.mean(0); u, s, vt = np.linalg.svd(P, full_matrices=False)
        if np.ptp(P @ vt[0]) / SS >= 2.0 and s[1] / np.sqrt(len(P)) / SS <= 1.0 / SS: keep |= lab == i
    return keep
rows = []
for it in SPEC:
    im = D.rgba(it['pid']).astype(float); a = im[..., 3]; fl = np.zeros(a.shape, bool); fl2 = np.zeros(a.shape, bool); col = [255, 30, 30]
    f = it['flag']
    if f == 'island128':
        lab, n, sz = components(a >= 128)
        if n > 1: fl = (lab > 0) & (lab != int(np.argmax(sz)) + 1)
    elif f in ('cut_top', 'cut_comp'):
        fl = runmask(it['pid'], it.get('slot'), 2 if f == 'cut_top' else 8)
    elif f == 'nearE':
        b128 = D.bits(it['pid'])[0]; near = D.m(b128, ['S_stub-L']); fig = D.mnot(b128, ['S_stub-L', 'bounds_anchor'])
        fl = near & ~fig; fl2 = fl & ndi.binary_dilation(fig, structure=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))
    elif f.startswith('texels:'):
        _, view, src, slot = f.split(':'); run = runmask(src, slot, 2); pr, mt = probe(view, src, slot)
        pix = pr[:, 0].astype(int); sel = run.ravel()[pix]; tex = {(int(x), int(y)) for x, y in pr[sel, 1:3]}
        q, _ = probe(view, it['pid'], slot); hit = np.array([(int(x), int(y)) in tex for x, y in q[:, 1:3]])
        fl = np.zeros(a.size, bool); fl[q[hit, 0].astype(int)] = True; fl = fl.reshape(a.shape); col = [0, 255, 255]
        it['label'] += f"  (contribution at these px: max {float((q[hit, 3] * q[hit, 4]).max()):.0f}/255, T min {float(q[hit, 4].min()):.2f})" if hit.any() else '  (texels not sampled)'
    if 'cxy' in it: cx, cy = D.RX + it['cxy'][0] * SS, D.RY - it['cxy'][1] * SS
    else: ys, xs = np.nonzero(fl); cx, cy = xs.mean(), ys.mean()
    cx = int(cx) // 12 * 12; cy = int(cy) // 12 * 12; y0, x0 = cy - HALF, cx - HALF
    win = im[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF]; al = win[..., 3:4] / 255; rgb = win[..., :3] * al + BG * (1 - al)
    fw = fl[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF]; fw2 = fl2[y0:y0 + 2 * HALF, x0:x0 + 2 * HALF]
    t1 = rgb.copy(); t1[fw] = col; t1[fw2] = [255, 230, 0]
    A1 = Image.fromarray(np.clip(t1, 0, 255).astype(np.uint8)).resize((480, 480), Image.NEAREST)
    A2 = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((480, 480), Image.NEAREST)
    g = down(im.astype(np.uint8), 12)[cy // 12 - 10:cy // 12 + 10, cx // 12 - 10:cx // 12 + 10]
    ga = g[..., 3:4] / 255; g1 = np.clip(g[..., :3] * ga + BG * (1 - ga), 0, 255).astype(np.uint8)
    A3 = Image.fromarray(g1).resize((240, 240), Image.NEAREST)
    row = Image.new('RGB', (1240, 520), (20, 20, 24)); row.paste(A1, (0, 36)); row.paste(A2, (480, 36)); row.paste(A3, (965, 36)); row.paste(Image.fromarray(g1), (1210, 36))
    dr = ImageDraw.Draw(row); dr.text((4, 3), f"{it['label']}", fill=(255, 255, 0))
    dr.text((4, 18), f"[{it['pid']}] tint = {f.split(':')[0]} ({int(fw.sum())} hi-res px) | 12x, no tint | 1x x12 | 1x true size   (window 20x20 game px)", fill=(200, 200, 200))
    rows.append(row)
sheet = Image.new('RGB', (1240, sum(r.height for r in rows)))
y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.height
sheet.save(OUTP); print(OUTP, sheet.size)

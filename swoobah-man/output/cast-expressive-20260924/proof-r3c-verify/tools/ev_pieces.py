"""gateotty r3c: close-up of the two secondary exposed pieces of turn f1 + walk wf1 (bb3e3cb1d88a): a 6x6 game px window at 12x, x6 nearest,
tinted (red main exposed, magenta other pieces, yellow main base) | clean | same window at 3x and 1x (x24 / x72 nearest). usage: ev_pieces.py <scratch> <out>"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down
S = Path(sys.argv[1]); D = RD(S / 'r' / 'thief-ex'); p = 'bb3e3cb1d88a'; BG = np.array([40, 44, 52], float)
CR = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]); EI = np.ones((3, 3), bool)
b128 = D.bits(p)[0]; near = D.m(b128, ['S_stub-L']); fig = D.mnot(b128, ['S_stub-L', 'S_stub-R', 'bounds_anchor']); E = near & ~fig
lE, nE = ndi.label(E, structure=EI); sz = ndi.sum(E, lE, range(1, nE + 1)); main = lE == int(np.argmax(sz)) + 1; oth = E & ~main
Bs = E & ndi.binary_dilation(fig, structure=CR)
ys, xs = np.nonzero(oth); cy, cx = int(ys.mean()) // 12 * 12, int(xs.mean()) // 12 * 12; y0, x0 = cy - 36, cx - 36
im = D.rgba(p).astype(float); w = im[y0:y0 + 72, x0:x0 + 72]; al = w[..., 3:4] / 255; rgb = w[..., :3] * al + BG * (1 - al); t = rgb.copy()
t[main[y0:y0 + 72, x0:x0 + 72]] = [255, 40, 40]; t[oth[y0:y0 + 72, x0:x0 + 72]] = [255, 0, 255]; t[(Bs & main)[y0:y0 + 72, x0:x0 + 72]] = [255, 230, 0]
A = Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)).resize((432, 432), Image.NEAREST); B = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((432, 432), Image.NEAREST)
def sc(k):
    g = down(w.astype(np.uint8), k); ga = g[..., 3:4] / 255; return Image.fromarray(np.clip(g[..., :3] * ga + BG * (1 - ga), 0, 255).astype(np.uint8)).resize((432, 432), Image.NEAREST)
out = Image.new('RGB', (4 * 437, 470), (20, 20, 24))
for i, im_ in enumerate((A, B, sc(4), sc(12))): out.paste(im_, (i * 437, 36))
d = ImageDraw.Draw(out); d.text((4, 3), 'r3c turn f1 + walk wf1: the two extra contact pieces (magenta, 6 + 3 hi-res px, 1 hi-res px wide) vs the main exposed arm (red, base yellow)', fill=(255, 255, 0))
d.text((4, 18), '6x6 game px window | 12x tint | 12x clean | 3x | 1x  (all nearest-upscaled to the same size)', fill=(200, 200, 200))
out.save(sys.argv[2]); print(sys.argv[2])

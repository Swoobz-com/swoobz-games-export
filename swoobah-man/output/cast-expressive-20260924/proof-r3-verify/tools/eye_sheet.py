"""evidence: profile vs LA eye, full composite 1x (phase 0) x10 nearest with the cyan-glow component outlined red, plus the 12x crop. usage: eye_sheet.py <scratch> <out png> pid..."""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import down
S = Path(sys.argv[1]); OUTP = Path(sys.argv[2]); pids = sys.argv[3:]
st = json.loads((S / 'r' / 'thief-ex' / 'stats.json').read_text()); RX, RY = st['RX'], st['RY']
tiles = []
for pid in pids:
    im = np.asarray(Image.open(S / 'r' / 'thief-ex' / f'{pid}.png').convert('RGBA'))
    g = down(im, 12); m = (g[..., 3] >= 128) & (g[..., 1] >= 150) & (g[..., 2] >= 150) & (g[..., 0] <= 110)
    lab, n = ndi.label(m); sz = ndi.sum(m, lab, range(1, n + 1)) if n else []; big = lab == (int(np.argmax(sz)) + 1) if n else m
    cx, cy = RX // 12, RY // 12
    crop = g[cy - 50:cy - 25, cx - 18:cx + 6].copy(); bm = big[cy - 50:cy - 25, cx - 18:cx + 6]
    bg = np.array([40, 44, 52], float); a = crop[..., 3:4] / 255; rgb = crop[..., :3] * a + bg * (1 - a)
    t = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize((24 * 10, 25 * 10), Image.NEAREST); d = ImageDraw.Draw(t)
    for y, x in zip(*np.nonzero(bm)): d.rectangle([x * 10, y * 10, x * 10 + 9, y * 10 + 9], outline=(255, 40, 40))
    d.text((4, 4), f'{pid} eye {int(big.sum())} px', fill=(255, 255, 0))
    hi = im[(cy - 50) * 12:(cy - 25) * 12, (cx - 18) * 12:(cx + 6) * 12].astype(float); ah = hi[..., 3:4] / 255
    h = Image.fromarray(np.clip(hi[..., :3] * ah + bg * (1 - ah), 0, 255).astype(np.uint8)).resize((240, 250), Image.LANCZOS)
    col = Image.new('RGB', (480, 250)); col.paste(t, (0, 0)); col.paste(h, (240, 0)); tiles.append(col)
sheet = Image.new('RGB', (480, 250 * len(tiles)))
for i, t in enumerate(tiles): sheet.paste(t, (0, 250 * i))
sheet.save(OUTP); print(OUTP)

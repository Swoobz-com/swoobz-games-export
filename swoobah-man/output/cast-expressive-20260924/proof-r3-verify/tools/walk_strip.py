"""evidence: the 16 side-walk frames of the EXPORT json (my raw render), row 1 = 3x (box-down of the 12x render), row 2 = 1x shown x4 nearest,
row 3 = 1x true size; ground line = root row (red tick). usage: walk_strip.py <scratch> <out>"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, str(Path(__file__).parent)); from vlib import down
S = Path(sys.argv[1]); CAST = Path(__file__).resolve().parents[2]
W = json.loads((CAST / 'proof-r3-verify' / 'data' / 'thief_gates.json').read_text())['walk_pids']
st = json.loads((S / 'r' / 'thief-ex' / 'stats.json').read_text()); RX, RY = st['RX'] // 12, st['RY'] // 12
BG = np.array([58, 30, 36.]); tiles3, tiles1 = [], []
for k in range(16):
    im = np.asarray(Image.open(S / 'r' / 'thief-ex' / f'{W[str(k)]}.png').convert('RGBA'))
    for f, lst in ((4, tiles3), (12, tiles1)):
        g = down(im, f)[(RY - 52) * 12 // f:(RY + 4) * 12 // f, (RX - 26) * 12 // f:(RX + 26) * 12 // f]
        a = g[..., 3:] / 255; rgb = np.clip(g[..., :3] * a + BG * (1 - a), 0, 255).astype(np.uint8); lst.append(Image.fromarray(rgb))
w3, h3 = tiles3[0].size; w1, h1 = tiles1[0].size
sheet = Image.new('RGB', (16 * (w3 + 4), h3 + h1 * 4 + h1 + 60), (15, 15, 18)); d = ImageDraw.Draw(sheet)
for k in range(16):
    x = k * (w3 + 4); sheet.paste(tiles3[k], (x, 20)); d.line([x, 20 + 52 * 3, x + w3, 20 + 52 * 3], fill=(255, 0, 0))
    sheet.paste(tiles1[k].resize((w1 * 4, h1 * 4), Image.NEAREST), (x, 30 + h3)); sheet.paste(tiles1[k], (x, 40 + h3 + h1 * 4))
    d.text((x + 2, 4), f'wf{k}', fill=(255, 255, 0))
sheet.save(sys.argv[2]); print(sheet.size)

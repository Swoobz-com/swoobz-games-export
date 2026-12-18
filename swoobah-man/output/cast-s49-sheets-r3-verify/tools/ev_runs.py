"""gateotty s49 r3 evidence: for each (record cell, slot) run listed, a 16 x 16 game px window around the run: [12x composite on dark floor with the
run px tinted magenta | same clean | 1x (box-down 12, phase 0) x12 nearest]. usage: ev_runs.py <scratch> <raw json> <r3 dir> <out png> <cell:slot> ..."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD, down
S = Path(sys.argv[1]); RG = json.loads(Path(sys.argv[2]).read_text()); SJ = json.loads((Path(sys.argv[3]) / 'sheets.json').read_text())
D = RD(S / 'r' / 'thief-new'); SS = 12; DARK = np.array([38, 34, 52], np.float32)
def pid_of(spec):
    rec, n = spec.split('['); clip, sk = rec.split('/'); return SJ['figures']['thief']['clips'][clip][sk]['s49']['cells'][int(n[:-1])]['pid']
rows = []
for arg in sys.argv[5:]:
    cellspec, slot = arg.split(':'); p = pid_of(cellspec); runs = [r for r in RG['thief'][p]['cut_runs'] if r['slot'] == slot and r['DEFECT']]
    for r in runs[:2]:
        rgba = D.rgba(p).astype(np.float32); a = rgba[..., 3:4] / 255
        comp = rgba[..., :3] * a + DARK * (1 - a)
        cx, cy = int(D.RX + r['xy_game'][0] * SS), int(D.RY - r['xy_game'][1] * SS)
        b128, b64, top, fl = D.bits(p); mk = rgba[..., 3] >= 128; sil = mk & ~ndi.binary_erosion(mk, structure=np.ones((3, 3), bool))
        runm = sil & ((fl & 8) > 0) & (top == D.sidx[slot])
        h = 8 * SS; y0, x0 = max(0, cy - h), max(0, cx - h); win = (slice(y0, y0 + 2 * h), slice(x0, x0 + 2 * h))
        t = comp.copy(); t[runm] = [255, 0, 255]
        g = down(rgba, SS, (x0 % SS, y0 % SS)); ga = g[..., 3:4] / 255; gc = g[..., :3] * ga + DARK * (1 - ga)
        gy0, gx0 = (y0 - y0 % SS) // SS, (x0 - x0 % SS) // SS
        gw = np.repeat(np.repeat(gc[gy0:gy0 + 16, gx0:gx0 + 16], 12, 0), 12, 1)
        panel = np.concatenate([t[win], comp[win], gw[:2 * h, :2 * h]], 1)
        lab = Image.fromarray(np.clip(panel, 0, 255).astype(np.uint8)); ImageDraw.Draw(lab).text((4, 4), f'{cellspec} {slot} {r["len"]}px drop k5 {r["drop_k5"]}', fill=(255, 255, 0))
        rows.append(np.asarray(lab))
W = max(r.shape[1] for r in rows); out = np.concatenate([np.pad(r, ((0, 4), (0, W - r.shape[1]), (0, 0))) for r in rows], 0)
Image.fromarray(out).save(sys.argv[4]); print(out.shape)

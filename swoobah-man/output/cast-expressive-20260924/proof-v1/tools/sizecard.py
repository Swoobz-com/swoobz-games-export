"""Size card (KEY-POSES v2 §6.4): a rest line-up on the real plate, 1x (22.5 px/tile) and 3x (native).
Left to right: warden (live sheet, drawn as the engine draws it: box 2*1.9806 cells, lift 0.1595), thief (new rig, rest),
cyan new at 1.64 / 1.85 / 2.00 tiles (idle f0; 2.00 is the pinned render, the others are that render scaled), live Blender
cyan D and U (box 2*1.8889 cells, lift 0.5659). Heights are MEASURED on the drawn figure (alpha >= 128) and printed.
usage: python sizecard.py <scratch>"""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
sys.argv = sys.argv[:2]
import compose as C

REST = json.loads((C.BUILD / 'rest-pids.json').read_text())
TLc = C.TL['cyan-main']['panels']['A']
CYAN_IDLE0 = next(r['pid'] for r in TLc if r['state'].startswith('idle') and r['k'] > 300)
ROW, COLS = 23, [16, 19, 22, 25, 28, 31, 34, 37]


def live_box(path, R, frame=0):
    sheet = Image.open(C.SM / 'assets' / path).convert('RGBA')
    return C.premul(np.asarray(sheet.crop((0, 0, 128, 128))).astype(np.float32) / 255.0), R


def figure_height(a):
    ys = np.nonzero((a[..., 3] >= 0.5).any(1))[0]
    return (ys.max() - ys.min() + 1) if len(ys) else 0


def main():
    cells = [C.CELL[(c, ROW)] for c in COLS]
    xs = [p[0] for p in cells]; ys = [p[1] for p in cells]
    Tp = float(np.median([p[2] for p in cells]))
    spec = dict(x0=min(xs) - 2.3 * Tp, x1=max(xs) + 2.3 * Tp, y0=min(ys) - 3.2 * Tp, y1=max(ys) + 1.3 * Tp, Tp=Tp, vs=C.TILE / Tp)
    items = [('warden (live)', 'live', ('hunter/walk_D.png', 1.9806, 0.1595)),
             ('thief NEW rest', 'rig', ('thief', REST['thief']['F'], 1.0)),
             ('cyan NEW 1.64', 'rig', ('cyan', CYAN_IDLE0, 1.64 / 2.0)),
             ('cyan NEW 1.85', 'rig', ('cyan', CYAN_IDLE0, 1.85 / 2.0)),
             ('cyan NEW 2.00', 'rig', ('cyan', CYAN_IDLE0, 1.0)),
             ('cyan LIVE D', 'live', ('ghosts-small/cyan_D.png', 1.8889, 0.5659)),
             ('cyan LIVE U', 'live', ('ghosts-small/cyan_U.png', 1.8889, 0.5659))]
    meas = {}
    for Z in (1, 3):
        cv = C.board(spec, Z).copy()
        T = C.TILE * Z; vs = spec['vs'] * Z
        labels = []
        for (name, kind, arg), (x, y, _) in zip(items, cells):
            X, Y = (x - spec['x0']) * vs, (y - spec['y0']) * vs
            C.shadow(cv, X, Y, T)
            layer = np.zeros_like(cv)
            if kind == 'live':
                a, R = live_box(arg[0], arg[1])
                size = int(round(2 * R * T))
                im = Image.fromarray((a * 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS)
                spr = np.asarray(im).astype(np.float32) / 255.0
                ix, iy = int(round(X - size / 2)), int(round(Y - arg[2] * T - size / 2))
                H, W = layer.shape[:2]
                a0, b0 = max(0, -iy), max(0, -ix); a1, b1 = min(size, H - iy), min(size, W - ix)
                layer[iy + a0:iy + a1, ix + b0:ix + b1] = spr[a0:a1, b0:b1]
            else:
                rig, pid, k = arg
                spr = C.sprite(rig, pid, False)
                g = C.RIGC[rig]
                if k != 1.0:
                    h, w = spr.shape[:2]
                    im = Image.fromarray((spr * 255).astype(np.uint8), 'RGBA').resize((int(round(w * k)), int(round(h * k))), Image.LANCZOS)
                    spr = np.asarray(im).astype(np.float32) / 255.0
                C.place(layer, spr, X, Y, g['rx'] * C.SS * k, g['ry'] * C.SS * k, Z)
            hpx = figure_height(layer) / Z
            meas[name] = {'height_game_px': round(float(hpx), 2), 'tiles': round(float(hpx) / C.TILE, 3)}
            cv = C.over(cv, layer)
            labels.append((X, name, hpx))
        img = C.to_img(cv)
        bar = 34 * Z
        out = Image.new('RGB', (img.width, img.height + bar + 16 * Z), (18, 14, 20))
        out.paste(img, (0, 16 * Z))
        dr = ImageDraw.Draw(out)
        dr.text((4, 2), 'SIZE CARD · rest line-up on the real plate · 22.5 px/tile · SIZE PROPOSED 2.00 (not decided) · heights measured (alpha>=128)',
                fill=(235, 225, 210), font=C.font(9 * Z if Z == 1 else 24))
        for X, name, hpx in labels:
            f = C.font(8 if Z == 1 else 22)
            dr.text((X - 24 * Z, img.height + 16 * Z + 2), name, fill=(200, 220, 240), font=f)
            dr.text((X - 24 * Z, img.height + 16 * Z + 14 * Z), f'{hpx / C.TILE:.2f} t · {hpx:.1f} px', fill=(255, 230, 160), font=f)
        out.save(C.PROOF / f'size-card-{Z}x.png')
    (C.BUILD / 'size-card.json').write_text(json.dumps(meas, indent=1))
    print(json.dumps(meas, indent=1))


if __name__ == '__main__':
    main()

"""PROOF ROUND 2 face card (v3 §5): stills on the real plate at 1x (game size) and native 3x.
Row 1: cyan FRONT smile / perk "o" / perk grin / taunt U2 grin / stop B1 (+ the proof-v1 cyan face for reference).
Row 2: cyan SIDE, the same five.
Row 3: thief side profile vs hood-34 (LA-S-cam), thief front I1 vs hood-34 (turn R) vs hood-34-left (turn L).
Each tile = the plate around one lane cell (thief-main lane), contact shadow on, the figure's root on the cell centre.
usage: python facecard.py <scratch>
"""
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import compose as C

PROOF = Path(__file__).resolve().parent.parent
FACE = json.loads((PROOF / 'build' / 'face-card-poses.json').read_text())
TLv1 = json.loads((PROOF.parent / 'proof-v1' / 'build' / 'timeline.json').read_text())


def tile(rig, pid, flip, label, Z, spec, pos):
    rec = {'pid': pid, 'rig': rig, 'flip': flip, 'pos': pos}
    im = C.to_img(C.render_panel(rec, rig.split('_')[0], spec, Z))
    vs = spec['vs'] * Z; T = C.TILE * Z
    X, Y = (pos[0] - spec['x0']) * vs, (pos[1] - spec['y0']) * vs
    cw, ch = int(2.6 * T), int(3.05 * T)
    crop = im.crop((int(X - cw / 2), int(Y - 2.6 * T), int(X + cw / 2), int(Y - 2.6 * T) + ch))
    fs = 9 if Z == 1 else 17
    lh = 2 * fs + 8
    t = Image.new('RGB', (cw, ch + lh), (18, 14, 20))
    t.paste(crop, (0, 0))
    d = ImageDraw.Draw(t)
    words = label.split(' · ')
    d.text((3, ch + 2), words[0][:40], fill=(160, 200, 230), font=C.font(fs))
    d.text((3, ch + 3 + fs), ' · '.join(words[1:])[:44], fill=(240, 235, 225), font=C.font(fs))
    return t


def main():
    panels = {'lane': C.TL['thief-main']['panels']['R2']}
    spec = C.crop_spec(panels, 'thief')
    pos = C.CELL[(47, 9)][:2]
    v1c = TLv1['cyan-main']['panels']['A'][0]['pid']
    rows = [[('cyan', f['pid'], f['flip'], f['label']) for f in FACE['cyan'][:5]] + [('cyan_v1', v1c, False, 'cyan front · proof v1 (reference)')],
            [('cyan', f['pid'], f['flip'], f['label']) for f in FACE['cyan'][5:]],
            [('thief', f['pid'], f['flip'], f['label']) for f in FACE['thief']]]
    for Z in (1, 3):
        R = [[tile(*it, Z, spec, pos) for it in row] for row in rows]
        tw, th = R[0][0].size
        gap = 2 * Z
        head = 14 if Z == 1 else 34
        W = max(len(r) for r in R) * (tw + gap) + gap
        H = head + len(R) * (th + gap) + gap
        out = Image.new('RGB', (W, H), (8, 6, 10))
        ImageDraw.Draw(out).text((gap, 2), f'FACE CARD {Z}x · ' + C.TAG + (' · 22.5 px/tile, game size' if Z == 1 else ' · native 3x render'),
                                 fill=(235, 225, 210), font=C.font(10 if Z == 1 else 22))
        for ri, r in enumerate(R):
            for ci, t in enumerate(r):
                out.paste(t, (gap + ci * (tw + gap), head + ri * (th + gap)))
        out.save(PROOF / f'face-card-{Z}x.png', optimize=True)
        print('face card', Z, out.size)


if __name__ == '__main__':
    main()

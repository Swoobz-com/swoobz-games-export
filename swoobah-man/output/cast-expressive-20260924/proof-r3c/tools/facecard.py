"""PROOF ROUND 3b face card: stills on the real plate at 1x (game size) and native 3x.
Row 1: thief side profile R2 | R3b profile | R3b look-ahead 3/4 (the eye card in focus/ has the 12x crops).
Row 2: cyan FRONT: calm smile | R2 grin | R3b grin     (the perk hold f18: R2 = plates-v3 grin at mouth scale 1.00, R3b = plates-v4b grin at 1.10 = export)
Row 3: cyan SIDE:  calm smile | R2 grin | R3b grin     (the side taunt U2 f27, the reachable side grin: R2 = plates-v3 grin + the R2 eye position,
                                                        R3b = plates-v4b grin + the R5 eye 0.7 rig units inward = export)
The R2 grin tiles are scratch renders of the export cyan doc with the plates-v3 grin swapped back in (render_all.py cyan_controls, never in export/);
every other tile is the export render. Each tile = the plate around one lane cell, contact shadow on, the root on the cell centre.
usage: python facecard.py <scratch>
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw
import compose as C

PROOF = C.PROOF
C.RIGC['cy_v3'] = dict(W=100, H=100, rx=50, ry=84, dir='cy_v3')
C.RIGC['cyan_il'] = dict(W=100, H=100, rx=50, ry=84, dir='il_cyan')


def tile(rig, pid, label, Z, spec, pos):
    rec = {'pid': pid, 'rig': rig, 'flip': False, 'pos': pos}
    im = C.to_img(C.render_panel(rec, spec, Z))
    vs = spec['vs'] * Z; T = C.TILE * Z
    X, Y = (pos[0] - spec['x0']) * vs, (pos[1] - spec['y0']) * vs
    cw, ch = int(2.6 * T), int(3.05 * T)
    crop = im.crop((int(X - cw / 2), int(Y - 2.6 * T), int(X + cw / 2), int(Y - 2.6 * T) + ch))
    fs = 9 if Z == 1 else 17
    w = label.split(' · ')
    t = Image.new('RGB', (cw, ch + len(w) * (fs + 1) + 8), (18, 14, 20))
    t.paste(crop, (0, 0))
    d = ImageDraw.Draw(t)
    for i, part in enumerate(w):
        col = ((160, 200, 230) if part.startswith('R3c') else (200, 170, 140)) if i == 0 else (240, 235, 225)
        d.text((3, ch + 2 + i * (fs + 1)), part[:34], fill=col, font=C.font(fs))
    return t


def main():
    C.init()
    r2 = json.loads((PROOF.parent / 'proof-r2' / 'build' / 'face-card-poses.json').read_text())
    r3 = json.loads((PROOF / 'build' / 'face-card-poses.json').read_text())
    fr2 = lambda rig, key: next(f['pid'] for f in r2[rig] if key in f['label'])
    fr3 = lambda key: next(f['pid'] for f in r3['cyan'] if key in f['label']) if not key.startswith('thief') else None
    th3 = lambda key: next(f['pid'] for f in r3['thief'] if key in f['label'])
    cy = lambda v, key: next(f['pid'] for f in r3['cyan'] if f['label'].startswith(f'cyan {v}') and key in f['label'])
    rows = [[('thief_r2', fr2('thief', 'side · profile'), 'R2 · thief side profile · walk W1'), ('thief', th3('profile (walk W1)'), 'R3c · thief side profile · walk W1'),
             ('thief', th3('LA 3/4'), 'R3c · look-ahead 3/4 · LA-S-cam, W1')],
            [('cyan', cy('front', 'calm smile'), 'R3c · front calm smile · idle f0, unchanged'),
             ('cy_v3', 'g_front_100', 'R2 · front grin · perk f18, v3 plate, s 1.00'),
             ('cyan', cy('front', 'perk grin'), 'R3c · front grin · perk f18, v4b teeth, s 1.10')],
            [('cyan', cy('side', 'calm smile'), 'R3c · side calm smile · idle f0, unchanged'),
             ('cy_v3', 'g_side_r2', 'R2 · side grin · taunt f27, v3 plate, R2 eye'),
             ('cyan', cy('side', 'taunt U2'), 'R3c · side grin · taunt f27, v4b teeth, eye in')]]
    ill = set(json.loads((PROOF / 'build' / 'illustration-poses.json').read_text())['cyan'])
    rows = [[(('cyan_il' if (rig == 'cyan' and pid in ill) else rig), pid, lab.replace('idle f0, unchanged', 'idle f0 (scratch: no side idle)') if (rig == 'cyan' and pid in ill) else lab)
             for rig, pid, lab in row] for row in rows]
    panels = {'lane': C.TL['thief-main']['panels']['R3c']}
    spec = C.crop_spec(panels, 'thief')
    pos = C.CELL[(47, 9)][:2]
    for Z in (1, 3):
        R = [[tile(*it, Z, spec, pos) for it in row] for row in rows]
        tw, th = R[0][0].size
        gap = 2 * Z; head = 14 if Z == 1 else 34
        W = max(len(r) for r in R) * (tw + gap) + gap
        H = head + len(R) * (th + gap) + gap
        out = Image.new('RGB', (W, H), (8, 6, 10))
        ImageDraw.Draw(out).text((gap, 2), f'FACE CARD {Z}x · calm smile | R2 grin | R3c grin · ' + C.TAG +
                                 (' · 22.5 px/tile, game size' if Z == 1 else ' · native 3x render'), fill=(235, 225, 210), font=C.font(10 if Z == 1 else 22))
        for ri, r in enumerate(R):
            for ci, t in enumerate(r):
                out.paste(t, (gap + ci * (tw + gap), head + ri * (th + gap)))
        out.save(PROOF / f'face-card-{Z}x.png', optimize=True)
        print('face card', Z, out.size)


if __name__ == '__main__':
    main()

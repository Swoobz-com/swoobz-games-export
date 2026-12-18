"""PROOF ROUND 3 face card (spec v4 §3): stills on the real plate at 1x (game size) and native 3x, R2 next to R3.
Row 1: thief side profile R2 | R3, R3 profile | R3 look-ahead 3/4.
Row 2: cyan FRONT: calm smile, perk "o", perk grin (R2 1.00 | R3 1.10), taunt U2 grin, each R2 | R3.
Row 3: cyan SIDE: the same (the side perk poses and the side taunt U2 are face-card-only: rendered from a scratch copy of the export doc).
Each tile = the plate around one lane cell, contact shadow on, the figure's root on the cell centre.
usage: python facecard.py <scratch>
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw
import compose as C

PROOF = C.PROOF
C.RIGC['cyan_il'] = dict(W=100, H=100, rx=50, ry=84, dir='il_cyan')


def tile(rig, pid, label, Z, spec, pos):
    rec = {'pid': pid, 'rig': rig, 'flip': False, 'pos': pos}
    im = C.to_img(C.render_panel(rec, spec, Z))
    vs = spec['vs'] * Z; T = C.TILE * Z
    X, Y = (pos[0] - spec['x0']) * vs, (pos[1] - spec['y0']) * vs
    cw, ch = int(2.6 * T), int(3.05 * T)
    crop = im.crop((int(X - cw / 2), int(Y - 2.6 * T), int(X + cw / 2), int(Y - 2.6 * T) + ch))
    fs = 9 if Z == 1 else 17
    t = Image.new('RGB', (cw, ch + 2 * fs + 8), (18, 14, 20))
    t.paste(crop, (0, 0))
    d = ImageDraw.Draw(t)
    w = label.split(' · ')
    d.text((3, ch + 2), w[0][:40], fill=(160, 200, 230) if w[0].startswith('R3') else (200, 170, 140), font=C.font(fs))
    d.text((3, ch + 3 + fs), ' · '.join(w[1:])[:44], fill=(240, 235, 225), font=C.font(fs))
    return t


def main():
    C.init()
    r2 = json.loads((PROOF.parent / 'proof-r2' / 'build' / 'face-card-poses.json').read_text())
    r3 = json.loads((PROOF / 'build' / 'face-card-poses.json').read_text())
    ill = set(json.loads((PROOF / 'build' / 'illustration-poses.json').read_text())['cyan'])
    fr2 = lambda rig, key: next(f['pid'] for f in r2[rig] if key in f['label'])
    fr3 = lambda rig, key: next(f['pid'] for f in r3[rig] if key in f['label'])
    rows = [[('thief_r2', fr2('thief', 'side · profile'), 'R2 · thief side profile'), ('thief', fr3('thief', 'profile (walk W1)'), 'R3 · thief side profile'),
             ('thief', fr3('thief', 'LA 3/4'), 'R3 · look-ahead 3/4 (LA-S-cam)')]]
    for v in ('front', 'side'):
        row = []
        for k2, k3, lab in (('smile (idle f0)', 'calm smile (idle f0)', 'calm smile'), ('perk "o"', 'perk "o"', 'perk "o"'),
                            ('perk grin', 'perk grin', 'perk grin'), ('taunt U2', 'taunt U2', 'taunt U2 grin')):
            p2 = next(f['pid'] for f in r2['cyan'] if f['label'].startswith(f'cyan {v}') and k2 in f['label'])
            p3 = next(f['pid'] for f in r3['cyan'] if f['label'].startswith(f'cyan {v}') and k3 in f['label'])
            s2 = ' (s 1.00)' if lab == 'perk grin' else ''; s3 = ' (s 1.10)' if lab == 'perk grin' else ''
            row += [('cyan_r2', p2, f'R2 · cyan {v} · {lab}{s2}'), ('cyan_il' if p3 in ill else 'cyan', p3, f'R3 · cyan {v} · {lab}{s3}')]
        rows.append(row)
    panels = {'lane': C.TL['thief-main']['panels']['R3']}
    spec = C.crop_spec(panels, 'thief')
    pos = C.CELL[(47, 9)][:2]
    for Z in (1, 3):
        R = [[tile(*it, Z, spec, pos) for it in row] for row in rows]
        tw, th = R[0][0].size
        gap = 2 * Z; head = 14 if Z == 1 else 34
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

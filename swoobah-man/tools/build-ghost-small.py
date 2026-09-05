"""build-ghost-small.py -- the 128-box copies the ENGINE actually draws.

assets/ghost-<colour>/walk_<DIR>.png are 256-box sheets; the board draws GHOST_ART_BOX = 128, so every
ghost sheet ships a half-scale copy (S32 §4g: sixteen 256-boxes would have pushed the plate out of
texture memory). The recipe was not written down; it was RECOVERED numerically in S34 by replaying
candidate downscales against the shipped assets/ghosts-small/cyan_D.png -- a PREMULTIPLIED LANCZOS
half-scale reproduces it byte-for-byte (plain LANCZOS on straight alpha does not: max err 255 in the
transparent fringe). Same function as build-sheets.premul_resize, deliberately.

    python tools/build-ghost-small.py                # walk sheets -> assets/ghosts-small/<colour>_<DIR>.png
    python tools/build-ghost-small.py --clips        # clip sheets -> assets/ghost-clips/<colour>/<clip>/small_<DIR>.png
    python tools/build-ghost-small.py --verify       # prove the recipe still reproduces a shipped file
"""
import os, sys, json
import numpy as np
from PIL import Image

COLOURS = ['cyan', 'violet', 'pink', 'white']
DIRS = ['D', 'U', 'L', 'R']
CLIPS = ['taunt', 'sprint', 'strike', 'spook']


def premul_half(path):
    im = Image.open(path).convert('RGBA')
    f = np.asarray(im).astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA') \
        .resize((im.width // 2, im.height // 2), Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); a2 = p[..., 3:4] / 255
    un = np.where(a2 > 0, p[..., :3] / np.maximum(a2, 1e-6), 0)
    return Image.fromarray(np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    if '--verify' in sys.argv:
        a = np.asarray(premul_half('assets/ghost-cyan/walk_D.png')).astype(int)
        b = np.asarray(Image.open('assets/ghosts-small/cyan_D.png').convert('RGBA')).astype(int)
        print('verify max err', np.abs(a - b).max() if a.shape == b.shape else 'SHAPE MISMATCH')
        sys.exit(0)
    if '--clips' in sys.argv:
        for c in COLOURS:
            for clip in CLIPS:
                d = f'assets/ghost-clips/{c}/{clip}'
                if not os.path.isdir(d):
                    continue
                for k in DIRS:
                    premul_half(f'{d}/walk_{k}.png').save(f'{d}/small_{k}.png')
                print('small', c, clip)
    else:
        os.makedirs('assets/ghosts-small', exist_ok=True)
        for c in COLOURS:
            for k in DIRS:
                premul_half(f'assets/ghost-{c}/walk_{k}.png').save(f'assets/ghosts-small/{c}_{k}.png')
            print('small walk', c)

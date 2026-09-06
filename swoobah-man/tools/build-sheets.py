"""build-sheets.py -- keyed clip frames -> the player's sprite sheets the engine can play.

    python tools/build-sheets.py --out assets/player --L <tagL> --U <tagU> --D <tagD> [--R <tagR>] [--every 4] [--frames 30] [--bbox x0,y0,x1,y1]

    --bbox: use THIS common bbox for every direction instead of each direction's own (S32: the walk and the extra clips of
    one character must share one bbox, or the character changes size when a clip cuts in). Compute the union with --union.
    --bbox-D / --bbox-U / --bbox-L / --bbox-R: per-direction override (S32 R5: a second warden sheet set must reuse the
    FIRST set's per-direction bboxes verbatim, or the two do not register 1:1 when the engine cross-fades between them.
    R falls back to L's box, because R is L mirrored). A direction with no override falls back to --bbox, then to its own.

For each direction: take every Nth keyed frame of output/fal/<tag>/fNNN-k.png (the fal loops close on
their last frame, so a 121-frame loop sampled every 4th gives 30 frames that still loop), keep the
LARGEST alpha component per frame (a baked glow puddle is a separate component), fit ALL frames of a
direction on ONE common bbox (so the bob is real and the sprite never re-centres per frame), scale
so max(common w, h) = 221 px in a 256 box (the S29 sprite contract), and tile them 6x5 into
walk_<DIR>.png. R is the horizontal mirror of L when --R is not given (the board's light is from
below, so a mirror is symmetric). Writes manifest.json: cols, rows, frames, box, fps, per-direction
file, plus the measured bob (px of vertical travel at 256) and the common-bbox scale.
"""
import sys, os, json, glob
import numpy as np
from PIL import Image
from scipy import ndimage

BOX = 256; FIT = 221; COLS = 6
# --box <n> (S35): build at a smaller tile, keeping the FIT/BOX ratio the engine's
# PLAYER_ART_FIT_FRAC is. The thief and the warden were drawn at 62.9 / 67.2 px from a 256 box —
# a 4x high-quality downscale that destroys every internal edge before it reaches the screen and
# costs 4x the texture for nothing (docs/MOTION-QC-S35.md H4 / A3). 128 puts both under 2.2x.
# 221/256 rounded half-up: 128 -> 111.


def opt(name, default):
    a = sys.argv
    return a[a.index(name) + 1] if name in a else default


def frames_of(tag, every, count):
    files = sorted(glob.glob(f'output/fal/{tag}/f[0-9][0-9][0-9]-k.png'))
    pick = files[::every][:count]
    out = []
    for p in pick:
        a = np.asarray(Image.open(p).convert('RGBA')).copy()
        lab, n = ndimage.label(a[..., 3] > 128)
        if n > 1:
            sizes = ndimage.sum(a[..., 3] > 128, lab, range(1, n + 1))
            keep = ndimage.binary_dilation(lab == (int(np.argmax(sizes)) + 1), iterations=6)
            a[..., 3] = np.where(keep, a[..., 3], 0)
        out.append(a)
    return out, pick


def premul_resize(rgba, size):
    f = rgba.astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); al2 = p[..., 3:4] / 255
    un = np.where(al2 > 0, p[..., :3] / np.maximum(al2, 1e-6), 0)
    return np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8)


def frames_bbox(frames):
    boxes = []
    for a in frames:
        ys, xs = np.where(a[..., 3] > 8)
        boxes.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    b = np.array(boxes)
    return int(b[:, 0].min()), int(b[:, 1].min()), int(b[:, 2].max()), int(b[:, 3].max())


FORCE_BBOX = None
BBOX_BY_DIR = {}


def sheet(frames, mirror=False, bbox=None):
    X0, Y0, X1, Y1 = bbox if bbox else (FORCE_BBOX if FORCE_BBOX else frames_bbox(frames))
    side = max(X1 - X0, Y1 - Y0); s = FIT / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    rows = (len(frames) + COLS - 1) // COLS
    im = np.zeros((rows * BOX, COLS * BOX, 4), np.uint8)
    tops = []
    for i, a in enumerate(frames):
        crop = a[Y0:Y1, X0:X1]
        if mirror:
            crop = crop[:, ::-1]
        t = premul_resize(crop, (tw, th))
        ox = (BOX - tw) // 2; oy = (BOX - th) // 2
        r, c = divmod(i, COLS)
        im[r * BOX + oy:r * BOX + oy + th, c * BOX + ox:c * BOX + ox + tw] = t
        ys = np.where(t[..., 3] > 8)[0]; tops.append(int(ys.min()) if len(ys) else 0)
    return Image.fromarray(im, 'RGBA'), {'common_bbox': [int(X0), int(Y0), int(X1), int(Y1)], 'scale': round(float(s), 4),
                                         'tile_wh': [int(tw), int(th)], 'bob_px_256': int(max(tops) - min(tops)), 'rows': rows}


if __name__ == '__main__':
    out = opt('--out', 'assets/player'); every = int(opt('--every', '4')); count = int(opt('--frames', '30'))
    if '--box' in sys.argv:
        BOX = int(opt('--box', '256')); FIT = (BOX * 221 + 128) // 256
    if '--fps' in sys.argv: FPS = int(opt('--fps', '24'))
    else: FPS = 24
    if '--bbox' in sys.argv: FORCE_BBOX = tuple(int(v) for v in opt('--bbox', '').split(','))
    for _d in 'LUDR':
        if '--bbox-' + _d in sys.argv:
            BBOX_BY_DIR[_d] = tuple(int(v) for v in opt('--bbox-' + _d, '').split(','))
    os.makedirs(out, exist_ok=True)
    tags = {d: opt('--' + d, None) for d in 'LUDR'}
    manifest = {'box': BOX, 'fit': FIT, 'cols': COLS, 'frames': count, 'fps': FPS, 'every': every, 'dirs': {}, 'source': {}}
    fl = None
    for d in 'LUD':
        if not tags[d]:
            continue
        fr, pick = frames_of(tags[d], every, count)
        if d == 'L':
            fl = fr
        img, info = sheet(fr, bbox=BBOX_BY_DIR.get(d))
        img.save(f'{out}/walk_{d}.png')
        info['tag'] = tags[d]; info['frames'] = len(fr)
        manifest['dirs'][d] = f'walk_{d}.png'; manifest['source'][d] = info
        print(d, json.dumps(info))
    if tags['R']:
        fr, _ = frames_of(tags['R'], every, count); img, info = sheet(fr, bbox=BBOX_BY_DIR.get('R')); info['tag'] = tags['R']
    else:
        img, info = sheet(fl, mirror=True, bbox=BBOX_BY_DIR.get('R') or BBOX_BY_DIR.get('L')); info['tag'] = tags['L'] + ' (mirrored)'
    img.save(f'{out}/walk_R.png'); info['frames'] = count
    manifest['dirs']['R'] = 'walk_R.png'; manifest['source']['R'] = info
    print('R', json.dumps(info))
    json.dump(manifest, open(f'{out}/manifest.json', 'w'), indent=2)
    print('manifest', f'{out}/manifest.json')

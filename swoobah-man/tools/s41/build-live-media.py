#!/usr/bin/env python3
"""S41 - turn the two live-capture frame sets into the things Tim looks at.

    python tools/s41/build-live-media.py [variant]

Reads output/live-s41/capture[-<variant>].json + frames-live/ + frames-bare/ and writes, per pass:
  * <pass>/crop/f###.png      the 160x120 BOARD-px window around cyan, nearest-neighbour x ZOOM
  * live-cyan[-bare]-30fps.gif   that window at 30 fps (ffmpeg, palette-gen)
  * live-cyan[-bare]-strip.png   a contact strip of every 10th frame, labelled with its clock

THE WINDOW. The rig is authored at BOARD scale - tile = 27.5 board px, cyan 45 board px tall - and
the desktop board draws a tile at ~16 canvas px, so one board px is ~0.58 canvas px and cyan is
~26 canvas px tall on screen. The window is therefore specified in board px (160x120, the brief)
and converted through the frame's own cellPx/27.5, which is exactly the factor the draw path uses.

IT FOLLOWS CYAN. Over 3 s he walks ~130 canvas px, which is more than the window is wide, so a
fixed window would lose him. The window is centred on his ROOT (the lane ground line, mid-figure -
the sprite's only anchor) every frame, and BOTH passes use the SAME centres, so the live and the
bare strip are the same picture minus the layers.
"""
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'output', 'live-s41')
TILE = 27.5
WIN_BOARD = (160, 120)     # the brief's window, in BOARD px
ZOOM = 6                   # integer nearest-neighbour, so a canvas pixel stays square and countable
STRIP_EVERY = 10


def load(variant):
    tag = ('-' + variant) if variant else ''
    with open(os.path.join(OUT, 'capture%s.json' % tag), encoding='utf-8') as f:
        return tag, json.load(f)


def centres(cap):
    """cyan's ROOT in canvas px, per frame, from the rect the paint recorded and the manifest root."""
    man = json.load(open(os.path.join(ROOT, 'assets', 'cast-s41', 'manifest.json'), encoding='utf-8'))
    fig = list(man['figures'].values())[0]
    rx, ry = fig['root']
    out = []
    for rect, sq in zip(cap['ghostRect'], cap['cellPx']):
        k = sq / TILE
        out.append((rect[0] + rx * k, rect[1] + ry * k, k))
    return out


def crop_pass(cap, tag, name, cent):
    src = os.path.join(OUT, name + tag)
    dst = os.path.join(src, 'crop')
    os.makedirs(dst, exist_ok=True)
    k0 = cent[0][2]
    w = int(round(WIN_BOARD[0] * k0))
    h = int(round(WIN_BOARD[1] * k0))
    W, H = cap['canvas']
    files = []
    for f, (cx, cy, _k) in enumerate(cent):
        im = Image.open(os.path.join(src, 'f%03d.png' % f)).convert('RGB')
        x0 = int(round(cx - w / 2.0))
        y0 = int(round(cy - h * 0.62))       # the root sits low in the window: more head than floor
        x0 = max(0, min(W - w, x0))
        y0 = max(0, min(H - h, y0))
        c = im.crop((x0, y0, x0 + w, y0 + h)).resize((w * ZOOM, h * ZOOM), Image.NEAREST)
        p = os.path.join(dst, 'f%03d.png' % f)
        c.save(p)
        files.append(p)
    return dst, w, h, files


def gif(dst, out_path):
    pal = os.path.join(dst, '_pal.png')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30',
                    '-i', os.path.join(dst, 'f%03d.png'),
                    '-vf', 'palettegen=stats_mode=full', pal], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30',
                    '-i', os.path.join(dst, 'f%03d.png'), '-i', pal,
                    '-lavfi', 'paletteuse=dither=none', '-loop', '0', out_path], check=True)
    os.remove(pal)


def strip(dst, cap, out_path):
    idx = list(range(0, cap['frames'], STRIP_EVERY))
    ims = [Image.open(os.path.join(dst, 'f%03d.png' % i)) for i in idx]
    w, h = ims[0].size
    pad, top = 6, 18
    sheet = Image.new('RGB', (len(ims) * (w + pad) + pad, h + top + pad), (12, 12, 16))
    d = ImageDraw.Draw(sheet)
    for n, (i, im) in enumerate(zip(idx, ims)):
        x = pad + n * (w + pad)
        sheet.paste(im, (x, top))
        d.text((x + 2, 4), 'f%d  %dms' % (i, round(cap['clockMs'][i])), fill=(210, 210, 220))
    sheet.save(out_path)


def main():
    variant = sys.argv[1] if len(sys.argv) > 1 else ''
    tag, cap = load(variant)
    cent = centres(cap)
    for name, stem in (('frames-live', 'live-cyan'), ('frames-bare', 'live-cyan-bare')):
        dst, w, h, files = crop_pass(cap, tag, name, cent)
        gif(dst, os.path.join(OUT, '%s%s-30fps.gif' % (stem, tag)))
        strip(dst, cap, os.path.join(OUT, '%s%s-strip.png' % (stem, tag)))
        print('%-12s window %dx%d canvas px (= %dx%d board px) x%d  -> %s%s-30fps.gif + -strip.png'
              % (name, w, h, WIN_BOARD[0], WIN_BOARD[1], ZOOM, stem, tag))


if __name__ == '__main__':
    main()

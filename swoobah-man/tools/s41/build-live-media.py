#!/usr/bin/env python3
"""S41 - turn the captured frame sets into the things Tim looks at.

    python tools/s41/build-live-media.py            # every capture*.json found, plus the A/B pairs

Reads output/live-s41/capture[-<tag>].json + frames-live[-<tag>]/ + frames-bare[-<tag>]/ and writes:
  * frames-*/crop/f###.png        the 160x120 BOARD-px window around cyan, nearest-neighbour x ZOOM
  * live-cyan[-<tag>][-bare]-30fps.gif   that window at 30 fps
  * live-cyan[-<tag>][-bare]-strip.png   a contact strip of every 10th frame, labelled
  * live-cyan-orig-vs-gloss.gif          ONE file, original | gloss, the SAME frame side by side
  * live-cyan-orig-vs-gloss-bare.gif     the same on the bare plate

THE WINDOW. The rig is authored at BOARD scale - tile = 27.5 board px, cyan 45 board px tall - and
the desktop board draws a tile at ~16.6 canvas px, so one board px is ~0.60 canvas px and cyan is
~27 canvas px tall on screen. The window is specified in board px (160x120, the brief) and
converted through the frame's own cellPx/27.5, which is exactly the factor the draw path uses.

IT FOLLOWS CYAN, and both variants use the SAME centres. In the live trace he walks ~130 canvas px
in 3 s, more than the window is wide, so a fixed window would lose him; the centres come from the
base capture's `ghostRect`, which the gloss run reproduces exactly (same trace, same frames), so
the A/B pair is the same picture with a different sheet under it.
"""
import json
import os
import subprocess
import sys

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'output', 'live-s41')
# S43/S44: the board scale is whatever the INSTALLER wrote into the manifest, never a
# literal here - a rig rendered at another tile size must not be silently mis-scaled.
TILE = json.load(open(os.path.join(ROOT, 'assets', 'cast-s41', 'manifest.json'),
                     encoding='utf-8')).get('tile_board_px', 27.5)
WIN_BOARD = (160, 120)     # the brief's window, in BOARD px
ZOOM = 6                   # integer nearest-neighbour, so a canvas pixel stays square and countable
GIF_ZOOM = 3               # the gifs are encoded at HALF that: x6 of a scrolling lava board costs
                           # ~4 MB a gif and ~8 MB a side-by-side, which does not belong in a repo.
                           # x3 is the brief's own figure; the x6 crop PNGs stay for pixel-peeping.
STRIP_EVERY = 10


def captures():
    """(tag, capture) for every capture*.json in the folder; '' is the base live run."""
    out = []
    for f in sorted(os.listdir(OUT)):
        if not (f.startswith('capture') and f.endswith('.json')):
            continue
        tag = f[len('capture'):-len('.json')]
        out.append((tag, json.load(open(os.path.join(OUT, f), encoding='utf-8'))))
    return out


def centres(cap):
    """The figure's ROOT in canvas px per frame.

    The root comes from the PAINT's own per-frame record - cyan's root is (30,52) and violet's is
    (30,58), so a manifest row read for the wrong figure would put the crop window 6 board px off.
    S44: it is the BOARD root (`drawn[i].rootBoard`, 1x board px) that scales by cellPx/tile; the
    source root (`root`) is 2x on a sheet baked at 2x and would put the window 52 board px off.
    `root` is only the fallback for a pre-S44 record, whose sheets were 1x, and the manifest row
    only the fallback for an old capture with no `drawn` record at all."""
    man = json.load(open(os.path.join(ROOT, 'assets', 'cast-s41', 'manifest.json'), encoding='utf-8'))
    row = man['figures'].get(cap.get('figure')) or man['figures'][sorted(man['figures'])[0]]
    drawn = cap.get('drawn') or []
    out = []
    for i, (r, sq) in enumerate(zip(cap['ghostRect'], cap['cellPx'])):
        d = drawn[i] if i < len(drawn) and drawn[i] else None
        if d and d.get('rootBoard'):
            rx, ry = d['rootBoard']
        elif d and d.get('root'):
            rx, ry = d['root']
        else:
            rx, ry = row.get('root_board') or row['root']
        k = sq / TILE
        out.append((r[0] + rx * k, r[1] + ry * k, k))
    return out


def crop_pass(cap, tag, name, cent):
    src = os.path.join(OUT, name + tag)
    dst = os.path.join(src, 'crop')
    os.makedirs(dst, exist_ok=True)
    k0 = cent[0][2]
    w, h = int(round(WIN_BOARD[0] * k0)), int(round(WIN_BOARD[1] * k0))
    W, H = cap['canvas']
    for f, (cx, cy, _k) in enumerate(cent):
        im = Image.open(os.path.join(src, 'f%03d.png' % f)).convert('RGB')
        x0 = max(0, min(W - w, int(round(cx - w / 2.0))))
        y0 = max(0, min(H - h, int(round(cy - h * 0.62))))   # root low in the window: more head
        im.crop((x0, y0, x0 + w, y0 + h)).resize((w * ZOOM, h * ZOOM), Image.NEAREST) \
          .save(os.path.join(dst, 'f%03d.png' % f))
    return dst, w, h


def gif(pattern_dir, out_path, pattern='f%03d.png'):
    """Encode at GIF_ZOOM/ZOOM of the crop, nearest-neighbour so pixels stay square."""
    pal = os.path.join(pattern_dir, '_pal.png')
    src = os.path.join(pattern_dir, pattern)
    sc = 'scale=iw*%d/%d:ih*%d/%d:flags=neighbor' % (GIF_ZOOM, ZOOM, GIF_ZOOM, ZOOM)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', src,
                    '-vf', sc + ',palettegen=stats_mode=full', pal], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', src, '-i', pal,
                    '-lavfi', sc + '[x];[x][1:v]paletteuse=dither=none', '-loop', '0', out_path],
                   check=True)
    os.remove(pal)


def strip(dst, cap, out_path):
    idx = list(range(0, cap['frames'], STRIP_EVERY))
    ims = [Image.open(os.path.join(dst, 'f%03d.png' % i)) for i in idx]
    w, h = ims[0].size
    pad, top = 6, 18
    sheet = Image.new('RGB', (len(ims) * (w + pad) + pad, h + top + pad), (12, 12, 16))
    d = ImageDraw.Draw(sheet)
    for n, i in enumerate(idx):
        x = pad + n * (w + pad)
        sheet.paste(ims[n], (x, top))
        lab = 'f%d  %dms  %s' % (i, round(cap['clockMs'][i]), cap['drawn'][i]['clip']
                                 if cap['drawn'][i] else '?')
        d.text((x + 2, 4), lab, fill=(210, 210, 220))
    sheet.save(out_path)


def side_by_side(a_dir, b_dir, frames, out_path, labels):
    """ONE file: the same frame from two variants, left | right, with a divider."""
    tmp = os.path.join(OUT, '_sxs')
    os.makedirs(tmp, exist_ok=True)
    for f in range(frames):
        A = Image.open(os.path.join(a_dir, 'f%03d.png' % f)).convert('RGB')
        B = Image.open(os.path.join(b_dir, 'f%03d.png' % f)).convert('RGB')
        w, h = A.size
        top, gap = 20, 4
        sheet = Image.new('RGB', (w * 2 + gap, h + top), (12, 12, 16))
        sheet.paste(A, (0, top))
        sheet.paste(B, (w + gap, top))
        d = ImageDraw.Draw(sheet)
        d.text((4, 5), labels[0], fill=(210, 210, 220))
        d.text((w + gap + 4, 5), labels[1], fill=(150, 235, 255))
        sheet.save(os.path.join(tmp, 'f%03d.png' % f))
    gif(tmp, out_path)
    for f in os.listdir(tmp):
        os.remove(os.path.join(tmp, f))
    os.rmdir(tmp)


def main():
    built = {}
    for tag, cap in captures():
        cent = centres(cap)
        for name, bare in (('frames-live', False), ('frames-bare', True)):
            src = os.path.join(OUT, name + tag)
            if not os.path.isdir(src):
                continue
            # S44: a set whose FULL frames were trimmed away (README section 10) keeps only crop/,
            # and its gifs and strips are already on disk. Skip it instead of dying, so this tool
            # stays runnable on a committed folder.
            if not os.path.exists(os.path.join(src, 'f000.png')):
                print('%-22s full frames trimmed - crop/ kept, gifs already built; skipped' % (name + tag))
                continue
            dst, w, h = crop_pass(cap, tag, name, cent)
            # named after the FIGURE that was captured, so violet can never overwrite live-cyan-*
            fig = (cap.get('figure') or 'cyan').split('-')[0]
            stem = 'live-' + fig + tag.replace('-g%d' % (cap.get('ghost') or 0), '') + ('-bare' if bare else '')
            gif(dst, os.path.join(OUT, stem + '-30fps.gif'))
            strip(dst, cap, os.path.join(OUT, stem + '-strip.png'))
            built[(tag, bare)] = dst
            print('%-22s window %dx%d canvas px (= %dx%d board px) x%d  -> %s-30fps.gif + -strip.png'
                  % (name + tag, w, h, WIN_BOARD[0], WIN_BOARD[1], ZOOM, stem))

    for bare, out in ((False, 'live-cyan-orig-vs-gloss.gif'),
                      (True, 'live-cyan-orig-vs-gloss-bare.gif')):
        a, b = built.get(('', bare)), built.get(('-gloss', bare))
        if not (a and b):
            continue
        n = json.load(open(os.path.join(OUT, 'capture.json'), encoding='utf-8'))['frames']
        side_by_side(a, b, n, os.path.join(OUT, out), ('ORIGINAL', 'GLOSS'))
        print('%-22s -> %s' % ('A/B ' + ('bare' if bare else 'live'), out))


if __name__ == '__main__':
    main()

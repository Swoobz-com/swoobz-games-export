#!/usr/bin/env python3
"""S44 - OLD (1x, 12 fps) against NEW (2x, 30 fps): the same trace, the same clock, the same frames.

    python tools/s41/build-old-vs-new.py               # every figure that has both halves, live
    python tools/s41/build-old-vs-new.py cyan          # one figure
    python tools/s41/build-old-vs-new.py cyan posed    # the posed trace instead of the live one

Writes, per figure:
  live-<fig>-old-vs-new.gif        old left, new right, the SAME frame side by side, 30 fps
  old-vs-new-<fig>-crop4x.png      8 matched frames, a tight window around the ghost in CANVAS
                                   pixels magnified x4 nearest-neighbour, old row above new row
  old-vs-new-<fig>.json            the identity checks and the per-frame difference, so the
                                   picture can be re-derived and the null run cannot hide

THE COMPARISON IS ONLY HONEST IF THE TWO HALVES ARE THE SAME PICTURE, and that is CHECKED, not
assumed. The new capture replays `trace-live[-g1].json` - the byte-identical state trace the old
one was recorded from - at the same pinned clock at the same 1600x900, so frame f is the same
walker state, the same square and the same clock in both. Refused when the two traces differ, the
clock pins differ or the frame counts differ. Reported, and loud, when the drawn clip/skin differ
on any frame (with a reused trace they cannot; with a fresh one the S44 stamps could show
`move_in` where the old paint showed `move`). What legitimately differs is the sheet's cell
index (12 vs 30 cells of one idle) and the bake.

THE NULL RUN. Before the new sheets land, NEW and OLD are the same capture, and a builder that
lines up two identical halves labelled OLD / NEW is a gate that passes while measuring nothing. So
every frame's mean absolute difference is measured; if the halves are identical the outputs are
stamped NULL RUN - IDENTICAL HALVES and this says so on stdout.

OLD lives in output/live-s41/old-1x12fps/ (crop-<fig>-<mode>/ + capture*.json + trace*.json),
preserved before the new install. NEW is output/live-s41/frames-<mode>[-g1]/crop/ + the live
capture*.json. Both crop sets are build-live-media.py's x6 nearest-neighbour windows, which are
pure pixel replication, so the canvas pixels are recovered exactly for the x4 strip.
"""
import hashlib
import json
import os
import subprocess
import sys
from collections import Counter

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'output', 'live-s41')
OLD = os.path.join(OUT, 'old-1x12fps')
CROP_ZOOM = 6           # build-live-media.py's ZOOM: the crops are canvas px x6, nearest
ZOOM = 4                # the strip's magnification of CANVAS pixels
STRIP_N = 8             # matched frames on the strip
GIF_SCALE = 3           # the gif is encoded at this / CROP_ZOOM (x3 of canvas, like the other gifs)
PAD_PX = 3              # canvas px around the drawn rect on the strip
WIN_BOARD = (160, 120)  # build-live-media's window, in board px - to recover its origin

FIGURES = [('cyan', ''), ('violet', '-g1')]


def md5(path):
    h = hashlib.md5()
    with open(path, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


def gif(src_dir, out_path, num, den):
    pal = os.path.join(src_dir, '_pal.png')
    src = os.path.join(src_dir, 'f%03d.png')
    sc = 'scale=iw*%d/%d:ih*%d/%d:flags=neighbor' % (num, den, num, den)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', src,
                    '-vf', sc + ',palettegen=stats_mode=full', pal], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', src, '-i', pal,
                    '-lavfi', sc + '[x];[x][1:v]paletteuse=dither=none', '-loop', '0', out_path],
                   check=True)
    os.remove(pal)


def tile():
    man = json.load(open(os.path.join(ROOT, 'assets', 'cast-s41', 'manifest.json'), encoding='utf-8'))
    return man.get('tile_board_px', 27.5)


def root_board(d):
    """The 1x BOARD root of a drawn record: `rootBoard` (S44) or `root` (pre-S44, whose sheets were 1x)."""
    return d.get('rootBoard') or d['root']


def label_of(cap):
    """'2x / 30 fps' from the capture's own record, not from a literal."""
    drawn = [d for d in cap.get('drawn') or [] if d]
    if not drawn:
        return '?'
    sc = Counter(d.get('scale', 1) for d in drawn).most_common(1)[0][0]
    fps = Counter(d['fps'] for d in drawn if d.get('clip') in ('idle', 'move')).most_common(1)
    fps = fps[0][0] if fps else Counter(d['fps'] for d in drawn).most_common(1)[0][0]
    return '%gx / %g fps' % (sc, fps)


def window_origin(cap, f, T):
    """Where build-live-media.py put the crop window for frame f, in canvas px (its own formula)."""
    d = cap['drawn'][f]
    r = cap['ghostRect'][f]
    k0 = cap['cellPx'][0] / T
    k = cap['cellPx'][f] / T
    rx, ry = root_board(d)
    cx, cy = r[0] + rx * k, r[1] + ry * k
    w, h = int(round(WIN_BOARD[0] * k0)), int(round(WIN_BOARD[1] * k0))
    W, H = cap['canvas']
    x0 = max(0, min(W - w, int(round(cx - w / 2.0))))
    y0 = max(0, min(H - h, int(round(cy - h * 0.62))))
    return x0, y0, w, h


def canvas_px(crop_png):
    """Recover the canvas pixels from a x6 nearest crop: pure replication, so every 6th pixel."""
    im = Image.open(crop_png).convert('RGB')
    w, h = im.size
    assert w % CROP_ZOOM == 0 and h % CROP_ZOOM == 0, '%s is not a x%d crop' % (crop_png, CROP_ZOOM)
    px = im.load()
    # prove the replication on a few blocks before trusting it
    for (x, y) in ((0, 0), (w // 2, h // 2), (w - CROP_ZOOM, h - CROP_ZOOM)):
        x -= x % CROP_ZOOM; y -= y % CROP_ZOOM
        ref = px[x, y]
        for dx in range(CROP_ZOOM):
            for dy in range(CROP_ZOOM):
                assert px[x + dx, y + dy] == ref, '%s: not a pure x%d replication at (%d,%d)' % (crop_png, CROP_ZOOM, x, y)
    return im.resize((w // CROP_ZOOM, h // CROP_ZOOM), Image.NEAREST)


def mean_abs_diff(a, b):
    """Per-pixel mean |a-b| over RGB of two same-size RGB images."""
    if a.size != b.size:
        b = b.resize(a.size, Image.NEAREST)
    pa, pb = a.tobytes(), b.tobytes()
    return sum(abs(x - y) for x, y in zip(pa, pb)) / float(len(pa))


def build(fig, tag, mode):
    old_dir = os.path.join(OLD, 'crop-%s-%s' % (fig, mode))
    new_dir = os.path.join(OUT, 'frames-%s%s%s' % (mode if mode == 'live' else 'live', tag, '' if mode == 'live' else '-' + mode), 'crop')
    mtag = tag + ('' if mode == 'live' else '-' + mode)
    cap_old_p = os.path.join(OLD, 'capture%s.json' % mtag)
    cap_new_p = os.path.join(OUT, 'capture%s.json' % mtag)
    trace_name = 'trace-%s%s.json' % (mode, tag.replace('-', '-') if tag else '')
    trace_old_p = os.path.join(OLD, trace_name)
    trace_new_p = os.path.join(OUT, trace_name)
    for p, what in ((old_dir, 'OLD crops'), (new_dir, 'NEW crops'), (cap_old_p, 'OLD capture'),
                    (cap_new_p, 'NEW capture')):
        if not os.path.exists(p):
            print('%-7s no %s at %s - skipped' % (fig, what, os.path.relpath(p, ROOT)))
            return
    cap_old = json.load(open(cap_old_p, encoding='utf-8'))
    cap_new = json.load(open(cap_new_p, encoding='utf-8'))
    olds = sorted(f for f in os.listdir(old_dir) if f.endswith('.png'))
    news = sorted(f for f in os.listdir(new_dir) if f.endswith('.png'))

    # ---- THE IDENTITY CHECKS -----------------------------------------------------------------
    checks = {}
    checks['frames'] = [len(olds), len(news)]
    if len(olds) != len(news) or len(olds) != cap_old['frames']:
        print('%-7s REFUSED: old has %d frames, new has %d - not the same trace' % (fig, len(olds), len(news)))
        return
    checks['clock_pin'] = [cap_old['clockMs'][0], cap_new['clockMs'][0], cap_old['clockMs'][-1], cap_new['clockMs'][-1]]
    if cap_old['clockMs'] != cap_new['clockMs']:
        print('%-7s REFUSED: the two captures do not share the clock pin' % fig)
        return
    if cap_old.get('viewport') != cap_new.get('viewport') or cap_old.get('canvas') != cap_new.get('canvas'):
        print('%-7s REFUSED: viewport/canvas differ %s vs %s' % (fig, cap_old.get('canvas'), cap_new.get('canvas')))
        return
    if os.path.exists(trace_old_p) and os.path.exists(trace_new_p):
        checks['trace_md5'] = [md5(trace_old_p), md5(trace_new_p)]
        if checks['trace_md5'][0] != checks['trace_md5'][1]:
            print('%-7s REFUSED: %s differs between old and new - not the same walker states' % (fig, trace_name))
            return
    else:
        checks['trace_md5'] = None
        print('%-7s NOTE: no trace file on one side; clock pin + frame count are the only identity' % fig)
    mism = []
    for f in range(len(olds)):
        a, b = cap_old['drawn'][f], cap_new['drawn'][f]
        if not a or not b:
            mism.append((f, 'record missing'))
            continue
        if (a['clip'], a['skin'], a['flip']) != (b['clip'], b['skin'], b['flip']):
            mism.append((f, '%s/%s%s -> %s/%s%s' % (a['clip'], a['skin'], ' flip' if a['flip'] else '',
                                                     b['clip'], b['skin'], ' flip' if b['flip'] else '')))
    checks['clip_skin_mismatch'] = mism
    if mism:
        print('%-7s WARNING: %d frames draw a different clip/skin (first: f%d %s)' % (fig, len(mism), mism[0][0], mism[0][1]))

    # ---- THE DIFFERENCE, per frame (the null-run detector) ------------------------------------
    T = tile()
    old_px = [canvas_px(os.path.join(old_dir, f)) for f in olds]
    new_px = [canvas_px(os.path.join(new_dir, f)) for f in news]
    diffs = [mean_abs_diff(a, b) for a, b in zip(old_px, new_px)]
    identical = sum(1 for d in diffs if d == 0.0)
    null_run = identical == len(diffs)
    checks['mean_abs_diff'] = {'mean': sum(diffs) / len(diffs), 'max': max(diffs), 'identical_frames': identical}
    lab_old = 'OLD  ' + label_of(cap_old)
    lab_new = 'NEW  ' + label_of(cap_new)
    if null_run:
        lab_new = 'NEW = OLD  NULL RUN (identical halves)'
        print('%-7s NULL RUN: all %d frames identical - the two halves are the SAME capture. NOT evidence.' % (fig, len(diffs)))

    # ---- the gif: old | new, the same frame ----------------------------------------------------
    tmp = os.path.join(OUT, '_ovn_' + fig)
    os.makedirs(tmp, exist_ok=True)
    for i, (fo, fn) in enumerate(zip(olds, news)):
        A = Image.open(os.path.join(old_dir, fo)).convert('RGB')
        B = Image.open(os.path.join(new_dir, fn)).convert('RGB')
        if A.size != B.size:
            B = B.resize(A.size, Image.NEAREST)
        w, h = A.size
        top, gap = 22, 4
        sheet = Image.new('RGB', (w * 2 + gap, h + top), (12, 12, 16))
        sheet.paste(A, (0, top))
        sheet.paste(B, (w + gap, top))
        d = ImageDraw.Draw(sheet)
        d.text((4, 6), '%s  f%d' % (lab_old, i), fill=(235, 190, 150))
        d.text((w + gap + 4, 6), lab_new, fill=(150, 235, 255) if not null_run else (255, 120, 120))
        sheet.save(os.path.join(tmp, 'f%03d.png' % i))
    gif_out = os.path.join(OUT, '%s-%s-old-vs-new.gif' % (mode, fig))
    gif(tmp, gif_out, GIF_SCALE, CROP_ZOOM)
    for f in os.listdir(tmp):
        os.remove(os.path.join(tmp, f))
    os.rmdir(tmp)

    # ---- the x4 strip: STRIP_N matched frames, a tight canvas-px window around the ghost --------
    idx = [round(i * (len(olds) - 1) / (STRIP_N - 1)) for i in range(STRIP_N)]
    cells = []
    for f in idx:
        x0, y0, ww, hh = window_origin(cap_old, f, T)
        boxes = []
        for cap in (cap_old, cap_new):
            r = cap['ghostRect'][f]
            boxes.append((r[0] - x0, r[1] - y0, r[0] + r[2] - x0, r[1] + r[3] - y0))
        bx0 = int(max(0, min(b[0] for b in boxes) - PAD_PX))
        by0 = int(max(0, min(b[1] for b in boxes) - PAD_PX))
        bx1 = int(min(ww, max(b[2] for b in boxes) + PAD_PX + 1))
        by1 = int(min(hh, max(b[3] for b in boxes) + PAD_PX + 1))
        A = old_px[f].crop((bx0, by0, bx1, by1))
        B = new_px[f].crop((bx0, by0, bx1, by1))
        do, dn = cap_old['drawn'][f], cap_new['drawn'][f]
        cells.append((f, A, B, do, dn))
    cw = max(c[1].size[0] for c in cells)
    ch = max(c[1].size[1] for c in cells)
    pad, top, mid, foot = 8, 30, 6, 14
    sheet = Image.new('RGB', (STRIP_N * (cw * ZOOM + pad) + pad,
                              top + ch * ZOOM * 2 + mid + foot + pad), (12, 12, 16))
    d = ImageDraw.Draw(sheet)
    for n, (f, A, B, do, dn) in enumerate(cells):
        x = pad + n * (cw * ZOOM + pad)
        sheet.paste(A.resize((A.size[0] * ZOOM, A.size[1] * ZOOM), Image.NEAREST), (x, top))
        sheet.paste(B.resize((B.size[0] * ZOOM, B.size[1] * ZOOM), Image.NEAREST), (x, top + ch * ZOOM + mid))
        d.text((x + 2, 4), 'f%d  %dms' % (f, round(cap_old['clockMs'][f])), fill=(210, 210, 220))
        d.text((x + 2, 16), '%s/%s  cell %d -> %d' % (do['clip'], do['skin'], do['frame'], dn['frame']),
               fill=(160, 160, 175))
    d.text((pad, top + ch * ZOOM - 12), lab_old, fill=(235, 190, 150))
    d.text((pad, top + ch * ZOOM * 2 + mid - 12), lab_new, fill=(150, 235, 255) if not null_run else (255, 120, 120))
    d.text((pad, top + ch * ZOOM * 2 + mid + 2),
           'x%d nearest of CANVAS px (%dx%d desktop, DPR 1)  mean |diff| %.2f  identical frames %d/%d'
           % (ZOOM, cap_old['viewport'][0], cap_old['viewport'][1], checks['mean_abs_diff']['mean'], identical, len(diffs)),
           fill=(150, 150, 160))
    strip_out = os.path.join(OUT, 'old-vs-new-%s%s-crop4x.png' % (fig, '' if mode == 'live' else '-' + mode))
    sheet.save(strip_out)

    checks['null_run'] = null_run
    checks['labels'] = [lab_old, lab_new]
    checks['strip_frames'] = idx
    checks['outputs'] = [os.path.relpath(gif_out, ROOT), os.path.relpath(strip_out, ROOT)]
    json.dump(checks, open(os.path.join(OUT, 'old-vs-new-%s%s.json' % (fig, '' if mode == 'live' else '-' + mode)), 'w',
                           encoding='utf-8'), indent=1)
    print('%-7s %d frames · trace %s · clock pin %s · clip/skin mismatches %d · mean|diff| %.2f (max %.2f, identical %d/%d)%s'
          % (fig, len(olds), 'same' if checks['trace_md5'] else 'n/a', 'same', len(mism),
             checks['mean_abs_diff']['mean'], checks['mean_abs_diff']['max'], identical, len(diffs),
             '  ** NULL RUN **' if null_run else ''))
    print('        -> %s + %s' % tuple(checks['outputs']))


def main():
    want = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] else None
    mode = sys.argv[2] if len(sys.argv) > 2 else 'live'
    for fig, tag in FIGURES:
        if want and fig != want:
            continue
        build(fig, tag, mode)


if __name__ == '__main__':
    main()

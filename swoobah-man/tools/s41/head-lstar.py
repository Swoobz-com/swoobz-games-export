#!/usr/bin/env python3
"""S43 - what the lava bounce does to cyan's HEAD, before and after the rim.

    python tools/s41/head-lstar.py

Tim's complaint on the S42 live GIF was that around frame 60 the bounce turned cyan's whole top
brown-grey. This measures exactly that claim, per frame, on the same 3 s and the same trace:

  HEAD = the top 30 % of cyan's own alpha, at the cell the PAINT says it drew (capture.json's
  `drawn` record). The mask is the SPRITE's, so it is identical before and after - the S43 change
  is the lava-bounce pass only; clip and cell selection did not move, which is why one capture's
  `drawn` record describes both runs.

Writes output/live-s41/head-lstar.json (per frame + summary) and
       output/live-s41/live-cyan-bounce-before-after.gif (before left, after right, same frame)
       output/live-s41/head-lstar-strip.png (a small plot of the two L* traces).
"""
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'output', 'live-s41')
# S44: an optional capture TAG, so the same instrument runs on any figure's capture.
#   python tools/s41/head-lstar.py            cyan, before(fill) vs after(rim)
#   python tools/s41/head-lstar.py -g1        violet - AFTER only (there is no pre-rim violet)
TAG = sys.argv[1] if len(sys.argv) > 1 else ''
BEFORE = os.path.join(OUT, '_prefix', 'crop-live')          # only exists for cyan
AFTER = os.path.join(OUT, 'frames-live' + TAG, 'crop')
HAS_BEFORE = os.path.isdir(BEFORE) and not TAG
# S43/S44: the board scale is whatever the INSTALLER wrote into the manifest, never a
# literal here - a rig rendered at another tile size must not be silently mis-scaled.
TILE = json.load(open(os.path.join(ROOT, 'assets', 'cast-s41', 'manifest.json'),
                     encoding='utf-8')).get('tile_board_px', 27.5)
WIN_BOARD = (160, 120)
ZOOM = 6
HEAD_FRAC = 0.30
EMBER_HUE = 47.9        # Lab hue of LAVA_BOUNCE_RGB #ff6a2a, the direction a wash pulls toward


def _lin(c):
    c = np.asarray(c, dtype=np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lstar(rgb):
    f = _lin(rgb)
    y = 0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]
    return np.where(y > 0.008856, 116.0 * np.cbrt(y) - 16.0, 903.3 * y)


def to_lab(rgb):
    c = _lin(rgb)
    X = (0.4124 * c[..., 0] + 0.3576 * c[..., 1] + 0.1805 * c[..., 2]) / 0.95047
    Y = (0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2])
    Z = (0.0193 * c[..., 0] + 0.1192 * c[..., 1] + 0.9505 * c[..., 2]) / 1.08883
    def f(v):
        return np.where(v > 0.008856, np.cbrt(np.maximum(v, 1e-12)), 7.787 * v + 16.0 / 116.0)
    X, Y, Z = f(X), f(Y), f(Z)
    return np.stack([116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)], axis=-1)


_sheets = {}


def sheet_alpha(figure, clip, skin):
    key = (figure, clip, skin)
    if key not in _sheets:
        p = os.path.join(ROOT, 'assets', 'cast-s41', figure, '%s-%s.png' % (clip, skin))
        _sheets[key] = np.asarray(Image.open(p).convert('RGBA'))[..., 3]
    return _sheets[key]


def main():
    cap = json.load(open(os.path.join(OUT, 'capture%s.json' % TAG), encoding='utf-8'))
    W, H = cap['canvas']
    k0 = cap['cellPx'][0] / TILE
    cw, ch = int(round(WIN_BOARD[0] * k0)), int(round(WIN_BOARD[1] * k0))

    rows = []
    for f in range(cap['frames']):
        d = cap['drawn'][f]
        if not d:
            continue
        sq = cap['cellPx'][f]
        k = sq / TILE
        rect = cap['ghostRect'][f]
        # the root is the FIGURE's own, straight off the record the paint wrote - cyan's row in the
        # manifest is not violet's, and this file must work for whichever figure was captured
        rx, ry = d.get('rootBoard') or d['root']      # S44: the 1x BOARD root (2x sheets carry a 2x `root`)
        cx, cy = rect[0] + rx * k, rect[1] + ry * k
        # the crop window, recomputed exactly as tools/s41/build-live-media.py does
        x0 = max(0, min(W - cw, int(round(cx - cw / 2.0))))
        y0 = max(0, min(H - ch, int(round(cy - ch * 0.62))))

        # the sprite's own alpha, scaled into the drawn rect, then into CROP pixels
        a = sheet_alpha(d['figure'], d['clip'], d['skin'])
        cwid, chei = d['cell']
        i = d['frame'] % d['frames']
        cell = a[:chei, i * cwid:(i + 1) * cwid]
        im = Image.fromarray(cell, mode='L')
        if d['flip']:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        tw, th = max(1, int(round(rect[2]))), max(1, int(round(rect[3])))
        im = im.resize((tw, th), Image.BILINEAR)
        full = np.zeros((H, W), dtype=np.uint8)
        px, py = int(round(rect[0])), int(round(rect[1]))
        patch = np.asarray(im)[:H - py, :W - px]
        full[py:py + patch.shape[0], px:px + patch.shape[1]] = patch
        mask = full >= 128
        if not mask.any():
            continue
        ys = np.nonzero(mask.any(axis=1))[0]
        top, bot = ys.min(), ys.max()
        head = mask.copy()
        head[int(top + (bot - top + 1) * HEAD_FRAC):, :] = False      # top 30 % of his alpha

        # into crop space (x ZOOM), and read both runs
        hy, hx = np.nonzero(head)
        gx = ((hx - x0) * ZOOM).astype(int)
        gy = ((hy - y0) * ZOOM).astype(int)
        keep = (gx >= 0) & (gy >= 0) & (gx < cw * ZOOM - ZOOM) & (gy < ch * ZOOM - ZOOM)
        gx, gy = gx[keep], gy[keep]
        if not len(gx):
            continue
        row = {'f': f, 'clockMs': round(cap['clockMs'][f], 1), 'headPx': int(len(gx))}
        for tag, dirn in ((('before', BEFORE), ('after', AFTER)) if HAS_BEFORE else (('after', AFTER),)):
            p = os.path.join(dirn, 'f%03d.png' % f)
            if not os.path.exists(p):
                continue
            img = np.asarray(Image.open(p).convert('RGB'))
            vals = img[gy, gx]
            L = lstar(vals)
            row[tag + '_L_mean'] = round(float(L.mean()), 3)
            row[tag + '_rgb'] = [round(float(v), 1) for v in vals.mean(axis=0)]
            lab = to_lab(vals.mean(axis=0))
            row[tag + '_a'] = round(float(lab[1]), 2)
            row[tag + '_b'] = round(float(lab[2]), 2)
            row[tag + '_C'] = round(float(np.hypot(lab[1], lab[2])), 2)
            hdeg = float(np.degrees(np.arctan2(lab[2], lab[1])))
            row[tag + '_hue'] = round(hdeg, 1)
            # hue is an ANGLE and wraps at +-180, so min/mean/max over it is nonsense (cyan sits
            # right on the wrap). What is meaningful is how far the head is FROM THE EMBER: the
            # wash pulls it toward 48 deg, the rim must leave it near cyan's own ~170.
            dd = abs(hdeg - EMBER_HUE)
            row[tag + '_hue_from_ember'] = round(min(dd, 360 - dd), 1)
        if HAS_BEFORE and 'before_L_mean' in row and 'after_L_mean' in row:
            row['dL'] = round(row['after_L_mean'] - row['before_L_mean'], 3)
            row['dC'] = round(row['after_C'] - row['before_C'], 2)
            rows.append(row)
        elif not HAS_BEFORE and 'after_L_mean' in row:
            rows.append(row)

    def agg(kk):
        v = [r[kk] for r in rows]
        return {'min': round(min(v), 3), 'mean': round(sum(v) / len(v), 3), 'max': round(max(v), 3)}

    summary = {
        'what': "mean CIE L* on the top %d %% of the figure's own alpha, per frame, same trace" % (HEAD_FRAC * 100),
        'figure': cap.get('figure'), 'tag': TAG or None, 'has_before': HAS_BEFORE,
        'frames': len(rows),
        'after_rim': agg('after_L_mean'),
        'after_chroma': agg('after_C'),
        'after_hue_from_ember': agg('after_hue_from_ember'),
        'ember_hue_deg': EMBER_HUE,
    }
    if HAS_BEFORE:
        summary.update({
            'before_fill': agg('before_L_mean'),
            'dL_after_minus_before': agg('dL'),
            'before_chroma': agg('before_C'),
            'dChroma_after_minus_before': agg('dC'),
            'before_hue_from_ember': agg('before_hue_from_ember'),
            'worst_before_frame': max(rows, key=lambda r: abs(r['dL']))['f'],
        })
    json.dump({'summary': summary, 'frames': rows},
              open(os.path.join(OUT, 'head-lstar%s.json' % TAG), 'w', encoding='utf-8'), indent=1)
    if HAS_BEFORE:
        print('head L*  before(fill) min/mean/max %.2f / %.2f / %.2f' %
              (summary['before_fill']['min'], summary['before_fill']['mean'], summary['before_fill']['max']))
    print('head L*  after(rim)   min/mean/max %.2f / %.2f / %.2f' %
          (summary['after_rim']['min'], summary['after_rim']['mean'], summary['after_rim']['max']))
    if HAS_BEFORE:
        print('head L*  after - before  min/mean/max %+.2f / %+.2f / %+.2f  over %d frames' %
              (summary['dL_after_minus_before']['min'], summary['dL_after_minus_before']['mean'],
               summary['dL_after_minus_before']['max'], len(rows)))
        print('head C*  before(fill) min/mean/max %.2f / %.2f / %.2f   -> after(rim) %.2f / %.2f / %.2f' %
              (summary['before_chroma']['min'], summary['before_chroma']['mean'], summary['before_chroma']['max'],
               summary['after_chroma']['min'], summary['after_chroma']['mean'], summary['after_chroma']['max']))
        print('head hue-distance FROM THE EMBER  before(fill) min/mean/max %.1f / %.1f / %.1f deg' %
              (summary['before_hue_from_ember']['min'], summary['before_hue_from_ember']['mean'],
               summary['before_hue_from_ember']['max']))
        print('                                   after(rim)   min/mean/max %.1f / %.1f / %.1f deg' %
              (summary['after_hue_from_ember']['min'], summary['after_hue_from_ember']['mean'],
               summary['after_hue_from_ember']['max']))
    else:
        print('head C*  (rim)  min/mean/max %.2f / %.2f / %.2f   -- the wash test: min must stay high' %
              (summary['after_chroma']['min'], summary['after_chroma']['mean'], summary['after_chroma']['max']))
        print('head hue-distance FROM THE EMBER  min/mean/max %.1f / %.1f / %.1f deg  (a wash pulls it toward 0)' %
              (summary['after_hue_from_ember']['min'], summary['after_hue_from_ember']['mean'],
               summary['after_hue_from_ember']['max']))
    if not HAS_BEFORE:
        print('wrote head-lstar%s.json (after-only: no pre-rim capture exists for this figure)' % TAG)
        return
    # ── the side-by-side gif, and a small plot ──────────────────────────────────────────
    tmp = os.path.join(OUT, '_ba')
    os.makedirs(tmp, exist_ok=True)
    for f in range(cap['frames']):
        pa, pb = os.path.join(BEFORE, 'f%03d.png' % f), os.path.join(AFTER, 'f%03d.png' % f)
        if not (os.path.exists(pa) and os.path.exists(pb)):
            continue
        A, B = Image.open(pa).convert('RGB'), Image.open(pb).convert('RGB')
        w, h = A.size
        top, gap = 22, 4
        sheet = Image.new('RGB', (w * 2 + gap, h + top), (12, 12, 16))
        sheet.paste(A, (0, top)); sheet.paste(B, (w + gap, top))
        d = ImageDraw.Draw(sheet)
        d.text((4, 6), 'BEFORE  fill  f%d' % f, fill=(235, 170, 150))
        d.text((w + gap + 4, 6), 'AFTER  rim', fill=(150, 235, 255))
        sheet.save(os.path.join(tmp, 'f%03d.png' % f))
    sc = 'scale=iw*%d/%d:ih*%d/%d:flags=neighbor' % (3, ZOOM, 3, ZOOM)
    pal = os.path.join(tmp, '_pal.png')
    src = os.path.join(tmp, 'f%03d.png')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', src,
                    '-vf', sc + ',palettegen=stats_mode=full', pal], check=True)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', src, '-i', pal,
                    '-lavfi', sc + '[x];[x][1:v]paletteuse=dither=none', '-loop', '0',
                    os.path.join(OUT, 'live-cyan-bounce-before-after.gif')], check=True)
    for fn in os.listdir(tmp):
        os.remove(os.path.join(tmp, fn))
    os.rmdir(tmp)

    # the plot: two traces over the 90 frames
    PW, PH, PAD = 760, 220, 34
    plot = Image.new('RGB', (PW, PH), (14, 14, 18))
    d = ImageDraw.Draw(plot)
    lo = min(min(r['before_L_mean'] for r in rows), min(r['after_L_mean'] for r in rows)) - 2
    hi = max(max(r['before_L_mean'] for r in rows), max(r['after_L_mean'] for r in rows)) + 2
    def X(i): return PAD + i * (PW - 2 * PAD) / max(1, len(rows) - 1)
    def Y(v): return PH - PAD - (v - lo) * (PH - 2 * PAD) / max(1e-6, hi - lo)
    for gv in range(int(lo) + 1, int(hi) + 1):
        if gv % 5:
            continue
        d.line([(PAD, Y(gv)), (PW - PAD, Y(gv))], fill=(38, 38, 46))
        d.text((4, Y(gv) - 5), '%d' % gv, fill=(120, 120, 130))
    for tag, col in (('before_L_mean', (235, 150, 120)), ('after_L_mean', (110, 225, 245))):
        pts = [(X(i), Y(r[tag])) for i, r in enumerate(rows)]
        d.line(pts, fill=col, width=2)
    d.text((PAD, 6), "cyan's head L* over 3 s   BEFORE = fill (warm)   AFTER = rim (cyan)",
           fill=(210, 210, 220))
    plot.save(os.path.join(OUT, 'head-lstar-strip.png'))
    print('wrote head-lstar.json · live-cyan-bounce-before-after.gif · head-lstar-strip.png')


if __name__ == '__main__':
    main()

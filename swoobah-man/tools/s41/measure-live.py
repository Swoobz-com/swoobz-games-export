#!/usr/bin/env python3
"""S41 - measure cyan on the live board.  REUSABLE: point it at any frames dir.

    python tools/s41/measure-live.py output/live-s41/frames-live
    python tools/s41/measure-live.py output/live-s41/frames-bare
    python tools/s41/measure-live.py output/live-s41/frames-live-gloss     # the gloss variant

WHAT IT MEASURES, and against what

  * SPECULAR PEAK - the maximum CIE L* over cyan's BODY pixels.  The mask is the sprite's own
    sheet alpha at the cell the PAINT SAYS it drew (capture.json's `drawn` record, written by
    js/xlplay.js's drawGhostS41 - the measurement never re-derives the sheet or the cell from the
    state, because a gate that mirrors the draw path's derivation is the drift this project has
    been bitten by).  Reported with p99 beside it, because one hot pixel is not a highlight.

  * LANE L* - the mean CIE L* of a RING of lane pixels just outside that alpha (a 3 px gap so the
    sprite's own anti-aliased edge is not in the denominator, then a 5 px band).

  * THIEF-vs-LANE CONTRAST - the WCAG ratio the existing gate computes, formula copied verbatim
    from _qa-player-art.mjs (6a, "the ball can be SEEN", which is the play gate's own 1a metric):
    the character's mean ink RGB against the SAME pixels with no character on them, floor 2.0.
    That denominator is `frames-plate`, captured by tools/s41/live-capture.mjs as the same board
    with the ghost layer hidden.  When frames-plate is not beside the frames dir the ring is used
    instead and the report says so - the two are NOT the same number.

Everything is per frame and then summarised, so a gloss variant rendered into a sibling folder is
compared with the identical instrument.
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TILE = 27.5
RING_GAP = 3        # px of the sprite's own anti-aliased edge kept OUT of the denominator
RING_BAND = 5       # px of lane measured beyond that
ALPHA_BODY = 128    # what counts as a body pixel once the cell is scaled to the drawn rect


# ── colour ──────────────────────────────────────────────────────────────────────────────────
def _lin(c):
    c = np.asarray(c, dtype=np.float64) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lstar(rgb):
    """CIE L* (0..100) of an sRGB array [..., 3]."""
    f = _lin(rgb)
    y = 0.2126 * f[..., 0] + 0.7152 * f[..., 1] + 0.0722 * f[..., 2]
    return np.where(y > 0.008856, 116.0 * np.cbrt(y) - 16.0, 903.3 * y)


def wcag_lum(rgb):
    """VERBATIM from _qa-player-art.mjs."""
    f = _lin(rgb)
    return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]


def wcag_contrast(a, b):
    """VERBATIM from _qa-player-art.mjs."""
    la, lb = wcag_lum(a), wcag_lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


# ── the mask ────────────────────────────────────────────────────────────────────────────────
_sheets = {}


def sheet_alpha(figure, clip, skin):
    key = (figure, clip, skin)
    if key not in _sheets:
        p = os.path.join(ROOT, 'assets', 'cast-s41', figure, '%s-%s.png' % (clip, skin))
        _sheets[key] = np.asarray(Image.open(p).convert('RGBA'))[..., 3]
    return _sheets[key]


def body_mask(drawn, canvas_wh):
    """The sprite's own alpha, at the cell the paint drew, scaled into the rect it drew into."""
    a = sheet_alpha(drawn['figure'], drawn['clip'], drawn['skin'])
    cw, ch = drawn['cell']
    i = drawn['frame'] % drawn['frames']
    cell = a[:ch, i * cw:(i + 1) * cw]
    im = Image.fromarray(cell, mode='L')
    if drawn['flip']:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    x, y, w, h = drawn['rect']
    tw, th = max(1, int(round(w))), max(1, int(round(h)))
    im = im.resize((tw, th), Image.BILINEAR)
    W, H = canvas_wh
    full = np.zeros((H, W), dtype=np.uint8)
    x0, y0 = int(round(x)), int(round(y))
    sx0, sy0 = max(0, -x0), max(0, -y0)
    x0, y0 = max(0, x0), max(0, y0)
    patch = np.asarray(im)[sy0:sy0 + (H - y0), sx0:sx0 + (W - x0)]
    full[y0:y0 + patch.shape[0], x0:x0 + patch.shape[1]] = patch
    return full >= ALPHA_BODY


def dilate(mask, r):
    im = Image.fromarray((mask * 255).astype(np.uint8), mode='L')
    im = im.filter(ImageFilter.MaxFilter(2 * r + 1))
    return np.asarray(im) > 127


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    frames_dir = os.path.abspath(sys.argv[1])
    out_root = os.path.dirname(frames_dir)
    name = os.path.basename(frames_dir)                     # frames-live | frames-bare | ...-gloss
    tag = name.split('-', 2)[2] if name.count('-') >= 2 else ''
    cap_path = os.path.join(out_root, 'capture%s.json' % (('-' + tag) if tag else ''))
    cap = json.load(open(cap_path, encoding='utf-8'))
    plate_dir = os.path.join(out_root, 'frames-plate' + (('-' + tag) if tag else ''))
    have_plate = os.path.isdir(plate_dir)
    W, H = cap['canvas']

    rows = []
    for f in range(cap['frames']):
        drawn = cap['drawn'][f]
        if not drawn:
            continue
        im = np.asarray(Image.open(os.path.join(frames_dir, 'f%03d.png' % f)).convert('RGB'))
        m = body_mask(drawn, (W, H))
        if not m.any():
            continue
        ring = dilate(m, RING_GAP + RING_BAND) & ~dilate(m, RING_GAP)
        L = lstar(im)
        body_L = L[m]
        ring_L = L[ring]
        ink = im[m].mean(axis=0)
        row = {
            'f': f, 'clockMs': round(cap['clockMs'][f], 1),
            'clip': drawn['clip'], 'skin': drawn['skin'], 'frame': drawn['frame'],
            'blink': drawn['blink'], 'bodyPx': int(m.sum()),
            'specular_peak_L': round(float(body_L.max()), 3),
            'body_L_p99': round(float(np.percentile(body_L, 99)), 3),
            'body_L_mean': round(float(body_L.mean()), 3),
            'lane_ring_L_mean': round(float(ring_L.mean()), 3),
            'ink_rgb': [round(float(v), 1) for v in ink],
        }
        row['specular_over_lane_L'] = round(row['specular_peak_L'] - row['lane_ring_L_mean'], 3)
        if have_plate:
            ip = np.asarray(Image.open(os.path.join(plate_dir, 'f%03d.png' % f)).convert('RGB'))
            bg = ip[m].mean(axis=0)
            row['plate_rgb'] = [round(float(v), 1) for v in bg]
            row['contrast_vs_plate'] = round(wcag_contrast(ink, bg), 3)
        bgr = im[ring].mean(axis=0)
        row['ring_rgb'] = [round(float(v), 1) for v in bgr]
        row['contrast_vs_ring'] = round(wcag_contrast(ink, bgr), 3)
        rows.append(row)

    def agg(k):
        v = [r[k] for r in rows if k in r]
        return {'min': round(min(v), 3), 'mean': round(sum(v) / len(v), 3), 'max': round(max(v), 3)} if v else None

    summary = {
        'frames_dir': os.path.relpath(frames_dir, ROOT).replace('\\', '/'),
        'variant': cap.get('variant'),
        'url': cap.get('url'),
        'frames': len(rows),
        'canvas': cap['canvas'],
        'cellPx_mean': round(sum(cap['cellPx']) / len(cap['cellPx']), 3),
        'board_px_per_canvas_px': round(sum(cap['cellPx']) / len(cap['cellPx']) / TILE, 4),
        'contrast_denominator': 'frames-plate (the gate\'s own: same pixels, no character)'
                                if have_plate else 'the lane ring (NO frames-plate beside it)',
        'contrast_floor': 2.0,
        'specular_peak_L': agg('specular_peak_L'),
        'body_L_p99': agg('body_L_p99'),
        'body_L_mean': agg('body_L_mean'),
        'lane_ring_L_mean': agg('lane_ring_L_mean'),
        'specular_over_lane_L': agg('specular_over_lane_L'),
        'contrast_vs_plate': agg('contrast_vs_plate'),
        'contrast_vs_ring': agg('contrast_vs_ring'),
    }

    print('%s  (%d frames, %s)' % (summary['frames_dir'], summary['frames'],
                                   'variant ' + str(cap.get('variant')) if cap.get('variant') else 'base cyan'))
    print('  one board px = %.4f canvas px (tile %.2f canvas px / %.1f)'
          % (summary['board_px_per_canvas_px'], summary['cellPx_mean'], TILE))
    for k in ('specular_peak_L', 'body_L_p99', 'body_L_mean', 'lane_ring_L_mean',
              'specular_over_lane_L', 'contrast_vs_plate', 'contrast_vs_ring'):
        a = summary[k]
        if a:
            print('  %-22s min %8.3f   mean %8.3f   max %8.3f' % (k, a['min'], a['mean'], a['max']))
    print('  contrast denominator: %s   (floor %.1f)' % (summary['contrast_denominator'], 2.0))

    # measure.json | measure-bare.json | measure-<tag>.json | measure-<tag>-bare.json
    out = os.path.join(out_root, 'measure%s%s.json'
                       % (('-' + tag) if tag else '',
                          '' if name.startswith('frames-live') else '-bare'))
    json.dump({'summary': summary, 'frames': rows}, open(out, 'w', encoding='utf-8'), indent=1)
    print('  wrote', os.path.relpath(out, ROOT).replace('\\', '/'))


if __name__ == '__main__':
    main()

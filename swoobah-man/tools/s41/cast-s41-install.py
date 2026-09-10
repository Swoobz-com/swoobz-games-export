#!/usr/bin/env python3
"""SESSION 41 - install the cyan Spine render sheets as the s41 engine sprite set.

Copies output/spine-s41/<fig>/sheets/*.png -> assets/cast-s41/<fig>/*.png and writes ONE
normalised manifest, assets/cast-s41/manifest.json, so js/castset-s41.js needs no per-figure
special cases.  Same shape as the S40 doc section 2 (ENGINE-S40-CASTSET.md), which is the
template this is a port of - `cell [w,h]`, `root [x,y]`, `board_px_tall`, `walk_cycle_tiles`,
`eyes`, `clips[clip][skin] = {file, frames, loop, loop_seconds, fps, cell, root}`.

TWO THINGS THE S40 INSTALLER DID NOT HAVE:

1. VARIANTS.  Any sibling SHEET FOLDER `output/spine-s41/<fig>/sheets-<variant>/` is installed as
   its own figure `<fig>-<variant>` (e.g. `cyan-gloss`) under `assets/cast-s41/<fig>-<variant>/`,
   so a gloss re-render is a second row in the same manifest and `?cast=s41&variant=gloss` is a
   lookup, not a rebuild.  A variant that is not on disk simply is not in the manifest and the
   loader falls back to the base figure.  (S41 round 2 moved the gloss render from a sibling FIGURE
   folder to a sibling SHEETS folder; both the figure name and the asset folder keep the
   `<fig>-<variant>` shape the loader already resolves.)

2. `blink_clip`.  The rig authors `blink` on TRACK 1 - it keys the eyelids only - but a render
   sheet cannot render "just track 1", so the shipped blink sheet is the WHOLE figure in the setup
   pose (measured: blink-front cell 0 has 1717 opaque px, idle-front cell 0 has 1712, and the three
   blink cells are byte-identical to each other).  Blitting that whole cell over a bobbing idle
   frame would draw a second body.  So the engine overlays the blink cell CLIPPED to the eyelid
   box - the only region track 1 touches - and that box is computed HERE, once, from the rig's own
   `eyes-setup.json`, in cell pixels, padded.  Everything outside it is body colour drawn over body
   colour anyway, which is why the padding is free.

NOTHING under assets/ghosts-small, assets/ghost-clips, assets/player*, assets/hunter* is touched.
Re-runnable: assets/cast-s41 is rebuilt from scratch every run.
"""
import json
import os
import shutil

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'output', 'spine-s41')
DST = os.path.join(ROOT, 'assets', 'cast-s41')
BASE_FIGURES = ['cyan', 'violet']
# S43: Tim ruled ORIGINAL wins and the gloss LAPSES, so no variant is installed. The machinery
# stays and is inert: put a variant name in this list and its `sheets-<name>` folder is installed
# as `<fig>-<name>` again, and `?cast=s41&variant=<name>` selects it. Empty = base figures only.
VARIANTS = []
TILE = 27.5
BLINK_PAD_PX = 3.0          # see the docstring: padding costs nothing and kills the 1-2 px sliver


def norm(figdir, sheetdir, figname):
    """The one sheets.json -> (whole doc, clips[clip][skin]).

    NB the clip/skin split is taken from the FILE NAME, never from the `anim` field: round 2's
    sheets.json carries anim `move-front` / `move-back` / `move` for the three move sheets (the rig
    needed one animation per skin to key a per-skin lean), and the engine keys on clip+skin, which
    the file name states.  The `anim` value is carried through to the manifest as a record only."""
    p = os.path.join(SRC, figdir, sheetdir, 'sheets.json')
    d = json.load(open(p, encoding='utf-8'))
    top = d.get('sheets', d)
    fcell = d.get('cell')
    froot = d.get('root_in_cell')
    out = {}
    for k, v in top.items():
        if not isinstance(v, dict):
            continue
        if 'cells' not in v and 'frames' not in v:
            continue                       # side-cars
        name = k if k.endswith('.png') else k + '.png'
        base = name[:-4]
        if '-' not in base:
            raise SystemExit('%s: cannot split %s into clip-skin' % (figdir, base))
        clip, skin = base.rsplit('-', 1)
        cell = v.get('cell') or fcell
        root = v.get('root_in_cell') or froot
        if isinstance(root, dict):
            root = [root['x'], root['y']]
        if not cell or not root:
            raise SystemExit('%s/%s: no cell or root' % (figdir, name))
        src = os.path.join(SRC, figdir, sheetdir, name)
        if not os.path.exists(src):
            raise SystemExit('%s/%s: %s missing on disk' % (figdir, sheetdir, name))
        frames = int(v.get('cells', v.get('frames')))
        # S44 - THE RIG'S SCHEMA (2d9dd554): `cell` / `root_in_cell` are the BOARD-px equivalents,
        # `cell_px` / `root_in_cell_px` the sheet's PIXEL cell and root, `scale` at the top and per
        # sheet. Preferred when present; without them `cell` is the board cell and the pixel cell is
        # cell x scale (a 1x sheet: the two are equal). The PNG's own size is the arbiter below.
        sc = float(v.get('scale') or d.get('scale') or 1)
        cell_px = v.get('cell_px') or d.get('cell_px')
        root_px = v.get('root_in_cell_px') or d.get('root_in_cell_px')
        if isinstance(root_px, dict):
            root_px = [root_px['x'], root_px['y']]
        if cell_px:
            cell_board = v.get('cell_board') or d.get('cell_board') or cell
            root_board = v.get('root_board') or d.get('root_board') or root
            if not root_px:
                root_px = [root[0] * sc, root[1] * sc]
        else:
            cell_board, root_board = cell, root
            cell_px = [cell[0] * sc, cell[1] * sc]
            root_px = [root[0] * sc, root[1] * sc]
        if isinstance(root_board, dict):
            root_board = [root_board['x'], root_board['y']]
        cell_px = [int(round(cell_px[0])), int(round(cell_px[1]))]
        # the PNG is the arbiter: a strip of `frames` cells of cell_px, or the schema was misread
        with Image.open(src) as im:
            if im.size != (cell_px[0] * frames, cell_px[1]):
                raise SystemExit('%s/%s: PNG is %dx%d but sheets.json says %d cells of %s px (scale %s, board %s)'
                                 % (figdir, name, im.size[0], im.size[1], frames, cell_px, sc, cell_board))
        cell, root = cell_px, root_px
        secs = float(v.get('loop_seconds') or 0) or None
        fps = float(v.get('sheet_fps') or 0) or None
        if fps is None and secs:
            fps = frames / secs
        if secs is None and fps:
            secs = frames / fps
        loop = v.get('loop')
        if loop is None:
            # S44: move_in / move_out are ONE-SHOTS like turn and blink
            loop = clip in ('idle', 'move', 'power')
        # the board numbers are what the engine scales by; both frames are written out and neither
        # is inferred at draw time
        out.setdefault(clip, {})[skin] = {
            'file': figname + '/' + name,
            'anim': v.get('anim'),
            'scale': sc,
            'cell_board': [round(float(cell_board[0]), 4), round(float(cell_board[1]), 4)],
            'root_board': [round(float(root_board[0]), 4), round(float(root_board[1]), 4)],
            'frames': frames,
            'loop': bool(loop),
            'loop_seconds': round(secs, 6) if secs else None,
            'fps': round(fps, 6) if fps else None,
            'cell': [int(cell[0]), int(cell[1])],
            'root': [float(root[0]), float(root[1])],
        }
    return d, out


def blink_clips(d, eyes, clips):
    """The eyelid box per skin, in CELL px. `eyes-setup.json` gives board px from the TOP-LEFT of
    the figure box; the figure box's own top-left inside the cell is derived from the root, the
    hover and the figure height, all of which sheets.json states."""
    if not eyes:
        return {}
    board_px = float(d.get('board_px') or 45)
    # round 2 renamed the key: the hover is now stated as its MEAN (t=0 is the mean pose)
    hover = float(d.get('hover_mean_board_px') or d.get('hover_board_px') or 0)
    out = {}
    for skin, boxes in (eyes.get('skins') or {}).items():
        lids = [v for k, v in boxes.items()
                if k.startswith('eyelid') and isinstance(v, dict)
                and 'board_x_y_w_h_from_top_left' in v]
        if not lids or skin not in (clips.get('blink') or {}):
            continue
        rec = clips['blink'][skin]
        # S44: in BOARD px - blink_clip is consumed by the engine against cell_board / root_board
        fx = rec['root_board'][0] - board_px / 2.0
        fy = rec['root_board'][1] - hover - board_px
        bb = [b['board_x_y_w_h_from_top_left'] for b in lids]
        x0 = min(b[0] for b in bb) + fx
        y0 = min(b[1] for b in bb) + fy
        x1 = max(b[0] + b[2] for b in bb) + fx
        y1 = max(b[1] + b[3] for b in bb) + fy
        x0 = max(0.0, x0 - BLINK_PAD_PX)
        y0 = max(0.0, y0 - BLINK_PAD_PX)
        x1 = min(float(rec['cell_board'][0]), x1 + BLINK_PAD_PX)
        y1 = min(float(rec['cell_board'][1]), y1 + BLINK_PAD_PX)
        out[skin] = [round(x0, 3), round(y0, 3), round(x1 - x0, 3), round(y1 - y0, 3)]
        # S44: eyes-setup.json is in BOARD px (its own note says so); a lid box that comes out
        # non-positive or outside the board cell means the frames were mixed - refuse to install it
        if not (x1 > x0 and y1 > y0 and x0 >= 0 and y0 >= 0):
            raise SystemExit('%s/%s: blink_clip %s is not a positive box inside the %s board cell - eyes frame vs sheet frame mismatch'
                             % (d.get('figure'), skin, out[skin], rec['cell_board']))
    return out


def install(figdir, sheetdir, figname, man):
    d, clips = norm(figdir, sheetdir, figname)
    os.makedirs(os.path.join(DST, figname), exist_ok=True)
    n = 0
    for clip in clips:
        for skin in clips[clip]:
            rel = clips[clip][skin]['file']
            shutil.copy2(os.path.join(SRC, figdir, sheetdir, os.path.basename(rel)),
                         os.path.join(DST, rel.replace('/', os.sep)))
            n += 1
    eyes_src = os.path.join(SRC, figdir, 'eyes-setup.json')
    eyes = json.load(open(eyes_src, encoding='utf-8')) if os.path.exists(eyes_src) else None
    if eyes:
        shutil.copy2(eyes_src, os.path.join(DST, figname, 'eyes.json'))
    cells = set(tuple(s['cell']) for c in clips.values() for s in c.values())
    roots = set(tuple(s['root']) for c in clips.values() for s in c.values())
    cellsb = set(tuple(s['cell_board']) for c in clips.values() for s in c.values())
    rootsb = set(tuple(s['root_board']) for c in clips.values() for s in c.values())
    scales = set(s['scale'] for c in clips.values() for s in c.values())
    man['figures'][figname] = {
        'cell': list(sorted(cells)[0]) if len(cells) == 1 else None,
        'root': list(sorted(roots)[0]) if len(roots) == 1 else None,
        'cell_board': list(sorted(cellsb)[0]) if len(cellsb) == 1 else None,
        'root_board': list(sorted(rootsb)[0]) if len(rootsb) == 1 else None,
        'scale': sorted(scales)[0] if len(scales) == 1 else None,
        'uniform_cell': len(cells) == 1,
        'board_px_tall': d.get('board_px') or 45,
        'hover_board_px': d.get('hover_mean_board_px') or d.get('hover_board_px') or 0,
        'walk_cycle_tiles': d.get('walk_cycle_tiles', 2),
        'source': 'output/spine-s41/%s/%s' % (figdir, sheetdir),
        'eyes': (figname + '/eyes.json') if eyes else None,
        'blink_clip': blink_clips(d, eyes, clips),
        'clips': clips,
    }
    print('%-12s %2d sheets  <- %-14s scale=%s  px cell=%s root=%s  BOARD cell=%s root=%s'
          % (figname, n, sheetdir, sorted(scales), sorted(cells), sorted(roots), sorted(cellsb), sorted(rootsb)))
    print('             clips: ' + '  '.join('%s %d@%g%s' % (c, clips[c][sk]['frames'], clips[c][sk]['fps'] or 0,
                                                            ' loop' if clips[c][sk]['loop'] else '')
                                              for c in sorted(clips) for sk in sorted(clips[c])[:1]))
    print('             eyes=%s  blink_clip=%s' % (bool(eyes), man['figures'][figname]['blink_clip']))


def main():
    # S42: never rmtree DST - a directory handle held by a running server/Chrome makes rmtree fail
    # AFTER it has already deleted the files (which is how an install once committed an empty tree).
    # Clear file by file; a locked directory is harmless because every file is rewritten below.
    if os.path.isdir(DST):
        for root, dirs, files in os.walk(DST):
            for f in files:
                os.remove(os.path.join(root, f))
    os.makedirs(DST, exist_ok=True)
    man = {'note': 'generated by tools/s41/cast-s41-install.py - do not hand-edit',
           'tile_board_px': TILE, 'figures': {}}
    for fig in BASE_FIGURES:
        install(fig, 'sheets', fig, man)
        for variant in VARIANTS:
            entry = 'sheets-' + variant
            if not os.path.isdir(os.path.join(SRC, fig, entry)):
                continue
            install(fig, entry, fig + '-' + variant, man)
    json.dump(man, open(os.path.join(DST, 'manifest.json'), 'w', encoding='utf-8'),
              indent=1, sort_keys=True)
    print('wrote', os.path.relpath(os.path.join(DST, 'manifest.json'), ROOT))


if __name__ == '__main__':
    main()

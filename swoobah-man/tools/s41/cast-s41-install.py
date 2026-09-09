#!/usr/bin/env python3
"""SESSION 41 - install the cyan Spine render sheets as the s41 engine sprite set.

Copies output/spine-s41/<fig>/sheets/*.png -> assets/cast-s41/<fig>/*.png and writes ONE
normalised manifest, assets/cast-s41/manifest.json, so js/castset-s41.js needs no per-figure
special cases.  Same shape as the S40 doc section 2 (ENGINE-S40-CASTSET.md), which is the
template this is a port of - `cell [w,h]`, `root [x,y]`, `board_px_tall`, `walk_cycle_tiles`,
`eyes`, `clips[clip][skin] = {file, frames, loop, loop_seconds, fps, cell, root}`.

TWO THINGS THE S40 INSTALLER DID NOT HAVE:

1. VARIANTS.  Any sibling folder `output/spine-s41/<fig>-<variant>/sheets/` is installed as its
   own figure `<fig>-<variant>` (e.g. `cyan-gloss`), so a gloss re-render is a second row in the
   same manifest and `?cast=s41&variant=gloss` is a lookup, not a rebuild.  A variant that is not
   on disk simply is not in the manifest and the loader falls back to the base figure.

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

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, 'output', 'spine-s41')
DST = os.path.join(ROOT, 'assets', 'cast-s41')
BASE_FIGURES = ['cyan']
TILE = 27.5
BLINK_PAD_PX = 3.0          # see the docstring: padding costs nothing and kills the 1-2 px sliver


def norm(figdir):
    """The one sheets.json -> (whole doc, clips[clip][skin])."""
    p = os.path.join(SRC, figdir, 'sheets', 'sheets.json')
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
        src = os.path.join(SRC, figdir, 'sheets', name)
        if not os.path.exists(src):
            raise SystemExit('%s: %s missing on disk' % (figdir, name))
        frames = int(v.get('cells', v.get('frames')))
        secs = float(v.get('loop_seconds') or 0) or None
        fps = float(v.get('sheet_fps') or 0) or None
        if fps is None and secs:
            fps = frames / secs
        if secs is None and fps:
            secs = frames / fps
        loop = v.get('loop')
        if loop is None:
            loop = clip in ('idle', 'move', 'power')
        out.setdefault(clip, {})[skin] = {
            'file': figdir + '/' + name,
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
    hover = float(d.get('hover_board_px') or 0)
    out = {}
    for skin, boxes in (eyes.get('skins') or {}).items():
        lids = [v for k, v in boxes.items()
                if k.startswith('eyelid') and isinstance(v, dict)
                and 'board_x_y_w_h_from_top_left' in v]
        if not lids or skin not in (clips.get('blink') or {}):
            continue
        rec = clips['blink'][skin]
        fx = rec['root'][0] - board_px / 2.0
        fy = rec['root'][1] - hover - board_px
        bb = [b['board_x_y_w_h_from_top_left'] for b in lids]
        x0 = min(b[0] for b in bb) + fx
        y0 = min(b[1] for b in bb) + fy
        x1 = max(b[0] + b[2] for b in bb) + fx
        y1 = max(b[1] + b[3] for b in bb) + fy
        x0 = max(0.0, x0 - BLINK_PAD_PX)
        y0 = max(0.0, y0 - BLINK_PAD_PX)
        x1 = min(float(rec['cell'][0]), x1 + BLINK_PAD_PX)
        y1 = min(float(rec['cell'][1]), y1 + BLINK_PAD_PX)
        out[skin] = [round(x0, 3), round(y0, 3), round(x1 - x0, 3), round(y1 - y0, 3)]
    return out


def install(figdir, man):
    d, clips = norm(figdir)
    os.makedirs(os.path.join(DST, figdir), exist_ok=True)
    n = 0
    for clip in clips:
        for skin in clips[clip]:
            rel = clips[clip][skin]['file']
            shutil.copy2(os.path.join(SRC, figdir, 'sheets', os.path.basename(rel)),
                         os.path.join(DST, rel.replace('/', os.sep)))
            n += 1
    eyes_src = os.path.join(SRC, figdir, 'eyes-setup.json')
    eyes = json.load(open(eyes_src, encoding='utf-8')) if os.path.exists(eyes_src) else None
    if eyes:
        shutil.copy2(eyes_src, os.path.join(DST, figdir, 'eyes.json'))
    cells = set(tuple(s['cell']) for c in clips.values() for s in c.values())
    roots = set(tuple(s['root']) for c in clips.values() for s in c.values())
    man['figures'][figdir] = {
        'cell': list(sorted(cells)[0]) if len(cells) == 1 else None,
        'root': list(sorted(roots)[0]) if len(roots) == 1 else None,
        'uniform_cell': len(cells) == 1,
        'board_px_tall': d.get('board_px') or 45,
        'hover_board_px': d.get('hover_board_px') or 0,
        'walk_cycle_tiles': d.get('walk_cycle_tiles', 2),
        'eyes': (figdir + '/eyes.json') if eyes else None,
        'blink_clip': blink_clips(d, eyes, clips),
        'clips': clips,
    }
    print('%-12s %2d sheets  clips=%s  cell=%s root=%s eyes=%s blink_clip=%s'
          % (figdir, n, ','.join(sorted(clips)), sorted(cells), sorted(roots), bool(eyes),
             man['figures'][figdir]['blink_clip']))


def main():
    if os.path.isdir(DST):
        shutil.rmtree(DST)
    os.makedirs(DST)
    man = {'note': 'generated by tools/s41/cast-s41-install.py - do not hand-edit',
           'tile_board_px': TILE, 'figures': {}}
    for fig in BASE_FIGURES:
        install(fig, man)
        for entry in sorted(os.listdir(SRC)):
            if not entry.startswith(fig + '-'):
                continue
            if not os.path.isdir(os.path.join(SRC, entry, 'sheets')):
                continue
            install(entry, man)
    json.dump(man, open(os.path.join(DST, 'manifest.json'), 'w', encoding='utf-8'),
              indent=1, sort_keys=True)
    print('wrote', os.path.relpath(os.path.join(DST, 'manifest.json'), ROOT))


if __name__ == '__main__':
    main()

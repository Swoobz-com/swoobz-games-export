"""S40 warden rig - phase C: engine sheets + measurements from the rendered pixels.

spine_render_sheet bakes a grey cell border and labels, so it is a review tool only
(recipe gotcha C). Engine sheets are composed here from spine_render_sequence output,
every frame pinned to the same cell root (recipe gotcha D).
"""
import json, os, glob
import numpy as np
from PIL import Image

DST = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SEQ = os.path.join(DST, '_seq')
OUT = os.path.join(DST, 'sheets')
RIG = json.load(open(os.path.join(DST, 'rig-parts.json')))

CELL_W, CELL_H = 96, 80
ROOT_X, ROOT_Y = 48, 74          # ground line row = ROOT_Y (first row BELOW the figure)
BOARD_TILE = 27.5                # board px per tile (XL desktop)
SCALE = 0.5                      # rig units -> board px

ANIMS = [('idle', 1.0, 12), ('walk', 0.9, 20), ('turn', 0.12, 25),
         ('spot', 0.3, 30), ('plant', 1.0, 12)]
SKINS = ['front', 'side', 'back']


def rig_xmin(view):
    return min(p['x'] for p in RIG[view]['parts'].values())


def frames(anim, skin):
    fs = sorted(glob.glob(os.path.join(SEQ, '%s-%s' % (anim, skin), 'f_*.png')))
    return [Image.open(f).convert('RGBA') for f in fs]


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {'cell': [CELL_W, CELL_H], 'root_in_cell': [ROOT_X, ROOT_Y],
            'board_scale_px_per_rig_unit': SCALE, 'figure_board_px_tall': 64,
            'tile_board_px': BOARD_TILE, 'sheets': {}}
    for skin in SKINS:
        # root of the render canvas, from frame 0 (== setup pose) + the known rig bbox
        f0 = np.array(frames('idle', skin)[0])[:, :, 3] > 0
        ys, xs = np.nonzero(f0)
        cx = xs.min() + (0 - rig_xmin(skin)) * SCALE
        cy = ys.max() + 1                                  # ground line
        for anim, dur, fps in ANIMS:
            ims = frames(anim, skin)
            sheet = Image.new('RGBA', (CELL_W * len(ims), CELL_H), (0, 0, 0, 0))
            widths, below, top = [], 0, []
            for i, im in enumerate(ims):
                sheet.alpha_composite(im, (i * CELL_W + int(round(ROOT_X - cx)),
                                           int(round(ROOT_Y - cy))))
            a = np.array(sheet)[:, :, 3] > 0
            for i in range(len(ims)):
                c = a[:, i * CELL_W:(i + 1) * CELL_W]
                yy, xx = np.nonzero(c)
                if yy.size == 0:
                    continue
                widths.append(xx.max() - xx.min() + 1)
                top.append(ROOT_Y - yy.min())
                below += int((yy >= ROOT_Y).sum())
            name = '%s-%s.png' % (anim, skin)
            sheet.save(os.path.join(OUT, name))
            meta['sheets'][name] = {
                'animation': anim, 'skin': skin, 'frames': len(ims),
                'loop_seconds': dur, 'sheet_fps': fps,
                'loop': anim in ('idle', 'walk', 'plant'),
                'max_width_board_px': int(max(widths)),
                'max_width_tiles': round(max(widths) / BOARD_TILE, 3),
                'max_height_board_px': int(max(top)),
                'below_ground_px': int(below)}
            print('%-14s frames=%2d fps=%2d w=%3d px (%.3f tiles) h=%3d below=%d'
                  % (name, len(ims), fps, max(widths), max(widths) / BOARD_TILE,
                     max(top), below))
    json.dump(meta, open(os.path.join(OUT, 'sheets.json'), 'w'), indent=1)


main()

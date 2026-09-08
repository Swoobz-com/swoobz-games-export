"""S40 warden rig - phase D: the walk ruler, the 32 px silhouette strips, eyes-setup.json."""
import json, os, glob
import numpy as np
from PIL import Image

DST = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SEQ = os.path.join(DST, '_seq')
SH = json.load(open(os.path.join(DST, 'sheets', 'sheets.json')))
CELL_W, CELL_H = SH['cell']
RX, RY = SH['root_in_cell']
TILE = SH['tile_board_px']          # 27.5 board px
LANE = (58, 25, 54, 255)


def cells(name):
    im = Image.open(os.path.join(DST, 'sheets', name)).convert('RGBA')
    return [im.crop((i * CELL_W, 0, (i + 1) * CELL_W, CELL_H))
            for i in range(im.width // CELL_W)]


def walk_ruler():
    """One walk cycle == exactly 2 tiles. Advance the figure linearly at that rate
    and it must cross from marker to marker in exactly one cycle, twice over."""
    fr = cells('walk-side.png')
    n = len(fr)
    step = 2 * TILE                             # 55 board px per cycle
    x0 = 30
    W = int(x0 + 2 * step + 40)
    H = CELL_H + 14
    out = []
    for k in range(2 * n):
        bg = Image.new('RGBA', (W, H), LANE)
        for m in range(3):
            mx = int(round(x0 + m * step))
            for y in range(H):
                bg.putpixel((mx, y), (90, 230, 230, 255))
        f = fr[k % n]
        px = int(round(x0 + step * (k / n))) - RX
        bg.alpha_composite(f, (px, 0))
        out.append(bg.convert('P', palette=Image.ADAPTIVE))
    out[0].save(os.path.join(DST, 'walk-ruler-2tiles.gif'), save_all=True,
                append_images=out[1:], duration=int(1000 * 0.9 / n), loop=0,
                disposal=2)
    print('walk-ruler-2tiles.gif  %dx%d  %d frames  step=%.1f board px/cycle'
          % (W, H, len(out), step))


def silhouettes():
    for skin in ('front', 'side', 'back'):
        fr = cells('idle-%s.png' % skin)
        tiles = []
        for f in fr:
            a = np.array(f)[:, :, 3] > 0
            ys, xs = np.nonzero(a)
            crop = f.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
            k = 32.0 / crop.height
            s = crop.resize((max(1, int(round(crop.width * k))), 32), Image.LANCZOS)
            m = (np.array(s)[:, :, 3] > 96)
            img = Image.fromarray(np.where(m, 0, 255).astype('uint8')).convert('RGB')
            tiles.append(img)
        w = max(t.width for t in tiles) + 4
        sheet = Image.new('RGB', (w * len(tiles), 36), (255, 255, 255))
        for i, t in enumerate(tiles):
            sheet.paste(t, (i * w + (w - t.width) // 2, 2))
        sheet.save(os.path.join(DST, 'silhouette-idle-%s-32px.png' % skin))
        print('silhouette-idle-%s-32px.png  %d frames, %d px wide each'
              % (skin, len(tiles), tiles[0].width))


def eyes():
    json.dump({
        'figure': 'warden',
        'eyes': 'none',
        'reason': ("The warden has no eye attachment in any skin. His eyes are two cold "
                   "cyan glints deep in the hat-brim shadow, 1-2 px each at rig scale; "
                   "neither the pair test nor SAM's eye prompt found them. The phase-1 "
                   "front `eyes-open` part (38x17) was audited at 10x and is the two dark "
                   "shadow columns FLANKING the face, not eyes; `mouth` (8x1) is a line on "
                   "the gorget below the real mouth; `head` (16x10) is the cheek/nose skin "
                   "patch. All three were dropped. The side skin's eye/mouth parts were "
                   "withdrawn by the phase-1 audit for the same reason."),
        'blink': ("none - S40 brief section 2: the thief and the warden get no blink "
                  "animation, so nothing needs an eye slot."),
        'consequence': ("The hit-visible and camera gates cannot be re-measured against a "
                        "warden eye box. If a gate needs a face anchor, use the head "
                        "attachment's own box instead."),
        'head_box_setup_pose': {
            'note': 'origin = root (ground centre), y UP; the head attachment incl. its '
                    'hidden 6 px tab below the collar cut',
            'front': {'rig_px': [-46.0, 128.0, 91, 39], 'board_px': [-23.0, 64.0, 45.5, 19.5]},
            'side': {'rig_px': [-27.0, 128.0, 63, 38], 'board_px': [-13.5, 64.0, 31.5, 19.0]},
            'back': {'rig_px': [-43.0, 128.0, 81, 34], 'board_px': [-21.5, 64.0, 40.5, 17.0]}},
    }, open(os.path.join(DST, 'eyes-setup.json'), 'w'), indent=1)
    print('eyes-setup.json written (eyes: none)')


walk_ruler()
silhouettes()
eyes()

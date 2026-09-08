"""warden-picture.py -- Tim's decision picture for HANDOFF S37 CLOSE section 4.1:
the SHIPPED plum warden (S37_WARDEN_BASE #503f50, w_dark 1.00, drawn L 0.394 -- "bronze") next to a
re-render at the original obsidian (#2A2230, w_dark 0.05, drawn L ~0.30), both composited on a REAL
lane crop from the S37 cohesion capture, at the size the phone actually delivers and again at 4x.

    python output/cast-s38/warden-picture.py

Nothing shipped changes: the obsidian tile comes from a probe tag, the plum tile from assets/hunter.
"""
import os, json
import numpy as np
from PIL import Image, ImageDraw

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
import importlib.util
_s = importlib.util.spec_from_file_location('drawnmod', 'output/s37/drawn.py')
D = importlib.util.module_from_spec(_s); _s.loader.exec_module(D)

CELL_PHONE, CELL_DESK = 412 / 57.0, 1568 / 57.0
RW = D.R['warden']                    # HUNTER_ART_RADIUS_CELLS 1.9806
LANE_RECT = (80, 70, 340, 110)        # a sprite-free LANE strip found in board-full.png (0.35 % warm px,
                                      # i.e. cobble, not lava wall); desktop cell 27.51 px


def warden_tile_shipped():
    return D.tile_asset('hunter', 'warden', 'D')


def warden_tile_probe(tag):
    a = np.asarray(Image.open('output/fal/%s_wardenD/f000-k.png' % tag).convert('RGBA'))
    X0, Y0, X1, Y1 = D.BBOX['warden']
    side = max(X1 - X0, Y1 - Y0); s = D.FIT['warden'] / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    t = D.premul_resize(a[Y0:Y1, X0:X1], (tw, th))
    im = np.zeros((128, 128, 4), np.uint8)
    ox, oy = (128 - tw) // 2, (128 - th) // 2
    im[oy:oy + th, ox:ox + tw] = t
    return im


def body_stats(tile, cell):
    out, m = D.drawn(tile, 'warden', cell)
    return D.stats(out, m)


def lane_strip(width_cells_px):
    b = np.asarray(Image.open('output/cohesion-s37i/board-full.png').convert('RGB'))
    x, y, w, h = LANE_RECT
    c = b[y:y + h, x:x + w]
    strip = np.concatenate([c, c[:, ::-1]], axis=1)          # mirror-tiled so the seam does not read
    strip = np.concatenate([strip, strip], axis=1)
    return Image.fromarray(strip)                            # 1200 x 120 at the DESKTOP cell


def compose(cell, tiles, labels):
    """the lane at `cell`, with each warden drawn at 2*R*cell, evenly spaced."""
    k = cell / CELL_DESK
    src = lane_strip(0)
    W, H = int(round(src.width * k)), int(round(src.height * k))
    bg = src.resize((W, H), Image.LANCZOS).convert('RGBA')
    box = max(4, int(round(2 * RW * cell)))
    n = len(tiles)
    for i, t in enumerate(tiles):
        spr = Image.fromarray(D.premul_resize(t, (box, box)), 'RGBA')
        cx = int(round(W * (i + 0.5) / n))
        bg.alpha_composite(spr, (cx - box // 2, (H - box) // 2))
    return bg


def label_bar(w, texts, scale):
    im = Image.new('RGBA', (w, 16), (12, 8, 14, 255))
    d = ImageDraw.Draw(im)
    for i, t in enumerate(texts):
        d.text((int(w * (i + 0.5) / len(texts)) - 3 * len(t), 4), t, fill=(232, 224, 230, 255))
    return im


if __name__ == '__main__':
    plum = warden_tile_shipped()
    obs = warden_tile_probe('s38wob')
    st_p = body_stats(plum, CELL_DESK); st_o = body_stats(obs, CELL_DESK)
    st_pp = body_stats(plum, CELL_PHONE); st_op = body_stats(obs, CELL_PHONE)
    print('SHIPPED  plum  #503f50 w_dark 1.00   desktop L %.3f %s   phone L %.3f %s'
          % (st_p['L'], st_p['hex'], st_pp['L'], st_pp['hex']))
    print('PROBE    obsidian #2A2230 w_dark 0.05  desktop L %.3f %s   phone L %.3f %s'
          % (st_o['L'], st_o['hex'], st_op['L'], st_op['hex']))

    rows = []
    phone = compose(CELL_PHONE, [plum, obs], None)
    rows.append(('1:1  the PHONE delivers this  (cell 7.23 px, body ~17 px)', phone, 1))
    rows.append(('4x  the same two pixels, magnified', phone.resize((phone.width * 4, phone.height * 4), Image.NEAREST), 1))
    desk = compose(CELL_DESK, [plum, obs], None)
    rows.append(('1:1  desktop for reference  (cell 27.51 px, body ~63 px)', desk, 1))

    pad, gap = 14, 10
    W = max(r[1].width for r in rows) + 2 * pad
    Hh = sum(r[1].height + 30 for r in rows) + 2 * pad + 60
    out = Image.new('RGBA', (W, Hh), (10, 7, 12, 255))
    d = ImageDraw.Draw(out)
    d.text((pad, 8), 'SWOOBAH MAN - THE WARDEN: obsidian (right) or bronze/plum (left)?', fill=(240, 232, 238, 255))
    d.text((pad, 22), 'left  SHIPPED  S37_WARDEN_BASE #503f50  w_dark 1.00   drawn body L %.3f  %s'
           % (st_p['L'], st_p['hex']), fill=(214, 178, 150, 255))
    d.text((pad, 34), 'right PROBE    S37_WARDEN_BASE #2A2230  w_dark 0.05   drawn body L %.3f  %s   (nothing shipped changed)'
           % (st_o['L'], st_o['hex']), fill=(170, 165, 200, 255))
    y = 52
    for title, img, _ in rows:
        d.text((pad, y), title, fill=(150, 140, 150, 255))
        out.alpha_composite(img.convert('RGBA'), (pad, y + 14))
        y += img.height + 30
    os.makedirs('output/cast-s38', exist_ok=True)
    out.save('output/cast-s38/warden-obsidian-vs-bronze.png')
    print('wrote output/cast-s38/warden-obsidian-vs-bronze.png  %dx%d' % out.size)

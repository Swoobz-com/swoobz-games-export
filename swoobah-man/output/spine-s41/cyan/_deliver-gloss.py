"""Deliver the GLOSS variant.

The gloss variant is a POST-OP on the phase-1 image layers (tools/s41/gloss-postop.py):
highlight alpha x 0.4, and the body's lightest 10 % lifted to L* 85 with a smooth
shoulder.  NOTHING in the rig changes -- `cyan-gloss.json` is byte-for-byte
`cyan.json` except `skeleton.images`, which `_build.py` writes from the same doc.
So the geometry, the camera, the cell and the root are identical by construction,
and this script PROVES it: every gloss sheet's alpha channel must be byte-identical
to its original in sheets/.

Run AFTER _deliver.py, from the repo root:
    python output/spine-s41/cyan/_deliver-gloss.py
"""
import json, glob, os
from PIL import Image, ImageDraw

ROOT = 'output/spine-s41/cyan'
doc = json.load(open(ROOT + '/cyan.json'))
SS = 8.0
CANVW, CANVH = 960, 960
CELL_W, CELL_H = 60, 56
ROOT_IN_CELL = (30, 52)
TILE = 27.5
FPS = {'idle': 12, 'blink': 25, 'move': 20, 'move-front': 20, 'move-back': 20,
       'turn': 25, 'power': 30}
LOOP = {'idle': True, 'blink': False, 'move': True, 'move-front': True,
        'move-back': True, 'turn': False, 'power': True}
SHEET_NAME = {('move', 'side'): 'move-side',
              ('move-front', 'front'): 'move-front',
              ('move-back', 'back'): 'move-back'}

# ---------- the SAME setup-pose geometry as _deliver.py --------------------
W = {}
for b in doc['bones']:
    p = b.get('parent')
    px, py = W[p] if p else (0.0, 0.0)
    W[b['name']] = (px + b.get('x', 0.0), py + b.get('y', 0.0))
SLOTB = {s['name']: s['bone'] for s in doc['slots']}
SKIN = {s['name']: s['attachments'] for s in doc['skins']}


def att_box(skin, slot, att):
    a = SKIN[skin][slot][att]
    bx, by = W[SLOTB[slot]]
    if a.get('type') == 'mesh':
        v = a['vertices']
        xs = []
        ys = []
        i = 0
        while i < len(v):
            n = int(v[i]); i += 1
            x = y = 0.0
            for _ in range(n):
                bi = int(v[i]); lx, ly, wt = v[i + 1], v[i + 2], v[i + 3]; i += 4
                bw = W[doc['bones'][bi]['name']]
                x += (bw[0] + lx) * wt
                y += (bw[1] + ly) * wt
            xs.append(x); ys.append(y)
        return min(xs), min(ys), max(xs), max(ys)
    sx = a.get('scaleX', 1.0); sy = a.get('scaleY', 1.0)
    cx = bx + a.get('x', 0.0); cy = by + a.get('y', 0.0)
    hw = a['width'] * sx / 2.0; hh = a['height'] * sy / 2.0
    return cx - hw, cy - hh, cx + hw, cy + hh


def setup_bounds(skin):
    bs = [att_box(skin, s['name'], s['attachment']) for s in doc['slots']
          if 'attachment' in s and s['name'] in SKIN[skin]]
    return (min(b[0] for b in bs), min(b[1] for b in bs),
            max(b[2] for b in bs), max(b[3] for b in bs))


x0, y0, x1, y1 = setup_bounds('front')
CXr, CYr = (x0 + x1) / 2.0, (y0 + y1) / 2.0
RX, RY = CANVW / 2.0 - CXr * SS, CANVH / 2.0 + CYr * SS


def cell_from(path):
    im = Image.open(path)
    cx0 = int(round(RX - ROOT_IN_CELL[0] * 2 * SS))
    cy0 = int(round(RY - ROOT_IN_CELL[1] * 2 * SS))
    hi = im.crop((cx0, cy0, cx0 + CELL_W * 2 * int(SS), cy0 + CELL_H * 2 * int(SS)))
    return hi.resize((CELL_W, CELL_H), Image.BOX), hi.resize((CELL_W * 2, CELL_H * 2), Image.BOX)


# ---------- sheets ---------------------------------------------------------
os.makedirs(ROOT + '/sheets-gloss', exist_ok=True)
sheets = {}
cells2x = {}
alpha_mismatch = []
for d in sorted(glob.glob(ROOT + '/_seq-gloss/*')):
    tag = os.path.basename(d)
    anim, skin = tag.rsplit('-', 1)
    name = SHEET_NAME.get((anim, skin), tag)
    files = sorted(glob.glob(d + '/*.png'))
    small = []
    big = []
    for f in files:
        a, b = cell_from(f)
        small.append(a); big.append(b)
    sheet = Image.new('RGBA', (CELL_W * len(small), CELL_H), (0, 0, 0, 0))
    for i, im in enumerate(small):
        sheet.paste(im, (i * CELL_W, 0))
    sheet.save('%s/sheets-gloss/%s.png' % (ROOT, name))
    cells2x[name] = big
    minrow32 = -1
    minrow1 = -1
    maxw = 0
    toprow = CELL_H
    for im in small:
        al = im.split()[3]
        for thr in (32, 1):
            bb = al.point(lambda v, t=thr: 255 if v >= t else 0).getbbox()
            if not bb:
                continue
            if thr == 32:
                minrow32 = max(minrow32, bb[3] - 1)
                maxw = max(maxw, bb[2] - bb[0])
                toprow = min(toprow, bb[1])
            else:
                minrow1 = max(minrow1, bb[3] - 1)
    # THE GEOMETRY PROOF: alpha byte-identical to the original sheet
    o_im = Image.open('%s/sheets/%s.png' % (ROOT, name)).convert('RGBA')
    g_im = Image.open('%s/sheets-gloss/%s.png' % (ROOT, name)).convert('RGBA')
    same = (o_im.size == g_im.size and
            o_im.split()[3].tobytes() == g_im.split()[3].tobytes())
    if not same:
        alpha_mismatch.append(name)
    sheets[name] = {
        'anim': anim, 'skin': skin, 'cells': len(small), 'sheet_fps': FPS[anim],
        'loop': LOOP[anim], 'loop_seconds': round(len(small) / FPS[anim], 6),
        'cell': [CELL_W, CELL_H], 'root_in_cell': list(ROOT_IN_CELL),
        'max_width_board_px': maxw, 'max_width_tiles': round(maxw / TILE, 3),
        'top_row': toprow, 'height_board_px': minrow32 + 1 - toprow,
        'lowest_row_alpha32': minrow32, 'lowest_row_alpha1': minrow1,
        'below_ground_rows_alpha32': max(0, minrow32 - ROOT_IN_CELL[1]),
        'below_ground_rows_alpha1': max(0, minrow1 - ROOT_IN_CELL[1]),
        'ground_line_row': ROOT_IN_CELL[1],
        'clearance_board_px_alpha32': ROOT_IN_CELL[1] - minrow32,
        'clearance_board_px_alpha1': ROOT_IN_CELL[1] - minrow1,
        'nothing_below_ground': minrow1 <= ROOT_IN_CELL[1],
        'alpha_identical_to_sheets': same,
    }

json.dump({'figure': 'cyan', 'variant': 'gloss', 'board_px': 45, 'rig_px': 90,
           'tile_board_px': TILE, 'hover_mean_board_px': 3.0,
           'hover_bone_setup_y_rig_px': 6.0,
           'bob_amplitude_rig_px': 3.0, 'bob_amplitude_board_px': 1.5,
           'wave_amplitude_rig_px': 2.0,
           'skeleton': 'cyan-gloss.json (= cyan.json with skeleton.images = ./images-gloss/)',
           'postop': 'tools/s41/gloss-postop.py: highlight alpha x0.4; body lightest 10 pct '
                     'lifted to L* 85 with a smooth shoulder',
           'note': 'file names match sheets/ exactly.  Geometry is identical to sheets/: '
                   'every sheet alpha channel is byte-identical to its original.',
           'alpha_identical_all': len(alpha_mismatch) == 0,
           'alpha_mismatch_sheets': alpha_mismatch,
           'sheets': sheets}, open(ROOT + '/sheets-gloss/sheets.json', 'w'), indent=1)

print('%-14s %5s %4s %6s %7s %9s %9s %s' % ('sheet', 'cells', 'fps', 'w(px)', 'tiles',
      'clr_a32', 'clr_a1', 'alpha=='))
for k, v in sorted(sheets.items()):
    print('%-14s %5d %4d %6d %7.3f %9d %9d  %s' % (k, v['cells'], v['sheet_fps'],
          v['max_width_board_px'], v['max_width_tiles'],
          v['clearance_board_px_alpha32'], v['clearance_board_px_alpha1'],
          'yes' if v['alpha_identical_to_sheets'] else 'NO'))
print('sheets whose alpha is NOT byte-identical to sheets/: %d %s'
      % (len(alpha_mismatch), alpha_mismatch))

# ---------- the lane, the gif, the side-by-side ---------------------------
LANE = Image.open(ROOT + '/_lane.png').convert('RGBA')


def on_lane(frames, out, fps):
    fw, fh = frames[0].size
    bw, bh = fw + 40, fh + 24
    imgs = []
    for fr in frames:
        bg = LANE.resize((max(bw, LANE.width), max(bh, LANE.height)), Image.LANCZOS).crop((0, 0, bw, bh))
        bg = bg.convert('RGBA')
        bg.alpha_composite(fr, (20, 12))
        imgs.append(bg.convert('P', palette=Image.ADAPTIVE, colors=255))
    imgs[0].save(out, save_all=True, append_images=imgs[1:],
                 duration=int(round(1000 / fps)), loop=0, disposal=2)


on_lane(cells2x['idle-front'], ROOT + '/idle-front-90px-gloss.gif', 12)


def cells(dirpath, tag, z):
    im = Image.open('%s/%s/%s.png' % (ROOT, dirpath, tag)).convert('RGBA')
    n = im.width // CELL_W
    out = []
    for i in range(n):
        c = im.crop((i * CELL_W, 0, (i + 1) * CELL_W, CELL_H))
        if z != 1:
            c = c.resize((CELL_W * z, CELL_H * z), Image.NEAREST)
        out.append(c)
    return out


def plate(z, label):
    o = cells('sheets', 'idle-front', z)[0]
    g = cells('sheets-gloss', 'idle-front', z)[0]
    w, h = o.size
    bg = LANE.resize((max(w * 2 + 60, LANE.width), max(h + 40, LANE.height)), Image.LANCZOS)
    bg = bg.crop((0, 0, w * 2 + 60, h + 40)).convert('RGBA')
    bg.alpha_composite(o, (20, 20))
    bg.alpha_composite(g, (w + 40, 20))
    d = ImageDraw.Draw(bg)
    d.text((20, 4), 'ORIGINAL  %s' % label, fill=(255, 255, 255, 255))
    d.text((w + 40, 4), 'GLOSS  %s' % label, fill=(255, 255, 255, 255))
    return bg.convert('RGB')


p45, p90 = plate(1, '45 px'), plate(2, '90 px')
p45 = p45.resize((p45.width * 2, p45.height * 2), Image.NEAREST)
W2 = max(p45.width, p90.width)
cmp_img = Image.new('RGB', (W2, p45.height + p90.height + 8), (24, 24, 28))
cmp_img.paste(p45, (0, 0))
cmp_img.paste(p90, (0, p45.height + 8))
cmp_img.save(ROOT + '/_chk-gloss-vs-orig.png')


# ---------- the L* table on the idle-front sheet BODY pixels ---------------
def srgb_lin(v):
    v = v / 255.0
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def lstar(px):
    r, g, b = srgb_lin(px[0]), srgb_lin(px[1]), srgb_lin(px[2])
    Y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    f = Y ** (1.0 / 3.0) if Y > 0.008856 else 7.787 * Y + 16.0 / 116.0
    return 116.0 * f - 16.0


def body_stats(dirpath):
    im = Image.open('%s/%s/idle-front.png' % (ROOT, dirpath)).convert('RGBA')
    px = im.load()
    vals = []
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 250:            # body pixels only: the fully opaque interior
                continue
            vals.append(lstar((r, g, b)))
    vals.sort()
    n = len(vals)
    return {'n': n, 'max': vals[-1], 'mean': sum(vals) / n,
            'p90': vals[int(0.90 * n)],
            'top10_mean': sum(vals[int(0.90 * n):]) / max(1, n - int(0.90 * n))}


o_st = body_stats('sheets')
g_st = body_stats('sheets-gloss')
print('\nL* on idle-front sheet body pixels (alpha 255), %d px' % o_st['n'])
print('%-12s %9s %9s %9s' % ('', 'original', 'gloss', 'delta'))
for k, lab in (('max', 'max L*'), ('mean', 'mean L*'), ('p90', 'P90 L*'), ('top10_mean', 'top-10pct L*')):
    print('%-12s %9.2f %9.2f %+9.2f' % (lab, o_st[k], g_st[k], g_st[k] - o_st[k]))
json.dump({'original': o_st, 'gloss': g_st}, open(ROOT + '/_gloss-lstar.json', 'w'), indent=1)

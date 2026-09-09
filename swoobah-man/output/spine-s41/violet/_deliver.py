import json, math, glob, os, shutil
from PIL import Image, ImageDraw

# ONE FIGURE VARIABLE + the shared cast config (S42).  Violet is this line.
FIGURE = 'violet'
CAST = 'output/spine-s41'
ROOT = CAST + '/' + FIGURE
CFG = json.load(open(CAST + '/cast-config.json'))
def _merge(d, o):
    out = dict(d)
    for k, v in o.items():
        out[k] = dict(out[k], **v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out
F = _merge(CFG['defaults'], CFG['figures'][FIGURE])
doc = json.load(open(ROOT + '/%s.json' % FIGURE))
P = json.load(open(ROOT + '/parts.json'))
S = P['scale_tile_to_rig']
SH = F['sheet']
SS = float(SH['render_scale']); CANVW, CANVH = SH['canvas']
TILE = F['tile_board_px']       # board px per tile
# Back to the round-1 cell: the hover is a MEAN of 3 board px again, so the crown
# fits under row 0 and 64x64 is no longer needed.  4 rows sit BELOW the ground
# line so a violation would be visible, not cropped away.
CELL_W, CELL_H = SH['cell']            # board px
ROOT_IN_CELL = tuple(SH['root_in_cell'])   # board px
FPS = dict(F['fps'], **{'move-front': F['fps']['move'], 'move-back': F['fps']['move']})
LOOP = {'idle': True, 'blink': False, 'move': True, 'move-front': True,
        'move-back': True, 'turn': False, 'power': True}
# `move` is rendered with the side skin only; move-front / move-back are the
# lean-free clips.  The sheet FILE keeps the old three names.
SHEET_NAME = {tuple(k.split('|')): v for k, v in SH['sheet_name_overrides'].items()}

# ---------- setup-pose geometry -------------------------------------------
W = {}
for b in doc['bones']:
    p = b.get('parent'); px, py = W[p] if p else (0.0, 0.0)
    W[b['name']] = (px + b.get('x', 0.0), py + b.get('y', 0.0))
SLOTB = {s['name']: s['bone'] for s in doc['slots']}
SKIN = {s['name']: s['attachments'] for s in doc['skins']}

def att_box(skin, slot, att):
    a = SKIN[skin][slot][att]; bx, by = W[SLOTB[slot]]
    if a.get('type') == 'mesh':
        v = a['vertices']; xs = []; ys = []; i = 0
        while i < len(v):
            n = int(v[i]); i += 1; x = y = 0.0
            for _ in range(n):
                bi = int(v[i]); lx, ly, wt = v[i+1], v[i+2], v[i+3]; i += 4
                bw = W[doc['bones'][bi]['name']]
                x += (bw[0] + lx) * wt; y += (bw[1] + ly) * wt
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
RX, RY = CANVW / 2.0 - CXr * SS, CANVH / 2.0 + CYr * SS    # root pixel in the 8x frames
FIG_TOP, FIG_BOT = y1, y0                                   # rig 96.0 .. 5.806

def cell_from(path):
    im = Image.open(path)
    cx0 = int(round(RX - ROOT_IN_CELL[0] * 2 * SS))
    cy0 = int(round(RY - ROOT_IN_CELL[1] * 2 * SS))
    hi = im.crop((cx0, cy0, cx0 + CELL_W * 2 * int(SS), cy0 + CELL_H * 2 * int(SS)))
    # BOX (area average), not LANCZOS.  At 16:1 Lanczos' negative lobes throw a
    # ringing alpha skirt ~1.8 board px past the true silhouette, which is
    # invisible but real -- and it put the sheet's lowest alpha>=1 row BELOW the
    # hover floor while the 8x geometry was 3.8 board px clear of it.  BOX gives
    # the true area coverage: the sheet's alpha edge is the geometry's edge.
    return hi.resize((CELL_W, CELL_H), Image.BOX), hi.resize((CELL_W * 2, CELL_H * 2), Image.BOX)

def rigy_of_row(row_board):           # board row inside the cell -> rig y
    return (ROOT_IN_CELL[1] - row_board) * 2.0

# ---------- sheets ---------------------------------------------------------
# GUARD: _seq must be complete before anything is written.  A sibling process has
# deleted _seq mid-run twice; without this, _deliver.py silently wrote a partial
# (once 6-sheet, once empty) sheets.json over a good one.
_want = len(F['render_matrix'])
_have = [d for d in sorted(glob.glob(ROOT + '/_seq/*'))
         if not os.path.basename(d).startswith('setup')]
if len(_have) != _want:
    raise SystemExit('_deliver.py ABORTED: _seq holds %d sequences, the config wants %d (%s). '
                     'Re-render before delivering; nothing was written.'
                     % (len(_have), _want, [os.path.basename(d) for d in _have]))
if not os.path.exists(ROOT + '/_seq/setup-front/setup_0000.png'):
    raise SystemExit('_deliver.py ABORTED: _seq/setup-front is missing; nothing was written.')

os.makedirs(ROOT + '/sheets', exist_ok=True)
sheets = {}
cells2x = {}
for d in sorted(glob.glob(ROOT + '/_seq/*')):
    tag = os.path.basename(d)
    if tag.startswith('setup'):
        continue
    anim, skin = tag.rsplit('-', 1)
    name = SHEET_NAME.get((anim, skin), tag)
    files = sorted(glob.glob(d + '/*.png'))
    small = []; big = []
    for f in files:
        a, b = cell_from(f); small.append(a); big.append(b)
    sheet = Image.new('RGBA', (CELL_W * len(small), CELL_H), (0, 0, 0, 0))
    for i, im in enumerate(small):
        sheet.paste(im, (i * CELL_W, 0))
    sheet.save('%s/sheets/%s.png' % (ROOT, name))
    cells2x[name] = big
    # measure on the SHEET (the shipped pixels), threshold 32 and 1
    minrow32 = -1; minrow1 = -1; maxw = 0; toprow = CELL_H
    for im in small:
        al = im.split()[3]
        for thr in (32, 1):
            bb = al.point(lambda v, t=thr: 255 if v >= t else 0).getbbox()
            if not bb:
                continue
            if thr == 32:
                minrow32 = max(minrow32, bb[3] - 1)
                maxw = max(maxw, bb[2] - bb[0]); toprow = min(toprow, bb[1])
            else:
                minrow1 = max(minrow1, bb[3] - 1)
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
        # The hard rule: NOTHING below the ground line.  The hover is a mean of
        # 3 board px, not a floor, so the clearance at the bottom of the bob is
        # small by design -- it just may never go negative.
        'clearance_board_px_alpha32': ROOT_IN_CELL[1] - minrow32,
        'clearance_board_px_alpha1': ROOT_IN_CELL[1] - minrow1,
        'nothing_below_ground': minrow1 <= ROOT_IN_CELL[1],
    }
json.dump({'figure': FIGURE, 'board_px': F['board_px'], 'rig_px': F['rig_px'],
           'tile_board_px': TILE,
           'hover_mean_board_px': F['hover_mean_rig_px'] / 2.0,
           'hover_bone_setup_y_rig_px': F['hover_mean_rig_px'],
           'bob_amplitude_rig_px': F['bob_amp_rig_px'],
           'bob_amplitude_board_px': F['bob_amp_rig_px'] / 2.0,
           'wave_amplitude_rig_px': F['wave_amp_rig_px'],
           'note': ('root row = the lane ground line. The hover is the MEAN (t=0 is the '
                    'mean pose); the bob swings +-%.1f board px about it. The hard rule is '
                    'that nothing is ever drawn below the ground line: '
                    'clearance_board_px_alpha1 is >= 0 on every sheet.'
                    % (F['bob_amp_rig_px'] / 2.0)),
           'sheets': sheets}, open(ROOT + '/sheets/sheets.json', 'w'), indent=1)

print('%-14s %5s %4s %6s %7s %9s %9s' % ('sheet', 'cells', 'fps', 'w(px)', 'tiles',
      'clr_a32', 'clr_a1'))
for k, v in sorted(sheets.items()):
    print('%-14s %5d %4d %6d %7.3f %9d %9d  %s' % (k, v['cells'], v['sheet_fps'],
          v['max_width_board_px'], v['max_width_tiles'],
          v['clearance_board_px_alpha32'],
          v['clearance_board_px_alpha1'],
          'OK' if v['nothing_below_ground'] else 'BELOW GROUND'))

# ---------- lane crop ------------------------------------------------------
plate = Image.open('characterpacman/board-plate-XL.png').convert('RGB')
# the movement grid is 57 cols across the traced board; near mid-height one tile
# measures ~36 plate px, so scale by 27.5/36 to put the lane at board scale.
lane_src = plate.crop((300, 1010, 300 + 900, 1010 + 340))
k = 27.5 / 36.0
LANE = lane_src.resize((int(900 * k), int(340 * k)), Image.LANCZOS)
LANE.save(ROOT + '/_lane.png')

def on_lane(frames, out, fps, zoom=1, extra=None, pan=None, durations=None):
    fw, fh = frames[0].size
    bw, bh = fw + 40, fh + 24
    imgs = []
    for i, fr in enumerate(frames):
        bg = LANE.resize((max(bw, LANE.width), max(bh, LANE.height)), Image.LANCZOS).crop((0, 0, bw, bh))
        bg = bg.convert('RGBA')
        dx = 0 if pan is None else int(round(pan * i / len(frames)))
        bg.alpha_composite(fr, (20 + dx if pan is None else 10 + dx, 12))
        if extra:
            extra(bg)
        imgs.append(bg.convert('P', palette=Image.ADAPTIVE, colors=255))
    dur = durations if durations else int(round(1000 / fps))
    imgs[0].save(out, save_all=True, append_images=imgs[1:],
                 duration=dur, loop=0, disposal=2)

os.makedirs(ROOT, exist_ok=True)
def small_cells(tag):
    return [Image.open('%s/sheets/%s.png' % (ROOT, tag)).crop((i * CELL_W, 0, (i + 1) * CELL_W, CELL_H))
            for i in range(sheets[tag]['cells'])]

on_lane(small_cells('idle-front'), ROOT + '/idle-front-45px.gif', 12)
on_lane(small_cells('idle-side'),  ROOT + '/idle-side-45px.gif', 12)
on_lane(cells2x['idle-front'],     ROOT + '/idle-front-90px.gif', 12)
on_lane(small_cells('power-front'), ROOT + '/power-45px.gif', 30)
# blink IN CONTEXT: the back half of the idle, the three blink cells, the front half.
# The frame counts and the per-frame durations are DERIVED (cyan's copy hard-coded
# 6 + 3 + 6 and 83 ms, which throws IndexError on any figure whose idle is not 12
# cells -- violet's is 16).
_idle = small_cells('idle-front'); _blink = small_cells('blink-front')
_h = len(_idle) // 2
_seqf = _idle[_h:] + _blink + _idle[:_h]
_di = int(round(1000.0 / FPS['idle'])); _db = int(round(1000.0 / FPS['blink']))
_seqd = [_di] * len(_idle[_h:]) + [_db] * len(_blink) + [_di] * len(_idle[:_h])
on_lane(_seqf, ROOT + '/blink-45px.gif', FPS['idle'], durations=_seqd)

# ---- move ruler: two tiles wide, the sprite advanced 55 board px per loop ----
mv = small_cells('move-side')
RW, RH = int(CELL_W + 2 * TILE) + 40, CELL_H + 30
frames = []
for rep in range(2):
    for i, fr in enumerate(mv):
        bg = LANE.resize((max(RW, LANE.width), max(RH, LANE.height)), Image.LANCZOS).crop((0, 0, RW, RH)).convert('RGBA')
        d = ImageDraw.Draw(bg)
        base = 20 + ROOT_IN_CELL[0]
        gy = 8 + ROOT_IN_CELL[1]          # the ruler sits ON the ground line (S42: it used to sit 26 px under it, which exaggerated the hover)
        for t in range(3):
            x = base + t * TILE
            d.line([(x, gy - 6), (x, gy + 6)], fill=(0, 255, 255, 255), width=1)
        d.line([(base, gy), (base + 2 * TILE, gy)], fill=(0, 255, 255, 255), width=1)
        dx = int(round(2 * TILE * i / len(mv)))
        bg.alpha_composite(fr, (20 + dx, 8))
        frames.append(bg.convert('P', palette=Image.ADAPTIVE, colors=255))
frames[0].save(ROOT + '/move-ruler-2tiles.gif', save_all=True, append_images=frames[1:],
               duration=50, loop=0, disposal=2)

# ---------- silhouettes at 32 px ------------------------------------------
for skin in ('front', 'side', 'back'):
    cs = small_cells('idle-' + skin)
    strip = Image.new('RGB', (32 * len(cs), 32), (255, 255, 255))
    for i, c in enumerate(cs):
        a = c.split()[3].point(lambda v: 0 if v >= 32 else 255)
        strip.paste(a.resize((32, 32), Image.LANCZOS).point(lambda v: 0 if v < 128 else 255).convert('RGB'),
                    (i * 32, 0))
    strip.save('%s/silhouette-idle-%s-32px.png' % (ROOT, skin))

# ---------- eye boxes ------------------------------------------------------
ej = json.load(open('output/cast-s40r/eyes.json'))[FIGURE]
FIGW = P['tile'][0] * S            # 89.896 rig px
def to_board(bx0, by0, bx1, by1):
    return [round(FIGW / 2 / 2 + bx0 / 2, 3), round((FIG_TOP - by1) / 2, 3),
            round((bx1 - bx0) / 2, 3), round((by1 - by0) / 2, 3)]
eyes_out = {}
for skin in ('front', 'side', 'back'):
    d = {}
    for slot in ('eye-L', 'eye-R', 'mouth', 'eyelid-L', 'eyelid-R'):
        if slot not in SKIN[skin]:
            continue
        b = att_box(skin, slot, slot)
        d[slot] = {'rig': [round(b[0], 3), round(b[3], 3), round(b[2]-b[0], 3), round(b[3]-b[1], 3)],
                   'board_x_y_w_h_from_top_left': to_board(*b)}
    eyes_out[skin] = d
for k2, ref in (('eye-L', 'eye_L'), ('eye-R', 'eye_R'), ('mouth', 'mouth')):
    a = eyes_out['front'][k2]['board_x_y_w_h_from_top_left']; b = ej[ref]['board']
    eyes_out.setdefault('delta_vs_eyes_json_board_px', {})[k2] = [round(a[i]-b[i], 3) for i in range(4)]
json.dump({'figure': FIGURE, 'note': 'rig px: x from mid-figure, y = TOP edge, y up from the '
           'lane ground line (the figure hovers, so its bottom sits at rig y 6.0). '
           'board px: x,y from the top-left of the 45 px figure box, matching eyes.json.',
           'skins': eyes_out}, open(ROOT + '/eyes-setup.json', 'w'), indent=1)
print('\neye delta vs eyes.json (board px):', eyes_out['delta_vs_eyes_json_board_px'])

# ---------- setup vs tile IoU ---------------------------------------------
tile = Image.open(P['source']).convert('RGBA')
ren = Image.open(ROOT + '/_setup-tilescale.png').convert('RGBA')
ta = tile.split()[3].point(lambda v: 255 if v >= 32 else 0)
ra = ren.split()[3].point(lambda v: 255 if v >= 32 else 0)
tb, rb = ta.getbbox(), ra.getbbox()
shift = (tb[0] - rb[0], tb[1] - rb[1])
canvas = Image.new('L', tile.size, 0)
canvas.paste(ra.crop(rb), (tb[0], tb[1]))
import itertools
A = ta.point(lambda v: 1 if v else 0); B = canvas.point(lambda v: 1 if v else 0)
inter = sum(1 for a, b in zip(A.getdata(), B.getdata()) if a and b)
union = sum(1 for a, b in zip(A.getdata(), B.getdata()) if a or b)
IOU = inter / union
print('setup-vs-tile IoU = %.5f  (bbox tile %s  render %s)' % (IOU, tb, rb))
cmp = Image.new('RGB', (tile.width * 2, tile.height), (24, 24, 24))
cmp.paste(tile.convert('RGB'), (0, 0))
ov = Image.new('RGBA', tile.size, (0, 0, 0, 0))
ov.paste(ren.crop(rb), (tb[0], tb[1]))
cmp.paste(ov.convert('RGB'), (tile.width, 0))
d = ImageDraw.Draw(cmp)
d.text((20, 20), 'TILE                       SETUP POSE   IoU=%.5f' % IOU, fill=(255, 255, 255))
cmp.resize((tile.width, tile.height // 2)).save(ROOT + '/setup-vs-tile.png')
json.dump({'iou_alpha32': round(IOU, 5), 'tile_bbox': tb, 'render_bbox': rb,
           'aligned_by': 'bbox top-left (the rig hovers 3 board px, which is an intended offset)'},
          open(ROOT + '/setup-vs-tile.json', 'w'), indent=1)
print('done')


# ---------- violet only: the darts and the jerks at 2x ---------------------
# One idle loop at 2x on the lane, slowed to 4 fps so the eye can follow a stepped
# dart and a 2-frame hop.  Cells 4/5 and 12/13 carry the jerk; the eyes step at
# cells 3, 7, 11, 15.
_dj = cells2x['idle-front']
on_lane(_dj, ROOT + '/dart-jerk-90px.gif', 4)
print('dart-jerk-90px.gif  %d cells @ 4 fps (idle at 2x, slowed)' % len(_dj))

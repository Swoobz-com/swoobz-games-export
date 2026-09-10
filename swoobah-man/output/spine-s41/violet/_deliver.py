import json, math, glob, os, shutil
from PIL import Image, ImageDraw

# ONE FIGURE VARIABLE + the shared cast config.  Violet is this line.
# S44: sheets bake at 2x board px (1 sheet px = 1 rig px) at the fps the config
# names per clip; 1x cells are still made (BOX from the 8x render) for the 32 px
# silhouette strips and the 45 px GIFs.  Reads _seq/ (and _seq50/ if present).
FIGURE = 'violet'
CAST = 'output/spine-s41'
ROOT = CAST + '/' + FIGURE
CFG = json.load(open(CAST + '/cast-config.json', encoding='utf-8'))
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
TILE = F['tile_board_px']
SCALE = int(SH.get('scale', 1))                 # sheet px per board px
CELL_W, CELL_H = SH['cell']                     # board px
ROOT_IN_CELL = tuple(SH['root_in_cell'])        # board px
CELL_PX = (CELL_W * SCALE, CELL_H * SCALE)      # sheet px
ROOT_PX = (ROOT_IN_CELL[0] * SCALE, ROOT_IN_CELL[1] * SCALE)
GROUND_PX = ROOT_PX[1]                          # the sheet row whose TOP edge is the lane

def fps_of(anim):
    base = anim.split('-')[0]                   # move-front -> move, move_in-back -> move_in
    return F['fps'][anim] if anim in F['fps'] else F['fps'][base]
LOOP_BASE = {'idle': True, 'blink': False, 'move': True, 'turn': False, 'power': True,
             'move_in': False, 'move_out': False}
def loop_of(anim):
    return LOOP_BASE[anim.split('-')[0]]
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
FIG_TOP, FIG_BOT = y1, y0

def cell_from(path):
    """the cell cropped from the 8x frame -> (1x board cell, shipped 2x cell), both BOX."""
    im = Image.open(path)
    dev_per_board = 2 * int(SS)                             # 16 device px per board px
    cx0 = int(round(RX - ROOT_IN_CELL[0] * dev_per_board))
    cy0 = int(round(RY - ROOT_IN_CELL[1] * dev_per_board))
    hi = im.crop((cx0, cy0, cx0 + CELL_W * dev_per_board, cy0 + CELL_H * dev_per_board))
    # BOX (area average), never LANCZOS: its negative lobes throw an alpha skirt
    # ~1.8 board px past the true silhouette (S41 lesson f).
    return hi.resize((CELL_W, CELL_H), Image.BOX), hi.resize(CELL_PX, Image.BOX)

# ---------- guard: _seq must be complete ----------------------------------
_want = len(F['render_matrix'])
_have = [d for d in sorted(glob.glob(ROOT + '/_seq/*')) if not os.path.basename(d).startswith('setup')]
if len(_have) != _want:
    raise SystemExit('_deliver.py ABORTED: _seq holds %d sequences, the config wants %d (%s). '
                     'Re-render before delivering; nothing was written.'
                     % (len(_have), _want, [os.path.basename(d) for d in _have]))
if not os.path.exists(ROOT + '/_seq/setup-front/setup_0000.png'):
    raise SystemExit('_deliver.py ABORTED: _seq/setup-front is missing; nothing was written.')

# ---------- sheets ---------------------------------------------------------
def measure_cells(cells, scale):
    """rows in SHEET px of the given cells; ground row = ROOT_IN_CELL[1]*scale."""
    ground = ROOT_IN_CELL[1] * scale
    minrow32 = -1; minrow1 = -1; maxw = 0; toprow = CELL_H * scale
    for im in cells:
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
    return dict(max_width_px=maxw, top_row_px=toprow, lowest_row_alpha32_px=minrow32,
                lowest_row_alpha1_px=minrow1, ground_row_px=ground,
                rows_below_ground_alpha32=max(0, minrow32 - ground),
                rows_below_ground_alpha1=max(0, minrow1 - ground),
                ground_row_empty_alpha1=minrow1 < ground,
                clearance_board_px_alpha32=(ground - minrow32) / float(scale),
                clearance_board_px_alpha1=(ground - minrow1) / float(scale))

def deliver_set(seq_root, out_dir, tag_fps=None):
    os.makedirs(out_dir, exist_ok=True)
    sheets = {}; cells1 = {}; cells2 = {}
    for d in sorted(glob.glob(seq_root + '/*')):
        tag = os.path.basename(d)
        if tag.startswith('setup'):
            continue
        anim, skin = tag.rsplit('-', 1)
        name = SHEET_NAME.get((anim, skin), tag)
        files = sorted(glob.glob(d + '/*.png'))
        small = []; big = []
        for f in files:
            a, b = cell_from(f); small.append(a); big.append(b)
        sheet = Image.new('RGBA', (CELL_PX[0] * len(big), CELL_PX[1]), (0, 0, 0, 0))
        for i, im in enumerate(big):
            sheet.paste(im, (i * CELL_PX[0], 0))
        sheet.save('%s/%s.png' % (out_dir, name))
        cells1[name] = small; cells2[name] = big
        fps = tag_fps or fps_of(anim)
        m2 = measure_cells(big, SCALE)
        m1 = measure_cells(small, 1)
        sheets[name] = {
            'anim': anim, 'skin': skin, 'cells': len(big), 'sheet_fps': fps,
            'loop': loop_of(anim), 'loop_seconds': round(len(big) / float(fps), 6),
            'scale': SCALE,
            'cell_px': list(CELL_PX), 'root_in_cell_px': list(ROOT_PX), 'ground_row_px': GROUND_PX,
            'cell': [CELL_W, CELL_H], 'root_in_cell': list(ROOT_IN_CELL), 'ground_line_row': ROOT_IN_CELL[1],
            'max_width_px': m2['max_width_px'],
            'max_width_board_px': round(m2['max_width_px'] / float(SCALE), 2),
            'max_width_tiles': round(m2['max_width_px'] / float(SCALE) / TILE, 3),
            'top_row_px': m2['top_row_px'],
            'height_board_px': round((m2['lowest_row_alpha32_px'] + 1 - m2['top_row_px']) / float(SCALE), 2),
            'lowest_row_alpha32_px': m2['lowest_row_alpha32_px'], 'lowest_row_alpha1_px': m2['lowest_row_alpha1_px'],
            'rows_below_ground_alpha32': m2['rows_below_ground_alpha32'],
            'rows_below_ground_alpha1': m2['rows_below_ground_alpha1'],
            'ground_row_empty_alpha1': m2['ground_row_empty_alpha1'],
            'clearance_board_px_alpha32': m2['clearance_board_px_alpha32'],
            'clearance_board_px_alpha1': m2['clearance_board_px_alpha1'],
            'nothing_below_ground': m2['rows_below_ground_alpha1'] == 0,
            'at_1x': {'rows_below_ground_alpha1': m1['rows_below_ground_alpha1'],
                      'ground_row_empty_alpha1': m1['ground_row_empty_alpha1'],
                      'clearance_board_px_alpha1': m1['clearance_board_px_alpha1'],
                      'max_width_board_px': m1['max_width_px']},
        }
    return sheets, cells1, cells2

sheets, cells1, cells2 = deliver_set(ROOT + '/_seq', ROOT + '/sheets')
MANIFEST = {'figure': FIGURE, 'board_px': F['board_px'], 'rig_px': F['rig_px'],
            'tile_board_px': TILE,
            'scale': SCALE,
            'cell_px': list(CELL_PX), 'root_in_cell_px': list(ROOT_PX),
            'cell': [CELL_W, CELL_H], 'root_in_cell': list(ROOT_IN_CELL),
            'hover_mean_board_px': F['hover_mean_rig_px'] / 2.0,
            'hover_bone_setup_y_rig_px': F['hover_mean_rig_px'],
            'bob_amplitude_rig_px': F['bob_amp_rig_px'],
            'bob_amplitude_board_px': F['bob_amp_rig_px'] / 2.0,
            'wave_amplitude_rig_px': F['wave_amp_rig_px'],
            'curves': {k: v for k, v in F['curves'].items() if not k.startswith('_')},
            'note': ('S44 bake: sheets are %dx board px (1 sheet px = 1 rig px), fps per sheet is the TRUE rate. '
                     '`cell_px`/`root_in_cell_px` are the sheet pixels; `cell`/`root_in_cell` the board-px equivalents '
                     '(divide by `scale`). The root row is the lane ground line; the hover is the MEAN (t=0 is the mean '
                     'pose), the bob swings +-%.1f board px about it. Hard rule: nothing below the ground line - '
                     'rows_below_ground_alpha1 is 0 and ground_row_empty_alpha1 is true on every sheet.'
                     % (SCALE, F['bob_amp_rig_px'] / 2.0)),
            'sheets': sheets}
json.dump(MANIFEST, open(ROOT + '/sheets/sheets.json', 'w'), indent=1)

print('%-16s %5s %4s %7s %7s %8s %8s %6s' % ('sheet', 'cells', 'fps', 'w(brd)', 'tiles', 'clr_a32', 'clr_a1', 'gnd0'))
for k, v in sorted(sheets.items()):
    print('%-16s %5d %4d %7.1f %7.3f %8.2f %8.2f %6s  %s' % (k, v['cells'], v['sheet_fps'],
          v['max_width_board_px'], v['max_width_tiles'],
          v['clearance_board_px_alpha32'], v['clearance_board_px_alpha1'],
          'yes' if v['ground_row_empty_alpha1'] else 'NO',
          'OK' if v['nothing_below_ground'] else 'BELOW GROUND'))

# ---------- the 50 fps / 40-cell move variant, if rendered -----------------
M50 = SH.get('move50_variant')
if M50 and glob.glob(ROOT + '/_seq50/*'):
    s50, _, _ = deliver_set(ROOT + '/_seq50', ROOT + '/' + M50['folder'], tag_fps=M50['fps'])
    json.dump(dict(MANIFEST, sheets=s50, note='the 50 fps / 40-cell bake of the three move clips (Tim: "move 40 cellen"); '
              'same cell, same root, same curves; pick one of the two move sets, never mix'),
              open(ROOT + '/' + M50['folder'] + '/sheets.json', 'w'), indent=1)
    for k, v in sorted(s50.items()):
        print('%-16s %5d %4d %7.1f %7.3f %8.2f %8.2f %6s  %s   [%s]' % (k, v['cells'], v['sheet_fps'],
              v['max_width_board_px'], v['max_width_tiles'], v['clearance_board_px_alpha32'],
              v['clearance_board_px_alpha1'], 'yes' if v['ground_row_empty_alpha1'] else 'NO',
              'OK' if v['nothing_below_ground'] else 'BELOW GROUND', M50['folder']))

# ---------- lane crop ------------------------------------------------------
plate = Image.open('characterpacman/board-plate-XL.png').convert('RGB')
lane_src = plate.crop((300, 1010, 300 + 900, 1010 + 340))
k = 27.5 / 36.0
LANE = lane_src.resize((int(900 * k), int(340 * k)), Image.LANCZOS)
LANE.save(ROOT + '/_lane.png')

def gif_durations(fps, n):
    """exact wall time in GIF centiseconds: 30 fps -> 30/30/40 ms (100 ms per 3 cells)."""
    if fps == 30:
        return [(30, 30, 40)[i % 3] for i in range(n)]
    if fps == 50:
        return [20] * n
    return [int(round(1000.0 / fps))] * n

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
    dur = durations if durations else gif_durations(fps, len(frames))
    imgs[0].save(out, save_all=True, append_images=imgs[1:], duration=dur, loop=0, disposal=2)

def small_cells(tag):
    return cells1[tag]
def big_cells(tag):
    return cells2[tag]

on_lane(small_cells('idle-front'), ROOT + '/idle-front-45px.gif', fps_of('idle'))
on_lane(small_cells('idle-side'),  ROOT + '/idle-side-45px.gif', fps_of('idle'))
on_lane(big_cells('idle-front'),   ROOT + '/idle-front-90px.gif', fps_of('idle'))
on_lane(small_cells('power-front'), ROOT + '/power-45px.gif', fps_of('power'))
# blink IN CONTEXT: the back half of the idle, the three blink cells, the front half
_idle = small_cells('idle-front'); _blink = small_cells('blink-front')
_h = len(_idle) // 2
_seqf = _idle[_h:] + _blink + _idle[:_h]
_di = gif_durations(fps_of('idle'), len(_idle)); _db = gif_durations(fps_of('blink'), len(_blink))
_seqd = _di[_h:] + _db + _di[:_h]
on_lane(_seqf, ROOT + '/blink-45px.gif', fps_of('idle'), durations=_seqd)

# ---- move ruler: two tiles wide, the sprite advanced 55 board px per loop ----
def ruler_gif(mv, out, fps, cells_per_loop, intro=None, outro=None):
    RW, RH = int(CELL_W + 2 * TILE) + 40, CELL_H + 30
    frames = []; durs = []
    def frame(fr, dx):
        bg = LANE.resize((max(RW, LANE.width), max(RH, LANE.height)), Image.LANCZOS).crop((0, 0, RW, RH)).convert('RGBA')
        d = ImageDraw.Draw(bg)
        base = 20 + ROOT_IN_CELL[0]
        gy = 8 + ROOT_IN_CELL[1]          # the ruler sits ON the ground line
        for t in range(3):
            x = base + t * TILE
            d.line([(x, gy - 6), (x, gy + 6)], fill=(0, 255, 255, 255), width=1)
        d.line([(base, gy), (base + 2 * TILE, gy)], fill=(0, 255, 255, 255), width=1)
        bg.alpha_composite(fr, (20 + dx, 8))
        return bg.convert('P', palette=Image.ADAPTIVE, colors=255)
    if intro:
        for fr, fps_i in intro:
            frames.append(frame(fr, 0)); durs.append(gif_durations(fps_i, 1)[0])
    for rep in range(2 if not intro else 1):
        dd = gif_durations(fps, len(mv))
        for i, fr in enumerate(mv):
            frames.append(frame(fr, int(round(2 * TILE * i / cells_per_loop)))); durs.append(dd[i])
    if outro:
        for fr, fps_o in outro:
            frames.append(frame(fr, int(round(2 * TILE)))); durs.append(gif_durations(fps_o, 1)[0])
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=durs, loop=0, disposal=2)

ruler_gif(small_cells('move-side'), ROOT + '/move-ruler-2tiles.gif', fps_of('move'), len(small_cells('move-side')))
# departure and arrival: idle -> move_in -> one move loop across the ruler -> move_out -> idle
_fi, _fio = fps_of('idle'), fps_of('move_in')
intro = [(c, _fi) for c in small_cells('idle-side')[:6]] + [(c, _fio) for c in small_cells('move_in-side')]
outro = [(c, _fio) for c in small_cells('move_out-side')] + [(c, _fi) for c in small_cells('idle-side')[:6]]
ruler_gif(small_cells('move-side'), ROOT + '/move-inout-ruler.gif', fps_of('move'), len(small_cells('move-side')),
          intro=intro, outro=outro)
# the same at 2x for the eye
intro2 = [(c, _fi) for c in big_cells('idle-side')[:6]] + [(c, _fio) for c in big_cells('move_in-side')]
outro2 = [(c, _fio) for c in big_cells('move_out-side')] + [(c, _fi) for c in big_cells('idle-side')[:6]]
_mv2 = big_cells('move-side')
_fr2 = [c for c, _ in intro2] + _mv2 + [c for c, _ in outro2]
_du2 = [gif_durations(f, 1)[0] for _, f in intro2] + gif_durations(fps_of('move'), len(_mv2)) + [gif_durations(f, 1)[0] for _, f in outro2]
on_lane(_fr2, ROOT + '/move-inout-90px.gif', fps_of('move'), durations=_du2)

# ---------- silhouettes at 32 px (1x cells) --------------------------------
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
FIGW = P['tile'][0] * S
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
canvas = Image.new('L', tile.size, 0)
canvas.paste(ra.crop(rb), (tb[0], tb[1]))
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

# ---------- figures with darts/jerk: the idle at 2x, slowed ----------------
if F.get('dart'):
    _dj = big_cells('idle-front')
    on_lane(_dj, ROOT + '/dart-jerk-90px.gif', 8, durations=[125] * len(_dj))
    print('dart-jerk-90px.gif  %d cells @ 8 fps (idle at 2x, slowed 3.75x)' % len(_dj))
print('done')

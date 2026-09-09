import json, math, glob, os
from PIL import Image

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
S = json.load(open(ROOT + '/parts.json'))['scale_tile_to_rig']
SS = float(F['sheet']['render_scale'])   # supersample render scale (rig px -> device px)
CANVW, CANVH = F['sheet']['canvas']
TILE_BOARD = F['tile_board_px']
GROUND = 0.0        # rig px: the lane.  Hard rule -- nothing may draw below it.

# ---- world bone positions (setup) -----------------------------------------
W = {}
for b in doc['bones']:
    p = b.get('parent')
    px, py = W[p] if p else (0.0, 0.0)
    W[b['name']] = (px + b.get('x', 0.0), py + b.get('y', 0.0))
SLOTB = {s['name']: s['bone'] for s in doc['slots']}
SKIN = {s['name']: s['attachments'] for s in doc['skins']}

def att_points(skin, slot, att):
    a = SKIN[skin][slot][att]
    bx, by = W[SLOTB[slot]]
    if a.get('type') == 'mesh':
        v = a['vertices']; pts = []
        i = 0
        while i < len(v):
            n = int(v[i]); i += 1
            x = y = 0.0
            for _ in range(n):
                bi = int(v[i]); lx, ly, wt = v[i+1], v[i+2], v[i+3]; i += 4
                bw = W[doc['bones'][bi]['name']]
                x += (bw[0] + lx) * wt; y += (bw[1] + ly) * wt
            pts.append((x, y))
        return pts
    sx = a.get('scaleX', 1.0); sy = a.get('scaleY', 1.0)
    cx = bx + a.get('x', 0.0); cy = by + a.get('y', 0.0)
    hw = a['width'] * sx / 2.0; hh = a['height'] * sy / 2.0
    return [(cx-hw, cy-hh), (cx+hw, cy-hh), (cx-hw, cy+hh), (cx+hw, cy+hh)]

def setup_bounds(skin):
    pts = []
    for slot in doc['slots']:
        n = slot['name']
        if 'attachment' not in slot:      # eyelids are hidden in setup
            continue
        if n not in SKIN[skin]:
            continue
        pts += att_points(skin, n, slot['attachment'])
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)

x0, y0, x1, y1 = setup_bounds('front')
CX, CY = (x0 + x1) / 2.0, (y0 + y1) / 2.0
ROOTPX = (CANVW / 2.0 - CX * SS, CANVH / 2.0 + CY * SS)
print('setup bounds front rig  x %.3f..%.3f  y %.3f..%.3f' % (x0, x1, y0, y1))
print('camera centre rig (%.4f, %.4f)   root pixel in %dx%d frame = (%.2f, %.2f)' % (CX, CY, CANVW, CANVH, *ROOTPX))
for sk in ('side', 'back'):
    print('  bounds %-5s' % sk, tuple(round(v, 3) for v in setup_bounds(sk)))

# verify against the rendered setup frame
im = Image.open(ROOT + '/_seq/setup-front/setup_0000.png')
bb = im.split()[3].point(lambda a: 255 if a >= 8 else 0).getbbox()
pred = (ROOTPX[0] + x0 * SS, ROOTPX[1] - y1 * SS, ROOTPX[0] + x1 * SS, ROOTPX[1] - y0 * SS)
print('measured alpha bbox', bb)
print('predicted     bbox', tuple(round(v, 1) for v in pred))
print('max |delta| px (device, 8x) = %.1f' % max(abs(a - b) for a, b in zip(bb, pred)))

def px_to_rig(px, py):
    return ((px - ROOTPX[0]) / SS, (ROOTPX[1] - py) / SS)

# ---- per-sequence measurement ---------------------------------------------
rows = []
for d in sorted(glob.glob(ROOT + '/_seq/*')):
    name = os.path.basename(d)
    if name.startswith('setup'):
        continue
    files = sorted(glob.glob(d + '/*.png'))
    miny_hard = 1e9; miny_soft = 1e9; maxw = 0.0; maxtop = -1e9
    for f in files:
        a = Image.open(f).split()[3]
        for thr, tag in ((32, 'hard'), (1, 'soft')):
            bb = a.point(lambda v, t=thr: 255 if v >= t else 0).getbbox()
            if bb is None:
                continue
            lo = px_to_rig(0, bb[3] - 1)[1]
            if tag == 'hard':
                miny_hard = min(miny_hard, lo)
                maxw = max(maxw, (bb[2] - bb[0]) / SS)
                maxtop = max(maxtop, px_to_rig(0, bb[1])[1])
            else:
                miny_soft = min(miny_soft, lo)
    rows.append((name, len(files), round(miny_hard, 3), round(miny_soft, 3),
                 round(maxw, 2), round(maxw / 2 / TILE_BOARD, 3), round(maxtop, 2),
                 round(miny_soft / 2.0, 3), 'OK' if miny_soft >= GROUND else 'BELOW'))
print('\n%-18s %5s %9s %9s %9s %7s %8s %10s %6s' % ('seq', 'cells', 'minY_a32',
      'minY_a1', 'width_rig', 'tiles', 'topY', 'clear_brd', 'ground'))
bad = 0
for r in rows:
    print('%-18s %5d %9.3f %9.3f %9.2f %7.3f %8.2f %10.3f %6s' % r)
    bad += (r[8] != 'OK')
print('nothing below the ground line: %d of %d sequences BELOW' % (bad, len(rows)))
json.dump({'root_px_960': ROOTPX, 'cam_rig': [CX, CY], 'rows': rows},
          open(ROOT + '/_measure.json', 'w'), indent=1)

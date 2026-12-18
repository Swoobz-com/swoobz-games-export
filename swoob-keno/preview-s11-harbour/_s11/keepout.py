"""S11 harbour · A2 keep-out overlays + summary from layout/<name>.json and the pose masks in ARCHIVE.
Usage (from preview-s11-harbour/):  python _s11/keepout.py [plate.png] [mask.png] [tag]
  plate = the backdrop the measured build shows (default art/r3/backdrop/desktop-d14.png)
  mask  = the water mask the build uses (default: decoded from js/s8-art-data.js)
Writes layout/<name>-keepout<tag>.png (drawn on the running game's own idle screenshot), layout/backdrop-keepout<tag>.png
(every layout mapped into backdrop px on the plate) and layout/SUMMARY<tag>.json."""
import json, sys, re, base64, io, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCH = 'C:/Users/Erstr/swoobz-archive/keno-s11-art/measure'
PLATE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'art/r3/backdrop/desktop-d14.png')
TAG = sys.argv[3] if len(sys.argv) > 3 else ''
if len(sys.argv) > 2 and sys.argv[2] != '-':
    MASK = Image.open(sys.argv[2])
else:
    s = open(os.path.join(HERE, 'js/s8-art-data.js'), encoding='utf8').read()
    MASK = Image.open(io.BytesIO(base64.b64decode(re.search(r'WATER_MASK = "data:image/png;base64,([^"]+)"', s).group(1))))
WM = np.array(MASK.getchannel('A') if 'A' in MASK.getbands() else MASK.convert('L')) >= 128   # True = water (board-fx shoreY: alpha < 128 = land)
MK = WM.shape[1] / 2752.0

# current-plate features (backdrop px, read off desktop-d14.png on a 100 px grid, _s11 notes); rig boxes = art/r3/gun-d14/MANIFEST.md offsets
FEATURES = {
    'ship_L': (745, 60, 1160, 522), 'ship_R': (1600, 95, 1968, 520), 'beach': (1030, 195, 1745, 418),
    'hero(board-fx HERO)': (1200, 190, 1510, 355), 'rig_bl(basepatch..occluder)': (120, 1100, 410, 1380), 'rig_br': (2372, 1100, 2675, 1380),
    'phone_bastion_sprite(bl)': (0, 1030, 540, 1536),
}
LAYOUTS = ['d1920', 'd1440', 'pixel7', 'iphone14pro']
SUF = os.environ.get('KENO_S11_TAG', '')   # '-s11' = read layout/<name>-s11.json + ARCHIVE/<name>-s11 (the new-plate re-measure)
if os.environ.get('KENO_S11_SHIPS') == 's11':   # the S11 plate: ships moved -72/±28 px; hull + foam bottom read off desktop-s11.png at 450 (LOOKED, hull_zoom)
    FEATURES['ship_L'] = (714, 0, 1140, 450); FEATURES['ship_R'] = (1616, 16, 2008, 450)

def load_mask(name, kind, W, H):
    p = os.path.join(ARCH, name + SUF, f'mask_{kind}.txt')
    if not os.path.exists(p): return None
    s = open(p).read()
    return (np.frombuffer(s.encode(), dtype=np.uint8) == ord('1')).reshape(H, W)

def top_in(m, x0, x1):
    ys = np.where(m[:, max(0, int(x0)):int(np.ceil(x1))].any(axis=1))[0]
    return int(ys[0]) if len(ys) else None

def water_frac(xf, r):
    """share of water-mask px under a screen rect (backdrop px through xf)"""
    s, ox, oy = xf['s'], xf['ox'], xf['oy']
    bx0, by0, bx1, by1 = [(r[0] - ox) / s, (r[1] - oy) / s, (r[2] - ox) / s, (r[3] - oy) / s]
    x0, x1 = int(max(0, bx0 * MK)), int(min(WM.shape[1], np.ceil(bx1 * MK)))
    y0, y1 = int(max(0, by0 * MK)), int(min(WM.shape[0], np.ceil(by1 * MK)))
    sub = WM[y0:y1, x0:x1]
    return float(sub.mean()) if sub.size else None

try: FONT = ImageFont.truetype('arial.ttf', 13)
except Exception: FONT = ImageFont.load_default()

summary = {}
bd = Image.open(PLATE).convert('RGB'); bdov = Image.new('RGBA', bd.size, (0, 0, 0, 0)); bdd = ImageDraw.Draw(bdov)
LCOL = {'d1920': (0, 255, 255), 'd1440': (80, 160, 255), 'pixel7': (255, 120, 255), 'iphone14pro': (255, 255, 90)}
for name in LAYOUTS:
    jp = os.path.join(HERE, 'layout', name + SUF + '.json')
    if not os.path.exists(jp): continue
    J = json.load(open(jp)); W, H = J['viewport']['width'], J['viewport']['height']; xf = J['backdropXf']; S = J['layout']['S']
    cols = 5 if J['phone'] else 8
    M = {k: load_mask(name, k, W, H) for k in ['union', 'rafts', 'pick', 'boats', 'chests', 'ceremony']}
    top = [c for c in J['cells'] if c['i'] < cols]; cellTop = min(c['rect'][1] for c in top)
    board = J['ui']['board']['rect']
    # coin spray: the largest measured rise above a hit cell's top, in S (one live ceremony per layout; see JSON method)
    rises = [v['topAboveCellTopPx'] for v in (J.get('liveCeremony', {}).get('perHitCell') or {}).values() if v.get('topAboveCellTopPx') is not None]
    coinRiseS = max(rises) / S if rises else None
    pickTops = [t for t in J['pickBeatTopByTau'] if t[1] is not None]
    pickFull = min(t[1] for t in pickTops if t[0] >= 45)                     # .bB fades in over 40 ms: from 45 ms fully opaque
    to_scr = lambda b: (xf['ox'] + b[0] * xf['s'], xf['oy'] + b[1] * xf['s'], xf['ox'] + b[2] * xf['s'], xf['oy'] + b[3] * xf['s'])
    ships = {k: to_scr(FEATURES[k]) for k in ['ship_L', 'ship_R']}
    ship_clear = {}
    for k, r in ships.items():
        ov = [c for c in top if c['rect'][2] > r[0] and c['rect'][0] < r[2]]
        if not ov: ship_clear[k] = {'overlapsTopRowColumns': [], 'note': 'no top-row column under this ship'}; continue
        x0, x1 = max(r[0], min(c['rect'][0] for c in ov)), min(r[2], max(c['rect'][2] for c in ov))
        tops = {kind: top_in(M[kind], x0, x1) for kind in ['boats', 'pick', 'chests'] if M[kind] is not None}
        hull = r[3]
        ship_clear[k] = {'overlapsTopRowColumns': [c['n'] for c in ov], 'hullBottomScreenY': round(hull, 1),
                         'clearance_px': {'idleMasts': round(tops['boats'] - hull, 1), 'pickBeatTallest': round(tops['pick'] - hull, 1), 'chestOpenLid': round(tops['chests'] - hull, 1),
                                          'coinSprayApex(derived)': round(cellTop - coinRiseS * S - hull, 1) if coinRiseS else None}}
    cells_water = [{'n': c['n'], 'footprintWaterShare': round(water_frac(xf, [c['rect'][0], c['rect'][1] + 0.45 * (c['rect'][3] - c['rect'][1]), c['rect'][2], c['rect'][3]]), 3)} for c in J['cells']]
    ui = {k: v['rect'] for k, v in J['ui'].items() if isinstance(v, dict) and v.get('visible')}
    summary[name] = {
        'viewport': J['viewport'], 'S': round(S, 3), 'tileW': round(J['layout']['tileW'], 3), 'pref': round(J['layout']['pref'], 3), 'shoreScreenY': round(J['layout']['shore'], 2), 'layoutNote': J['layout']['note'],
        'backdropXf': {k: xf[k] for k in ['s', 'ox', 'oy']}, 'boardRect': board, 'topRowCellTop': cellTop, 'bottomRowCellBottom': max(c['rect'][3] for c in J['cells']),
        'tallest': {'raftsIdle': top_in(M['rafts'], 0, W), 'boatsIdle(40 boats, 20 poses)': top_in(M['boats'], 0, W), 'pickBeat(any opacity)': min(t[1] for t in pickTops),
                    'pickBeat(fully opaque, t>=45ms)': pickFull, 'chestOpenAtRest(40 chests)': top_in(M['chests'], 0, W),
                    'coinSpray(derived: cellTop - rise)': round(cellTop - coinRiseS * S, 1) if coinRiseS else None},
        'riseAboveCellTop_S': {'idleMasts': round((cellTop - top_in(M['boats'], 0, W)) / S, 3), 'pickBeat': round((cellTop - min(t[1] for t in pickTops)) / S, 3),
                               'chestLid': round((cellTop - top_in(M['chests'], 0, W)) / S, 3), 'coinSpray': round(coinRiseS, 3) if coinRiseS else None},
        'objectEnvelopeUnion': J['objectEnvelope']['union'], 'ui': ui, 'drawerOpen': J.get('drawerOpenState'), 'canvases': J['canvases'], 'rig': J['rig'],
        'shipsOnScreen(this plate)': {k: [round(v, 1) for v in r] for k, r in ships.items()}, 'shipClearance(this plate)': ship_clear,
        'cellsNotFullyOnWater': [c for c in cells_water if c['footprintWaterShare'] is not None and c['footprintWaterShare'] < 0.999],
        'visibleBackdropRect': [round(-xf['ox'] / xf['s'], 1), round(-xf['oy'] / xf['s'], 1), round((W - xf['ox']) / xf['s'], 1), round((H - xf['oy']) / xf['s'], 1)],
    }
    # ---- screen overlay on the game's own idle shot ----
    shot = Image.open(os.path.join(ARCH, name + SUF, 'idle.png')).convert('RGB'); k = shot.size[0] / W
    ov = Image.new('RGBA', shot.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    sc = lambda r: [r[0] * k, r[1] * k, r[2] * k, r[3] * k]
    def fill_mask(m, col):
        if m is None: return
        a = Image.fromarray((m * col[3]).astype(np.uint8)).resize(shot.size, Image.NEAREST)
        ov.paste(Image.new('RGBA', shot.size, col[:3] + (255,)), (0, 0), a)
    fill_mask(M['ceremony'], (255, 40, 40, 110)); fill_mask(M['pick'], (255, 150, 0, 110)); fill_mask(M['boats'], (255, 230, 0, 90)); fill_mask(M['chests'], (255, 230, 0, 90)); fill_mask(M['rafts'], (255, 255, 120, 70))
    for c in J['cells']: d.rectangle(sc(c['rect']), outline=(0, 255, 255, 200), width=max(1, int(k)))
    d.rectangle(sc(board), outline=(0, 255, 255, 255), width=max(2, int(2 * k)))
    for kk, r in ui.items():
        if kk in ('board', 'stageWrap'): continue
        d.rectangle(sc(r), outline=(255, 0, 255, 230), width=max(1, int(k)))
    for kk, r in ships.items(): d.rectangle(sc(r), outline=(255, 60, 60, 255), width=max(2, int(2 * k))); d.text((r[0] * k + 4, r[1] * k + 4), kk, fill=(255, 80, 80, 255), font=FONT)
    for kk in ['beach', 'rig_bl(basepatch..occluder)', 'rig_br']:
        r = to_scr(FEATURES[kk]); d.rectangle(sc(r), outline=(255, 140, 0, 255), width=max(2, int(2 * k))); d.text((r[0] * k + 4, r[3] * k - 16 * k), kk, fill=(255, 160, 40, 255), font=FONT)
    # the shoreline the layout reads (mask boundary), on screen
    edge = np.zeros_like(WM); edge[1:, :] |= WM[1:, :] != WM[:-1, :]; edge[:, 1:] |= WM[:, 1:] != WM[:, :-1]
    ys, xs = np.where(edge)
    for y, x in zip(ys[::2], xs[::2]):
        sx, sy = (xf['ox'] + x / MK * xf['s']) * k, (xf['oy'] + y / MK * xf['s']) * k
        if 0 <= sx < shot.size[0] and 0 <= sy < shot.size[1]: d.point((sx, sy), fill=(0, 255, 120, 255))
    # ship-free margin: above the top row, the tallest pose (pick beat) + coin spray; a big ship's hull must stay above this line in the top-row columns
    yline = (cellTop - (coinRiseS or 0) * S) if coinRiseS else pickFull
    d.line([board[0] * k, yline * k, board[2] * k, yline * k], fill=(255, 0, 0, 255), width=max(2, int(2 * k)))
    d.text((board[0] * k, yline * k - 16 * k), f'ship-free line y={yline:.0f} (coin spray apex); pick-beat top {pickFull}', fill=(255, 60, 60, 255), font=FONT)
    out = Image.alpha_composite(shot.convert('RGBA'), ov).convert('RGB')
    out.save(os.path.join(HERE, 'layout', f'{name}-keepout{TAG}.png'))
    # ---- into backdrop px ----
    inv = lambda r: ((r[0] - xf['ox']) / xf['s'], (r[1] - xf['oy']) / xf['s'], (r[2] - xf['ox']) / xf['s'], (r[3] - xf['oy']) / xf['s'])
    col = LCOL[name]
    bdd.rectangle(inv(summary[name]['visibleBackdropRect'] and [0, 0, W, H]), outline=col + (255,), width=4)
    bdd.rectangle(inv(board), outline=col + (255,), width=3)
    u = J['objectEnvelope']['union']; bdd.rectangle(inv([u[0], min(u[1], yline), u[2], u[3]]), fill=col + (40,), outline=col + (255,), width=2)
    for kk, r in ui.items():
        if kk in ('board', 'stageWrap', 'drawerBody', 'drawerUtilities'): continue
        bdd.rectangle(inv(r), outline=col + (160,), width=2)
    bdd.text(inv(board)[:2], name, fill=col + (255,), font=FONT)
for kk, r in FEATURES.items(): bdd.rectangle(r, outline=(255, 60, 60, 255), width=3); bdd.text((r[0] + 6, r[1] + 6), kk, fill=(255, 80, 80, 255), font=FONT)
Image.alpha_composite(bd.convert('RGBA'), bdov).convert('RGB').save(os.path.join(HERE, 'layout', f'backdrop-keepout{TAG}.png'))
json.dump(summary, open(os.path.join(HERE, 'layout', f'SUMMARY{TAG}.json'), 'w'), indent=1)
for n, s in summary.items():
    print(n, 'S', s['S'], 'board', s['boardRect'], 'tallest', s['tallest'], 'rise_S', s['riseAboveCellTop_S'])
    print('   ships', json.dumps(s['shipClearance(this plate)']))
    print('   off-water cells', s['cellsNotFullyOnWater'][:6], 'visible', s['visibleBackdropRect'])

"""inventory.py -- art inventory geometry for Swoobah Man (game-art-director, 2026-10-01).
Read-only on the game. Writes ONLY into output/env-world-20261001/art/: the annotated map PNG,
inventory.json and a markdown table (pasted into ART-INVENTORY.md).

Coordinates: PLATE px = characterpacman/board-plate-XL.png (2752x1536).
Desktop px (1568x846 canvas, contain-fit): d = p * 0.55078 + (26, 0).
Cells: lava grid 40x22 and movement grid 57x29 through the board homography of js/boardxl.js
(corners tl 577,164 / tr 2225,192 / br 2612,1431 / bl 149,1419).
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
PLATE = os.path.join(GAME, 'characterpacman', 'board-plate-XL.png')
PW, PH = 2752, 1536
CW, CH = 1568, 846
S = min(CW / PW, CH / PH)            # 0.55078
OX = (CW - PW * S) / 2               # 26.0
CORNERS = [(577, 164), (2225, 192), (2612, 1431), (149, 1419)]
MOVE = (57, 29); LAVA = (40, 22)


def solveH(dst):
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = dst
    dx1, dx2, dx3 = x1 - x2, x3 - x2, x0 - x1 + x2 - x3
    dy1, dy2, dy3 = y1 - y2, y3 - y2, y0 - y1 + y2 - y3
    den = dx1 * dy2 - dx2 * dy1
    g = (dx3 * dy2 - dx2 * dy3) / den
    h = (dx1 * dy3 - dx3 * dy1) / den
    a = x1 - x0 + g * x1; b = x3 - x0 + h * x3; c = x0
    d = y1 - y0 + g * y1; e = y3 - y0 + h * y3; f = y0
    return np.array([[a, b, c], [d, e, f], [g, h, 1.0]])


H = solveH(CORNERS)
HI = np.linalg.inv(H)


def uv_to_plate(u, v):
    p = H @ np.array([u, v, 1.0]); return float(p[0] / p[2]), float(p[1] / p[2])


def plate_to_uv(x, y):
    p = HI @ np.array([x, y, 1.0]); return float(p[0] / p[2]), float(p[1] / p[2])


def cell_to_plate(i, j, grid=MOVE):
    return uv_to_plate((i + 0.5) / grid[0], (j + 0.5) / grid[1])


def box_cells(box, grid):
    us, vs = [], []
    x0, y0, x1, y1 = box
    for x, y in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
        u, v = plate_to_uv(x, y); us.append(u); vs.append(v)
    i0, i1 = int(np.floor(min(us) * grid[0])), int(np.floor(max(us) * grid[0]))
    j0, j1 = int(np.floor(min(vs) * grid[1])), int(np.floor(max(vs) * grid[1]))
    return (i0, j0, i1, j1)


def desk(box):
    return [round(box[0] * S + OX), round(box[1] * S), round(box[2] * S + OX), round(box[3] * S)]


THIEF_ROUTE = [(42, 6), (47, 6), (47, 9), (49, 9), (49, 14), (55, 14), (55, 1), (42, 1), (42, 6)]
CYAN_ROUTE = [(36, 6), (42, 6), (42, 1), (30, 1), (30, 6), (36, 6)]
THIEF_STAND = (42, 6)      # release at frame 433 (7.2 s), idle + break A until 12 s (env-motion setup.json)

# class codes: REUSE / CUT / REDRAW / 3D / PROC
INV = []
def add(id_, name, box, cls, motion, why, group):
    INV.append(dict(id=id_, name=name, box=[int(v) for v in box], cls=cls, motion=motion, why=why, group=group))

# ---------------- shell: walls, arches, drips
add('W01', 'back wall, striated basalt curtain', [0, 0, 2752, 230], 'REUSE', 'none (static); only the drips W06 glow', 'painted wall reads well at game size; hard to regenerate with the same brush', 'wall')
add('W02', 'left side wall', [0, 0, 430, 1400], 'REUSE', 'none', 'as W01', 'wall')
add('W03', 'right side wall', [2380, 0, 2752, 1400], 'REUSE', 'none', 'as W01', 'wall')
add('W04', 'left tunnel arch (wrap exit)', [55, 440, 280, 715], 'CUT', 'none; must be a separate FRONT layer so the cast disappears INTO it; fill the wall behind', 'cast passes behind the arch stones; today the sprite is drawn over the arch', 'wall')
add('W05', 'right tunnel arch (wrap exit)', [2520, 445, 2752, 705], 'CUT', 'as W04', 'as W04', 'wall')
for n, b in enumerate([[874, 0, 919, 48], [980, 0, 1023, 138], [1655, 0, 1691, 134], [1691, 13, 1726, 127], [2052, 32, 2151, 153]], 1):
    add('W06%s' % 'abcde'[n - 1], 'back-wall lava drip %d' % n, b, 'PROC', 'emissive breathe 0.03-0.06 Hz, own phase; NO blink, +-6 L* max', 'cheap life on the quiet back wall; art stays, only the emissive mask is driven', 'wall')
for n, b in enumerate([[185, 168, 237, 269], [227, 262, 334, 361], [169, 314, 244, 417], [223, 399, 292, 467], [143, 454, 188, 535], [0, 636, 152, 791]], 1):
    add('W07%s' % 'abcdef'[n - 1], 'left-wall lava seam %d' % n, b, 'PROC', 'as W06, slower (0.02-0.04 Hz)', 'as W06', 'wall')
for n, b in enumerate([[2630, 357, 2752, 457], [2574, 360, 2648, 533], [2683, 430, 2743, 511], [2529, 651, 2599, 752], [2630, 606, 2752, 782]], 1):
    add('W08%s' % 'abcde'[n - 1], 'right-wall lava seam %d' % n, b, 'PROC', 'as W07', 'as W06', 'wall')

# ---------------- aprons / floor outside the board
add('A01', 'top apron (cobble floor between board and back wall)', [400, 90, 2400, 225], 'REUSE', 'none; receives warm bounce from P01/P03 (static)', 'cobbles already read as floor', 'apron')
add('A02', 'left apron', [120, 200, 600, 1420], 'REUSE', 'none', 'as A01', 'apron')
add('A03', 'right apron', [2200, 200, 2650, 1430], 'REUSE', 'none', 'as A01', 'apron')
add('A04', 'front apron / foreground rim', [0, 1380, 2752, 1536], 'REUSE', 'none', 'out of play; frames the board', 'apron')
add('A05', 'foreground lava pool (below the board)', [1172, 1443, 1605, 1536], 'PROC', 'slow flow, dimmer than the board pools, 0.04 Hz', 'bottom-of-screen warmth; never competes with play', 'apron')

# ---------------- board floor
add('B01', 'stone lane network (whole walkable floor incl. peninsulas)', [149, 164, 2613, 1432], 'REUSE', 'none ever (lanes/pellets must stay readable)', 'ONE connected component; the clean base plate every cut-out is repaired against', 'floor')
add('B02', 'board corner TL (power pellet)', [560, 150, 650, 235], 'REUSE', 'none', 'corner geometry fixed by CORNERS', 'floor')
add('B03', 'board corner TR (power pellet)', [2160, 170, 2260, 255], 'REUSE', 'none', 'as B02', 'floor')
add('B04', 'board corner BR (power pellet)', [2530, 1350, 2640, 1450], 'REUSE', 'none', 'as B02', 'floor')
add('B05', 'board corner BL (power pellet)', [110, 1340, 230, 1440], 'REUSE', 'none', 'as B02', 'floor')
add('B06', 'central structure (ghost house slab, bronze rails, violet runes)', [1163, 564, 1610, 826], 'REUSE', 'static; allowed: warm bounce on its south bevel from P11 (static), rune glow <= +4 L* breathe 0.05 Hz', 'the one cool-violet accent of the board; must stay the quiet centre', 'floor')
add('B07', 'top gate slab (dark tile inside P02)', [1348, 285, 1431, 345], 'REUSE', 'none', 'crossing tile; part of the lane network', 'floor')
add('B08', 'P01 inner lane (E-shaped peninsula)', [715, 282, 880, 400], 'REUSE', 'none', 'lane; contact shadow receiver for P01 flow', 'floor')
add('B09', 'stone neck / bridge between P06 and P09', [800, 450, 930, 560], 'REUSE', 'none', 'walk stone, fixed', 'floor')
add('X01', 'top-centre crossing (between P04 and P05, above the gate)', [1280, 170, 1510, 250], 'REUSE', 'none', 'busy crossing; keep quiet', 'floor')
add('X02', 'crossing east of the ghost house', [1600, 600, 1760, 700], 'REUSE', 'none', 'as X01', 'floor')
add('X03', 'bottom-centre crossing', [1300, 1300, 1520, 1420], 'REUSE', 'none', 'as X01', 'floor')

# ---------------- lava pools (connected components of the lava stencil inside the board quad, area >= 6000 px)
POOLS = [
    ('P01', [610, 211, 911, 485], 'top-left pool (encloses B08)', '0.05 Hz veins drift W->E, crust plates still, 1 upwelling'),
    ('P02', [1334, 239, 1453, 347], 'top-centre pocket round the gate slab', 'veins only, 0.03 Hz; no bubbles (crossing)'),
    ('P03', [1868, 187, 2204, 422], 'top-right pool (zone 1, north)', '0.06 Hz veins drift N->S, 2 bubbles, crust plates bob 1 px'),
    ('P04', [994, 246, 1280, 358], 'top mid-left pool', '0.04 Hz veins, 1 bubble'),
    ('P05', [1507, 244, 1788, 357], 'top mid-right pool', '0.045 Hz veins, crust drift E->W'),
    ('P06', [907, 402, 1242, 677], 'mid-left pool (west of ghost house)', '0.05 Hz veins S->N towards the house'),
    ('P07', [1316, 407, 1445, 570], 'vertical channel north of the ghost house', 'veins flow DOWN into the house, 0.07 Hz, the fastest'),
    ('P08', [1507, 398, 1902, 695], 'mid-right pool (R-b lives here)', '0.04 Hz, 1 upwelling under R-b'),
    ('P09', [463, 541, 953, 920], 'left big L pool', '0.035 Hz, veins drift S->W, 1 bubble'),
    ('P10', [1896, 546, 2317, 944], 'right big L pool (zone 1, south; E1 + R-a)', '0.05 Hz veins drift toward E1, eruption E1, R-a bobs'),
    ('P11', [876, 643, 1561, 1058], 'central pool south of the ghost house', '0.03 Hz, the calmest; the structure is the quiet centre'),
    ('P12', [1553, 729, 1906, 1069], 'lower centre-right pool', '0.045 Hz, 1 bubble'),
    ('P13', [348, 973, 731, 1294], 'bottom-left pool (R-c lives here)', '0.04 Hz, upwelling under R-c'),
    ('P14', [2025, 1008, 2431, 1300], 'bottom-right pool', '0.055 Hz, veins drift N->S, 2 bubbles'),
    ('P15', [794, 1128, 1465, 1300], 'bottom mid-left pool', '0.03 Hz'),
    ('P16', [1461, 1138, 1941, 1296], 'bottom mid-right pool', '0.04 Hz, 1 upwelling'),
]
for pid, b, nm, mo in POOLS:
    add(pid, nm, b, 'PROC', mo, 'flow = engine-drawn warp of the pool\'s OWN pixels (flow map + crust mask); the painting is kept, never regenerated', 'pool')
for n, b in enumerate([[1751, 649, 1870, 725], [453, 931, 561, 968], [2188, 912, 2307, 965], [683, 972, 753, 1018], [882, 1031, 999, 1065], [2030, 1013, 2122, 1077], [1922, 1117, 2049, 1278]], 1):
    add('V%02d' % n, 'glowing vein patch / crack in the stone %d' % n, b, 'PROC', 'emissive breathe 0.03 Hz, own phase, +-4 L*', 'small life in the stone between pools', 'pool')
add('CR', 'crust pattern (dark plates + bright veins) inside every pool', [463, 187, 2431, 1300], 'PROC', 'crust plates ride the flow 0.3x slower than veins; never rotate more than 2 deg', 'the crust is what sells "flowing", a vein-only warp reads as a shimmer', 'pool')

# ---------------- loose stones in lava (enclosed dark blobs, ring >= 85 % lava)
STONES = [(256, [1738, 252, 1766, 273]), (330, [1626, 259, 1688, 272]), (320, [2031, 259, 2085, 271]), (763, [696, 394, 751, 440]), (217, [1111, 423, 1141, 437]),
          (346, [1021, 472, 1057, 487]), (340, [1758, 529, 1785, 546]), (339, [2059, 636, 2089, 652]), (164, [2090, 640, 2124, 652]), (366, [1933, 645, 1964, 683]),
          (143, [2130, 655, 2153, 680]), (214, [2072, 665, 2091, 703]), (157, [2101, 675, 2141, 685]), (370, [1938, 701, 1969, 720]), (434, [2019, 768, 2049, 795]),
          (141, [1360, 848, 1408, 856]), (1096, [1779, 887, 1833, 925]), (392, [1814, 898, 1844, 925]), (752, [960, 917, 1002, 955]), (146, [1722, 919, 1751, 934]),
          (195, [1596, 922, 1648, 937]), (353, [1310, 956, 1337, 1000]), (253, [1849, 976, 1873, 992]), (473, [2250, 1044, 2279, 1067]), (292, [2345, 1054, 2366, 1096]),
          (421, [1797, 1145, 1886, 1158]), (286, [530, 1171, 552, 1188]), (141, [1682, 1174, 1729, 1181]), (2541, [472, 1191, 554, 1251]), (804, [2138, 1198, 2174, 1236]),
          (440, [1113, 1220, 1142, 1245]), (463, [2312, 1221, 2340, 1244]), (148, [1820, 1225, 1835, 1240]), (205, [539, 1248, 561, 1262]), (159, [1622, 1248, 1646, 1261])]
KNOWN = {(2019, 768, 2049, 795): 'R-a (cut in isolated-r3)', (472, 1191, 554, 1251): 'R-c (cut in isolated-r3)'}
for n, (a, b) in enumerate(STONES, 1):
    w, h = b[2] - b[0], b[3] - b[1]
    thin = h < 16 or w / max(h, 1) > 2.4
    nm = 'crust lip / ledge in lava' if thin else 'loose lava stone (%d px)' % a
    tag = KNOWN.get(tuple(b), '')
    if tag: nm += ' = ' + tag.split(' (')[0]
    if thin:
        add('S%02d' % n, nm, b, 'REUSE', 'none (crust lip, fixed)', 'thin shape, not a body; moving it would tear the crust', 'stone')
    else:
        add('S%02d' % n, nm, b, 'CUT', 'heavy bob 2-4 px @ 0.08-0.15 Hz + tilt <= 6 deg, lag 150-300 ms, own phase; contact ring (dark + glow rim) rides with it', 'free-floating (ring >= 85 % lava); clean-plate fill behind it = lava flow continues under the body', 'stone')
add('S36', 'R-b floating stone (isolated-r3 cut; box from desktop roi 979,275-1025,316)', [1730, 499, 1814, 574], 'CUT', 'as S-loose; already cut and verified', 'exists; reuse the cut', 'stone')

# ---------------- plants / fungi / glowing growth
add('F-A', 'top-left mushroom cluster (fA, 6 stems, isolated-r3 cut)', [679, 61, 813, 163], 'CUT', 'stems bend from fixed roots, caps lag 100-170 ms, amp 2-3 px; cap glow breathe', 'cut exists and reads; keep', 'plant')
add('F-B', 'top-right mushroom group beside P1 steam (fB, 4 stems)', [2288, 142, 2407, 272], 'REDRAW', 'as F-A but EACH cap a rigid piece with its own lag; the tall cap bends from its root', 'only one cap is rigid today (KNOWN-LIMITATIONS); segment the existing cut into stem+cap parts or redraw 4 stems on the STYLE-REFERENCE, do not regenerate the wall', 'plant')
add('F-C', 'left-wall orange blob growth (splat creature)', [305, 360, 415, 455], 'CUT', 'bulbs breathe (scale 1.00-1.04, 0.1 Hz), 2 bulbs out of phase; no stem motion', 'emissive growth; cut so it can sit over the wall with its own glow halo', 'plant')
add('F-D', 'right-wall orange blob growth (big cluster under the arch)', [2530, 754, 2752, 932], 'CUT', 'as F-C, slower', 'as F-C', 'plant')
add('F-E', 'bottom-left blob creature (fE, 14 stems, isolated-r3 cut)', [0, 962, 221, 1220], 'CUT', 'existing livelier motion (keep)', 'cut exists, moves well; do not rebuild', 'plant')
add('F-N1', 'NEW plant group proposal: fungi on the right apron A03 just outside the board edge (edge x~2352 at y 600; lane col 55 spans x~2275-2345 there)', [2370, 560, 2460, 700], 'REDRAW', 'as F-A; caps may lean over the board edge, roots and stems never over the lane', 'zone 1 has no plant near the standing thief except far F-B; an apron group puts bending stems 1 cell from the (55,10..14) lane without touching it', 'plant')

# ---------------- steam sources
add('ST1', 'top-left baked steam plume (painted into the plate)', [890, 40, 1020, 250], 'CUT', 'REMOVE the baked plume (clean-plate the wall) and re-emit PROC steam from a visible vent at (955,235): broad curl + thin top, >= original visible amount', 'painted plume is frozen; a moving plume over a frozen one doubles up', 'steam')
add('ST2', 'top-right baked steam plume P1 (wall plate exists in isolated-r3)', [2288, 36, 2415, 272], 'CUT', 'as ST1; vent at (2330,255) behind F-B; current wisps are the MINIMUM', 'P1-wall-plate.png already fills the wall; the amount regressed once (VALIDATION-OUTCOME) and must not again', 'steam')
add('ST3', 'pale dust smudge ON THE LANE between P03 and P10 (the thief route (47,9)-(49,9)-(49,14) crosses it; box contains route point 2081,494)', [2050, 495, 2170, 645], 'CUT', 'NONE. Paint the smudge OUT to clean lane stone (clone from B01 around it); NO steam, NO vent here: it is walk stone and a plume there would be fog over the lane', 'at 1568 px it is a grey smear next to the warden on the busiest lane of the preview; worst single artifact on the board', 'steam')

# ---------------- eruption points
add('E1', 'eruption point E1 in P10 (validated site, margins in e1-site.json)', [2010, 720, 2070, 775], 'PROC', 'dome 0.7-1 s -> pop -> 3-6 sparks rise/slow/fade 1.5-1.9 s -> warm response on R-a + bank, tau 380 ms; vary count/angles/timing per event', 'exists; only make it non-identical and add the lamp/rock reaction', 'event')
add('E2', 'eruption candidate in P13 near R-c', [600, 1180, 660, 1230], 'PROC', 'as E1, different rhythm; re-run the e1 margin search (walk >= 3, actors >= 6)', 'spreads events to the bottom-left so a phone crop there sees life', 'event')
add('E3', 'eruption candidate in P05 (top mid-right)', [1600, 300, 1650, 340], 'PROC', 'as E2', 'top-centre crop coverage', 'event')
add('E4', 'eruption candidate in P15 (bottom mid-left)', [900, 1200, 950, 1250], 'PROC', 'as E2', 'bottom-centre crop coverage', 'event')

# ---------------- 3D candidates
add('3D1', 'loose stone master (one mesh, 3 variants) rendered to the plate camera', [0, 0, 1, 1], '3D', 'rendered 8-frame bob/tilt turntable at the board angle, matte basalt, warm rim light from below', 'if CUT stones tear at the lava rim, a Blender stone with its own contact ring is cheaper than 30 repairs', 'stone')
add('3D2', 'floating crust plate master', [0, 0, 1, 1], '3D', 'drifting plate with a bevelled dark top and glowing underside', 'same reason; only if the PROC crust warp fails the look', 'pool')

# ---------------- zone 1
ZONE1 = [1790, 56, 2440, 950]
PHONE_CROP = [round((1000 - OX) / S), 0, round((1368 - OX) / S), round(458 / S)]


def main():
    im = Image.open(PLATE).convert('RGB')
    arr = np.asarray(im).astype(np.float32)
    out = {'plate': [PW, PH], 'desktop_scale': S, 'desktop_offset_x': OX, 'zone1_plate': ZONE1, 'phone_crop_plate': PHONE_CROP,
           'thief_route_plate': [[round(v) for v in cell_to_plate(*c)] for c in THIEF_ROUTE],
           'cyan_route_plate': [[round(v) for v in cell_to_plate(*c)] for c in CYAN_ROUTE],
           'thief_stand_plate': [round(v) for v in cell_to_plate(*THIEF_STAND)], 'items': []}
    rows = []
    counts = {}
    for it in INV:
        b = it['box']
        if b[2] - b[0] > 1:
            mc = box_cells(b, MOVE); lc = box_cells(b, LAVA)
            it['move_cells'] = mc; it['lava_cells'] = lc; it['desktop'] = desk(b)
            cells = 'M %d-%d,%d-%d / L %d-%d,%d-%d' % (mc[0], mc[2], mc[1], mc[3], lc[0], lc[2], lc[1], lc[3])
        else:
            cells = '-'
        counts[it['cls']] = counts.get(it['cls'], 0) + 1
        rows.append('| %s | %s | %s | %s | %s | %s | %s |' % (it['id'], it['name'], '%d,%d-%d,%d' % tuple(b) if b[2] - b[0] > 1 else 'n/a (master)', cells, it['cls'], it['motion'], it['why']))
        out['items'].append(it)
    out['counts'] = counts
    # cells sanity for the route
    out['thief_route_cells'] = THIEF_ROUTE; out['cyan_route_cells'] = CYAN_ROUTE
    # zone 1 cells
    out['zone1_move_cells'] = box_cells(ZONE1, MOVE); out['zone1_lava_cells'] = box_cells(ZONE1, LAVA); out['zone1_desktop'] = desk(ZONE1)
    # cell size
    tl = cell_to_plate(0, 0); tr = cell_to_plate(1, 0); bl = cell_to_plate(0, 28); br = cell_to_plate(1, 28)
    out['move_cell_px_plate'] = {'top_w': round(tr[0] - tl[0], 1), 'bottom_w': round(br[0] - bl[0], 1), 'row_h_avg': round((cell_to_plate(28, 28)[1] - cell_to_plate(28, 0)[1]) / 28, 1)}
    # palette samples
    def med(box):
        x0, y0, x1, y1 = box; r = arr[y0:y1, x0:x1].reshape(-1, 3); m = np.median(r, 0); return '#%02x%02x%02x' % tuple(int(v) for v in m)
    out['palette_plate'] = {'lane stone mid (B01 near 1300,1100)': med([1280, 1090, 1330, 1120]), 'stone shadow (P09 south rim 700,930)': med([690, 925, 730, 945]),
                            'lava body (P14 2200,1150)': med([2190, 1140, 2230, 1170]), 'lava vein hot (P10 2150,800)': med([2140, 790, 2170, 810]),
                            'wall mass (W01 1300,80)': med([1280, 60, 1340, 100]), 'wall mass left (W02 100,900)': med([80, 880, 130, 930]),
                            'ghost house slab (B06 1380,700)': med([1360, 680, 1420, 720]), 'mushroom cap (F-A 752,108)': med([745, 102, 760, 115]),
                            'steam (ST2 2350,150)': med([2340, 140, 2360, 165]), 'apron cobble (A01 1500,170)': med([1480, 160, 1520, 185])}
    with open(os.path.join(HERE, 'inventory.json'), 'w', encoding='utf8') as f:
        json.dump(out, f, indent=1)
    with open(os.path.join(HERE, 'inventory-table.md'), 'w', encoding='utf8') as f:
        f.write('| id | element | plate box x0,y0-x1,y1 | cells (M = move 57x29, L = lava 40x22; col range, row range) | class | motion | why |\n|---|---|---|---|---|---|---|\n')
        f.write('\n'.join(rows) + '\n')
    # ------------- annotated PNG
    an = im.copy(); dr = ImageDraw.Draw(an, 'RGBA')
    try:
        font = ImageFont.truetype('arial.ttf', 22); fs = ImageFont.truetype('arial.ttf', 16)
    except Exception:
        font = fs = ImageFont.load_default()
    COL = {'wall': (120, 200, 255), 'apron': (180, 180, 180), 'floor': (255, 255, 255), 'pool': (255, 230, 60), 'stone': (90, 255, 120), 'plant': (255, 120, 255), 'steam': (160, 255, 255), 'event': (255, 60, 60)}
    for it in INV:
        b = it['box']
        if b[2] - b[0] <= 1: continue
        c = COL[it['group']]
        w = 3 if it['group'] in ('pool', 'plant', 'steam', 'event') else 2
        dr.rectangle(b, outline=c + (230,), width=w)
        f_ = fs if it['group'] == 'stone' or it['id'].startswith('V') or it['id'].startswith('W0') else font
        tx, ty = b[0] + 3, b[1] + 2
        if it['group'] == 'stone': ty = b[1] - 18
        tw = dr.textlength(it['id'], font=f_)
        dr.rectangle([tx - 2, ty - 1, tx + tw + 2, ty + (18 if f_ is fs else 24)], fill=(0, 0, 0, 170))
        dr.text((tx, ty), it['id'], fill=c + (255,), font=f_)
    # routes
    tp = out['thief_route_plate']; cp = out['cyan_route_plate']
    dr.line([tuple(p) for p in tp], fill=(255, 140, 0, 255), width=6)
    dr.line([tuple(p) for p in cp], fill=(0, 230, 255, 255), width=5)
    sx, sy = out['thief_stand_plate']; dr.ellipse([sx - 16, sy - 16, sx + 16, sy + 16], outline=(255, 140, 0, 255), width=5)
    dr.text((sx + 20, sy - 30), 'THIEF STANDS (42,6) 7.2-12 s', fill=(255, 200, 120, 255), font=font)
    # phone crop + zone
    dr.rectangle(PHONE_CROP, outline=(255, 255, 255, 200), width=3)
    dr.text((PHONE_CROP[0] + 6, PHONE_CROP[3] - 30), 'phone crop (env-warmth)', fill=(255, 255, 255, 255), font=font)
    dr.rectangle(ZONE1, outline=(255, 0, 255, 255), width=8)
    dr.text((ZONE1[0] + 10, ZONE1[3] - 36), 'ZONE 1', fill=(255, 0, 255, 255), font=font)
    # legend
    y = 1240
    for k, c in COL.items():
        dr.rectangle([20, y, 60, y + 22], fill=c + (255,)); dr.text((70, y), k, fill=(255, 255, 255, 255), font=font); y += 28
    dr.text((20, y + 4), 'orange = thief route, cyan = cyan route; white = phone crop; magenta = zone 1', fill=(255, 255, 255, 255), font=font)
    an.save(os.path.join(HERE, 'MAP-ANNOTATED.png'))
    # zone-1 crop at 2x for the eye
    an.crop(ZONE1).resize(((ZONE1[2] - ZONE1[0]), (ZONE1[3] - ZONE1[1]))).save(os.path.join(HERE, 'ZONE-1-annotated.png'))
    im.crop(ZONE1).save(os.path.join(HERE, 'ZONE-1-plate.png'))
    print(json.dumps({k: v for k, v in out.items() if k != 'items'}, indent=1))


if __name__ == '__main__':
    main()

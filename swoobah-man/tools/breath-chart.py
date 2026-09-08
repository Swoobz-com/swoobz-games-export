"""breath-chart.py -- draw what _qa-breath-phase.mjs measured (S38c item 2).

    node _qa-breath-phase.mjs        # writes output/breath-s38/REPORT.json
    python tools/breath-chart.py     # -> output/breath-s38/breath-curves.png

Six lanes, one per actor, over one 20 s window: the idle-breath curve the LIVE build reported
through __breath(), with a tick on every peak the gate found and a red mark wherever two actors'
peaks land within the tolerance. Nothing here recomputes a sine -- every value is read from the
report, which was read from the running page.

The eight vertical rules are the eight clocks in the "8 clocks over one window" capture; the
numbers under each lane are that actor's own peak times.
"""
import os, json
from PIL import Image, ImageDraw

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(SM, 'output', 'breath-s38')
R = json.load(open(os.path.join(OUT, 'REPORT.json')))

NAMES = R['names']
CURVE = R['curve']
STEP = R['curveStepMs']
W_MS = R['windowMs']
TOL = R['toleranceMs']
PEAKS = R['peaksMs']

PAD_L, PAD_T, PAD_R, PAD_B = 96, 44, 24, 40
LANE_H, LANE_GAP = 74, 12
W = PAD_L + PAD_R + 1400
H = PAD_T + PAD_B + len(NAMES) * (LANE_H + LANE_GAP)
BG, INK, DIM, HOT, OKC = (18, 16, 22), (232, 226, 236), (86, 78, 96), (255, 92, 78), (120, 226, 168)
COL = [(255, 196, 90), (200, 150, 255), (110, 226, 200), (150, 160, 255), (255, 130, 220), (236, 232, 220)]

im = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(im)
plotw = W - PAD_L - PAD_R


def X(ms):
    return PAD_L + plotw * ms / float(W_MS)


d.text((PAD_L, 12), 'IDLE BREATH, ONE %g s WINDOW  ·  worst pair %s at %.1f ms  ·  tolerance %d ms  ·  read from the live build'
       % (W_MS / 1000.0, R['worstPair']['who'], R['worstPair']['ms'], TOL), fill=INK)

# the eight capture clocks
for k in range(8):
    x = X(k * W_MS / 8.0)
    d.line([x, PAD_T - 6, x, H - PAD_B + 6], fill=(44, 40, 52))
    d.text((x + 3, H - PAD_B + 10), '%.1fs' % (k * W_MS / 8000.0), fill=DIM)

# which peaks are too close to some OTHER actor's peak
close = []
for a in range(len(NAMES)):
    s = set()
    for t in PEAKS[a]:
        for b in range(len(NAMES)):
            if b == a:
                continue
            if min(abs(t - u) for u in PEAKS[b]) < TOL:
                s.add(t)
    close.append(s)

for a, name in enumerate(NAMES):
    y0 = PAD_T + a * (LANE_H + LANE_GAP)
    mid = y0 + LANE_H / 2.0
    d.line([PAD_L, mid, W - PAD_R, mid], fill=(38, 34, 44))
    d.text((10, mid - 7), name, fill=COL[a])
    pts = []
    for i, row in enumerate(CURVE):
        pts.append((X(i * STEP), mid - row[a] * (LANE_H / 2.0 - 4)))
    d.line(pts, fill=COL[a], width=2)
    for t in PEAKS[a]:
        x = X(t)
        bad = t in close[a]
        d.line([x, mid - LANE_H / 2.0, x, mid - LANE_H / 2.0 + 12], fill=HOT if bad else OKC, width=2 if bad else 1)
    d.text((W - PAD_R - 120, y0 + 2), '%d peaks' % len(PEAKS[a]), fill=DIM)

p = os.path.join(OUT, 'breath-curves.png')
im.save(p)
print('wrote', p)
print('worst pair %s %.1f ms · thief vs ghosts %.1f ms · warden vs ghosts %.1f ms'
      % (R['worstPair']['who'], R['worstPair']['ms'], R['thiefVsGhosts'], R['wardenVsGhosts']))

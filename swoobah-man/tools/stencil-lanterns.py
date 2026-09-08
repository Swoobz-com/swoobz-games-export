"""stencil-lanterns.py -- WHERE THE LANTERNS ARE (S38c item 1).

    python tools/stencil-lanterns.py            # write characterpacman/lanterns-xl.json + QA overlay
    python tools/stencil-lanterns.py --dry      # print the table, write only the overlay

WHY A STENCIL AND NOT A RUNTIME DETECTOR.
The board is a PAINTED PLATE (characterpacman/board-plate-XL.png, graded in place by
tools/map-grade.py from board-plate-XL-ungraded.png). The "lanterns" -- the emissive
mushroom caps growing out of the cavern wall around the floor -- exist only as pixels in
that painting; the engine has no object for them. So their positions are FROZEN here, into
a data file, and js/boardxl.js only ever reads that file. Nothing is detected at run time:
a run-time detector would make the drawn picture a function of a decode, and the play gate's
13k assertion (fake vs real Buster byte-identical) requires every drawn pixel to be a pure
function of the clock and of constants.

WHAT COUNTS AS A LANTERN (the rule of record, in this order):
  1. EMISSIVE  -- the same material stencil map-grade.py calls LAVA: HSL H<=45, S>=0.45,
                  L>=0.20. Lanterns are made of the same light as the lava; that is the point.
  2. OFF THE FLOOR -- outside the traced board quad (js/boardxl.js CORNERS) dilated 24 px.
                  Every lantern in this painting grows on the cavern rim, never on the
                  playable stone. This is also the SAFETY rule: it is what guarantees a
                  lantern glow can never land inside the play gate's ink regions (the thief,
                  the warden, the rope, the pellets and the appendix square all live inside
                  the quad), so 1a/1b/1c/3b/4a/7a-7c cannot see this layer at all.
  3. FAT       -- a peak of the emissive mask blurred at sigma 6 above 0.42, i.e. a blob with
                  real body. A lava VEIN is thin: it blurs away and never peaks here.
  4. ROUND     -- >= 75 % of an 11 px ring around the peak is emissive. A vein that survived
                  (3) is elongated and fails this; a mushroom cap fills the ring.
  5. NOT A POOL-- the peak is at most 32 px from the edge of its own emissive body (Euclidean
                  distance transform). A cap is small and its centre is close to its rim; the
                  bottom-edge lava band's centre is 40+ px deep. Measured: every cap in this
                  plate reads 0.0 .. 24.1, the two band peaks read 40.0 and 40.6, so the cut
                  at 32 sits in an empty gap, not on top of the data.
  6. SEPARATED -- 22 px minimum spacing, greedy, in a deterministic scan order.

PHASE. Each lantern gets a fixed phase in [0,1) derived from its INDEX by golden-ratio
stepping, frac(i * 0.6180339887). No randomness anywhere: re-running this file on the same
plate reproduces the same JSON byte for byte, and two neighbours never share a phase
(consecutive indices are 0.618 apart, and the sequence has no short period).

OUTPUT characterpacman/lanterns-xl.json
  {plate: [W,H], rule: "...", lanterns: [{x, y, r, g, phase}, ...]}   x,y,r,g in PLATE pixels;
  r is the painted cap, g the drawn glow radius (r*1.9, clamped clear of the floor quad).
"""
import os, sys, json, math, hashlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLATE = os.path.join(SM, 'characterpacman', 'board-plate-XL.png')
OUTJSON = os.path.join(SM, 'characterpacman', 'lanterns-xl.json')
OUTDIR = os.path.join(SM, 'output', 'lanterns-s38')
os.makedirs(OUTDIR, exist_ok=True)

# The traced floor quad, in PLATE px -- must stay in step with js/boardxl.js CORNERS.
CORNERS = [(577, 164), (2225, 192), (2612, 1431), (149, 1419)]
QUAD_DILATE = 24

LAVA_H_MAX, LAVA_S_MIN, LAVA_L_MIN = 45.0, 0.45, 0.20   # == map-grade.py's lava stencil
FAT_SIGMA, FAT_MIN = 6.0, 0.42
PEAK_WIN = 25
RING_R, RING_MIN = 11, 0.75
EDT_MAX = 32          # px from the peak to the edge of its own emissive body
MIN_SEP = 22
R_RINGFILL = 0.50      # the radius is grown while the ring is at least half emissive
R_MAX = 40
# THE GLOW RADIUS, and why it is computed HERE and not in the engine.
# The drawn glow is a disc of radius `g` around the lantern. It must never reach the traced
# floor quad, because everything the play gate counts ink on -- the thief, the warden, the
# rope, the pellets, the appendix square -- stands inside it. So `g` is the cap's radius
# times GLOW_SPREAD, CLAMPED so the disc stops GLOW_CLEAR px short of the quad edge. That
# clamp is a property of the DATA, checkable by _qa-lanterns.mjs L3, not a promise in a
# comment. Only the top-left cluster, which grows right above the board's top edge, is
# actually clamped by it on this plate.
GLOW_SPREAD = 1.9
GLOW_CLEAR = 6.0
PHI = 0.6180339887


def dist_to_quad(px, py, poly):
    best = 1e9
    for i in range(len(poly)):
        a = poly[i - 1]; b = poly[i]
        dx = b[0] - a[0]; dy = b[1] - a[1]
        L2 = dx * dx + dy * dy
        u = 0.0 if L2 == 0 else ((px - a[0]) * dx + (py - a[1]) * dy) / L2
        u = max(0.0, min(1.0, u))
        best = min(best, math.hypot(px - (a[0] + u * dx), py - (a[1] + u * dy)))
    return best


def hsl(im):
    mx = im.max(2); mn = im.min(2); L = (mx + mn) / 2.0
    den = np.where(L < 0.5, mx + mn, 2 - mx - mn) + 1e-9
    S = np.where(mx == mn, 0.0, (mx - mn) / den)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    d = mx - mn + 1e-9
    H = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60.0
    return H, S, L


def main():
    dry = '--dry' in sys.argv
    src = Image.open(PLATE).convert('RGB')
    W, H = src.size
    im = np.asarray(src).astype(np.float32) / 255.0
    Hh, S, L = hsl(im)
    lava = (Hh <= LAVA_H_MAX) & (S >= LAVA_S_MIN) & (L >= LAVA_L_MIN)

    quad = Image.new('L', (W, H), 0)
    ImageDraw.Draw(quad).polygon(CORNERS, fill=255)
    floor = ndimage.binary_dilation(np.asarray(quad) > 0, iterations=QUAD_DILATE)

    em = (lava & ~floor)
    emf = em.astype(np.float32)
    edt = ndimage.distance_transform_edt(em)

    fat = ndimage.gaussian_filter(emf, FAT_SIGMA)
    loc = ndimage.maximum_filter(fat, size=PEAK_WIN)
    pk = (fat >= loc) & (fat > FAT_MIN)
    plab, pn = ndimage.label(pk, structure=np.ones((3, 3)))
    cs = ndimage.center_of_mass(pk, plab, range(1, pn + 1)) if pn else []
    pts = sorted((int(round(c[1])), int(round(c[0]))) for c in cs)   # scan order: x then y

    def ringfill(x, y, R):
        v = 0.0
        for a in range(8):
            th = a * math.pi / 4.0
            xx = int(round(x + R * math.cos(th))); yy = int(round(y + R * math.sin(th)))
            v += emf[yy, xx] if (0 <= yy < H and 0 <= xx < W) else 0.0
        return v / 8.0

    kept, rejected = [], {'ring': 0, 'pool': 0, 'sep': 0}
    for (x, y) in pts:
        if ringfill(x, y, RING_R) < RING_MIN:
            rejected['ring'] += 1; continue
        if edt[y, x] > EDT_MAX:
            rejected['pool'] += 1; continue
        if any((x - k[0]) ** 2 + (y - k[1]) ** 2 <= MIN_SEP ** 2 for k in kept):
            rejected['sep'] += 1; continue
        kept.append((x, y))

    # deterministic index order: top-to-bottom then left-to-right
    kept.sort(key=lambda p: (p[1], p[0]))

    lanterns = []
    for i, (x, y) in enumerate(kept):
        R = RING_R
        while R < R_MAX and ringfill(x, y, R + 2) >= R_RINGFILL:
            R += 2
        gq = dist_to_quad(x, y, CORNERS) - GLOW_CLEAR
        g = max(4.0, min(R * GLOW_SPREAD, gq))
        lanterns.append({'x': int(x), 'y': int(y), 'r': int(R), 'g': int(round(g)),
                         'phase': round((i * PHI) % 1.0, 6)})

    doc = {
        'plate': [W, H],
        'plate_sha1': hashlib.sha1(open(PLATE, 'rb').read()).hexdigest(),
        'source': 'tools/stencil-lanterns.py',
        'rule': ('emissive (map-grade lava stencil) AND outside the traced floor quad dilated %d px '
                 'AND a peak of the sigma-%g blur above %g AND >=%d%% of an %d px ring emissive '
                 'AND at most %d px deep in its own body AND >= %d px from another lantern; '
                 'phase = frac(i*phi)'
                 % (QUAD_DILATE, FAT_SIGMA, FAT_MIN, int(RING_MIN * 100), RING_R, EDT_MAX, MIN_SEP)),
        'count': len(lanterns),
        'lanterns': lanterns,
    }
    print('peaks %d -> lanterns %d  (rejected: ring %d, pool %d, sep %d)'
          % (pn, len(lanterns), rejected['ring'], rejected['pool'], rejected['sep']))
    if lanterns:
        rs = [l['r'] for l in lanterns]
        print('radius min/med/max: %d / %d / %d' % (min(rs), int(np.median(rs)), max(rs)))
        clamped = [l for l in lanterns if l['g'] < int(round(l['r'] * GLOW_SPREAD))]
        print('glow clamped clear of the quad on %d of %d' % (len(clamped), len(lanterns)))
        print('  JS table for js/boardxl.js:')
        for i in range(0, len(lanterns), 3):
            print('    ' + ' '.join('{x:%4d,y:%4d,r:%2d,g:%2d,p:%f},' % (l['x'], l['y'], l['r'], l['g'], l['phase'])
                                    for l in lanterns[i:i + 3]))

    vis = src.copy(); dr = ImageDraw.Draw(vis)
    for i, l in enumerate(lanterns):
        x, y, R = l['x'], l['y'], l['r']
        dr.ellipse([x - R - 4, y - R - 4, x + R + 4, y + R + 4], outline=(0, 255, 255), width=3)
        G = l['g']
        dr.ellipse([x - G, y - G, x + G, y + G], outline=(255, 200, 60), width=1)
        dr.text((x + R + 7, y - 8), str(i), fill=(0, 255, 255))
    dr.line([CORNERS[0], CORNERS[1], CORNERS[2], CORNERS[3], CORNERS[0]], fill=(60, 255, 120), width=3)
    vis.save(os.path.join(OUTDIR, 'stencil-overlay.png'))
    vis.resize((W // 2, H // 2)).save(os.path.join(OUTDIR, 'stencil-overlay-half.png'))
    print('overlay -> output/lanterns-s38/stencil-overlay.png')

    if not dry:
        with open(OUTJSON, 'w', newline='\n') as f:
            json.dump(doc, f, indent=1)
            f.write('\n')
        print('wrote', OUTJSON)


if __name__ == '__main__':
    main()

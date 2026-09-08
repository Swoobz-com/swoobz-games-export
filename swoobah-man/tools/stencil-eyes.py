"""stencil-eyes.py -- WHERE THE GHOSTS' EYES ARE (S38c item 3, the blink).

    python tools/stencil-eyes.py            # write assets/blink-eyes.json + QA overlays
    python tools/stencil-eyes.py --dry      # print the table, write only the overlays

WHY A STENCIL. A blink is a LID drawn over an eye, and the eye is painted into a sprite sheet --
there is no eye object in the engine. So the eye boxes are measured ONCE, here, off the sheets
themselves, and frozen; js/xlplay.js only ever reads the frozen table. Nothing is detected at
run time, because the play gate's 13k assertion needs every drawn pixel to be a pure function
of the clock and of constants.

WHO BLINKS, AND WHO DOES NOT (measured, not assumed -- see the session report):
  GHOSTS   yes. Sclera + pupil, four colours on one shared body, and no gate counts their eye ink.
  WARDEN   NO. He has no eyes -- assets/hunter/walk_D.png frame 0 is a solid red VISOR BAR across
           the hood. A visor does not blink, and closing it would attack play-gate 1c, which is
           the warden's own contrast assertion.
  THIEF    NO, and this one is a real conflict, not an oversight. His "eyes" ARE the cyan
           visor-lenses that camera-gate 1b and 1c count IN EVERY FRAME (1b: 25/25 frames, min
           11 px; 1c: 25/25, min 21 px). A lid removes exactly that ink. The gate samples
           play.clockMs continuously from 1000 ms to 5880 ms, so no interval inside Tim's 3-5 s
           band can place its closed instants outside the sampled window. Blinking him and
           keeping 1b/1c as written cannot both be true; that needs a decision, not a quiet
           weakening of a shipped gate.

WHAT COUNTS AS AN EYE (the rule of record):
  1. On the ghost body: alpha > 0.5 AND (a near-white sclera, HSL L > 0.80 with saturation
     < 0.22, OR a near-black pupil, L < 0.22 with saturation < 0.30). This is the same material
     test tools/art-qc.py uses to measure the sclera fraction.
  2. At least MIN_PX pixels, and its centre in the UPPER 60 px of the 128 box. Rule 2's second
     half is what drops the false hit the profile facings produce: L and R each show ONE eye,
     and the second-largest bright component is the ground-contact highlight low on the body.
  3. At least MIN_W x MIN_H, and -- of the two largest survivors -- the smaller is kept only if
     it is at least SIB_FRAC of the larger's area. Three R frames otherwise picked up an 11x5
     bright fleck on the shoulder as a second "eye".
  4. The survivors left to right. One eye in profile, two head-on (and on U the two sometimes
     merge into one wide box, which is correct -- one lid covers both).

THE LID COLOUR is the median of the ghost's own body in a ring around the eye box (dilated
DILATE px, minus the box, minus any eye pixel), per colour and per facing -- so a closed eye is
painted in the skin that surrounds it, not in a guessed hex. The ghost sheets are loaded RAW by
js/xlplay.js (art.ghost[c][k] = the Image, no litSprite screen), so a colour read from the file
is the colour on the board. The crease is that colour multiplied by CREASE_MUL.

OUTPUT assets/blink-eyes.json
  {box: 128, frames: 12, geom: {U|D|L|R: [[[x,y,w,h], ...] per frame]},
   lid: {colour: {U|D|L|R: '#rrggbb'}}, crease: {...}}
"""
import os, sys, json, hashlib
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

SM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GHOSTS = ['cyan', 'violet', 'pink', 'white']
SRC = os.path.join(SM, 'assets', 'ghosts-small')
GEOM_FROM = 'cyan'                 # one rig, one body: the geometry is shared by all four colours
OUTJSON = os.path.join(SM, 'assets', 'blink-eyes.json')
OUTDIR = os.path.join(SM, 'output', 'blink-s38')
os.makedirs(OUTDIR, exist_ok=True)

BOX, COLS, FRAMES = 128, 6, 12
DIRS = ['U', 'D', 'L', 'R']
L_HI, S_HI = 0.80, 0.22           # sclera
L_LO, S_LO = 0.22, 0.30           # pupil
MIN_PX = 25
MIN_W, MIN_H = 12, 7              # an eye is never a fleck
SIB_FRAC = 0.35                   # the second eye must be a real sibling of the first
HEAD_Y = 60                       # an eye's centre lives in the top HEAD_Y px of the box
DILATE = 4                        # px of body ring sampled for the lid colour
LID_MUL = 0.90                    # a closed lid sits slightly in the head's own shadow; without
                                  # this the disc reads PROUD of the skin around it
CREASE_MUL = 0.68


def tile(im, f):
    x, y = (f % COLS) * BOX, (f // COLS) * BOX
    return im[y:y + BOX, x:x + BOX]


def eyemask(t):
    al = t[..., 3]
    rgb = t[..., :3]
    L = (rgb.max(2) + rgb.min(2)) / 2.0
    sat = rgb.max(2) - rgb.min(2)
    return (al > 0.5) & (((L > L_HI) & (sat < S_HI)) | ((L < L_LO) & (sat < S_LO)))


def boxes(t):
    m = eyemask(t)
    lab, n = ndimage.label(m, np.ones((3, 3)))
    sz = np.bincount(lab.ravel())
    if len(sz):
        sz[0] = 0
    objs = ndimage.find_objects(lab)
    keep = []
    for k in range(1, n + 1):
        if sz[k] < MIN_PX:
            continue
        sl = objs[k - 1]
        cy = (sl[0].start + sl[0].stop) / 2.0
        if cy >= HEAD_Y:
            continue                       # the ground-contact highlight, not an eye
        if (sl[1].stop - sl[1].start) < MIN_W or (sl[0].stop - sl[0].start) < MIN_H:
            continue                       # a fleck on the shoulder, not an eye
        keep.append((int(sz[k]), sl))
    keep.sort(key=lambda p: -p[0])
    keep = keep[:2]
    if len(keep) == 2 and keep[1][0] < SIB_FRAC * keep[0][0]:
        keep = keep[:1]
    out = [[int(sl[1].start), int(sl[0].start), int(sl[1].stop - sl[1].start), int(sl[0].stop - sl[0].start)]
           for _, sl in keep]
    out.sort()
    return out, m


def main():
    dry = '--dry' in sys.argv
    geom = {}
    src = {}
    for c in GHOSTS:
        src[c] = {}
        for d in DIRS:
            src[c][d] = np.asarray(Image.open(os.path.join(SRC, '%s_%s.png' % (c, d))).convert('RGBA')).astype(np.float32) / 255.

    for d in DIRS:
        rows = []
        for f in range(FRAMES):
            bb, _ = boxes(tile(src[GEOM_FROM][d], f))
            rows.append(bb)
        geom[d] = rows
        print('%s: %s eyes per frame' % (d, [len(r) for r in rows]))

    lid, crease = {}, {}
    for c in GHOSTS:
        lid[c], crease[c] = {}, {}
        for d in DIRS:
            t = tile(src[c][d], 0)
            m = eyemask(t)
            inbox = np.zeros(m.shape, bool)
            for (x, y, w, h) in geom[d][0]:
                inbox[y:y + h, x:x + w] = True
            ring = ndimage.binary_dilation(inbox, iterations=DILATE) & ~inbox & ~m & (t[..., 3] > 0.5)
            if not ring.any():
                raise SystemExit('no body ring around the eyes on %s_%s' % (c, d))
            px = t[..., :3][ring]
            med = np.median(px, axis=0)
            lid[c][d] = '#%02x%02x%02x' % tuple(int(round(min(1.0, v * LID_MUL) * 255)) for v in med)
            crease[c][d] = '#%02x%02x%02x' % tuple(int(round(min(1.0, v * CREASE_MUL) * 255)) for v in med)
        print('%-7s lid %s' % (c, ' '.join(lid[c][d] for d in DIRS)))

    doc = {
        'box': BOX, 'cols': COLS, 'frames': FRAMES, 'dirs': DIRS,
        'source': 'tools/stencil-eyes.py',
        'geom_from': GEOM_FROM,
        'sheet_sha1': {c: {d: hashlib.sha1(open(os.path.join(SRC, '%s_%s.png' % (c, d)), 'rb').read()).hexdigest()[:12]
                           for d in DIRS} for c in GHOSTS},
        'rule': ('alpha>0.5 and (L>%.2f,S<%.2f sclera or L<%.2f,S<%.2f pupil); >=%d px; centre in the '
                 'top %d px of the %d box; the two largest, left to right' % (L_HI, S_HI, L_LO, S_LO, MIN_PX, HEAD_Y, BOX)),
        'geom': geom, 'lid': lid, 'crease': crease,
        'not_blinking': {
            'warden': 'no eyes - a solid red visor bar; closing it would attack play-gate 1c',
            'thief': 'his cyan lenses ARE the ink camera-gate 1b/1c count in 25/25 frames; the gate '
                     'samples clockMs 1000..5880 ms continuously so no 3-5 s schedule misses it',
        },
    }

    for d in DIRS:
        sheet = Image.open(os.path.join(SRC, '%s_%s.png' % (GEOM_FROM, d))).convert('RGB')
        dr = ImageDraw.Draw(sheet)
        for f in range(FRAMES):
            ox, oy = (f % COLS) * BOX, (f // COLS) * BOX
            for (x, y, w, h) in geom[d][f]:
                dr.rectangle([ox + x, oy + y, ox + x + w - 1, oy + y + h - 1], outline=(0, 255, 255))
        sheet.resize((sheet.width * 2, sheet.height * 2), Image.NEAREST).save(os.path.join(OUTDIR, 'eyes-overlay-%s.png' % d))
    print('overlays -> output/blink-s38/eyes-overlay-{U,D,L,R}.png')

    print('  JS table for js/xlplay.js:')
    for d in DIRS:
        flat = []
        for f in range(FRAMES):
            flat.append('[' + ','.join('[%d,%d,%d,%d]' % tuple(b) for b in geom[d][f]) + ']')
        print('    %s: [%s],' % (d, ','.join(flat)))
    print('    lid:', json.dumps(lid))
    print('    crease:', json.dumps(crease))

    if not dry:
        with open(OUTJSON, 'w', newline='\n') as fh:
            json.dump(doc, fh, indent=1)
            fh.write('\n')
        print('wrote', OUTJSON)


if __name__ == '__main__':
    main()

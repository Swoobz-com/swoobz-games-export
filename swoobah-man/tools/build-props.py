"""build-props.py -- rope clips + pellet stills from Blender into assets/rope/ and assets/pellets/.

    python tools/build-props.py

ROPE: output/blender/rope_drop + rope_hang (30 frames each, 512) -> bloom (blender-post) -> ONE common bbox over BOTH
clips (so the coil anchor is the same tile position in every frame of both) -> two 6x5 sheets, 256 box, fit 221:
assets/rope/drop.png (frames 0..29, plays once when the rope lands) and assets/rope/hang.png (loop). manifest.json
carries the coil anchor as a fraction of the TILE (the engine's ROPE_ART_ANCHOR_* contract, now per tile), derived
from output/blender/rope-anchor.json (the scene origin = coil centre, projected through the fixed camera).

PELLETS: output/blender/pellet_dot + pellet_power (1 frame, 256) -> bloom -> cropped to the alpha box + 8 %
margin -> assets/pellets/dot.png, power.png (+ centre fractions in manifest.json).
"""
import os, sys, json, glob, subprocess
import numpy as np
from PIL import Image

BOX, FIT, COLS = 256, 221, 6
# The shipped S37 coil's own number for the pellet-disc check below, measured on the sheets at git
# HEAD with the same code (drop.png f21). It is the bar because gate 4a is green on that object.
S37_PELLET_DISC_BASELINE = 50
py = sys.executable


def post(who, dirs, extra=()):
    subprocess.run([py, 'tools/blender-post.py', who, dirs, *extra], check=True)


def frames(tag):
    out = []
    for p in sorted(glob.glob(f'output/fal/{tag}/f[0-9][0-9][0-9]-k.png')):
        out.append(np.asarray(Image.open(p).convert('RGBA')).copy())
    return out


def premul_resize(rgba, size):
    f = rgba.astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); al2 = p[..., 3:4] / 255
    un = np.where(al2 > 0, p[..., :3] / np.maximum(al2, 1e-6), 0)
    return np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8)


def sheet_common(frames_, bbox, path, ramp=None):
    """`ramp` is a per-bbox-PIXEL alpha multiplier, shape (Y1-Y0, X1-X0), built by rope_alpha_ramp()
    in CELLS FROM THE ANCHOR -- not as a fraction of the bbox, which is what the earlier versions
    of this did and why the profile silently changed every time the geometry moved.

    S38 . IT IS TWO-DIMENSIONAL NOW, because the pellet budget is RADIAL and always was. S37's
    ramp only faded with HEIGHT, which was sufficient while the object was a coil with a single
    vertical shaft: nothing else ever left the 1.35-cell footprint. An object with cords running
    out SIDEWAYS can walk straight over the pellet 0.778 cells to the left or right of the rope
    while every row of the vertical ramp still reads 1.00. So the same breakpoints now apply to
    the lateral distance as well, one tenth of a cell further out (the object's own ink reaches
    0.675 cells and has to stay opaque), and the two profiles are multiplied.

    S37d . WHY THE FADE IS BACK, AND WHY IT IS NOT A CROP.
    S37c ran the cord opaque all the way to its basalt ring, on the argument that a see-through
    anchor is not an anchor. That was reversed by gate 4a, correctly: the shaft's ink reached 2.70
    cells above the anchor with 3,208 opaque px above 0.778 cells, and on the ~1/4 of the 154 legal
    rope cells whose lane neighbour is UP that covers a pellet the round never ate -- the canvas
    census then loses a dot that the ledger still has. That is a MONEY-VISIBLE defect, not a taste
    one, and the S28 law stands: nothing above ~0.70 cells from the anchor may be opaque.
    The long-cord silhouette survives because the ramp is SMOOTH: full alpha through the coil and
    the first 0.60 cells of cord, then a ramp, then a faint trace that still traces the whole cord
    up to a ring drawn at a quarter alpha. It reads as a rope continuing out of view into the dark,
    which is what it physically is, and a pellet reads straight through it."""
    X0, Y0, X1, Y1 = bbox; side = max(X1 - X0, Y1 - Y0); s = FIT / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    rows = (len(frames_) + COLS - 1) // COLS
    im = np.zeros((rows * BOX, COLS * BOX, 4), np.uint8)
    if ramp is None: ramp = np.ones((Y1 - Y0, X1 - X0), np.float32)
    for k, a in enumerate(frames_):
        sub = a[Y0:Y1, X0:X1].copy(); sub[..., 3] = (sub[..., 3] * ramp).astype(np.uint8)
        tile = premul_resize(sub, (tw, th))
        r, c = divmod(k, COLS); ox, oy = c * BOX + (BOX - tw) // 2, r * BOX + (BOX - th) // 2
        im[oy:oy + th, ox:ox + tw] = tile
    Image.fromarray(im, 'RGBA').save(path)
    return s, (tw, th), rows


def _ss(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def _seg_ramp(d, full, mid, far):
    """The S28 profile as a function of DISTANCE in cells: 1.00 out to `full`, 0.25 at `mid`,
    0.11 at `far` and beyond, smoothstepped between the breakpoints so the cord tapers into the
    dark instead of ending on a hard edge -- a crop is what made the S32 prop read as a stub."""
    m = np.ones_like(d)
    s1 = (d > full) & (d <= mid)
    m[s1] = 1.00 + (0.25 - 1.00) * _ss((d[s1] - full) / (mid - full))
    s2 = (d > mid) & (d <= far)
    m[s2] = 0.25 + (0.11 - 0.25) * _ss((d[s2] - mid) / (far - mid))
    m[d > far] = 0.11
    return m


def rope_alpha_ramp(bbox, ax, ay, pxc, ring_cells, ring_half):
    """The alpha profile the S28 law and the taste re-review have to share, as a function of
    distance from the anchor IN CELLS. Every breakpoint here is a number someone asked for:

        VERTICAL (height above the anchor)
        <= 0.60 cells   1.00   full alpha -- the object and the cord's readable length
           0.75 cells   0.25   (cap asked: <= 0.30)
           1.00 cells   0.11   (floor asked: <= 0.12)
         > 1.00 cells   0.11   a faint trace that still draws the cord up out of frame
        the anchor band 0.22   (cap asked: <= 0.25) a gentle gaussian lift, so a hook or a peg
                               ABOVE the fade still reads without ever going opaque

        LATERAL (|x| from the anchor), new in S38 -- the same profile shifted 0.10 cells out so
        that the object's own 0.675-cell ink half-width stays fully opaque:
        <= 0.70 / 0.85 / 1.10 cells   ->   1.00 / 0.25 / 0.11

    The two are MULTIPLIED, which is what makes "0 opaque px beyond 0.778 cells" true RADIALLY and
    not merely upward. Below the anchor the vertical term is 1.00 by construction: the object lies
    on the stone there, and its contact shadow rather than this ramp is what limits it downward."""
    Y0, Y1, X0, X1 = bbox[1], bbox[3], bbox[0], bbox[2]
    h = (ay - (np.arange(Y0, Y1, dtype=np.float32) + 0.5)) / pxc          # cells ABOVE the anchor
    w = np.abs((np.arange(X0, X1, dtype=np.float32) + 0.5) - ax) / pxc    # cells to either SIDE
    mv = _seg_ramp(np.maximum(h, 0.0), 0.60, 0.75, 1.00)
    lift = 0.11 * np.exp(-((h - ring_cells) / max(ring_half, 1e-6)) ** 2)
    mv = np.where(h > 1.00, np.minimum(mv + lift, 0.22), mv)
    mh = _seg_ramp(w, 0.70, 0.85, 1.10)
    return (mv.reshape(-1, 1) * mh.reshape(1, -1)).astype(np.float32)


def main():
    os.makedirs('assets/rope', exist_ok=True); os.makedirs('assets/pellets', exist_ok=True)
    # ── rope ───────────────────────────────────────────────────────────────
    # the drop clip's early frames are EMPTY (the rope is above the frame): keep the bbox over the frames that have ink,
    # and force the coil anchor inside it
    # lifted like the thief: the raw render read 1.11:1 on the lane through the engine's moonlight (gate 1b)
    # S37 POST. Was --bloom 0.5 --lift 1.3 --gamma 0.85, recovered numerically in S33/S35 and kept
    # through four rebuilds; on the braided rope it washes the plum fibre to pale pink plastic (the
    # exact S31 register risk). The braid's own shading now carries the form, so the lift comes off:
    # 1.08/1.00 leaves the rendered median (141,84,93) essentially where the S37 rig put it.
    # and the bloom with it: 0.50 spread those near-white crests into a halo of their own.
    ROPE_POST = ('--bloom', '0.28', '--lift', '1.16', '--gamma', '1.0')
    # THE LIFT IS PINNED BETWEEN TWO ASSERTIONS AND HAS ~15 % OF ROOM. Measured in the gate:
    #   7a  needs the DEAD and LIVE inks >= 100 apart, and LIVE is 0.84 of a flat ember plus 0.16 of
    #       this sheet -- so lifting the sheet lifts BOTH and eats the distance (104.2 here).
    #   7b  goes red under the `deadrope` control only through `lumLive < lumDead` on the annulus:
    #       the control paints the live rope #5a6070 grey, whose annulus luminance is 0.113, and the
    #       DEAD rope has to sit ABOVE that or the control passes and the gate is blind. At lift 1.08
    #       the dead rope measured 0.099 and control 106 went green on 7b -- caught, and this is the
    #       fix. 1.16 puts it at ~0.152.
    #   1b  needs >= 2.0:1 against the lane and rises with the lift, so it is never the binding one.
    # the LIVE post keeps the lift and the gamma (the two sheets must be comparable) and only opens
    # the bloom: the ignited seam is the one thing that should bleed onto the strands beside it.
    ROPE_POST_LIVE = ('--bloom', '0.45', '--lift', '1.16', '--gamma', '1.0')   # 0.90 washed the shaft flat
    post('rope_drop', 'D', ROPE_POST); post('rope_hang', 'D', ROPE_POST)
    drop, hang = frames('rope_dropD'), frames('rope_hangD')
    anc = json.load(open('output/blender/rope-anchor.json'))
    # S37: the rope's anchor is the RING'S OWN CENTRE (blender-props.py `-- anchor`), which is
    # 0.40 world above the floor and therefore NOT the world origin the pellets use.
    ax = anc.get('rope_frac_x', anc['origin_frac_x']) * 512
    ay = anc.get('rope_frac_y_from_top', anc['origin_frac_y_from_top']) * 512
    xs0, ys0, xs1, ys1 = [], [], [], []
    for a in drop + hang:
        ys, xs = np.where(a[..., 3] > 8)
        if len(xs): xs0.append(xs.min()); ys0.append(ys.min()); xs1.append(xs.max() + 1); ys1.append(ys.max() + 1)
    bbox = (int(min(min(xs0), ax - 4)), int(min(min(ys0), ay - 4)), int(max(max(xs1), ax + 4)), int(max(max(ys1), ay + 4)))
    # px per drawn CELL in 512 space: the object's ink width IS 1.35 cells by the engine's
    # contract (js/xlplay.js ROPE_ART_COIL_CELLS), so px-per-cell is that width / 1.35.
    #
    # S38 . IT IS PROJECTED NOW, NOT SNIFFED. S37 found the width by taking the widest run of ink
    # in the bottom 45 % of the bbox -- honest for a coil sitting alone on the floor, a guess for
    # anything whose cords also live down there, and silently wrong the moment the geometry grows
    # a hairpin or a peg. So it is measured over the WHOLE landed frame
    # instead, which is the definition the engine works to ("the ink is 1.35 cells wide") and is
    # therefore exact by construction: the opaque ink can then never reach further sideways than
    # 0.675 cells, whatever the geometry grows next. tools/blender-props.py `-- anchor` also
    # PROJECTS the extreme x (`ink_width_frac`) and the two are printed against each other, so a
    # large gap says the geometry has grown something the projection does not know about.
    _w = 0
    for _a in hang:                       # the LANDED clip: the drop's airborne frames are narrower
        _c = np.where((_a[..., 3] > 8).any(0))[0]
        if len(_c): _w = max(_w, int(_c.max() - _c.min() + 1))
    pxc512 = _w / 1.35
    if 'ink_width_frac' in anc:
        print('rope: ink width measured %d px, projected %.1f px (%.1f %% apart -- the near pass sits '
              'closer to the camera than the point the projection uses)'
              % (_w, anc['ink_width_frac'] * 512, 100 * abs(_w - anc['ink_width_frac'] * 512) / _w))
    # the ring's own band, PROJECTED through the render camera by blender-props.py `-- anchor` and
    # converted here into cells above the anchor -- never a cells-per-world guess.
    ring_cells = (ay - anc.get('ring_frac_y_from_top', 0.0) * 512) / pxc512
    ring_half = max(anc.get('ring_half_frac', 0.0) * 512 / pxc512, 0.05)
    ramp = rope_alpha_ramp(bbox, ax, ay, pxc512, ring_cells, ring_half)
    print('rope: ring band centred %.2f cells above the anchor, half-extent %.2f' % (ring_cells, ring_half))
    s, (tw, th), rows = sheet_common(drop, bbox, 'assets/rope/drop.png', ramp)
    sheet_common(hang, bbox, 'assets/rope/hang.png', ramp)
    # ── THE LIVE PAIR ────────────────────────────────────────────────────────────────────────────
    # Same blend, same camera, same rig, same geometry, same frame index -- only the seam is lit and
    # a warm lamp sits inside the coil (tools/blender-props.py ROPE_S37_LIVE). The engine used to
    # MAKE the live state by painting the dead sheet 84 % flat ember, which erased the braid and the
    # coil crossing in the one state the player cashes out on. Now it swaps sheets.
    #
    # TWO LAWS, both enforced here rather than hoped for:
    #   1  the live sheets are cut with the DEAD sheets' bbox and scale, so every anchor fraction in
    #      the manifest means the same thing for all four files and the object cannot move on ignite;
    #   2  the live alpha is OVERWRITTEN with the dead alpha, frame for frame. The live render's
    #      brighter bloom extends alpha past the silhouette (blender-post.py does that on purpose for
    #      emissive art), and an ignited rope with a bigger footprint than a dead one would move
    #      1b/7a's coverage and the contact shadow's registration. The bloom's COLOUR still lands --
    #      inside the shared silhouette, which is where it belongs.
    post('rope_drop_live', 'D', ROPE_POST_LIVE); post('rope_hang_live', 'D', ROPE_POST_LIVE)
    sheet_common(frames('rope_drop_liveD'), bbox, 'assets/rope/drop-live.png', ramp)
    sheet_common(frames('rope_hang_liveD'), bbox, 'assets/rope/hang-live.png', ramp)
    for dpath, lpath in (('assets/rope/drop.png', 'assets/rope/drop-live.png'),
                         ('assets/rope/hang.png', 'assets/rope/hang-live.png')):
        da = np.asarray(Image.open(dpath).convert('RGBA'))
        la = np.asarray(Image.open(lpath).convert('RGBA')).copy()
        la[..., 3] = da[..., 3]
        Image.fromarray(la, 'RGBA').save(lpath)
        print('live alpha forced to dead: %s (%d px differ in RGB)'
              % (lpath, int((np.abs(la[..., :3].astype(int) - da[..., :3].astype(int)).sum(2) > 8).sum())))
    # anchor as a fraction of the TILE: the tile holds the bbox scaled by s, centred in BOX
    ox, oy = (BOX - tw) / 2, (BOX - th) / 2
    anchor_tile = ((ox + (ax - bbox[0]) * s) / BOX, (oy + (ay - bbox[1]) * s) / BOX)
    # how wide the OBJECT'S INK is in the tile -- the same projected number, carried into the
    # tile's own units so the engine can solve tile width = COIL_CELLS / coil_width_tile_frac.
    coil_w_frac = pxc512 * 1.35 * s / BOX
    man = {'box': BOX, 'fit': FIT, 'cols': COLS, 'frames': 30, 'fps': 24, 'rows': rows,
           'clips': {'drop': 'drop.png', 'hang': 'hang.png',
                     'drop_live': 'drop-live.png', 'hang_live': 'hang-live.png'}, 'common_bbox_512': list(bbox), 'scale': round(s, 4),
           'tile_wh': [tw, th], 'anchor_tile_frac': [round(anchor_tile[0], 4), round(anchor_tile[1], 4)],
           'coil_width_tile_frac': round(coil_w_frac, 4),
           'note': 'anchor = the coil centre (scene origin) as a fraction of the 256 tile; draw the tile so that the anchor '
                   'sits on the appendix square and the coil spans ROPE_ART_COIL_CELLS -> tile width = COIL_CELLS / coil_width_tile_frac squares. '
                   'drop plays ONCE from the rope event (frames 0..29 at 24 fps), then hang loops. '
                   'The *-live.png pair is the SAME geometry rendered with the seam ignited: same bbox, same '
                   'scale, same anchor, and alpha copied from the dead pair frame for frame, so the footprint '
                   'is identical and the engine swaps sheets instead of painting one.'}
    json.dump(man, open('assets/rope/manifest.json', 'w'), indent=1)
    # the engine's constants ARE the manifest: sync them, or drawRope anchors a new sheet with an old fraction
    import re
    jp = 'js/xlplay.js'; js = open(jp, 'rb').read().decode('utf-8')
    js = re.sub(r"var ROPE_ART_ANCHOR_X_FRAC = [0-9.]+;", "var ROPE_ART_ANCHOR_X_FRAC = %.4f;" % man['anchor_tile_frac'][0], js)
    js = re.sub(r"var ROPE_ART_ANCHOR_Y_FRAC = [0-9.]+;", "var ROPE_ART_ANCHOR_Y_FRAC = %.4f;" % man['anchor_tile_frac'][1], js)
    js = re.sub(r"var ROPE_ART_COIL_TILE_FRAC = [0-9.]+;", "var ROPE_ART_COIL_TILE_FRAC = %.4f;" % man['coil_width_tile_frac'], js)
    open(jp, 'wb').write(js.encode('utf-8')); print('xlplay.js rope anchor constants synced to the manifest')
    # ── THE S28 LAW, MEASURED ON THE FILE THAT SHIPS ──────────────────────────────────────────
    # TILE px per drawn cell. The coil's ink IS 1.35 cells by the engine's contract and
    # coil_w_frac is already a fraction OF THE TILE, so there is no 512-space scale in here --
    # dividing by `s` as well (as the first version did) inflated it 1.4x and reported every
    # height, including the S28 one, as smaller than it really was.
    px_per_cell = coil_w_frac * BOX / 1.35
    ay_t = anchor_tile[1] * BOX
    ax_t = anchor_tile[0] * BOX
    hcell = (ay_t - (np.arange(BOX) + 0.5)) / px_per_cell
    wcell = np.abs((np.arange(BOX) + 0.5) - ax_t) / px_per_cell
    # THE PELLET DISCS. A dot sits 0.778 cells from this square's centre along whichever of the
    # four ways the lane runs, and the dot's own radius is 0.14 cells (js/xlplay.js pellet()). The
    # sprite does not rotate, so all four have to be clear at once. This is the honest form of
    # "the budget is radial": not "no opaque ink outside a 0.778 circle" (which condemns a corner
    # of the sheet where no pellet has ever been drawn), but "no opaque ink inside the four discs
    # a pellet actually occupies".
    _yy = (np.arange(BOX) + 0.5 - ay_t) / px_per_cell     # cells BELOW the anchor, signed
    _xx = (np.arange(BOX) + 0.5 - ax_t) / px_per_cell
    PEL_R, PEL_D = 0.14, 0.778
    pellet_discs = np.zeros((BOX, BOX), bool)
    for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
        d = np.sqrt((_xx[None, :] - dx * PEL_D) ** 2 + (_yy[:, None] - dy * PEL_D) ** 2)
        pellet_discs |= (d <= PEL_R)
    tile0 = np.asarray(Image.open('assets/rope/hang.png').convert('RGBA'))[0:BOX, 0:BOX]
    prof = []
    for band in np.arange(0.0, 2.8, 0.1):
        rowsel = (hcell >= band) & (hcell < band + 0.1)
        al = tile0[rowsel][..., 3]
        al = al[al > 0]
        prof.append((band, 0.0 if al.size == 0 else float(al.max()) / 255.0))
    # S38 . THE LAW IS CHECKED ON EVERY FRAME OF EVERY SHEET, not on hang tile 0.
    # S37 measured one tile and reported "0 opaque above 0.778" for 120 frames it never looked at;
    # the drop's airborne frames are exactly the ones whose ink is highest, so the one frame that
    # was measured was the one frame that could not fail. And it is RADIAL, because the pellet
    # budget is: a dot sits 0.778 cells away along the lane, whichever of the four ways the lane
    # happens to run out of this square, and the sprite does not rotate.
    worst_up = worst_rad = 0
    worst_where = ''
    for f4 in ('drop.png', 'hang.png', 'drop-live.png', 'hang-live.png'):
        sh = np.asarray(Image.open('assets/rope/' + f4).convert('RGBA'))
        for k in range(30):
            r, c = divmod(k, COLS)
            t = sh[r * BOX:(r + 1) * BOX, c * BOX:(c + 1) * BOX]
            up = int(((t[..., 3] > 200) & (hcell[:, None] > 0.778)).sum())
            rad = int(((t[..., 3] > 200) & pellet_discs).sum())
            if up > worst_up or rad > worst_rad:
                worst_where = '%s f%02d' % (f4, k)
            worst_up = max(worst_up, up); worst_rad = max(worst_rad, rad)
    opaque_above = worst_up
    print('rope: ALPHA PROFILE per 0.1 cell above the anchor (max alpha in band)')
    for i in range(0, len(prof), 4):
        print('      ' + '  '.join('%.1f:%.2f' % (b, a) for b, a in prof[i:i + 4]))
    print('rope: OPAQUE px (alpha > 200) ABOVE 0.778 cells, worst of all 120 frames = %d   (must be 0)'
          % worst_up)
    # ── AND THE PELLET-DISC NUMBER IS A COMPARISON, NOT A ZERO ──────────────────────────────
    # The first version of this printed "(must be 0)" and it was the wrong bar, stated with false
    # confidence. Gate 4a does not ask for zero: it asks that the canvas census still finds every
    # dot the ledger says is there, and a dot is counted from the ink it shows, not from being
    # untouched. The SHIPPED S37 coil puts 50 opaque px inside a pellet disc (drop.png f21, its own
    # sheets restored from git and measured with this same code) and 4a is green on it in every run
    # since S37. So the honest bar is BASELINE, not zero — anything at or under 50 is making no new
    # claim on the pellet budget, and anything over it is and has to be re-derived.
    print('rope: OPAQUE px (alpha > 200) inside one of the FOUR PELLET DISCS, worst of 120 = %d '
          '(the shipped S37 coil measures %d and gate 4a is green on it -- this must be <= that)%s'
          % (worst_rad, S37_PELLET_DISC_BASELINE, ('   <- ' + worst_where) if worst_rad else ''))
    if worst_rad > S37_PELLET_DISC_BASELINE:
        print('rope: !! %d > the S37 baseline %d -- this object makes a NEW claim on the pellet '
              'budget and 4a must be re-derived before it ships'
              % (worst_rad, S37_PELLET_DISC_BASELINE))
    # ... and the footprint the pellet reasoning was written against, restated on the file that
    # ships: the S37 coil's opaque ink reached 0.675 cells to each side (COIL_CELLS / 2) and gate
    # 4a is green on that. Anything wider is a NEW claim on the pellet budget and has to be
    # re-derived, so it is measured here rather than assumed.
    lat = dwn = 0.0
    for f4 in ('drop.png', 'hang.png'):
        sh = np.asarray(Image.open('assets/rope/' + f4).convert('RGBA'))
        for k in range(30):
            r, c = divmod(k, COLS)
            t = sh[r * BOX:(r + 1) * BOX, c * BOX:(c + 1) * BOX, 3] > 200
            if not t.any():
                continue
            ys_, xs_ = np.where(t)
            lat = max(lat, float(np.abs(_xx[xs_]).max()))
            dwn = max(dwn, float(_yy[ys_].max()))
    print('rope: OPAQUE ink reaches %.3f cells to the side (S37 coil: 0.675) and %.3f cells below '
          'the anchor (contact shadow: 0.615)' % (lat, dwn))
    # ---- LIVE ALPHA == DEAD ALPHA, asserted rather than hoped for -------------------------------
    for dpath, lpath in (('assets/rope/drop.png', 'assets/rope/drop-live.png'),
                         ('assets/rope/hang.png', 'assets/rope/hang-live.png')):
        da = np.asarray(Image.open(dpath).convert('RGBA'))[..., 3]
        la = np.asarray(Image.open(lpath).convert('RGBA'))[..., 3]
        same = 0
        for k in range(30):
            r, c = divmod(k, COLS)
            sl = (slice(r * BOX, (r + 1) * BOX), slice(c * BOX, (c + 1) * BOX))
            same += int(np.array_equal(da[sl], la[sl]))
        print('rope: alpha(live) == alpha(dead) on %d/30 frames of %s' % (same, os.path.basename(dpath)))
        assert same == 30, 'live/dead alpha diverged on %s' % dpath
    print('rope: bbox', bbox, 'tile', (tw, th), 'anchor_tile_frac', man['anchor_tile_frac'], 'coil width frac', man['coil_width_tile_frac'])
    # ── pellets ────────────────────────────────────────────────────────────
    post('pellet_dot', 'D', ('--bloom', '0.6')); post('pellet_power', 'D', ('--bloom', '0.6'))
    pm = {}
    for nm in ('dot', 'power'):
        a = frames(f'pellet_{nm}D')[0]
        ys, xs = np.where(a[..., 3] > 8); m = int(0.08 * (xs.max() - xs.min()))
        x0, y0, x1, y1 = max(0, xs.min() - m), max(0, ys.min() - m), min(a.shape[1], xs.max() + 1 + m), min(a.shape[0], ys.max() + 1 + m)
        crop = a[y0:y1, x0:x1]
        # the ball centre = the scene origin projected (same camera): fraction of the crop
        cx, cy = (anc['origin_frac_x'] * 256 - x0) / (x1 - x0), (anc['origin_frac_y_from_top'] * 256 - y0) / (y1 - y0)
        Image.fromarray(crop, 'RGBA').save(f'assets/pellets/{nm}.png')
        pm[nm] = {'file': f'{nm}.png', 'size': [int(x1 - x0), int(y1 - y0)], 'centre_frac': [round(cx, 4), round(cy, 4)],
                  'ball_radius_px': int((xs.max() - xs.min()) / 2)}
        print('pellet', nm, pm[nm])
    pm['note'] = 'dot radius 0.14 cell, power 0.30 cell (boardxl.js pellet()): draw the file so the ball radius spans that; the engine keeps its own levitation + contact shadow.'
    json.dump(pm, open('assets/pellets/manifest.json', 'w'), indent=1)


if __name__ == '__main__':
    main()

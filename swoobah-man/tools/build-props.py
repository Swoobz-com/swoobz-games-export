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


def sheet_common(frames_, bbox, path, top_fade=0.16):
    """top_fade: the shaft leaves the tile at the top; fade its alpha over the top fraction of the bbox so it reads as
    continuing out of view, not cut (the S28 rope PNG had this fade baked in, and drawRope relies on it)."""
    X0, Y0, X1, Y1 = bbox; side = max(X1 - X0, Y1 - Y0); s = FIT / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    rows = (len(frames_) + COLS - 1) // COLS
    im = np.zeros((rows * BOX, COLS * BOX, 4), np.uint8)
    fade_rows = int((Y1 - Y0) * top_fade)
    ramp = np.ones((Y1 - Y0, 1), np.float32)
    if fade_rows > 0: ramp[:fade_rows, 0] = np.linspace(0.0, 1.0, fade_rows) ** 1.5
    for k, a in enumerate(frames_):
        sub = a[Y0:Y1, X0:X1].copy(); sub[..., 3] = (sub[..., 3] * ramp).astype(np.uint8)
        tile = premul_resize(sub, (tw, th))
        r, c = divmod(k, COLS); ox, oy = c * BOX + (BOX - tw) // 2, r * BOX + (BOX - th) // 2
        im[oy:oy + th, ox:ox + tw] = tile
    Image.fromarray(im, 'RGBA').save(path)
    return s, (tw, th), rows


def main():
    os.makedirs('assets/rope', exist_ok=True); os.makedirs('assets/pellets', exist_ok=True)
    # ── rope ───────────────────────────────────────────────────────────────
    # the drop clip's early frames are EMPTY (the rope is above the frame): keep the bbox over the frames that have ink,
    # and force the coil anchor inside it
    # lifted like the thief: the raw render read 1.11:1 on the lane through the engine's moonlight (gate 1b)
    post('rope_drop', 'D', ('--bloom', '0.5', '--lift', '1.45', '--gamma', '0.78')); post('rope_hang', 'D', ('--bloom', '0.5', '--lift', '1.45', '--gamma', '0.78'))
    drop, hang = frames('rope_dropD'), frames('rope_hangD')
    anc = json.load(open('output/blender/rope-anchor.json'))
    ax, ay = anc['origin_frac_x'] * 512, anc['origin_frac_y_from_top'] * 512
    xs0, ys0, xs1, ys1 = [], [], [], []
    for a in drop + hang:
        ys, xs = np.where(a[..., 3] > 8)
        if len(xs): xs0.append(xs.min()); ys0.append(ys.min()); xs1.append(xs.max() + 1); ys1.append(ys.max() + 1)
    bbox = (int(min(min(xs0), ax - 4)), int(min(min(ys0), ay - 4)), int(max(max(xs1), ax + 4)), int(max(max(ys1), ay + 4)))
    s, (tw, th), rows = sheet_common(drop, bbox, 'assets/rope/drop.png')
    sheet_common(hang, bbox, 'assets/rope/hang.png')
    # anchor as a fraction of the TILE: the tile holds the bbox scaled by s, centred in BOX
    ox, oy = (BOX - tw) / 2, (BOX - th) / 2
    anchor_tile = ((ox + (ax - bbox[0]) * s) / BOX, (oy + (ay - bbox[1]) * s) / BOX)
    # how wide the COIL is in the tile: measure the hang frame 0 ink width in the bottom 45 % of the bbox
    h0 = hang[0][bbox[1]:bbox[3], bbox[0]:bbox[2], 3] > 8
    low = h0[int(h0.shape[0] * 0.55):]
    cols = np.where(low.any(0))[0]; coil_w_frac = (cols.max() - cols.min() + 1) * s / BOX if len(cols) else 1.0
    man = {'box': BOX, 'fit': FIT, 'cols': COLS, 'frames': 30, 'fps': 24, 'rows': rows,
           'clips': {'drop': 'drop.png', 'hang': 'hang.png'}, 'common_bbox_512': list(bbox), 'scale': round(s, 4),
           'tile_wh': [tw, th], 'anchor_tile_frac': [round(anchor_tile[0], 4), round(anchor_tile[1], 4)],
           'coil_width_tile_frac': round(coil_w_frac, 4),
           'note': 'anchor = the coil centre (scene origin) as a fraction of the 256 tile; draw the tile so that the anchor '
                   'sits on the appendix square and the coil spans ROPE_ART_COIL_CELLS -> tile width = COIL_CELLS / coil_width_tile_frac squares. '
                   'drop plays ONCE from the rope event (frames 0..29 at 24 fps), then hang loops.'}
    json.dump(man, open('assets/rope/manifest.json', 'w'), indent=1)
    # the engine's constants ARE the manifest: sync them, or drawRope anchors a new sheet with an old fraction
    import re
    jp = 'js/xlplay.js'; js = open(jp, 'rb').read().decode('utf-8')
    js = re.sub(r"var ROPE_ART_ANCHOR_X_FRAC = [0-9.]+;", "var ROPE_ART_ANCHOR_X_FRAC = %.4f;" % man['anchor_tile_frac'][0], js)
    js = re.sub(r"var ROPE_ART_ANCHOR_Y_FRAC = [0-9.]+;", "var ROPE_ART_ANCHOR_Y_FRAC = %.4f;" % man['anchor_tile_frac'][1], js)
    js = re.sub(r"var ROPE_ART_COIL_TILE_FRAC = [0-9.]+;", "var ROPE_ART_COIL_TILE_FRAC = %.4f;" % man['coil_width_tile_frac'], js)
    open(jp, 'wb').write(js.encode('utf-8')); print('xlplay.js rope anchor constants synced to the manifest')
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

"""fal-walk.py -- ONE character, ONE direction, walking in place: image-to-video on fal.ai,
then keyed to a frame set the board can play.

    python tools/fal-walk.py gen  <sheet.png> <cell TL|TR|BL|BR> <tag> [--model M] [--dur 5]
    python tools/fal-walk.py key  <tag>                 # mp4 -> frames -> keyed RGBA frames + loop pick
    python tools/fal-walk.py board <tag> [--scale 1.3]  # keyed frames -> GIF on a crop of the real board

gen:   crops the cell out of the raw chroma-green sheet (full generation resolution), uploads it,
       runs the i2v model with a LOCKED-camera / unchanged-background / loop prompt, downloads
       output/fal/<tag>.mp4 and writes <tag>.json (model, request id, prompt, timing).
key:   ffmpeg -> output/fal/<tag>/f%03d.png at 24 fps, each frame keyed with tools/keygreen.py
       (screen sampled PER FRAME from the corners, never assumed), then the loop point: the
       first frame after 0.5 s whose alpha+RGB is closest to frame 0. Writes <tag>-loop.json and
       <tag>-strip.png (every 4th keyed frame, for the eye).
board: pastes the keyed loop on a crop of output/cast-v2/optD-desktop.png at the engine's drawn
       size for the `near` cell (measure.json), with the S29 grounding grammar (contact ellipse
       on the stone + 0.22-cell lift), and writes <tag>-board.gif (4x nearest) + <tag>-board-1x.gif.

Credits: fal bills per clip in dollars, not Higgsfield credits. The model default is Kling 2.1
standard (5 s ~ a quarter dollar). FAL_KEY must be in the environment.
"""
import sys, os, json, time, subprocess, glob
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
from keygreen import key

OUT = 'output/fal/'
CELLS = {'TL': (0, 0), 'TR': (1, 0), 'BL': (0, 1), 'BR': (1, 1)}
DEFAULT_MODEL = 'fal-ai/kling-video/v2.1/standard/image-to-video'

PROMPT = (
    "The plush toy character from the image, seen from the same high camera angle, walking in place "
    "with a bouncy waddle: short stubby steps, the round body bobbing up and down, the pompom "
    "wobbling, the sunglasses staying on the face. Stop-motion plush toy feel, soft studio light "
    "from the top-left, matte knit and velvet fabric. The camera is LOCKED and does not move; the "
    "flat solid green background stays exactly the same the whole clip; the character stays centred "
    "and the same size; it keeps facing the same direction as in the image. The clip loops "
    "seamlessly and ends in the same pose it starts in. No talking, no mouth, no extra limbs, no "
    "turning toward the camera, no zoom."
)
NEGATIVE = "camera movement, zoom, pan, dolly, background change, text, watermark, extra limbs, mouth, teeth, turning around, morphing, blur, low quality"


def opt(name, default):
    a = sys.argv
    return a[a.index(name) + 1] if name in a else default


def gen(sheet, cell, tag):
    import fal_client
    os.makedirs(OUT, exist_ok=True)
    im = Image.open(sheet).convert('RGB')
    W, H = im.size
    if cell == 'FULL':
        crop = im
    else:
        cx, cy = CELLS[cell]
        crop = im.crop((cx * W // 2, cy * H // 2, (cx + 1) * W // 2, (cy + 1) * H // 2))
    src = OUT + tag + '-src.png'
    crop.save(src)
    model = opt('--model', DEFAULT_MODEL)
    dur = opt('--dur', '5')
    print(f'  src {src} {crop.size}  model {model}  dur {dur}s')
    url = fal_client.upload_file(src)
    args = {'prompt': PROMPT, 'image_url': url, 'duration': dur, 'negative_prompt': NEGATIVE, 'cfg_scale': 0.5}
    if 'kling' in model:
        args['aspect_ratio'] = '1:1'
    if '--tail' in sys.argv:
        # ANCHOR-LOCK: the end frame IS the start frame, so the model must come back to the pose
        # (and cannot spend the clip turning toward the camera). Kling pro / seedance support it.
        args['tail_image_url' if 'kling' in model else 'end_image_url'] = url
    if '--prompt' in sys.argv:
        args['prompt'] = open(opt('--prompt', '')).read().strip()
    t0 = time.time()
    logs = []

    def on_q(u):
        if isinstance(u, fal_client.InProgress):
            for l in u.logs or []:
                m = l.get('message', '')
                if m and m not in logs:
                    logs.append(m); print('    ', m[:120])

    res = fal_client.subscribe(model, arguments=args, with_logs=True, on_queue_update=on_q)
    dt = time.time() - t0
    vurl = res['video']['url']
    mp4 = OUT + tag + '.mp4'
    subprocess.run(['curl', '-s', '-o', mp4, vurl], check=True)
    meta = {'tag': tag, 'model': model, 'duration': dur, 'src': src, 'cell': cell, 'sheet': sheet,
            'prompt': PROMPT, 'negative': NEGATIVE, 'seconds': round(dt, 1), 'video_url': vurl,
            'bytes': os.path.getsize(mp4), 'result': {k: v for k, v in res.items() if k != 'video'}}
    json.dump(meta, open(OUT + tag + '.json', 'w'), indent=2)
    print(f'  {mp4} {meta["bytes"] // 1024}KB in {dt:.0f}s')


def keyframes(tag):
    d = OUT + tag + '/'
    os.makedirs(d, exist_ok=True)
    for f in glob.glob(d + '*.png'):
        os.remove(f)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', OUT + tag + '.mp4', '-vf', 'fps=24', d + 'f%03d.png'], check=True)
    raws = sorted(glob.glob(d + 'f[0-9][0-9][0-9].png'))
    reps = []
    for r in raws:
        k = r.replace('.png', '-k.png')
        rep = key(r, k)
        reps.append({'frame': os.path.basename(r), 'screen': rep['screen_rgb'], 'band': rep['green_dominant_band_px'],
                     'bbox': rep['alpha_bbox']})
    # loop pick: distance to frame 0 over premultiplied RGBA, first candidate after 0.5s
    def load(p):
        a = np.asarray(Image.open(p).convert('RGBA')).astype(np.float32) / 255
        return np.dstack([a[..., :3] * a[..., 3:4], a[..., 3:4]])
    f0 = load(raws[0].replace('.png', '-k.png'))
    dists = []
    for i, r in enumerate(raws):
        fi = load(r.replace('.png', '-k.png'))
        dists.append(float(np.abs(fi - f0).mean()))
    cand = [(dists[i], i) for i in range(12, len(raws))]
    best = min(cand)[1] if cand else len(raws) - 1
    band_max = max(x['band'] for x in reps)
    bb = np.array([x['bbox'] for x in reps])
    info = {'tag': tag, 'frames': len(raws), 'fps': 24, 'loop_end_exclusive': best, 'loop_frames': best,
            'loop_dist': round(dists[best], 4), 'dist_median': round(float(np.median(dists)), 4),
            'green_band_max': band_max, 'bbox_w_range': [int(bb[:, 2].min() - bb[:, 0].max()), int((bb[:, 2] - bb[:, 0]).max())],
            'bbox_h_range': [int((bb[:, 3] - bb[:, 1]).min()), int((bb[:, 3] - bb[:, 1]).max())],
            'screen_first': reps[0]['screen'], 'screen_last': reps[-1]['screen']}
    json.dump({'info': info, 'frames': reps, 'dist_to_f0': [round(x, 4) for x in dists]}, open(OUT + tag + '-loop.json', 'w'), indent=2)
    # strip: every 4th keyed frame of the loop at 192 px on dark
    sel = raws[:best:4]
    tiles = [Image.open(r.replace('.png', '-k.png')).convert('RGBA').resize((192, 192), Image.LANCZOS) for r in sel]
    strip = Image.new('RGBA', (192 * len(tiles), 192), (24, 22, 30, 255))
    for i, t in enumerate(tiles):
        strip.alpha_composite(t, (192 * i, 0))
    strip.save(OUT + tag + '-strip.png')
    print(json.dumps(info))


def fit(img, box=256, fitpx=221):
    a = np.asarray(img)
    ys, xs = np.where(a[..., 3] > 8)
    return a, (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)


def board(tag):
    scale = float(opt('--scale', '1.3'))
    lp = json.load(open(OUT + tag + '-loop.json'))
    n = lp['info']['loop_end_exclusive']
    m = json.load(open('output/cast-v2/optD-measure.json'))
    near = [x for x in m['desktop']['measured'] if x['pos'] == 'near'][0]
    cell = near['cellPxCss']; dia = 2 * 0.70 * scale * cell
    plate = Image.open('output/cast-v2/optD-desktop.png').convert('RGBA')
    # crop 6x6 cells around the near anchor. measure.json's rect is in CANVAS pixels and the
    # screenshot is the PAGE, so the canvas offset is found by template-matching the camera's own
    # crop (4x nearest undone with BOX/4) against the screenshot -- never assumed.
    x, y, w, h = near['crop6']
    tpl = Image.open('output/cast-v2/optD-crop-near.png').convert('RGB')
    tpl = np.asarray(tpl.resize((tpl.width // 4, tpl.height // 4), Image.BOX)).astype(np.float32)
    pg = np.asarray(plate.convert('RGB')).astype(np.float32)
    best = (1e18, 0, 0)
    for oy in range(0, 120, 2):
        for ox in range(0, 60, 2):
            X, Y = x + ox, y + oy
            if Y + h > pg.shape[0] or X + w > pg.shape[1]:
                continue
            d = np.abs(pg[Y:Y + h:4, X:X + w:4] - tpl[::4, ::4]).mean()
            if d < best[0]:
                best = (d, ox, oy)
    _, ox, oy = best
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            X, Y = x + ox + dx, y + oy + dy
            if X < 0 or Y < 0 or Y + h > pg.shape[0] or X + w > pg.shape[1]:
                continue
            d = np.abs(pg[Y:Y + h:2, X:X + w:2] - tpl[::2, ::2]).mean()
            if d < best[0]:
                best = (d, ox + dx, oy + dy)
    _, ox, oy = best
    x, y = x + ox, y + oy
    bg = plate.crop((x, y, x + w, y + h))
    print(json.dumps({'canvas_offset_found': [ox, oy], 'match_mean_abs_diff': round(float(best[0]), 2)}))
    f_from = int(opt('--from', '0')); f_to = int(opt('--to', str(n)))
    n = f_to - f_from
    cx, cy = w / 2, h / 2
    # the sprite frames: fit the whole loop on ONE common bbox so the bob is real, not a re-fit per frame
    frames = [Image.open(OUT + f'{tag}/f{i + 1:03d}-k.png').convert('RGBA') for i in range(f_from, f_to)]
    # keep only the LARGEST alpha component per frame: a baked glow/shadow puddle under a hovering
    # figure is a separate component and must not travel onto the board
    from scipy import ndimage
    arrs = []
    for f in frames:
        a = np.asarray(f).copy()
        lab, ncomp = ndimage.label(a[..., 3] > 128)
        if ncomp > 1:
            sizes = ndimage.sum(a[..., 3] > 128, lab, range(1, ncomp + 1))
            keep = ndimage.binary_dilation(lab == (int(np.argmax(sizes)) + 1), iterations=6)
            a[..., 3] = np.where(keep, a[..., 3], 0)
        arrs.append(a)
    boxes = np.array([np.array(np.where(a[..., 3] > 8)).T[:, ::-1].min(0).tolist() + (np.array(np.where(a[..., 3] > 8)).T[:, ::-1].max(0) + 1).tolist() for a in arrs])
    X0, Y0, X1, Y1 = boxes[:, 0].min(), boxes[:, 1].min(), boxes[:, 2].max(), boxes[:, 3].max()
    side = max(X1 - X0, Y1 - Y0)
    s = dia / side
    lift = 0.22 * cell
    gif = []
    for a in arrs:
        crop = Image.fromarray(a[Y0:Y1, X0:X1], 'RGBA')
        tw, th = max(1, round(crop.width * s)), max(1, round(crop.height * s))
        # premultiplied downscale
        f = np.asarray(crop).astype(np.float32); al = f[..., 3:4] / 255
        pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA').resize((tw, th), Image.LANCZOS)
        p = np.asarray(pre).astype(np.float32); al2 = p[..., 3:4] / 255
        un = np.where(al2 > 0, p[..., :3] / np.maximum(al2, 1e-6), 0)
        spr = Image.fromarray(np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8), 'RGBA')
        fr = bg.copy()
        # contact ellipse on the stone (S29 grammar: rx 0.62 / ry 0.26 cell)
        from PIL import ImageDraw
        sh = Image.new('RGBA', fr.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).ellipse((cx - 0.62 * cell, cy - 0.26 * cell, cx + 0.62 * cell, cy + 0.26 * cell), fill=(0, 0, 0, 110))
        fr.alpha_composite(sh)
        fr.alpha_composite(spr, (int(cx - tw / 2), int(cy - lift - th + 0.5 * th)))
        gif.append(fr)
    big = [g.resize((g.width * 4, g.height * 4), Image.NEAREST).convert('P', palette=Image.ADAPTIVE) for g in gif]
    sfx = '' if abs(scale - 1.3) < 1e-6 else f'-x{scale:g}'
    big[0].save(OUT + tag + sfx + '-board.gif', save_all=True, append_images=big[1:], duration=1000 // 24, loop=0, optimize=False)
    one = [g.convert('P', palette=Image.ADAPTIVE) for g in gif]
    one[0].save(OUT + tag + sfx + '-board-1x.gif', save_all=True, append_images=one[1:], duration=1000 // 24, loop=0)
    print(json.dumps({'tag': tag, 'loop_frames': n, 'drawn_diameter_css': round(dia, 1), 'scale': scale, 'gif': OUT + tag + sfx + '-board.gif'}))


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'gen':
        gen(sys.argv[2], sys.argv[3], sys.argv[4])
    elif cmd == 'key':
        keyframes(sys.argv[2])
    elif cmd == 'board':
        board(sys.argv[2])

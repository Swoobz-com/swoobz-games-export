"""rc_assemble.py -- raw renders -> ONE post -> V0 idle -> sheets (game size 128/111 and 2x 256/222) -> METRICS.json -> GIFs.

    python output/rig-compare-thief/tools/rc_assemble.py

Post: lift 1.45 / gamma 1.00 / bloom 0.55 / radius 7 on ALL THREE. The brief named --lift 1.22 --gamma 0.88 --bloom 0.4
(the S32 value in HANDOFF); re-posting V0's re-render with it misses the shipped frames by 2.97/255 mean, while this recipe
reproduces output/fal/thiefglb_s37{D,L,U} (the frames assets/player was built from) at 0.33/255 mean over all 36 frames.
"""
import os, json, glob, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from rc_postlib import post

RC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SM = os.path.dirname(os.path.dirname(RC))
POST = dict(lift=1.45, gamma=1.0, bloom=0.55, rad=7)
VERS = ('v0', 'v1', 'v2')
LABEL = {'v0': 'V0 CURRENT - root-only glide (shipped)', 'v1': 'V1 TRIPO H3.1 - hand-rigged', 'v2': 'V2 MESHY 7.1 - hand-rigged'}
DIRS = ('D', 'L', 'U')
CLIPS = {'walk': 12, 'idle': 27}
LANE = (0x61, 0x2c, 0x41)
ALIVE_BREATH = 0.03          # js/xlplay.js: sy *= 1 + 0.03 b, sx *= 1 - 0.6 * 0.03 b, pivot at the base


def frames_dir(v, clip, d): return os.path.join(RC, 'frames', v, clip, d)


# ------------------------------------------------------------------ 1. post (+ V0 idle = the engine's parked breath)
def do_post():
    for v in VERS:
        for clip in CLIPS:
            for d in DIRS:
                src = sorted(glob.glob(os.path.join(RC, 'render', v, clip, d, 'f[0-9][0-9][0-9].png')))
                if not src: continue
                od = frames_dir(v, clip, d); os.makedirs(od, exist_ok=True)
                for p in src: post(p, os.path.join(od, os.path.basename(p)), **POST)
    # V0 idle: the engine draws walk frame 0 and breathes it (sx, sy about the base) -- rebuilt here at 512
    for d in DIRS:
        f0 = Image.open(os.path.join(frames_dir('v0', 'walk', d), 'f000.png')).convert('RGBA')
        a = np.asarray(f0).astype(np.float32); al = a[..., 3:4] / 255
        pre = Image.fromarray(np.dstack([a[..., :3] * al, a[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA')
        ys, xs = np.where(a[..., 3] > 8); cx, base = (xs.min() + xs.max() + 1) / 2, ys.max() + 1
        od = frames_dir('v0', 'idle', d); os.makedirs(od, exist_ok=True)
        for i in range(CLIPS['idle']):
            b = math.sin(2 * math.pi * i / CLIPS['idle'])
            sy, sx = 1 + ALIVE_BREATH * b, 1 - ALIVE_BREATH * 0.6 * b
            # inverse affine: src = (dst - pivot) / s + pivot
            im = pre.transform(pre.size, Image.AFFINE, (1 / sx, 0, cx - cx / sx, 0, 1 / sy, base - base / sy), resample=Image.BICUBIC)
            p = np.asarray(im).astype(np.float32); a2 = p[..., 3:4] / 255
            un = np.where(a2 > 0, p[..., :3] / np.maximum(a2, 1e-6), 0)
            Image.fromarray(np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8), 'RGBA').save(os.path.join(od, 'f%03d.png' % i))
    print('post done')


# ------------------------------------------------------------------ 2. sheets
def load(v, clip, d):
    return [np.asarray(Image.open(p).convert('RGBA')) for p in sorted(glob.glob(os.path.join(frames_dir(v, clip, d), 'f*.png')))]


def premul_resize(rgba, size):
    f = rgba.astype(np.float32); al = f[..., 3:4] / 255
    pre = Image.fromarray(np.dstack([f[..., :3] * al, f[..., 3:4]]).clip(0, 255).astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    p = np.asarray(pre).astype(np.float32); al2 = p[..., 3:4] / 255
    un = np.where(al2 > 0, p[..., :3] / np.maximum(al2, 1e-6), 0)
    return np.dstack([un.clip(0, 255), p[..., 3:4]]).astype(np.uint8)


def common_bbox(frames):
    b = []
    for a in frames:
        ys, xs = np.where(a[..., 3] > 8); b.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    b = np.array(b); return int(b[:, 0].min()), int(b[:, 1].min()), int(b[:, 2].max()), int(b[:, 3].max())


def tiles(frames, bbox, box):
    fit = (box * 221 + 128) // 256                       # build-sheets.py's FIT/BOX ratio: 128 -> 111, 256 -> 221
    X0, Y0, X1, Y1 = bbox; side = max(X1 - X0, Y1 - Y0); s = fit / side
    tw, th = round((X1 - X0) * s), round((Y1 - Y0) * s)
    out = []
    for a in frames:
        t = premul_resize(a[Y0:Y1, X0:X1], (tw, th))
        cell = np.zeros((box, box, 4), np.uint8); ox, oy = (box - tw) // 2, (box - th) // 2
        cell[oy:oy + th, ox:ox + tw] = t; out.append(cell)
    return out, s


def build_sheets():
    info = {}
    os.makedirs(os.path.join(RC, 'sheets'), exist_ok=True)
    T = {}
    for v in VERS:
        for d in DIRS:
            fr = {c: load(v, c, d) for c in CLIPS}
            bb = common_bbox(fr['walk'] + fr['idle'])
            for c in CLIPS:
                for box in (128, 256):
                    t, s = tiles(fr[c], bb, box)
                    T[(v, c, d, box)] = t
                    Image.fromarray(np.hstack(t), 'RGBA').save(os.path.join(RC, 'sheets', '%s_%s_%s_%d.png' % (v, c, d, box)))
            info['%s_%s' % (v, d)] = {'common_bbox_512': bb, 'scale_128': round(111 / max(bb[2] - bb[0], bb[3] - bb[1]), 4)}
    print('sheets done')
    return T, info


# ------------------------------------------------------------------ 3. metrics
def mask(t): return t[..., 3] > 128


def centroid(m):
    ys, xs = np.nonzero(m); return np.array([xs.mean(), ys.mean()])


def iou(a, b): return float((a & b).sum() / max(1, (a | b).sum()))


def clip_metrics(t128, t256):
    ms = [mask(t) for t in t128]; n = len(ms)
    c = np.array([centroid(m) for m in ms])
    steps = np.array([np.linalg.norm(c[(i + 1) % n] - c[i]) for i in range(n)])          # includes the wrap last -> first
    ious = np.array([iou(ms[i], ms[(i + 1) % n]) for i in range(n)])
    inner, inner_d = steps[:-1], 1 - ious[:-1]
    acc = np.array([np.linalg.norm(c[(i + 1) % n] - 2 * c[i] + c[i - 1]) for i in range(n)])   # 2nd difference = jerkiness
    # tearing / black-sheet screen at 2x: near-black body pixels beyond the clip's own rest frame, and alpha holes
    flags, dark, holes = [], [], []
    for i, t in enumerate(t256):
        m = t[..., 3] > 200
        dk = float(((t[..., :3].max(2) < 40) & m).sum() / max(1, m.sum())); dark.append(dk)
        mm = mask(t); hl = int((ndimage.binary_fill_holes(mm) & ~mm).sum()); holes.append(hl)
    for i in range(n):
        if dark[i] - dark[0] > 0.015 or holes[i] > 4: flags.append(i)
    return {'centroid_step_px': {'max': round(float(steps.max()), 3), 'mean': round(float(steps.mean()), 3),
                                 'median_inner': round(float(np.median(inner)), 3)},
            'centroid_accel_px': {'max': round(float(acc.max()), 3), 'mean': round(float(acc.mean()), 3)},
            'centroid_travel_px': {'x': round(float(np.ptp(c[:, 0])), 3), 'y': round(float(np.ptp(c[:, 1])), 3)},
            'iou_consecutive': {'min': round(float(ious.min()), 4), 'mean': round(float(ious.mean()), 4)},
            'loop_seam': {'centroid_step_last_to_first': round(float(steps[-1]), 3),
                          'ratio_vs_neighbour_steps': round(float(steps[-1] / max(1e-6, 0.5 * (steps[-2] + steps[0]))), 3),
                          'accel_at_seam_vs_median_accel': round(float(max(acc[0], acc[-1]) / max(1e-6, np.median(acc))), 3),
                          'ratio_vs_median_step': round(float(steps[-1] / max(1e-6, np.median(inner))), 3),
                          'shape_change_last_to_first': round(float(1 - ious[-1]), 4),
                          'shape_ratio_vs_median': round(float((1 - ious[-1]) / max(1e-6, np.median(inner_d))), 3)},
            'tear_screen': {'flagged_frames': flags, 'dark_frac_range': [round(min(dark), 4), round(max(dark), 4)],
                            'max_hole_px_2x': int(max(holes))}}


def lab(rgb):
    c = np.asarray(rgb, np.float64) / 255
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = M @ c / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])


def cloak_colour(t):
    rgb = t[..., :3].astype(np.float64) / 255; m = t[..., 3] > 200
    mx, mn = rgb.max(2), rgb.min(2); s = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hue = np.degrees(np.arctan2(np.sqrt(3) * (g - b), 2 * r - g - b)) % 360
    sel = m & (hue > 10) & (hue < 45) & (s > 0.35) & (mx > 0.35)
    return np.median(t[..., :3][sel], axis=0) if sel.any() else np.array([0, 0, 0])


def on_model(t128_d0, ref):
    def wh(t):
        ys, xs = np.where(t[..., 3] > 128); return (xs.max() - xs.min() + 1) / (ys.max() - ys.min() + 1)
    col, rcol = cloak_colour(t128_d0), cloak_colour(ref)
    cy = int(((t128_d0[..., 0] < 120) & (t128_d0[..., 1] > 160) & (t128_d0[..., 2] > 160) & (t128_d0[..., 3] > 128)).sum())
    return {'wh_ratio': round(float(wh(t128_d0)), 3), 'wh_ratio_approved': round(float(wh(ref)), 3),
            'cloak_median_rgb': [int(x) for x in col], 'cloak_median_rgb_approved': [int(x) for x in rcol],
            'cloak_deltaE76': round(float(np.linalg.norm(lab(col) - lab(rcol))), 2),
            'cyan_visor_px_128': cy, 'cyan_visor_present': cy >= 3}


def metrics(T, info):
    ref = np.asarray(Image.open(os.path.join(SM, 'assets', 'skins', 'thief', 'front_approved_256.png')).convert('RGBA'))
    ref = premul_resize(ref, (ref.shape[1] * 111 // max(ref.shape[:2]), ref.shape[0] * 111 // max(ref.shape[:2])))
    face = {v: json.load(open(os.path.join(RC, 'rig', v + '_face.json'))) for v in ('v1', 'v2')}
    M = {'_readme': {
        'size': 'game size = 128 box / 111 fit (assets/player/manifest.json); tear screen runs at 2x (256 box)',
        'centroid': 'silhouette (alpha>128) centroid; step = |c[i+1]-c[i]| incl. the wrap; accel = |c[i+1]-2c[i]+c[i-1]|',
        'loop_seam': 'ratio_vs_neighbour_steps = last->first step / mean of the two steps either side of it (1.0 = the seam moves like any other frame; a sinusoid loop crosses its fastest point at the seam, so the median ratio over-reads); accel_at_seam = the 2nd difference at the wrap / median 2nd difference',
        'tear_screen': 'frame flagged when near-black body px exceed the clip rest frame by 1.5 % of the body, or alpha holes > 4 px at 2x',
        'post': POST, 'fps': 24, 'walk_frames': 12, 'idle_frames': 27}}
    for v in VERS:
        M[v] = {'label': LABEL[v], 'clips': {}}
        for c in CLIPS:
            for d in DIRS:
                M[v]['clips']['%s_%s' % (c, d)] = clip_metrics(T[(v, c, d, 128)], T[(v, c, d, 256)])
        M[v]['on_model_D_rest'] = on_model(T[(v, 'walk', 'D', 128)][0], ref)
        if v in face: M[v]['on_model_D_rest'].update(face[v])
        M[v]['sheet_bbox'] = {d: info['%s_%s' % (v, d)] for d in DIRS}
        cl = M[v]['clips'].values()
        M[v]['summary'] = {
            'walk_step_max': max(M[v]['clips']['walk_' + d]['centroid_step_px']['max'] for d in DIRS),
            'walk_accel_max': max(M[v]['clips']['walk_' + d]['centroid_accel_px']['max'] for d in DIRS),
            'walk_iou_min': min(M[v]['clips']['walk_' + d]['iou_consecutive']['min'] for d in DIRS),
            'walk_iou_mean': round(float(np.mean([M[v]['clips']['walk_' + d]['iou_consecutive']['mean'] for d in DIRS])), 4),
            'walk_seam_ratio_max': max(M[v]['clips']['walk_' + d]['loop_seam']['ratio_vs_neighbour_steps'] for d in DIRS),
            'walk_seam_accel_ratio_max': max(M[v]['clips']['walk_' + d]['loop_seam']['accel_at_seam_vs_median_accel'] for d in DIRS),
            'idle_step_max': max(M[v]['clips']['idle_' + d]['centroid_step_px']['max'] for d in DIRS),
            'idle_iou_min': min(M[v]['clips']['idle_' + d]['iou_consecutive']['min'] for d in DIRS),
            'idle_seam_ratio_max': max(M[v]['clips']['idle_' + d]['loop_seam']['ratio_vs_neighbour_steps'] for d in DIRS),
            'tear_frames_flagged': sum(len(x['tear_screen']['flagged_frames']) for x in cl),
            'frames_total': sum(CLIPS[c] for c in CLIPS) * len(DIRS)}
    json.dump(M, open(os.path.join(RC, 'METRICS.json'), 'w'), indent=2)
    print('metrics done'); return M


# ------------------------------------------------------------------ 4. GIFs (on the lane colour, 2x, 108 frames = lcm(12, 27))
def cell(t, label=None):
    bg = Image.new('RGBA', (t.shape[1], t.shape[0]), LANE + (255,)); bg.alpha_composite(Image.fromarray(t, 'RGBA'))
    return bg


def gifs(T):
    os.makedirs(os.path.join(RC, 'gif'), exist_ok=True)
    N, B, H = 108, 256, 22
    for v in VERS:
        cols = [('walk', 'D'), ('walk', 'L'), ('walk', 'U'), ('idle', 'D')]
        fr = []
        for i in range(N):
            im = Image.new('RGB', (B * len(cols), B + H), LANE); dr = ImageDraw.Draw(im)
            dr.text((6, 5), LABEL[v] + '   walk D / L / U  +  idle D   (2x, 24 fps)', fill=(255, 230, 200))
            for k, (c, d) in enumerate(cols):
                seq = T[(v, c, d, 256)]; im.paste(cell(seq[i % len(seq)]).convert('RGB'), (k * B, H))
            fr.append(im)
        fr[0].save(os.path.join(RC, 'gif', v + '.gif'), save_all=True, append_images=fr[1:], duration=42, loop=0, optimize=False)
    cols = [('walk', 'L'), ('walk', 'D'), ('idle', 'D')]
    fr = []
    for i in range(N):
        im = Image.new('RGB', (B * len(cols), len(VERS) * (B + H)), LANE); dr = ImageDraw.Draw(im)
        for r, v in enumerate(VERS):
            dr.text((6, r * (B + H) + 5), LABEL[v] + '   walk L | walk D | idle D', fill=(255, 230, 200))
            for k, (c, d) in enumerate(cols):
                seq = T[(v, c, d, 256)]; im.paste(cell(seq[i % len(seq)]).convert('RGB'), (k * B, r * (B + H) + H))
        fr.append(im)
    fr[0].save(os.path.join(RC, 'gif', 'COMBINED_side_by_side.gif'), save_all=True, append_images=fr[1:], duration=42, loop=0, optimize=False)
    print('gifs done')


def contact(T):
    """Every rendered frame at 2x on the lane, one row per clip/dir, for LOOKING at tears."""
    for v in VERS:
        rows = [(c, d) for c in CLIPS for d in DIRS]
        im = Image.new('RGB', (27 * 128, len(rows) * 128), LANE)
        for r, (c, d) in enumerate(rows):
            for i, t in enumerate(T[(v, c, d, 256)]):
                im.paste(cell(t).convert('RGB').resize((128, 128), Image.LANCZOS), (i * 128, r * 128))
        im.save(os.path.join(RC, 'gif', 'contact_%s.png' % v))


if __name__ == '__main__':
    do_post()
    T, info = build_sheets()
    metrics(T, info)
    gifs(T)
    contact(T)

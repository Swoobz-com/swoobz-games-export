"""PROOF ROUND 3c: = proof-r3b focus.py relabelled (lanes R2 | R3c; the repair sheet R3 | R3c with the two r3c spots).
PROOF ROUND 3b: proof-r3 focus.py with lanes R2 | R3b.
PROOF ROUND 3 · the three FOCUSED clips (spec v4 §3) + the side-profile eye card.
(a) cloak-edge repair: every thief-main frame where the R2 lane shows a detached island (my instrument on proof-r2's own post-passed
    frames: alpha >= 64 or >= 128 component other than the figure; gateotty counted 109 / 71 frames), R2 | R3 at the same frame:
    stills = the 1x frame x8 nearest AND the 12x hi-res chest crop with every alpha >= 64 island tinted red; plus a 3x loop of the side
    walk cropped on the chest (native 3x, shown x4 nearest).
(b) the stop: thief-main k190-k236 (stop at k201) R2 | R3 at 1x and 3x (the page plays it and I-8, I-6 at 0.5x by default).
(c) the turn with the look-ahead: thief-main k130-k166 R2 | R3 (the page adds I-5 and I-15), lead printed in the frame.
usage: python focus.py <scratch>
"""
import json, sys, shutil, subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
import compose as C

PROOF = C.PROOF
BUILD = PROOF / 'build'
OUT = PROOF / 'focus'
SS = 12


def islands_mask(a, th):
    m = a >= th
    lab, n = ndi.label(m, structure=np.ones((3, 3)))
    if n < 2:
        return np.zeros_like(m)
    sz = ndi.sum(m, lab, range(1, n + 1))
    return m & (lab != int(np.argmax(sz)) + 1)


def load(rig, pid):
    return np.asarray(Image.open(C.TMP / C.RIGC[rig]['dir'] / f'{pid}.png').convert('RGBA'))


def chest_crop(rig, pid, box=(-22, 4, 34, 6)):
    """root-relative game px box (x_left, x_right, y_up, y_down) of the front half of the side figure."""
    g = C.RIGC[rig]; a = load(rig, pid)
    x0, x1 = int((g['rx'] + box[0]) * SS), int((g['rx'] + box[1]) * SS)
    y0, y1 = int((g['ry'] - box[2]) * SS), int((g['ry'] + box[3]) * SS)
    return a[y0:y1, x0:x1]


def on_dark(a, bg=(34, 40, 34)):
    al = a[..., 3:4].astype(np.float32) / 255
    return (a[..., :3] * al + np.array(bg) * (1 - al)).astype(np.uint8)


def hi_res_tile(a, mag=1.0):
    rgb = on_dark(a)
    isl = islands_mask(a[..., 3], 64)
    rgb[isl] = (255, 30, 30)
    ring = ndi.binary_dilation(isl, iterations=6) & ~ndi.binary_dilation(isl, iterations=4)
    rgb[ring] = (255, 60, 60)
    im = Image.fromarray(rgb)
    return im.resize((int(im.width * mag), int(im.height * mag)), Image.LANCZOS) if mag != 1 else im, int(isl.sum())


def x8_tile(a):
    f = SS
    h, w = a.shape[0] // f * f, a.shape[1] // f * f
    x = a[:h, :w].astype(np.float32) / 255
    pm = np.concatenate([x[..., :3] * x[..., 3:], x[..., 3:]], -1).reshape(h // f, f, w // f, f, 4).mean((1, 3))
    al = pm[..., 3:]; rgb = np.where(al > 1e-6, pm[..., :3] / np.maximum(al, 1e-6), 0)
    g = (np.concatenate([rgb, al], -1) * 255).astype(np.uint8)
    im = Image.fromarray(on_dark(g))
    return im.resize((im.width * 8, im.height * 8), Image.NEAREST)


def cloak_edge():
    t = C.TL['thief-main']
    r2, r3 = t['panels']['R2'], t['panels']['R3c']
    rows = []
    for k, (a, b) in enumerate(zip(r2, r3)):
        if a['view'] != 'S':
            continue
        al2 = load('thief_r2', a['pid'])[..., 3]; al3 = load('thief', b['pid'])[..., 3]
        i2 = (int(islands_mask(al2, 64).sum()), int(islands_mask(al2, 128).sum()))
        i3 = (int(islands_mask(al3, 64).sum()), int(islands_mask(al3, 128).sum()))
        if i2[0] or i2[1]:
            rows.append({'k': k, 'state_R2': a['state'], 'state_R3c': b['state'], 'pid_R2': a['pid'], 'pid_R3c': b['pid'],
                         'R2_island_px_a64_a128': i2, 'R3c_island_px_a64_a128': i3})
    res = {'frames_with_R2_island': len(rows), 'frames_R2_a64': sum(1 for r in rows if r['R2_island_px_a64_a128'][0]),
           'frames_R2_a128': sum(1 for r in rows if r['R2_island_px_a64_a128'][1]),
           'same_frames_R3c_a64': sum(1 for r in rows if r['R3c_island_px_a64_a128'][0]), 'same_frames_R3c_a128': sum(1 for r in rows if r['R3c_island_px_a64_a128'][1]),
           'note': 'my instrument on the side-view frames of thief-main (gateotty R2: 109 / 71 frames incl. every view); R3c on the SAME frames',
           'rows': rows}
    (BUILD / 'focus-cloak-edge.json').write_text(json.dumps(res, indent=1))
    # stills: distinct R2 poses, the largest islands first, max 8
    seen, pick = set(), []
    for r in sorted(rows, key=lambda r: -r['R2_island_px_a64_a128'][0]):
        if r['pid_R2'] not in seen:
            seen.add(r['pid_R2']); pick.append(r)
        if len(pick) == 8:
            break
    pick.sort(key=lambda r: r['k'])
    tiles = []
    for r in pick:
        c2, c3 = chest_crop('thief_r2', r['pid_R2']), chest_crop('thief', r['pid_R3c'])
        t2, n2 = hi_res_tile(c2, 0.5); t3, n3 = hi_res_tile(c3, 0.5)
        tiles.append((r, x8_tile(c2), x8_tile(c3), t2, t3, n2, n3))
    fnt = C.font(16)
    tw = max(sum(x.width for x in t[1:5]) + 50 for t in tiles); th = max(max(x.height for x in t[1:5]) for t in tiles) + 44
    sheet = Image.new('RGB', (tw + 200, 96 + th * len(tiles)), (12, 10, 14))
    d = ImageDraw.Draw(sheet)
    for i, line in enumerate(('CLOAK EDGE · thief-main frames where R2 shows a detached island (front half of the side figure)',
                              'per row: R2 1x x8 nearest | R3c 1x x8 nearest | R2 hi-res 12x (shown 6x) | R3c hi-res 12x (shown 6x)',
                              'every alpha >= 64 island filled RED with a red ring · R3c = the export json, raw')):
        d.text((8, 6 + 26 * i), line, fill=(235, 225, 210), font=C.font(18))
    y = 96
    for r, a2, a3, h2, h3, n2, n3 in tiles:
        x = 8
        for im, lab in ((a2, 'R2 1x'), (a3, 'R3c 1x'), (h2, f'R2 12x isl {n2}'), (h3, f'R3c 12x isl {n3}')):
            sheet.paste(im, (x, y + 22)); d.text((x, y + 2), f'k{r["k"]} {lab}', fill=(160, 200, 230), font=fnt); x += im.width + 12
        d.text((x, y + 24), r['state_R2'][:28], fill=(240, 235, 225), font=fnt)
        y += th
    OUT.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / 'cloak-edge-stills.png', optimize=True)
    # 3x loop of the side walk cropped on the chest (native 3x = hi-res / 4, shown x4 nearest)
    walk = [k for k, (a, b) in enumerate(zip(r2, r3)) if a['state'].startswith(('walk L', 'start')) and b['state'].startswith(('walk L', 'start'))]
    fd = C.TMP / 'comp' / 'cloak3x'
    if fd.exists(): shutil.rmtree(fd)
    fd.mkdir(parents=True)
    for i, k in enumerate(walk):
        ims = []
        for rig, rec in (('thief_r2', r2[k]), ('thief', r3[k])):
            c = chest_crop(rig, rec['pid']).astype(np.float32) / 255
            f = 4; h, w = c.shape[0] // f * f, c.shape[1] // f * f
            pm = np.concatenate([c[:h, :w, :3] * c[:h, :w, 3:], c[:h, :w, 3:]], -1).reshape(h // f, f, w // f, f, 4).mean((1, 3))
            al = pm[..., 3:]; rgb = np.where(al > 1e-6, pm[..., :3] / np.maximum(al, 1e-6), 0)
            g = (np.concatenate([rgb, al], -1) * 255).astype(np.uint8)
            im = Image.fromarray(on_dark(g)); ims.append(im.resize((im.width * 4, im.height * 4), Image.NEAREST))
        W = ims[0].width * 2 + 30; H = ims[0].height + 40; W += W % 2; H += H % 2
        fr = Image.new('RGB', (W, H), (12, 10, 14)); d = ImageDraw.Draw(fr)
        fr.paste(ims[0], (10, 34)); fr.paste(ims[1], (20 + ims[0].width, 34))
        d.text((10, 6), f'R2 | R3c · side walk, chest crop · native 3x shown x4 nearest · k={k} {r3[k]["state"][:30]}', fill=(235, 225, 210), font=C.font(18))
        fr.save(fd / f'f_{i:04d}.png', compress_level=1)
    C.encode('focus-cloak-3x', fd, 3)
    shutil.rmtree(fd)
    return res


def eye_card():
    r2f = json.loads((PROOF.parent / 'proof-r2' / 'build' / 'face-card-poses.json').read_text())['thief']
    r3f = json.loads((BUILD / 'face-card-poses.json').read_text())['thief']
    items = [('thief_r2', next(f['pid'] for f in r2f if 'profile' in f['label']), 'R2 profile (walk W1)'),
             ('thief', next(f['pid'] for f in r3f if 'profile (walk W1)' in f['label']), 'R3c profile (walk W1)'),
             ('thief', next(f['pid'] for f in r3f if 'profile (walk W3)' in f['label']), 'R3c profile (walk W3)'),
             ('thief', next(f['pid'] for f in r3f if 'LA 3/4' in f['label']), 'R3c look-ahead 3/4 (LA-S-cam)')]
    head = (-20, 14, 52, -14)
    fnt = C.font(16)
    tiles = []
    for rig, pid, lab in items:
        c = chest_crop(rig, pid, head)
        tiles.append((lab, x8_tile(c), Image.fromarray(on_dark(c)).resize((c.shape[1] // 2, c.shape[0] // 2), Image.LANCZOS)))
    W = sum(max(a.width, b.width) + 16 for _, a, b in tiles) + 16
    H = 40 + max(a.height for _, a, _ in tiles) + max(b.height for _, _, b in tiles) + 60
    sheet = Image.new('RGB', (W, H), (12, 10, 14)); d = ImageDraw.Draw(sheet)
    d.text((8, 8), 'SIDE-PROFILE EYE CARD · top: the 1x game frame x8 nearest · bottom: 12x hi-res (shown at 6x) · R3c = the export json, raw',
           fill=(235, 225, 210), font=C.font(18))
    x = 16
    for lab, a, b in tiles:
        d.text((x, 34), lab, fill=(160, 200, 230), font=fnt)
        sheet.paste(a, (x, 56)); sheet.paste(b, (x, 60 + a.height + 20))
        x += max(a.width, b.width) + 16
    sheet.save(OUT / 'eye-card.png', optimize=True)


def _marks(b, pid, bit):
    import math
    a = b.alpha(pid)
    isl = np.zeros(a.shape, bool)
    for th in (64, 128):
        isl |= islands_mask(a, th)
    b128, b64, top, flags = b.bits(pid)
    m = a >= 128
    fl = m & ~ndi.binary_erosion(m) & ((flags & bit) > 0)
    LA = {'hood-34', 'hood-34-left', 'hood-34-notip', 'visor-34', 'visor-34-left', 'visor-clip-34', 'visor-clip-34-left'}
    ex = [b.sidx[sl] for sl, an in b.rec[pid].get('atts', {}).items() if an in LA and sl in b.sidx]   # swapped look-ahead heads: no rest texels
    if ex:
        fl &= ~np.isin(top, ex)
    lab, n = ndi.label(fl, structure=np.ones((3, 3)))
    cut = np.zeros(a.shape, bool); runs = []
    for i in range(1, n + 1):
        ys, xs = np.nonzero(lab == i)
        if len(xs) < 2 * SS: continue
        Q = np.stack([xs, ys], 1).astype(float); Q -= Q.mean(0)
        u, sv, vt = np.linalg.svd(Q, full_matrices=False)
        ext = np.ptp(Q @ vt[0]) / SS; rms = sv[1] / math.sqrt(len(Q)) / SS
        if ext >= 2.0 and rms <= 1.0 / SS:
            cut |= lab == i; runs.append(round(float(ext), 2))
    return isl, cut, runs


def repair_sheet(spots):
    """R3 | R3c at the same state: 1x x8 nearest and a 12x crop (shown 4x) around the repaired place; red = detached island (alpha >= 64 or
    >= 128), orange = straight cut run (R3: r3's rest-only top-slot flag; R3c: the R9 rest+idle flag)."""
    import metrics as M
    b3, bb = M.Batch(C.TMP / 'r3ref'), M.Batch(C.TMP / 'ex_thief')
    fnt = C.font(16)
    rows = []
    for sp in spots:
        tiles = []
        for tag, b, pid, bit in (('R3', b3, sp['r3'], 2), ('R3c', bb, sp['r3c'], 4)):
            rgba = b.rgba(pid); isl, cut, runs = _marks(b, pid, bit)
            ex = (b.mask(pid, ['S_stub-L']) & ~b.mask(pid, ['S_stub-L', 'S_stub-R', 'bounds_anchor'], exclude=True)) if sp.get('arm') else np.zeros_like(isl)
            tiles.append((tag, rgba, isl, cut, runs, pid, ex))
        # crop centre: the marks of either column, else the figure centre
        allm = np.zeros(tiles[0][1].shape[:2], bool)
        for t in tiles: allm |= (t[6] if sp.get('arm') else (t[2] | t[3]))
        if allm.any():
            ys, xs = np.nonzero(allm)
        else:                                        # no mark in either column: centre on the near stub (the A7 spot) or the figure
            st = bb.mask(sp['r3c'], ['S_stub-L']) if 'S_stub-L' in bb.sidx else np.zeros_like(allm)
            ys, xs = np.nonzero(st) if st.any() else np.nonzero(tiles[1][1][..., 3] > 128)
        cy, cx = int(np.median(ys)), int(np.median(xs))
        y0, x0 = max(0, cy - 60), max(0, cx - 60)
        ims = []
        for tag, rgba, isl, cut, runs, pid, ex in tiles:
            g = C.RIGC['thief']; x0f, x1f = int((g['rx'] - 24) * SS), int((g['rx'] + 24) * SS); y0f, y1f = int((g['ry'] - 54) * SS), int((g['ry'] + 4) * SS)
            ims.append((f'{tag} 1x x8', x8_tile(rgba[y0f:y1f, x0f:x1f])))
        for tag, rgba, isl, cut, runs, pid, ex in tiles:
            rgb = on_dark(rgba).copy(); rgb[isl] = (255, 30, 30); rgb[cut] = (255, 150, 0); rgb[ex] = (255, 0, 255)
            what = 'cut' if tag == 'R3' else 'hidden-edge run'
            arm = f' arm out {int(ex.sum())} hi-res px' if sp.get('arm') else ''
            c = Image.fromarray(rgb[y0:y0 + 120, x0:x0 + 120]); ims.append((f'{tag} 12x x4 isl {int(isl.sum())} {what} {runs}{arm}', c.resize((c.width * 4, c.height * 4), Image.NEAREST)))
        rows.append((sp, ims))
    W = max(sum(im.width + 12 for _, im in r) for _, r in rows) + 16
    H = 70 + sum(max(im.height for _, im in r) + 64 for _, r in rows)
    sheet = Image.new('RGB', (W, H), (12, 10, 14)); d = ImageDraw.Draw(sheet)
    d.text((8, 8), 'WHAT ROUNDS 3b + 3c REPAIRED · R3 | R3c, same state · 1x game frame x8 nearest, then a 12x crop x4 nearest', fill=(235, 225, 210), font=C.font(20))
    d.text((8, 36), 'red = detached island (alpha >= 64 / 128) · orange = straight run on an edge hidden at rest (R3: rest only) / at rest AND idle (R3c, R9; a run with the painted rim is outline, R11) · magenta = near-arm px outside the figure',
           fill=(235, 225, 210), font=C.font(16))
    y = 70
    for sp, ims in rows:
        d.text((8, y), f"{sp['label']}: {sp['why']}", fill=(255, 220, 150), font=C.font(17))
        x = 8
        for lab, im in ims:
            d.text((x, y + 24), lab, fill=(160, 200, 230), font=fnt); sheet.paste(im, (x, y + 44)); x += im.width + 12
        y += max(im.height for _, im in ims) + 64
    sheet.save(OUT / 'repair-r3-vs-r3c.png', optimize=True)
    return [dict(sp, R3_marks=None) for sp in spots]


def main():
    C.init()
    OUT.mkdir(parents=True, exist_ok=True)
    res = cloak_edge()
    print('cloak edge', {k: v for k, v in res.items() if k != 'rows'})
    meta = json.loads((BUILD / 'videos.json').read_text()) if (BUILD / 'videos.json').exists() else {}
    t = C.TL['thief-main']
    kr = next(r['k'] for r in t['panels']['R3c'] if any(e[0] == 'release' for e in r['events']))
    kl = next(r['k'] for r in t['panels']['R3c'] if 'LA' in r.get('marks', []))
    meta['focus-stop-main'] = C.make_video('thief-main', t, kr - 11, kr + 36, title=f'FOCUS (b) · the stop · thief-main k{kr - 11}-k{kr + 35} · release at k{kr} · R2 | R3c · ' + C.TAG,
                                           out_name='focus-stop-main')
    meta['focus-turn-main'] = C.make_video('thief-main', t, kl - 13, kl + 23, title=f'FOCUS (c) · the turn with the look-ahead · thief-main k{kl - 13}-k{kl + 22} · R2 | R3c · ' + C.TAG,
                                           out_name='focus-turn-main')
    meta['focus-cloak-3x'] = {'frames': None, 'note': '3x chest crop loop of the side walk, R2 | R3c'}
    (BUILD / 'videos.json').write_text(json.dumps(meta, indent=1))
    eye_card()
    ri = json.loads((BUILD / 'render-identity.json').read_text())
    if (C.TMP / 'r3ref' / 'stats.json').exists():
        repair_sheet(ri['controls']['repair_spots'])


if __name__ == '__main__':
    main()

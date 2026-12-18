"""PROOF ROUND 3 · the three FOCUSED clips (spec v4 §3) + the side-profile eye card.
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
    r2, r3 = t['panels']['R2'], t['panels']['R3']
    rows = []
    for k, (a, b) in enumerate(zip(r2, r3)):
        if a['view'] != 'S':
            continue
        al2 = load('thief_r2', a['pid'])[..., 3]; al3 = load('thief', b['pid'])[..., 3]
        i2 = (int(islands_mask(al2, 64).sum()), int(islands_mask(al2, 128).sum()))
        i3 = (int(islands_mask(al3, 64).sum()), int(islands_mask(al3, 128).sum()))
        if i2[0] or i2[1]:
            rows.append({'k': k, 'state_R2': a['state'], 'state_R3': b['state'], 'pid_R2': a['pid'], 'pid_R3': b['pid'],
                         'R2_island_px_a64_a128': i2, 'R3_island_px_a64_a128': i3})
    res = {'frames_with_R2_island': len(rows), 'frames_R2_a64': sum(1 for r in rows if r['R2_island_px_a64_a128'][0]),
           'frames_R2_a128': sum(1 for r in rows if r['R2_island_px_a64_a128'][1]),
           'same_frames_R3_a64': sum(1 for r in rows if r['R3_island_px_a64_a128'][0]), 'same_frames_R3_a128': sum(1 for r in rows if r['R3_island_px_a64_a128'][1]),
           'note': 'my instrument on the side-view frames of thief-main (gateotty R2: 109 / 71 frames incl. every view); R3 on the SAME frames',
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
        c2, c3 = chest_crop('thief_r2', r['pid_R2']), chest_crop('thief', r['pid_R3'])
        t2, n2 = hi_res_tile(c2, 0.5); t3, n3 = hi_res_tile(c3, 0.5)
        tiles.append((r, x8_tile(c2), x8_tile(c3), t2, t3, n2, n3))
    fnt = C.font(16)
    tw = max(sum(x.width for x in t[1:5]) + 50 for t in tiles); th = max(max(x.height for x in t[1:5]) for t in tiles) + 44
    sheet = Image.new('RGB', (tw + 200, 96 + th * len(tiles)), (12, 10, 14))
    d = ImageDraw.Draw(sheet)
    for i, line in enumerate(('CLOAK EDGE · thief-main frames where R2 shows a detached island (front half of the side figure)',
                              'per row: R2 1x x8 nearest | R3 1x x8 nearest | R2 hi-res 12x (shown 6x) | R3 hi-res 12x (shown 6x)',
                              'every alpha >= 64 island filled RED with a red ring · R3 = the export json, raw')):
        d.text((8, 6 + 26 * i), line, fill=(235, 225, 210), font=C.font(18))
    y = 96
    for r, a2, a3, h2, h3, n2, n3 in tiles:
        x = 8
        for im, lab in ((a2, 'R2 1x'), (a3, 'R3 1x'), (h2, f'R2 12x isl {n2}'), (h3, f'R3 12x isl {n3}')):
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
        d.text((10, 6), f'R2 | R3 · side walk, chest crop · native 3x shown x4 nearest · k={k} {r3[k]["state"][:30]}', fill=(235, 225, 210), font=C.font(18))
        fr.save(fd / f'f_{i:04d}.png', compress_level=1)
    C.encode('focus-cloak-3x', fd, 3)
    shutil.rmtree(fd)
    return res


def eye_card():
    r2f = json.loads((PROOF.parent / 'proof-r2' / 'build' / 'face-card-poses.json').read_text())['thief']
    r3f = json.loads((BUILD / 'face-card-poses.json').read_text())['thief']
    items = [('thief_r2', next(f['pid'] for f in r2f if 'profile' in f['label']), 'R2 profile (walk W1)'),
             ('thief', next(f['pid'] for f in r3f if 'profile (walk W1)' in f['label']), 'R3 profile (walk W1)'),
             ('thief', next(f['pid'] for f in r3f if 'profile (walk W3)' in f['label']), 'R3 profile (walk W3)'),
             ('thief', next(f['pid'] for f in r3f if 'LA 3/4' in f['label']), 'R3 look-ahead 3/4 (LA-S-cam)')]
    head = (-20, 14, 52, -14)
    fnt = C.font(16)
    tiles = []
    for rig, pid, lab in items:
        c = chest_crop(rig, pid, head)
        tiles.append((lab, x8_tile(c), Image.fromarray(on_dark(c)).resize((c.shape[1] // 2, c.shape[0] // 2), Image.LANCZOS)))
    W = sum(max(a.width, b.width) + 16 for _, a, b in tiles) + 16
    H = 40 + max(a.height for _, a, _ in tiles) + max(b.height for _, _, b in tiles) + 60
    sheet = Image.new('RGB', (W, H), (12, 10, 14)); d = ImageDraw.Draw(sheet)
    d.text((8, 8), 'SIDE-PROFILE EYE CARD · top: the 1x game frame x8 nearest · bottom: 12x hi-res (shown at 6x) · R3 = the export json, raw',
           fill=(235, 225, 210), font=C.font(18))
    x = 16
    for lab, a, b in tiles:
        d.text((x, 34), lab, fill=(160, 200, 230), font=fnt)
        sheet.paste(a, (x, 56)); sheet.paste(b, (x, 60 + a.height + 20))
        x += max(a.width, b.width) + 16
    sheet.save(OUT / 'eye-card.png', optimize=True)


def main():
    C.init()
    OUT.mkdir(parents=True, exist_ok=True)
    res = cloak_edge()
    print('cloak edge', {k: v for k, v in res.items() if k != 'rows'})
    meta = json.loads((BUILD / 'videos.json').read_text()) if (BUILD / 'videos.json').exists() else {}
    t = C.TL['thief-main']
    kr = next(r['k'] for r in t['panels']['R3'] if any(e[0] == 'release' for e in r['events']))
    kl = next(r['k'] for r in t['panels']['R3'] if 'LA' in r.get('marks', []))
    meta['focus-stop-main'] = C.make_video('thief-main', t, kr - 11, kr + 36, title=f'FOCUS (b) · the stop · thief-main k{kr - 11}-k{kr + 35} · release at k{kr} · R2 | R3 · ' + C.TAG,
                                           out_name='focus-stop-main')
    meta['focus-turn-main'] = C.make_video('thief-main', t, kl - 13, kl + 23, title=f'FOCUS (c) · the turn with the look-ahead · thief-main k{kl - 13}-k{kl + 22} · R2 | R3 · ' + C.TAG,
                                           out_name='focus-turn-main')
    meta['focus-cloak-3x'] = {'frames': None, 'note': '3x chest crop loop of the side walk, R2 | R3'}
    (BUILD / 'videos.json').write_text(json.dumps(meta, indent=1))
    eye_card()


if __name__ == '__main__':
    main()

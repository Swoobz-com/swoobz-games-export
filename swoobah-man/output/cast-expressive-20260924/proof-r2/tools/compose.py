"""PROOF ROUND 2 (= proof-v1 compose.py + the R2 labels and panels): composite every timeline onto the real board plate at 1x (22.5 game px per tile) and 3x, 60 fps.

* Board: characterpacman/board-plate-XL.png, cropped around the lane (+1 cell margin, + figure headroom), scaled so the MEDIAN
  cellPx of the lane's cells (boardxl.js cellSize, headless) is 22.5 px at 1x / 67.5 px at 3x. The figures use one fixed scale
  (22.5 px per tile); lane cells vary a little with the plate's perspective (printed per video).
* Characters: the 12 px/game-px renders (render_frames.mjs), placed with sub-pixel accuracy (shift at 12x, then a premultiplied
  box average /12 for 1x or /4 for 3x): both scales are rendered natively, never upscaled from 1x.
* Contact shadow ON (s41Shadow: ellipse 0.62 x 0.26 cells centred 0.26 cells below the root, rgba(0,0,0,0.42)); nothing else.
* LIVE lanes: today's 128-px sheets drawn as the engine does (box 2*R cells, centred LIFT cells above the cell centre).
usage: python compose.py <scratch> [video-name ...]
"""
import json, math, sys, subprocess, shutil
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
SM = PROOF.parents[2]
TMP = Path(sys.argv[1])
ONLY = [a for a in sys.argv[2:] if not a.startswith('--')]
CONTACT_ONLY = '--contact-only' in sys.argv
BUILD = PROOF / 'build'
TL = json.loads((BUILD / 'timeline.json').read_text())
CTL = json.loads((BUILD / 'control.json').read_text())
GEOM = json.loads((TMP / 'board_geom.json').read_text())
CELL = {(c, r): (x, y, s) for c, r, x, y, s in GEOM['cells']}
PLATE = np.asarray(Image.open(SM / 'characterpacman' / 'board-plate-XL.png').convert('RGBA')).astype(np.float32) / 255.0
FR = TMP / 'frames'
SS = 12
TILE = 22.5
RIGC = {'thief': dict(W=84, H=86, rx=42, ry=74), 'cyan': dict(W=90, H=90, rx=45, ry=76)}
FFMPEG = shutil.which('ffmpeg')
OUTV = PROOF / 'video'
OUTS = PROOF / 'strips'


def font(sz):
    for f in ('C:/Windows/Fonts/seguisym.ttf', 'C:/Windows/Fonts/arialbd.ttf', 'C:/Windows/Fonts/arial.ttf'):
        try:
            return ImageFont.truetype(f, sz)
        except OSError:
            pass
    return ImageFont.load_default()


def premul(a):
    out = a.copy(); out[..., :3] *= out[..., 3:4]; return out


def over(dst, src):
    """premultiplied src over premultiplied dst"""
    return src + dst * (1 - src[..., 3:4])


def box(a, f):
    h, w = a.shape[0] // f * f, a.shape[1] // f * f
    return a[:h, :w].reshape(h // f, f, w // f, f, 4).mean(axis=(1, 3))


_sprite_cache = {}


def geo(rig):
    return RIGC[rig.split('_')[0]]


def sprite(rig, pid, flip):
    key = (rig, pid, flip)
    if key not in _sprite_cache:
        a = np.asarray(Image.open(FR / rig / f'{pid}.png').convert('RGBA')).astype(np.float32) / 255.0
        a = premul(a)
        if flip:
            a = a[:, ::-1].copy()
        if len(_sprite_cache) > 600:
            _sprite_cache.clear()
        _sprite_cache[key] = a
    return _sprite_cache[key]


def place(canvas, spr, X, Y, rx_hi, ry_hi, Z):
    """spr = premult hi-res (SS px per game px) with the root at (rx_hi, ry_hi); root lands at canvas (X, Y) (output px, float)."""
    f = SS // Z
    x0, y0 = X - rx_hi / f, Y - ry_hi / f
    ix, iy = math.floor(x0), math.floor(y0)
    sx, sy = int(round((x0 - ix) * f)), int(round((y0 - iy) * f))
    h, w = spr.shape[:2]
    pad = np.zeros((h + f, w + f, 4), np.float32)
    pad[sy:sy + h, sx:sx + w] = spr
    small = box(pad, f)
    H, W = canvas.shape[:2]
    hh, ww = small.shape[:2]
    a0, b0 = max(0, -iy), max(0, -ix)
    a1, b1 = min(hh, H - iy), min(ww, W - ix)
    if a1 > a0 and b1 > b0:
        canvas[iy + a0:iy + a1, ix + b0:ix + b1] = over(canvas[iy + a0:iy + a1, ix + b0:ix + b1], small[a0:a1, b0:b1])


def shadow(canvas, X, Y, T):
    rx, ry = 0.62 * T, 0.26 * T
    cy = Y + ry
    H, W = canvas.shape[:2]
    x0, x1 = max(0, int(X - rx - 2)), min(W, int(X + rx + 3))
    y0, y1 = max(0, int(cy - ry - 2)), min(H, int(cy + ry + 3))
    if x1 <= x0 or y1 <= y0:
        return
    yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32) + 0.5
    f = np.sqrt(((xx - X) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    cov = np.clip((1 - f) * ry + 0.5, 0, 1) * 0.42
    reg = canvas[y0:y1, x0:x1]
    reg[..., :3] *= (1 - cov[..., None]); reg[..., 3] = reg[..., 3] * (1 - cov) + cov


LIVE = {'thief': ('player/walk_{d}.png', 1.6479, 0.320), 'cyan': ('ghosts-small/cyan_{d}.png', 1.8889, 0.5659)}
_live_cache = {}


def live_sprite(rig, d, frame, size):
    key = (rig, d, frame, size)
    if key not in _live_cache:
        sheet = Image.open(SM / 'assets' / LIVE[rig][0].format(d=d)).convert('RGBA')
        cell = sheet.crop(((frame % 6) * 128, (frame // 6) * 128, (frame % 6) * 128 + 128, (frame // 6) * 128 + 128))
        a = premul(np.asarray(cell).astype(np.float32) / 255.0)
        im = Image.fromarray((a * 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS)
        _live_cache[key] = np.asarray(im).astype(np.float32) / 255.0
    return _live_cache[key]


def lane_bounds(panels, rig):
    xs, ys = [], []
    for fr in panels.values():
        for r in fr:
            xs.append(r['pos'][0]); ys.append(r['pos'][1])
    return min(xs), max(xs), min(ys), max(ys)


def crop_spec(panels, rig):
    x0, x1, y0, y1 = lane_bounds(panels, rig)
    near = set()
    keys = list(CELL); arr = np.array([CELL[c][:2] for c in keys])
    for fr in panels.values():
        for r in fr[::3]:
            i = int(np.argmin(((arr - np.array(r['pos'])) ** 2).sum(1)))
            near.add(keys[i])
    cp = [CELL[c][2] for c in near]
    Tp = float(np.median(cp))
    vs = TILE / Tp                                    # game px per plate px
    top = 2.55 if rig == 'thief' else 2.75            # tiles of headroom above the highest root (hop apex / celebrate)
    return dict(x0=x0 - 1.4 * Tp, x1=x1 + 1.4 * Tp, y0=y0 - top * Tp, y1=y1 + 0.9 * Tp, Tp=Tp, vs=vs,
                cellpx_game=[round(min(cp) * vs, 2), round(max(cp) * vs, 2)], view_scale=vs)


_board_cache = {}


def board(spec, Z):
    key = (round(spec['x0'], 2), round(spec['y0'], 2), Z)
    if key not in _board_cache:
        vs = spec['vs'] * Z
        W = int(round((spec['x1'] - spec['x0']) * vs)); H = int(round((spec['y1'] - spec['y0']) * vs))
        W += W % 2; H += H % 2
        px0, py0 = int(math.floor(spec['x0'])), int(math.floor(spec['y0']))
        px1, py1 = int(math.ceil(spec['x0'] + W / vs)) + 2, int(math.ceil(spec['y0'] + H / vs)) + 2
        reg = PLATE[py0:py1, px0:px1]
        im = Image.fromarray((reg * 255).astype(np.uint8), 'RGBA')
        big = im.resize((int(round(im.width * vs)), int(round(im.height * vs))), Image.LANCZOS)
        ox, oy = int(round((spec['x0'] - px0) * vs)), int(round((spec['y0'] - py0) * vs))
        arr = np.asarray(big).astype(np.float32)[oy:oy + H, ox:ox + W] / 255.0
        _board_cache[key] = premul(arr)
    return _board_cache[key]


def render_panel(rec, rig, spec, Z, live=False):
    cv = board(spec, Z).copy()
    T = TILE * Z
    vs = spec['vs'] * Z
    X, Y = (rec['pos'][0] - spec['x0']) * vs, (rec['pos'][1] - spec['y0']) * vs
    shadow(cv, X, Y, T)
    if live:
        R, LIFT = LIVE[rig][1], LIVE[rig][2]
        size = int(round(2 * R * T))
        spr = live_sprite(rig, rec['dir'], rec['frame'], size)          # 128 px sheet cells: at 3x this is an UPSCALE (labelled)
        ix, iy = int(round(X - size / 2)), int(round(Y - LIFT * T - size / 2))
        H, W = cv.shape[:2]
        a0, b0 = max(0, -iy), max(0, -ix); a1, b1 = min(size, H - iy), min(size, W - ix)
        if a1 > a0 and b1 > b0:
            cv[iy + a0:iy + a1, ix + b0:ix + b1] = over(cv[iy + a0:iy + a1, ix + b0:ix + b1], spr[a0:a1, b0:b1])
    else:
        g = geo(rec.get('rig', rig))
        place(cv, sprite(rec.get('rig', rig), rec['pid'], rec.get('flip', False)), X, Y, g['rx'] * SS, g['ry'] * SS, Z)
    return cv


def to_img(a):
    rgb = np.where(a[..., 3:4] > 0, a[..., :3] / np.maximum(a[..., 3:4], 1e-6), 0)
    base = rgb * a[..., 3:4] + (1 - a[..., 3:4]) * np.array([0.08, 0.06, 0.08])
    return Image.fromarray((np.clip(base, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')


def tri(dr, x, y, s, col):
    dr.polygon([(x, y - s), (x - s * 0.9, y + s * 0.7), (x + s * 0.9, y + s * 0.7)], fill=col)


def frame_image(name, t, k, Z, specs, layout, title, titles):
    """layout: list of rows, each a list of panel keys. Returns a PIL RGB frame."""
    fs, fb = (11, 9) if Z == 1 else (26, 22)
    bar_t, bar_b, gap = (16, 26, 4) if Z == 1 else (40, 64, 10)
    tiles = {}
    for p, fr in t['panels'].items():
        rec = fr[min(k, len(fr) - 1)]
        rig = 'thief' if (name.startswith('thief') or name in THIEF_STRIPS) else 'cyan'
        live = 'pid' not in rec
        tiles[p] = (to_img(render_panel(rec, rig, specs[p], Z, live)), rec)
    pw = max(im.width for im, _ in tiles.values()); ph = max(im.height for im, _ in tiles.values())
    ncol = max(len(r) for r in layout)
    W = ncol * pw + (ncol + 1) * gap
    Hh = bar_t + len(layout) * (ph + bar_b + gap) + gap
    W += W % 2; Hh += Hh % 2
    out = Image.new('RGB', (W, Hh), (18, 14, 20))
    dr = ImageDraw.Draw(out)
    dr.text((gap, 2 if Z == 1 else 6), title + f'   k={k}  t={k / 60:.3f}s', fill=(235, 225, 210), font=font(fs))
    for ri, row in enumerate(layout):
        for ci, p in enumerate(row):
            im, rec = tiles[p]
            x = gap + ci * (pw + gap); y = bar_t + ri * (ph + bar_b + gap)
            out.paste(im, (x, y))
            dr.text((x + 2, y + ph + 1), (titles.get(p, p))[:60], fill=(160, 200, 230), font=font(fb))
            evs = [e for e in rec.get('events', []) if e[0] not in ('turn',)]
            marks = list(rec.get('marks', []))
            if 'pid' in rec and rec.get('rig', '').endswith('_v1') and any(e[0] == 'turn' for e in rec.get('events', [])):
                marks.append('cell')
            st = rec.get('state', '')
            dr.text((x + 2, y + ph + (12 if Z == 1 else 31)), st[:64], fill=(240, 235, 225), font=font(fb))
            s = 5 if Z == 1 else 14
            sym = ('▲ ' + '+'.join(e[0] for e in evs) + ' ' if evs else '') + ('◆ LA ' if 'LA' in marks else '') +                   ('◆ LA swap ' if 'LAswap' in marks else '') + ('● turn cell' if 'cell' in marks else '')
            if sym:
                tw = dr.textlength(sym, font=font(fb))
                dr.rectangle([x + pw - tw - 6, y + ph + 1, x + pw, y + ph + (11 if Z == 1 else 29)], fill=(18, 14, 20))
                dr.text((x + pw - tw - 3, y + ph + 1), sym, fill=(255, 110, 90) if evs else (120, 220, 255), font=font(fb))
    return out


THIEF_STRIPS = {'I-1', 'I-2', 'I-3', 'I-4', 'I-5', 'I-6', 'I-7', 'I-8', 'I-9', 'I-15', 'I-16'}
TAG = 'GRADE C · CYAN 2.00 t · WALK 556 ms (DECIDED)'
TITLES = {
    'thief-main': 'THIEF · proof v1 lane B | ROUND 2 | live · ' + TAG + ' · 22.5 px/tile',
    'cyan-main': 'CYAN · proof v1 | ROUND 2 | live · ' + TAG + ' · 22.5 px/tile',
}


def video_plan(name, t):
    panels = t['panels']
    keys = list(panels)
    if name == 'I-11':
        layout = [[f'{tag}-a', f'{tag}-c'] for tag in ('0.172', '0.506', '0.839')]
        titles = {k: f'entry phase {k[:-2]} · ({k[-1]}) ' + ('v1 cut' if k.endswith('a') else 'hover carry') for k in keys}
    else:
        layout = [keys]
        titles = dict(t.get('titles') or {k: k for k in keys})
        for k in keys:
            if k in ('LIVE',):
                titles[k] = titles[k]
    rig = 'thief' if (name.startswith('thief') or name in THIEF_STRIPS) else 'cyan'
    # one camera per video: every panel shares the crop of the union of its lanes
    spec = crop_spec(panels, rig)
    specs = {p: spec for p in keys}
    return layout, titles, specs, rig, spec


def encode(name, frames_dir, Z, n):
    OUTV.mkdir(parents=True, exist_ok=True)
    mp4 = OUTV / f'{name}-{Z}x.mp4'
    subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-framerate', '60', '-i', str(frames_dir / 'f_%04d.png'), '-c:v', 'libx264',
                    '-preset', 'slow', '-crf', '14' if Z == 1 else '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(mp4)], check=True)
    if Z == 1:
        gif = OUTV / f'{name}-1x.gif'
        subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-framerate', '60', '-i', str(frames_dir / 'f_%04d.png'), '-vf',
                        'fps=30,split[a][b];[a]palettegen=max_colors=255:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a',
                        str(gif)], check=True)


def contact(name, t, specs, layout, titles, Z=3):
    """contact strip: for every event, frames k-2 .. k+7; each panel cropped to a window around the figure (3x native),
    labelled with the panel, the state and the frame; the event frame is framed red."""
    OUTS.mkdir(parents=True, exist_ok=True)
    rig = 'thief' if (name.startswith('thief') or name in THIEF_STRIPS) else 'cyan'
    evk = {}
    for p, fr in t['panels'].items():
        if p.startswith('v1'):
            continue
        for r in fr:
            if r.get('events'):
                evk.setdefault(r['k'], set()).update(e[0] for e in r['events'])
            for mk in r.get('marks', []):
                if mk in ('LA', 'LAswap'):
                    evk.setdefault(r['k'], set()).add('◆' + mk)
    first = {}
    for p, rows in CTL.get(name, {}).items():
        for r in rows:
            first.setdefault(r['input_frame'], []).append(f"{r['event']} {r['input_frame']}->{r['first_changed_frame'] if not str(r['first_changed_frame']).startswith('n/a') else 'n/a'}")
    fnt = font(18)
    T = TILE * Z
    cw, ch = int(3.4 * T), int(3.3 * T)
    rows = []
    for k in sorted(evk)[:8]:
        for p in [q for row in layout for q in row]:
            cells = []
            for kk in (k - 2, k - 1, k, k + 1, k + 2, k + 4, k + 7, k + 12, k + 18, k + 24):
                if True:
                    fr = t['panels'][p]
                    if kk < 0 or kk >= len(fr):
                        continue
                    rec = fr[kk]
                    spec = specs[p]
                    vs = spec['vs'] * Z
                    im = to_img(render_panel(rec, rig, spec, Z, 'pid' not in rec))
                    X, Y = (rec['pos'][0] - spec['x0']) * vs, (rec['pos'][1] - spec['y0']) * vs
                    crop = im.crop((int(X - cw / 2), int(Y - 2.7 * T), int(X + cw / 2), int(Y - 2.7 * T) + ch))
                    tile = Image.new('RGB', (cw, ch + 84), (18, 14, 20))
                    tile.paste(crop, (0, 0))
                    dr = ImageDraw.Draw(tile)
                    hot = kk == k
                    if hot:
                        dr.rectangle([0, 0, cw - 1, ch - 1], outline=(255, 70, 60), width=4)
                    dr.text((4, ch + 2), f'k={kk}  {titles.get(p, p)[:24]}', fill=(160, 200, 230), font=fnt)
                    dr.text((4, ch + 22), rec.get('state', '')[:30], fill=(240, 235, 225), font=fnt)
                    if hot:
                        dr.text((4, ch + 42), ('▲ ' + ' + '.join(sorted(evk[k]))), fill=(255, 110, 90), font=fnt)
                        dr.text((4, ch + 62), ('first changed: ' + '; '.join(sorted(set(first.get(k, ['-'])))))[:34], fill=(255, 190, 120), font=fnt)
                    cells.append(tile)
            if not cells:
                continue
            w = sum(c.width for c in cells) + 4 * len(cells)
            r_im = Image.new('RGB', (w, cells[0].height), (0, 0, 0)); x = 0
            for c in cells:
                r_im.paste(c, (x, 0)); x += c.width + 4
            rows.append(r_im)
    if not rows:
        return None
    W = max(r.width for r in rows); Hh = sum(r.height for r in rows) + 10 * len(rows)
    sheet = Image.new('RGB', (W, Hh), (0, 0, 0)); y = 0
    for r in rows:
        sheet.paste(r, (0, y)); y += r.height + 10
    p = OUTS / f'{name}-contact.png'
    sheet.save(p, optimize=True)
    return p


def main():
    meta = {}
    for name, t in TL.items():
        if ONLY and name not in ONLY:
            continue
        layout, titles, specs, rig, spec = video_plan(name, t)
        n = max(len(fr) for fr in t['panels'].values())
        title = TITLES.get(name, f'{name} · {t.get("note", "")}')
        for Z in ((1, 3) if not CONTACT_ONLY else ()):
            fd = TMP / 'comp' / f'{name}-{Z}x'
            fd.mkdir(parents=True, exist_ok=True)
            for k in range(n):
                tz = dict(titles)
                if Z == 3 and 'LIVE' in tz:
                    tz['LIVE'] = tz['LIVE'] + ' (3x = UPSCALE of the 128 px sheet)'
                frame_image(name, t, k, Z, specs, layout, title if Z == 3 else name + ' · ' + TAG, tz).save(fd / f'f_{k:04d}.png', compress_level=1)
            encode(name, fd, Z, n)
            shutil.rmtree(fd)
        cs = contact(name, t, specs, layout, titles) if name.startswith('I-') else None
        meta[name] = {'frames': n, 'seconds': round(n / 60, 3), 'rig': rig, 'layout': layout, 'titles': titles, 'note': t.get('note', ''),
                      'view_scale_game_px_per_plate_px': round(spec['vs'], 4), 'tile_px_1x': TILE,
                      'lane_cellpx_1x_range': spec['cellpx_game'], 'contact': cs.name if cs else None,
                      'crop_plate_px': [round(spec['x0'], 1), round(spec['y0'], 1), round(spec['x1'], 1), round(spec['y1'], 1)]}
        print(name, n, 'frames', meta[name]['lane_cellpx_1x_range'], flush=True)
    old = json.loads((BUILD / 'videos.json').read_text()) if (BUILD / 'videos.json').exists() else {}
    old.update(meta)
    (BUILD / 'videos.json').write_text(json.dumps(old, indent=1))


if __name__ == '__main__':
    main()

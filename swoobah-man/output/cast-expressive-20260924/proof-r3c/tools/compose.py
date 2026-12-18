"""PROOF ROUND 3b: proof-r3 compose.py with the lanes R2 | R3b (panel keys R3b*); nothing else changed.
PROOF ROUND 3 (= proof-r2 compose.py, evolved): every video = the R2 lane | the R3 lane in ONE frame (one clock, one camera), on the real
board plate at 1x (22.5 game px per tile) and native 3x, 60 fps (mp4 1x + 3x, gif 1x at 30 fps), plus contact strips for the I-* clips.
* R3 frames = render_frames.mjs renders of the EXPORT json (tmp/ex_thief, tmp/ex_cyan), no post-pass; R2 frames = render_r2_lanes.mjs
  renders of proof-r2's own files with its own post-pass (tmp/r2/frames/...).
* Characters placed with sub-pixel accuracy from the 12 px per game px renders (premultiplied box average /12 for 1x or /4 for 3x): both
  scales are rendered natively, never upscaled from 1x. Contact shadow ON (as R2); nothing else.
* Labels in the frame: GRADE C · CYAN 45 px REST · WALK 556 ms · R2 | R3; ▲ input / event frames; ◆ look-ahead with its lead
  (LA n f = m ms, measured on that lane: first LA frame -> turn-cell frame); ● turn frame.
usage: python compose.py <scratch> [video-name ...] [--contact-only]
"""
import json, math, sys, subprocess, shutil
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
SM = PROOF.parents[2]
TMP = Path(sys.argv[1]) if len(sys.argv) > 1 else None
ONLY = [a for a in sys.argv[2:] if not a.startswith('--')]
CONTACT_ONLY = '--contact-only' in sys.argv
BUILD = PROOF / 'build'
TL = json.loads((BUILD / 'timeline.json').read_text())
CTL = json.loads((BUILD / 'control.json').read_text())
SS = 12
TILE = 22.5
RIGC = {'thief': dict(W=100, H=96, rx=50, ry=80, dir='ex_thief'), 'cyan': dict(W=100, H=100, rx=50, ry=84, dir='ex_cyan'),
        'thief_r2': dict(W=84, H=86, rx=42, ry=74, dir='r2/frames/thief'), 'cyan_r2': dict(W=90, H=90, rx=45, ry=76, dir='r2/frames/cyan')}
FFMPEG = shutil.which('ffmpeg')
OUTV = PROOF / 'video'
OUTS = PROOF / 'strips'
TAG = 'GRADE C · CYAN 45 px REST · WALK 556 ms · R2 | R3c'
GEOM = CELL = PLATE = None


def init():
    global GEOM, CELL, PLATE
    GEOM = json.loads((TMP / 'board_geom.json').read_text())
    CELL = {(c, r): (x, y, s) for c, r, x, y, s in GEOM['cells']}
    PLATE = np.asarray(Image.open(SM / 'characterpacman' / 'board-plate-XL.png').convert('RGBA')).astype(np.float32) / 255.0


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
    return src + dst * (1 - src[..., 3:4])


def box(a, f):
    h, w = a.shape[0] // f * f, a.shape[1] // f * f
    return a[:h, :w].reshape(h // f, f, w // f, f, 4).mean(axis=(1, 3))


_sprite_cache = {}


def sprite(rig, pid, flip):
    key = (rig, pid, flip)
    if key not in _sprite_cache:
        a = np.asarray(Image.open(TMP / RIGC[rig]['dir'] / f'{pid}.png').convert('RGBA')).astype(np.float32) / 255.0
        a = premul(a)
        if flip:
            a = a[:, ::-1].copy()
        if len(_sprite_cache) > 500:
            _sprite_cache.clear()
        _sprite_cache[key] = a
    return _sprite_cache[key]


def place(canvas, spr, X, Y, rx_hi, ry_hi, Z):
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


def lane_bounds(panels):
    xs, ys = [], []
    for fr in panels.values():
        for r in fr:
            xs.append(r['pos'][0]); ys.append(r['pos'][1])
    return min(xs), max(xs), min(ys), max(ys)


def crop_spec(panels, rig, k0=None, k1=None):
    if k0 is not None:
        panels = {p: fr[k0:k1] for p, fr in panels.items()}
    x0, x1, y0, y1 = lane_bounds(panels)
    near = set()
    keys = list(CELL); arr = np.array([CELL[c][:2] for c in keys])
    for fr in panels.values():
        for r in fr[::3]:
            i = int(np.argmin(((arr - np.array(r['pos'])) ** 2).sum(1)))
            near.add(keys[i])
    cp = [CELL[c][2] for c in near]
    Tp = float(np.median(cp))
    vs = TILE / Tp
    top = 2.55 if rig == 'thief' else 2.75
    return dict(x0=x0 - 1.4 * Tp, x1=x1 + 1.4 * Tp, y0=y0 - top * Tp, y1=y1 + 0.9 * Tp, Tp=Tp, vs=vs,
                cellpx_game=[round(min(cp) * vs, 2), round(max(cp) * vs, 2)])


_board_cache = {}


def board(spec, Z):
    key = (round(spec['x0'], 2), round(spec['y0'], 2), round(spec['x1'], 2), round(spec['y1'], 2), Z)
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
        if len(_board_cache) > 16: _board_cache.clear()
        _board_cache[key] = premul(arr)
    return _board_cache[key]


def render_panel(rec, spec, Z):
    cv = board(spec, Z).copy()
    T = TILE * Z
    vs = spec['vs'] * Z
    X, Y = (rec['pos'][0] - spec['x0']) * vs, (rec['pos'][1] - spec['y0']) * vs
    shadow(cv, X, Y, T)
    g = RIGC[rec['rig']]
    place(cv, sprite(rec['rig'], rec['pid'], rec.get('flip', False)), X, Y, g['rx'] * SS, g['ry'] * SS, Z)
    return cv


def to_img(a):
    rgb = np.where(a[..., 3:4] > 0, a[..., :3] / np.maximum(a[..., 3:4], 1e-6), 0)
    base = rgb * a[..., 3:4] + (1 - a[..., 3:4]) * np.array([0.08, 0.06, 0.08])
    return Image.fromarray((np.clip(base, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')


def la_leads(fr):
    """per frame of a lane: the look-ahead lead text on every look-ahead frame. R3 lanes carry the scheduler's row (la_info: k_want, k_turn,
    k_LA, lead); R2 lanes: first LA frame -> the turn frame of that lane; a look-ahead with no turn (cancelled) prints 'LA (no turn)'."""
    out = {}
    k_la = None; txt = 'LA'
    for i, r in enumerate(fr):
        la = '+LA-' in r.get('state', '')
        if la and k_la is None:
            k_la = i
            info = r.get('la_info')
            if info:
                lead = info['lead_frames']
            else:
                kt = next((j for j in range(i, min(len(fr), i + 14)) if any(e[0] == 'turn' for e in fr[j].get('events', []))), None)
                lead = (kt - k_la) if kt is not None else None
            txt = f'LA {lead} f = {lead * 1000 / 60:.0f} ms' if lead else 'LA (no turn)'
        if la:
            out[i] = (txt, i == k_la)
        else:
            k_la = None
    return out


def frame_image(name, t, k, Z, spec, layout, title, titles, leads):
    fs, fb = (11, 9) if Z == 1 else (26, 22)
    gap = 4 if Z == 1 else 10
    lh_b = 11 if Z == 1 else 28
    bar_b = 3 * lh_b + 2
    tiles = {}
    for p, fr in t['panels'].items():
        rec = fr[min(k, len(fr) - 1)]
        tiles[p] = (to_img(render_panel(rec, spec, Z)), rec)
    pw = max(im.width for im, _ in tiles.values()); ph = max(im.height for im, _ in tiles.values())
    ncol = max(len(r) for r in layout)
    W = ncol * pw + (ncol + 1) * gap
    # title: wrapped onto as many lines as the frame width needs
    probe = ImageDraw.Draw(Image.new('RGB', (1, 1)))
    words = title.split(' · ')
    lines, cur = [], ''
    for wd in words:
        cand = wd if not cur else cur + ' · ' + wd
        if probe.textlength(cand, font=font(fs)) > W - 2 * gap and cur:
            lines.append(cur); cur = wd
        else:
            cur = cand
    lines.append(cur)
    lines.append(f'frame k={k}   t={k / 60:.3f} s')
    lh_t = 14 if Z == 1 else 32
    bar_t = lh_t * len(lines) + 2
    Hh = bar_t + len(layout) * (ph + bar_b + gap) + gap
    W += W % 2; Hh += Hh % 2
    out = Image.new('RGB', (W, Hh), (18, 14, 20))
    dr = ImageDraw.Draw(out)
    for i, ln in enumerate(lines):
        dr.text((gap, 1 + i * lh_t), ln, fill=(235, 225, 210), font=font(fs))
    for ri, row in enumerate(layout):
        for ci, p in enumerate(row):
            im, rec = tiles[p]
            x = gap + ci * (pw + gap); y = bar_t + ri * (ph + bar_b + gap)
            out.paste(im, (x, y))
            evs = [e for e in rec.get('events', []) if e[0] not in ('turn',)]
            turn = any(e[0] == 'turn' for e in rec.get('events', []))
            dr.text((x + 2, y + ph + 1), (titles.get(p, p))[:60], fill=(160, 200, 230), font=font(fb))
            dr.text((x + 2, y + ph + 1 + lh_b), rec.get('state', '')[:64], fill=(240, 235, 225), font=font(fb))
            la = leads[p].get(min(k, len(t['panels'][p]) - 1))
            sym = ('▲ ' + '+'.join(e[0] for e in evs) + '  ' if evs else '') + (f'◆ {la[0]}  ' if la else '') + ('● turn frame' if turn else '')
            if sym:
                col = (255, 110, 90) if evs else ((120, 220, 255) if la else (255, 220, 120))
                dr.text((x + 2, y + ph + 1 + 2 * lh_b), sym, fill=col, font=font(fb))
            s_ = 5 if Z == 1 else 14
            if la:                                               # the lead stays readable inside the frame while the LA plays
                dr.ellipse([x + 4, y + 4, x + 4 + 2 * s_, y + 4 + 2 * s_], outline=(120, 220, 255), width=2 if Z == 1 else 4)
                dr.text((x + 8 + 2 * s_, y + 3), la[0], fill=(120, 220, 255), font=font(fb))
            if turn:
                dr.ellipse([x + 4, y + 4, x + 4 + 2 * s_, y + 4 + 2 * s_], fill=(255, 220, 120))
    return out


THIEF = {'thief-main', 'I-4', 'I-5', 'I-6', 'I-7', 'I-8', 'I-9', 'I-15', 'I-16'}


def layout_of(t):
    keys = list(t['panels'])
    if keys == ['R2', 'R3c']:
        return [['R2', 'R3c']]
    r3 = [k for k in keys if k.startswith('R3c')]
    rows = []
    for k in r3:
        k2 = 'R2' + k[3:]
        rows.append([k2, k] if k2 in t['panels'] else [k])
    return rows


def titles_of(t):
    out = {}
    for k in t['panels']:
        base = (t.get('titles') or {}).get(k, k)
        out[k] = base
    return out


def encode(name, frames_dir, Z, fps_gif=30):
    OUTV.mkdir(parents=True, exist_ok=True)
    mp4 = OUTV / f'{name}-{Z}x.mp4'
    subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-framerate', '60', '-i', str(frames_dir / 'f_%04d.png'), '-c:v', 'libx264',
                    '-preset', 'slow', '-crf', '14' if Z == 1 else '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(mp4)], check=True)
    if Z == 1:
        gif = OUTV / f'{name}-1x.gif'
        subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-framerate', '60', '-i', str(frames_dir / 'f_%04d.png'), '-vf',
                        f'fps={fps_gif},split[a][b];[a]palettegen=max_colors=255:stats_mode=full[p];[b][p]paletteuse=dither=sierra2_4a',
                        str(gif)], check=True)


def make_video(name, t, k0=0, k1=None, title=None, zs=(1, 3), out_name=None):
    """one video (R2 | R3 panels of one timeline, optionally a sub-range) at 1x and 3x."""
    layout = layout_of(t); titles = titles_of(t)
    rig = 'thief' if name in THIEF else 'cyan'
    n = max(len(fr) for fr in t['panels'].values())
    k1 = n if k1 is None else min(k1, n)
    spec = crop_spec(t['panels'], rig, k0, k1)
    leads = {p: la_leads(fr) for p, fr in t['panels'].items()}
    out_name = out_name or name
    for Z in zs:
        fd = TMP / 'comp' / f'{out_name}-{Z}x'
        if fd.exists(): shutil.rmtree(fd)
        fd.mkdir(parents=True, exist_ok=True)
        for i, k in enumerate(range(k0, k1)):
            frame_image(name, t, k, Z, spec, layout, (title or f'{name} · {t.get("note", "")[:90]}') if Z == 3 else f'{out_name} · {TAG}',
                        titles, leads).save(fd / f'f_{i:04d}.png', compress_level=1)
        encode(out_name, fd, Z)
        shutil.rmtree(fd)
    return {'frames': k1 - k0, 'k0': k0, 'k1': k1, 'seconds': round((k1 - k0) / 60, 3), 'rig': rig, 'layout': layout, 'titles': titles,
            'note': t.get('note', ''), 'view_scale_game_px_per_plate_px': round(spec['vs'], 4), 'tile_px_1x': TILE,
            'lane_cellpx_1x_range': spec['cellpx_game'], 'leads': {p: sorted({v[0] for v in l.values()}) for p, l in leads.items()}}


def contact(name, t, Z=3):
    OUTS.mkdir(parents=True, exist_ok=True)
    layout = layout_of(t); titles = titles_of(t)
    rig = 'thief' if name in THIEF else 'cyan'
    spec = crop_spec(t['panels'], rig)
    evk = {}
    for p, fr in t['panels'].items():
        if not p.startswith('R3c'):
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
            first.setdefault(r['input_frame'], []).append(f"{r['event']} {r['input_frame']}->{r['first_changed_frame']}")
    fnt = font(18)
    T = TILE * Z
    cw, ch = int(3.4 * T), int(3.3 * T)
    rows = []
    for k in sorted(evk)[:8]:
        for p in [q for row in layout for q in row]:
            cells = []
            for kk in (k - 2, k - 1, k, k + 1, k + 2, k + 4, k + 7, k + 12, k + 18, k + 24):
                fr = t['panels'][p]
                if kk < 0 or kk >= len(fr):
                    continue
                rec = fr[kk]
                vs = spec['vs'] * Z
                im = to_img(render_panel(rec, spec, Z))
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


REUSE_R2 = ('I-12', 'I-13', 'I-14')          # spec §3: cyan strips not re-rendered when pose channels + unit are identical to R2


def main():
    init()
    meta = {}
    sy = json.loads((BUILD / 'sync-r2.json').read_text())['cyan_strip_pose_ids_equal_R2']
    for name, t in TL.items():
        if ONLY and name not in ONLY:
            continue
        grin = any(r.get('mouth') == 'mouth-grin' for fr in t['panels'].values() for r in fr if r.get('rig') == 'cyan')      # R3b: the grin PLATE changed -> a grin frame is not R2's frame
        if name in REUSE_R2 and sy.get(name) and not grin:
            meta[name] = {'reused_from_R2': True, 'note': t.get('note', ''), 'frames': len(t['panels']['R3c'])}
            print(name, 'identical to R2 -> reused'); continue
        title = {'thief-main': 'THIEF · R2 (left) | R3c (right) · same script, same frames · ' + TAG,
                 'cyan-main': 'CYAN · R2 (left) | R3c (right) · perk grin 1.00 -> 1.10 + teeth plate · ' + TAG}.get(name)
        m = make_video(name, t, title=title) if not CONTACT_ONLY else {}
        cs = contact(name, t) if name.startswith('I-') else None
        m['contact'] = cs.name if cs else None
        meta[name] = m
        print(name, m.get('frames'), 'frames', m.get('leads'), flush=True)
    old = json.loads((BUILD / 'videos.json').read_text()) if (BUILD / 'videos.json').exists() else {}
    old.update(meta)
    (BUILD / 'videos.json').write_text(json.dumps(old, indent=1))


if __name__ == '__main__':
    main()

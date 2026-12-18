# -*- coding: utf-8 -*-
"""S49 r4: + the R3 path (the r3 sheets, read-only, output/cast-s49-sheets-r3) for the R3 | R4 lanes; a lane may carry one trace per
panel (th_by_panel: the I-18 release under the r3 rule vs rule (a)). S49 r3 - stage 'proof': NEW-ACTIONS-PROOF.html (spec v5 §12). Every lane at 1x (22.5 px per tile = the game frame) and 3x on the real
board plate, 60 fps engine-exact (s49_sim selectors on the r3 SHEETS, the S45 display path emulated: integer display cell, integer blit,
area filter), panels side by side in one video so they stay in sync: LIVE (the default game today, a faithful still sequence from the
shipped S38 sheets, see s49_sim) | S49-NOW (today's ?cast=s49 fallback) | V5 (these sheets). H.264 60 fps (crf 12 at 1x, 16 at 3x), speed
0.25 / 0.5 / 1x and a frame step in the page. Plus the lane-derived HARD rows (-> build/lanes-v5.json) and the face card.
"""
import math, json, shutil, subprocess, html
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import s49_lib as L
import s49_check as K
import s49_sim as SIM

SM = L.SM
FFMPEG = shutil.which('ffmpeg')
LIVE = {'thief': {'walk': ('assets/player/walk_{d}.png', 128), 'hit': ('assets/player-clips/hit/walk_{d}.png', 128),
                  'idle_break': ('assets/player-clips/idle_break/walk_{d}.png', 128)},
        'cyan': {'walk': ('assets/ghosts-small/cyan_{d}.png', 128), 'strike': ('assets/ghost-clips/cyan/strike/small_{d}.png', 128),
                 'spook': ('assets/ghost-clips/cyan/spook/small_{d}.png', 128), 'sprint': ('assets/ghost-clips/cyan/sprint/small_{d}.png', 128)},
        'warden': {'lunge': ('assets/hunter-clips/lunge/walk_{d}.png', 128), 'caught': ('assets/hunter-clips/caught/walk_{d}.png', 128)}}
LIVE_FRAMES = {('thief', 'walk'): 12, ('thief', 'hit'): 72, ('thief', 'idle_break'): 30, ('cyan', 'walk'): 12, ('cyan', 'strike'): 24,
               ('cyan', 'spook'): 48, ('cyan', 'sprint'): 12, ('warden', 'lunge'): 60, ('warden', 'caught'): 30}
# js/xlplay.js blit constants (read-only): radius / lift in cells, fit fraction
PLAYER_R, PLAYER_LIFT, FIT = 1.6479, 0.320, 111 / 128
GHOST_R, GHOST_LIFT, GHOST_STRIKE_LIFT = 1.8889, 0.5659, 0.30
HUNTER_R, HUNTER_LIFT = 1.9806, 0.1595
HIT_SQUASH, HIT_MS, FLASH_RGB, FLASH_A = 0.20, 420.0, (1.0, 240 / 255, 220 / 255), 0.55


class Sheets3(K.Sheets):
    """the r3 sheets (read-only), same API."""
    def cells(self, r):
        f = r['file']
        if f not in self.img:
            self.img[f] = np.asarray(Image.open(L.R3 / f).convert('RGBA'))
        return self.img[f]


class Res:
    def __init__(self, tmp, man):
        self.man = man
        self.S = K.Sheets(man)
        assert L.md5(L.R3 / 'sheets.json') == L.R3_SHEETS_MD5
        self.man3 = L.jr(L.R3 / 'sheets.json')
        self.S3 = Sheets3(self.man3)
        self.C = K.compose_mod(tmp)
        self._g = {}

    def rec3(self, fig, clip, skin):
        r, _ = self.S3.rec(fig, clip, skin, partial_ok=False)
        return r

    def grid(self, who, clip, d):
        key = (who, clip, d)
        if key not in self._g:
            p, box = LIVE[who][clip]
            a = L.load_premul(SM / p.format(d=d))
            self._g[key] = (a, box)
        return self._g[key]

    def live_frame(self, who, clip, d, i):
        a, box = self.grid(who, clip, d)
        c, r = i % 6, i // 6
        return a[r * box:(r + 1) * box, c * box:(c + 1) * box]

    def rec(self, fig, clip, skin):
        r, _ = self.S.rec(fig, clip, skin, partial_ok=False)
        return r


def area_resample(pm, x0, y0, w, h):
    """pm (box x box premul) drawn into the dest rect (x0, y0, w, h) (floats, canvas px): area filter, separate x / y steps."""
    ix0, iy0 = int(math.floor(x0)), int(math.floor(y0))
    dw, dh = int(math.ceil(x0 + w)) - ix0 + 1, int(math.ceil(y0 + h)) - iy0 + 1
    sx, sy = pm.shape[1] / w, pm.shape[0] / h
    Mx = K.area_matrix(dw, pm.shape[1], (ix0 - x0) * sx, sx)
    My = K.area_matrix(dh, pm.shape[0], (iy0 - y0) * sy, sy)
    return np.einsum('ij,jkc,lk->ilc', My, pm, Mx, optimize=True), ix0, iy0


def over_at(cv, small, ix0, iy0):
    H, W = cv.shape[:2]
    hh, ww = small.shape[:2]
    a0, b0 = max(0, -iy0), max(0, -ix0)
    a1, b1 = min(hh, H - iy0), min(ww, W - ix0)
    if a1 > a0 and b1 > b0:
        reg = cv[iy0 + a0:iy0 + a1, ix0 + b0:ix0 + b1]
        cv[iy0 + a0:iy0 + a1, ix0 + b0:ix0 + b1] = small[a0:a1, b0:b1] + reg * (1 - small[a0:a1, b0:b1, 3:4])


# ============================================================================================ figures -> canvas
def draw_fig(res, cv, spec, Z, f):
    vs = spec['vs'] * Z
    X, Y = (f['pos'][0] - spec['x0']) * vs, (f['pos'][1] - spec['y0']) * vs
    T = res.C.TILE * Z
    if f['src'] in ('s49', 'r3'):
        r3 = f['src'] == 'r3'
        r = res.rec3(f['fig'], f['clip'], f['skin']) if r3 else res.rec(f['fig'], f['clip'], f['skin'])
        cells = r['s49']['cells']
        if f['clip'] == 'turn':
            i = r['s49']['grid'][f['idx']]
        elif f['fig'] == 'thief' and (f['clip'] in ('move', 'move_hit') or f['clip'].startswith('look_')):
            i = K.find(cells, wf=f['idx'])
        elif f['fig'] == 'cyan' and f['clip'] == 'move':
            i = K.find(cells, ff=f['idx'])
        else:
            i = f['idx']
        a = (res.S3 if r3 else res.S).cell(r, i)
        a = a[:, ::-1] if f['flip'] else a
        rt = (a.shape[1] - r['root'][0], r['root'][1]) if f['flip'] else r['root']
        K.place_sheet(cv, a, rt, X, Y, Z, 'engine', r['cell_board'], r['root_board'])
        f['_pid'] = cells[i]['pid']
        return
    # LIVE sprite: xlplay blit rect
    pm = res.live_frame(f['fig'], f['clip'], f['d'], f['i'])
    rad = {'thief': PLAYER_R, 'cyan': GHOST_R, 'warden': HUNTER_R}[f['fig']] * T
    lift = f.get('lift', {'thief': PLAYER_LIFT, 'cyan': GHOST_LIFT, 'warden': HUNTER_LIFT}[f['fig']]) * T
    sx, sy = f.get('sq', (1.0, 1.0))
    if f['fig'] == 'cyan':
        x0, y0, w, h = X - rad * sx, Y - lift - rad * sy, 2 * rad * sx, 2 * rad * sy
    else:
        base = Y - lift + rad * FIT
        x0, w = X - rad * sx, 2 * rad * sx
        y0, h = base + (Y - lift - rad - base) * sy, 2 * rad * sy
    if f.get('flash'):
        pm = pm.copy()
        a = f['flash'] * FLASH_A
        pm[..., :3] = pm[..., :3] * (1 - a) + np.array(FLASH_RGB, np.float32) * pm[..., 3:4] * a
    small, ix0, iy0 = area_resample(pm, x0, y0, w, h)
    over_at(cv, small, ix0, iy0)


def frame_canvas(res, spec, Z, figs, shadows=True):
    cv = res.C.board(spec, Z).copy()
    vs = spec['vs'] * Z
    if shadows:
        for f in figs:
            res.C.shadow(cv, (f['pos'][0] - spec['x0']) * vs, (f['pos'][1] - spec['y0']) * vs, res.C.TILE * Z)
    for f in figs:
        draw_fig(res, cv, spec, Z, f)
    return cv


# ============================================================================================ lane builders (three paths)
def thief_figs(fr, path_mode):
    sn = fr['sn']
    if path_mode == 'LIVE':
        return live_thief(fr)
    clip, skin, flip, idx = (SIM.pick_thief_v5 if path_mode in ('V5', 'R3') else SIM.pick_thief_now)(sn)
    return {'fig': 'thief', 'src': 'r3' if path_mode == 'R3' else 's49', 'clip': clip, 'skin': skin, 'flip': flip, 'idx': idx, 'pos': fr['pos']}


def live_thief(fr):
    """S38: playerClip() priority hit > celebrate > idle_break (engine schedule) > the walk sheet; the ALIVE hit squash + the flash."""
    sn = fr['sn']
    d = sn['dir']
    hd = sn.get('hit_dt')
    f = {'fig': 'thief', 'src': 'live', 'pos': fr['pos'], 'd': d, 'clip': 'walk', 'i': 0}
    if hd is not None and 0 <= hd < SIM.CLIP_MS:
        f.update(clip='hit', i=min(71, int(math.floor(hd / SIM.CLIP_MS * 72))))
        if hd < HIT_MS:
            w = hd / HIT_MS; dec = math.exp(-4 * w)
            f['sq'] = (1 + HIT_SQUASH * 0.7 * dec * math.cos(w * math.pi * 3), 1 - HIT_SQUASH * dec * math.cos(w * math.pi * 3))
        if hd < 120:
            f['flash'] = 1 - hd / 120.0
    elif sn['mode'] == 'walk':
        f['i'] = int(math.floor(((fr['s'] / 4.0) % 1.0) * 12)) % 12
    elif sn.get('live_break') is not None:
        f.update(clip='idle_break', i=min(29, int(math.floor(sn['live_break'] / SIM.CLIP_MS * 30))))
    return f


def cyan_figs(fr, path_mode):
    sn = fr['sn']
    if path_mode == 'LIVE':
        d = sn['dir'] if sn['dir'] else 'D'
        f = {'fig': 'cyan', 'src': 'live', 'pos': fr['pos'], 'd': d, 'clip': 'walk',
             'i': int(math.floor(((sn['odo'] / 4.0) % 1.0) * 12)) % 12}
        sd, pd = sn.get('strike_dt'), sn.get('spook_dt')
        if sd is not None and 0 <= sd < SIM.STRIKE_MS:
            f.update(clip='strike', i=min(23, int(math.floor(sd / SIM.STRIKE_MS * 24))), d=fr.get('strike_dir', d))
            if not sn.get('departed'):
                f['lift'] = GHOST_STRIKE_LIFT
        elif sn['mode'] == 'chase':
            f.update(clip='sprint', i=int(math.floor(fr['k'] * 1000 / 60 / 500 * 12)) % 12, lift=GHOST_LIFT * 0.8)
        elif pd is not None and 0 <= pd < SIM.SPOOK_MS:
            f.update(clip='spook', i=min(47, int(math.floor(pd / SIM.SPOOK_MS * 48))))
        return f
    clip, skin, flip, idx = (SIM.pick_cyan_v5 if path_mode in ('V5', 'R3') else SIM.pick_cyan_now)(sn)   # r4: cyan is byte-identical r3 = r4
    return {'fig': 'cyan', 'src': 's49', 'clip': clip, 'skin': skin, 'flip': flip, 'idx': idx, 'pos': fr['pos']}


def compose_lane(th, cy, wd, path_mode, thief_only=False):
    """engine draw order: ghosts 'idle' < player < ghosts 'strike' < warden."""
    frames = []
    for k in range(len(th) if th else len(cy)):
        figs = []
        if cy and not thief_only and cy[k]['layer'] == 'idle':
            figs.append(cyan_figs(cy[k], path_mode))
        if th:
            figs.append(thief_figs(th[k], path_mode))
        if cy and not thief_only and cy[k]['layer'] == 'strike':
            figs.append(cyan_figs(cy[k], path_mode))
        if wd and not thief_only:
            figs.append(wd[k])
        frames.append(figs)
    return frames


def caption(figs):
    out = []
    for f in figs:
        if f['src'] in ('s49', 'r3'):
            out.append(f"{f['fig']} {f['clip']}/{f['skin'][0]}[{f['idx']}]" + (' flip' if f['flip'] else ''))
        else:
            out.append(f"{f['fig']} {f['clip']}_{f['d']}[{f['i']}]")
    return ' · '.join(out)


# ============================================================================================ video
def render_video(res, tmp, name, panels, spec, marks, zs=(1, 3), titles=None):
    """panels: [(title, frames)] (frames = per-frame fig lists). One video per Z, panels side by side, caption row under each."""
    outs = {}
    for Z in zs:
        d = Path(tmp) / f'v_{name}_{Z}'
        if d.exists():
            shutil.rmtree(d)
        d.mkdir(parents=True)
        n = len(panels[0][1])
        fnt = res.C.font(7 * Z + 2)
        for k in range(n):
            L.quiet_check('proof video')
            ims = []
            for title, frames in panels:
                cv = frame_canvas(res, spec, Z, frames[k])
                ims.append((res.C.to_img(cv), title, caption(frames[k])))
            W = sum(i.width for i, _, _ in ims) + 4 * Z * (len(ims) - 1)
            hcap = 11 * Z + 6
            H = ims[0][0].height + 2 * hcap
            W += W % 2; H += H % 2
            can = Image.new('RGB', (W, H), (18, 14, 18))
            dr = ImageDraw.Draw(can)
            x = 0
            for im, title, cap in ims:
                can.paste(im, (x, hcap))
                dr.text((x + 2, 1), title, fill=(240, 220, 160), font=fnt)
                if Z >= 3:
                    dr.text((x + 2, hcap + im.height + 1), cap[:90], fill=(200, 200, 200), font=res.C.font(4 * Z + 2))
                x += im.width + 4 * Z
            mk = marks.get(k, '')
            dr.text((2 if Z == 1 else W // 2, H - hcap + 1), f'k{k} {mk}'[:60 * Z], fill=(255, 140, 90) if mk else (150, 150, 150), font=fnt)
            can.save(d / f'f_{k:04d}.png')
        mp4 = L.OUT / 'proof' / f'{name}-{Z}x.mp4'
        mp4.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-framerate', '60', '-i', str(d / 'f_%04d.png'), '-c:v', 'libx264', '-preset', 'slow',
                        '-crf', '12' if Z == 1 else '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(mp4)], check=True)
        shutil.rmtree(d, ignore_errors=True)
        outs[Z] = mp4.relative_to(L.OUT).as_posix()
    return outs


def spec_for(res, pts, rig='thief'):
    return res.C.crop_spec({'x': [{'pos': p} for p in pts]}, rig)

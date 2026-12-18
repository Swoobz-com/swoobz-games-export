# -*- coding: utf-8 -*-
"""S49 r3: as r2, plus the D4 exception (a lane frame whose simulator pose is the r2 D4 pose must show the r3 D4 cell; counted in
'd4_frames'). r2 header: S49 sheet bake r2 - stage 4: SELF-CHECK ON THE SHEETS (r2 adds A1b: no lane frame from a partial strip; A10: the new-cell lanes of\ns49_newlanes.py; legibility also on look_s_up) (the PNGs as written, re-read from disk; not the json). Self-check only.

(a) motion + timing: every proof-r3c lane (build/timeline.json, R3c panels) is re-assembled at 60 fps from the SHEET cells by an engine
    emulator that knows only the events (input / want / turn / release / cash-out / taunt), the odometer s and the sheets.json rules
    (time n = floor(fps t), distance wf / ff, the look-ahead formula k_LA = max(k_want, k_turn - 8, k_free)). Per frame: the sheet cell's pose
    id vs the proof's pose id (HARD: identity), and the pixels: proof frame (proof-r3c/tools/compose.py render_panel on the export renders,
    the proof's own method) vs the sheet frame on the same board crop, two ways: BAKE (sub-pixel placement, area resample of the sheet cell)
    and ENGINE (the S45 display path emulated: integer display cell, integer blit; area filter standing in for Chrome 'high').
    Plus: walk cycle, equal steps (sheet), stop follow-through, LA lead, cyan rest / action heights, perk grin hold.
(b) gates on EVERY sheet cell (playable + partial): islands (alpha >= 64 / >= 128), holes (alpha >= 128, <= 0.5 game px^2), ground (alpha
    coverage below the root <= 0.40 game px), cell-border clip (0), straight hard-edge runs (DIAG).
(c) legibility: isolation renders (the same renderer, a slot hidden) at sheet resolution -> arm clearance, profile eye, hood tip, teeth strip.
(d) bytes: decoded RGBA per figure (sheets only; the display cache is measured in game).
Writes build/selfcheck.json, build/lanes.json, board/*.png.
"""
import sys, math, json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
import s49_lib as L

GPX = L.SHEET_PER_GAME                       # sheet px per game px
STOP_MODE = {'thief-main': 'c', 'I-4': 'a', 'I-5': 'a', 'I-6': 'a', 'I-7': 'a', 'I-8': 'c', 'I-9': 'c', 'I-15': 'a', 'I-16': 'c'}
CY_PRE = {'cyan-main': 'perk'}
COMPOSE = None
D4_OLD = '6d483fad14cf'                     # r3: the D4 cell's r2 pose (replaced; the r3c simulator still produces it)


# ================================================================================================ sheets
class Sheets:
    def __init__(self, man):
        self.man = man
        self.img = {}

    def rec(self, fig, clip, skin, partial_ok=False):
        F = self.man['figures'][fig]['clips']
        r = F.get(clip, {}).get(skin)
        src = 'figures'
        if r is None and partial_ok:
            r = self.man['partial'].get(fig, {}).get(clip, {}).get(skin); src = 'partial'
        return (r, src) if r else (None, None)

    def cells(self, r):
        f = r['file']
        if f not in self.img:
            self.img[f] = np.asarray(Image.open(L.OUT / f).convert('RGBA'))
        return self.img[f]

    def cell(self, r, i):
        a = self.cells(r)
        W = r['cell'][0]
        return a[:, i * W:(i + 1) * W]

    def all_records(self):
        for sect in ('figures', 'partial'):
            base = self.man['figures'] if sect == 'figures' else self.man['partial']
            for fig, F in base.items():
                clips = F['clips'] if sect == 'figures' else F
                for clip, bys in clips.items():
                    for skin, r in bys.items():
                        yield sect, fig, clip, skin, r


def find(cells, **kw):
    for i, c in enumerate(cells):
        if all(c.get(k) == v for k, v in kw.items()):
            return i
    return None


# ================================================================================================ engine emulator
def thief_view(d):
    return {'D': ('front', False), 'U': ('back', False), 'L': ('side', False), 'R': ('side', True)}[d]


def cyan_view(d):
    return {'D': ('front', False), 'U': ('back', False), 'L': ('side', True), 'R': ('side', False)}[d]


def la_variant(skin, want):
    if skin == 'side':
        return 'LA-S-up' if want == 'U' else 'LA-S-cam'
    if skin == 'front':
        return {'L': 'LA-F-L', 'R': 'LA-F-R', 'U': 'LA-F-U'}.get(want)
    return {'L': 'LA-B-L', 'R': 'LA-B-R'}.get(want)


LA_CLIP = {'LA-S-cam': 'look_s_cam', 'LA-S-up': 'look_s_up', 'LA-F-L': 'look_f_l', 'LA-F-R': 'look_f_r', 'LA-F-U': 'look_f_r',
           'LA-B-L': 'look_b_l', 'LA-B-R': 'look_b_r'}


def emulate_thief(S, frames, stop_mode, la_on=True):
    """-> per frame dict(clip, skin, flip, idx, rec, src, pid, la) from events + s + the proof's own walk index (rec['wf'])."""
    out = []
    mode, k0, d = 'idle', 0, 'D'
    k_in = k_turn = None
    phase0 = 0.0
    last_wf = 0
    s_acc, moving = 0.0, False
    # pass 1: body (LA-off), exactly the engine's state machine; the odometer is accumulated as the engine does (7.2 cells/s per 60 fps tick)
    for r in frames:
        k = r['k']
        if any(e[0] == 'input' for e in r['events']):
            moving = True
        if moving:
            s_acc = s_acc + 7.2 / 60
        if any(e[0] in ('release', 'cashout') for e in r['events']):
            moving = False
        for e in r['events']:
            if e[0] == 'input':
                mode, k_in, phase0, d = 'walk', k, 0.0, r['dir']
            elif e[0] == 'turn':
                k_turn, phase0, d = k, float(r['turn_ci']), r['dir']
            elif e[0] == 'release':
                mode, k0 = 'stop', k
            elif e[0] == 'cashout':
                mode, k0 = 'cel', k
        skin, flip = thief_view(d)
        o = {'k': k, 'skin': skin, 'flip': flip}
        if mode == 'walk':
            wf = int(math.floor(((s_acc - phase0) / 4.0 % 1.0) * 16))
            o['wf_differs_from_proof'] = r['wf'] is not None and wf != r['wf']
            last_wf = wf
            nt = int(math.floor((k - k_turn) * 24 / 60)) if k_turn is not None else 99
            ns = int(math.floor((k - k_in) * 24 / 60))
            if nt < 6:                                   # the turn overlay outranks the start (script_r3.thief_sim)
                if nt < 5:
                    o.update(clip='turn', key=f'{nt},{wf}')
                else:
                    o.update(clip='move', idx=wf)            # f5 = the zero overlay = the plain walk cell
                o['plain'] = False
            elif ns < 5:
                o.update(clip='move_in', idx=k - k_in, plain=False)
            else:
                o.update(clip='move', idx=wf, plain=True)
            o['wf'] = wf
        elif mode == 'stop':
            n = int(math.floor((k - k0) * 24 / 60))
            if n >= 9:
                mode, k0 = 'idle', k
                o.update(clip='idle', idx=0)
            elif stop_mode == 'c':
                bk = ['w1', 'w2', 'w3', 'w4'][int(round(last_wf / 4.0)) % 4]
                o.update(clip='move_out_' + bk, idx=n)
            else:
                o.update(clip='move_out', idx=n)
        elif mode == 'cel':
            n = int(math.floor((k - k0) * 24 / 60))
            if n >= 30:
                mode, k0, d = 'idle', k, 'D'
                o.update(clip='idle', idx=0, skin='front', flip=False)
            else:
                o.update(clip='celebrate', idx=n, skin='front', flip=False)
        if 'clip' not in o:
            n = int(math.floor((k - k0) * 24 / 60)) % 27
            o.update(clip='idle', idx=n)
        o.setdefault('plain', False)
        out.append(o)
    # pass 2: the look-ahead (v4 §1.4) on the emulated body: per corner, k_LA = max(k_want, k_turn - 8, k_free), plays if lead >= 2
    rows = []
    if la_on:
        by_ci = {}
        for r in frames:
            if r.get('want'):
                by_ci.setdefault(r['want'][1], []).append(r['k'])
        for ci, ks in sorted(by_ci.items()):
            k_want = ks[0]
            kt = next((r['k'] for r in frames if r['s'] >= ci - 1e-9), None)
            if kt is None:
                continue
            k_free = next((o['k'] for o in out if o['k'] >= k_want and o['plain']), None)
            k_la = max(k_want, kt - 8, k_free if k_free is not None else 10 ** 9)
            plays = kt - k_la >= 2
            rows.append({'corner': ci, 'k_want': k_want, 'k_turn': kt, 'k_free': k_free, 'k_LA': k_la if plays else None,
                         'lead_frames': kt - k_la if plays else 0})
            if plays:
                for k in range(k_la, kt):
                    r = frames[k]
                    if not r.get('want') or r['want'][1] != ci:
                        continue
                    o = out[k]
                    assert o['plain'], k
                    v = la_variant(o['skin'], r['want'][0])
                    if v:
                        o.update(clip=LA_CLIP[v], idx=o['wf'], la=v)
    # resolve cells
    for o in out:
        r, src = S.rec('thief', o['clip'], o['skin'], partial_ok=True)
        o['src'] = src
        if r is None:
            o['pid'] = None; continue
        cells = r['s49']['cells']
        if o['clip'] == 'turn':
            i = r['s49']['grid'].get(o['key'])
        elif o['clip'] in ('move', ) or o['clip'].startswith('look_'):
            i = find(cells, wf=o['idx'])
        elif o['clip'] == 'move_in':
            i = o['idx'] if o['idx'] < len(cells) else None
        else:
            i = find(cells, n=o['idx'])
        o['i'] = i
        o['pid'] = cells[i]['pid'] if i is not None else None
        o['file'] = r['file']
        if o['clip'] == 'celebrate' and i is not None:
            o['cell_flip_baked'] = bool(cells[i].get('flip'))
    return out, rows


CY_TURN = {0.172: 'turn_0172', 0.506: 'turn_0506', 0.8394: 'turn_0839'}


def emulate_cyan(S, frames, pre):
    out = []
    mode, k0, d = 'idle', 0, 'D'
    k_in = k_turn = k_taunt = None
    entry = None
    blink_cycle = False
    s_acc, moving = 0.0, False
    for r in frames:
        k = r['k']
        if any(e[0] == 'input' for e in r['events']):
            moving = True
        if moving:
            s_acc = s_acc + 3.6 / 60
        if any(e[0] == 'release' for e in r['events']):
            moving = False
        for e in r['events']:
            if e[0] == 'input':
                mode, k_in, d = 'move', k, e[1]
            elif e[0] == 'turn':
                k_turn, d = k, e[1]
                entry = (s_acc / 1.5) % 1.0
            elif e[0] == 'junction-in-taunt':
                d = e[1]
            elif e[0] == 'taunt':
                k_taunt = k
            elif e[0] == 'release':
                mode, k0 = 'stop', k
        skin, flip = cyan_view(d)
        o = {'k': k, 'skin': skin, 'flip': flip}
        if mode == 'idle':
            n = int(math.floor((k - k0) * 30 / 60))
            o.update(skin='front', flip=False)
            if pre == 'perk' and n < 26:
                o.update(clip='perk', idx=n)
            elif blink_cycle and 8 <= n <= 12:
                o.update(clip='blink', idx=n - 8)
            else:
                o.update(clip='idle', idx=n % 51)
        elif mode == 'move':
            nu = int(math.floor((k - k_taunt) * 38 / 75)) if k_taunt is not None else 99
            nt = int(math.floor((k - k_turn) * 30 / 60)) if k_turn is not None else 99
            ns = int(math.floor((k - k_in) * 30 / 60))
            if nu < 38:
                o.update(clip='taunt', idx=nu)
            elif nt < 7:
                lab = min(CY_TURN, key=lambda e: min(abs(e - entry), 1 - abs(e - entry)))
                o.update(clip=CY_TURN[lab], idx=nt, entry=round(entry, 4))
            elif ns < 5:
                o.update(clip='move_in', idx=ns)
            else:
                o.update(clip='move', idx=int(math.floor(((s_acc / 1.5) % 1.0) * 12)))
        elif mode == 'stop':
            n = int(math.floor((k - k0) * 30 / 60))
            if n >= 6:
                mode, k0, pre, blink_cycle = 'idle', k, None, True
                o.update(clip='idle', idx=0, skin='front', flip=False)
            else:
                o.update(clip='move_out', idx=n)
        out.append(o)
    for o in out:
        r, src = S.rec('cyan', o['clip'], o['skin'], partial_ok=True)
        o['src'] = src
        if r is None:
            o['pid'] = None; continue
        cells = r['s49']['cells']
        key = 'ff' if o['clip'] == 'move' else 'n'
        i = find(cells, **{key: o['idx']})
        o['i'] = i
        o['pid'] = cells[i]['pid'] if i is not None else None
        o['file'] = r['file']
        o['mouth'] = cells[i].get('mouth') if i is not None else None
    return out


# ================================================================================================ frames (proof vs sheet)
def compose_mod(tmp):
    global COMPOSE
    if COMPOSE is None:
        import subprocess
        gj = Path(tmp) / 'board_geom.json'
        if not gj.exists():
            subprocess.run(['node', str(L.PROOF / 'tools' / 'board_geom.cjs'), str(gj)], check=True, capture_output=True)
        sys.path.insert(0, str(L.PROOF / 'tools'))
        argv = sys.argv
        sys.argv = [argv[0], str(tmp)]
        import compose as C
        sys.argv = argv
        C.init()
        COMPOSE = C
    return COMPOSE


def area_matrix(n_dst, n_src, start, step):
    """dest px i covers source [start + i step, start + (i+1) step); weights = overlap / step (area average)."""
    M = np.zeros((n_dst, n_src), np.float32)
    for i in range(n_dst):
        a, b = start + i * step, start + (i + 1) * step
        j0, j1 = max(0, int(math.floor(a))), min(n_src, int(math.ceil(b)))
        for j in range(j0, j1):
            ov = min(b, j + 1) - max(a, j)
            if ov > 0:
                M[i, j] = ov / step
    return M


def resample(pm, dw, dh, x0, y0, step):
    My = area_matrix(dh, pm.shape[0], y0, step)
    Mx = area_matrix(dw, pm.shape[1], x0, step)
    return np.einsum('ij,jkc,lk->ilc', My, pm, Mx, optimize=True)


def place_sheet(canvas, cell_u8, root, X, Y, Z, mode, cell_board, root_board):
    pm = L.u8_to_premul(cell_u8)
    H, W = canvas.shape[:2]
    if mode == 'bake':
        step = GPX / Z                                   # source px per dest px
        ix0 = int(math.floor(X - root[0] / step)) - 1
        iy0 = int(math.floor(Y - root[1] / step)) - 1
        dw = int(math.ceil(pm.shape[1] / step)) + 3
        dh = int(math.ceil(pm.shape[0] / step)) + 3
        small = resample(pm, dw, dh, root[0] + (ix0 - X) * step, root[1] + (iy0 - Y) * step, step)
    else:                                                # S45 display path: integer cell size, integer blit
        k = L.GAME_TILE_PX * Z / L.TILE_BOARD_PX
        dw, dh = int(round(cell_board[0] * k)), int(round(cell_board[1] * k))
        small = resample(pm, dw, dh, 0.0, 0.0, pm.shape[1] / dw)
        ix0 = int(round(X - root_board[0] * k)); iy0 = int(round(Y - root_board[1] * k))
        place_sheet.eff = (ix0 + root[0] * dw / pm.shape[1], iy0 + root[1] * dh / pm.shape[0])
    hh, ww = small.shape[:2]
    a0, b0 = max(0, -iy0), max(0, -ix0)
    a1, b1 = min(hh, H - iy0), min(ww, W - ix0)
    if a1 > a0 and b1 > b0:
        reg = canvas[iy0 + a0:iy0 + a1, ix0 + b0:ix0 + b1]
        canvas[iy0 + a0:iy0 + a1, ix0 + b0:ix0 + b1] = small[a0:a1, b0:b1] + reg * (1 - small[a0:a1, b0:b1, 3:4])
    return (ix0, iy0, ww, hh)


def sheet_frame(C, rec, cell_u8, root, spec, Z, mode, flip, cb, rb):
    cv = C.board(spec, Z).copy()
    vs = spec['vs'] * Z
    X, Y = (rec['pos'][0] - spec['x0']) * vs, (rec['pos'][1] - spec['y0']) * vs
    C.shadow(cv, X, Y, C.TILE * Z)
    a = cell_u8[:, ::-1] if flip else cell_u8
    rt = (a.shape[1] - root[0], root[1]) if flip else root
    place_sheet(cv, a, rt, X, Y, Z, mode, cb, rb)
    return cv


def frame_diff(pa, pb, board):
    """|d| in 0-255 display RGB over the character footprint (pixels where either frame differs from the empty board)."""
    fa = np.abs(pa[..., :3] - board[..., :3]).max(axis=2) > 1e-4
    fb = np.abs(pb[..., :3] - board[..., :3]).max(axis=2) > 1e-4
    m = fa | fb
    if not m.any():
        return 0.0, 0.0, 0
    d = np.abs(pa[..., :3] - pb[..., :3]).max(axis=2)[m] * 255
    return float(d.max()), float(d.mean()), int(m.sum())


# ================================================================================================ gates per cell
def cell_gates(a, root):
    al = a[..., 3].astype(np.int32)
    g = {}
    for th in (64, 128):
        lab, n = ndimage.label(al >= th, structure=np.ones((3, 3)))
        if n > 1:
            sizes = ndimage.sum(np.ones_like(al), lab, range(1, n + 1))
            order = np.argsort(sizes)[::-1]
            g[f'islands_a{th}'] = int(n - 1)
            g[f'island_px_a{th}'] = [int(s) for s in sizes[order[1:]]]
        else:
            g[f'islands_a{th}'] = 0
    bg, nb = ndimage.label(al < 128)
    border = set(np.unique(np.concatenate([bg[0], bg[-1], bg[:, 0], bg[:, -1]]))) - {0}
    holes = []
    for i in range(1, nb + 1):
        if i not in border:
            holes.append(float((bg == i).sum()) / GPX ** 2)
    g['holes_gpx2'] = holes
    g['hole_max_gpx2'] = max(holes) if holes else 0.0
    below = al[root[1]:] / 255.0
    g['ground_cov_gpx'] = float(below.sum(axis=0).max() / GPX) if below.size else 0.0
    rows64 = np.where((al[root[1]:] >= 64).any(axis=1))[0]
    g['ground_rows_a64'] = int(rows64.max() + 1) if rows64.size else 0
    g['border_px'] = int((al[0] > 0).sum() + (al[-1] > 0).sum() + (al[:, 0] > 0).sum() + (al[:, -1] > 0).sum())
    # straight hard-edge runs (DIAG): >= 3 sheet px (1.2 game px) where alpha steps >= 230 -> <= 26 across one px, horizontal or vertical
    hard = 0
    for arr in (al, al.T):
        step_dn = (arr[:-1] >= 230) & (arr[1:] <= 26)
        step_up = (arr[1:] >= 230) & (arr[:-1] <= 26)
        for s in (step_dn, step_up):
            for row in s:
                run = 0
                for v in row:
                    run = run + 1 if v else 0
                    if run == 3:
                        hard += 1
    g['hard_straight_runs'] = hard
    return g


def edge_rows(a, th=250):
    """sub-pixel top / bottom edge (sheet px) of the alpha >= th silhouette from column coverage: top = first row with alpha >= th minus
    the partial coverage above it; used for equal-step and height readings (one sheet row = 0.41 game px, too coarse on its own)."""
    al = a[..., 3].astype(np.float32) / 255.0
    cols = np.where((a[..., 3] >= th).any(axis=0))[0]
    tops, bots = [], []
    for c in cols:
        col = al[:, c]
        idx = np.where(col >= th / 255.0)[0]
        t, b = idx.min(), idx.max()
        tops.append(t - col[:t].sum() if t > 0 else 0.0)
        bots.append(b + 1 + col[b + 1:].sum())
    return (min(tops), max(bots)) if cols.size else (0.0, 0.0)


def height_gpx(a, th=128):
    t, b = edge_rows(a)
    rows = np.where((a[..., 3] >= th).any(axis=1))[0]
    return (b - t) / GPX, (rows.max() - rows.min() + 1) / GPX


# ================================================================================================ run
def eval_lane(S, C, frames, emu, rows, rig, quantised=()):
    """per frame: sheet cell pose id vs the proof / simulator pose id; pixels PROOF vs SHEET (bake / engine), as r1."""
    spec = C.crop_spec({'x': frames}, rig)
    mism, gaps, recs = [], [], []
    dmax = {'bake': [], 'engine': []}
    dmean = {'bake': [], 'engine': []}
    d4 = L.jr(L.OUT / 'build' / 'd4.json')['chosen']['pid']
    d4f = []
    for r, o in zip(frames, emu):
        L.quiet_check('lanes')
        if o['pid'] is None:
            gaps.append([r['k'], o['clip'], o['skin']]); continue
        if r['pid'] == D4_OLD and o['pid'] == d4:                          # r3 D4: the simulator (r3c la_apply) still names the r2 pose
            d4f.append(r['k'])
            quantised = set(quantised) | {r['k']}
        if o['pid'] != r['pid'] and r['k'] not in quantised:
            mism.append([r['k'], r['state'], o['clip'], o['skin'], o.get('idx'), o['pid'], r['pid']])
        if o['flip'] != r.get('flip', False) and o['clip'] != 'celebrate':
            mism.append([r['k'], 'flip', o['flip'], r.get('flip')])
        if o['clip'] == 'celebrate' and o.get('cell_flip_baked') != bool(r.get('flip')):
            mism.append([r['k'], 'celebrate baked flip', o.get('cell_flip_baked'), r.get('flip')])
        rr, _ = S.rec(rig, o['clip'], o['skin'], partial_ok=True)
        cell = S.cell(rr, o['i'])
        rp = dict(r, pid=o['pid']) if r['k'] in quantised else r          # a quantised turn frame is compared with its variant pose
        pf = C.render_panel(rp, spec, 1)
        board1 = C.board(spec, 1).copy()
        C.shadow(board1, (r['pos'][0] - spec['x0']) * spec['vs'], (r['pos'][1] - spec['y0']) * spec['vs'], C.TILE)
        row = {'k': r['k'], 'state': r['state'], 'clip': o['clip'], 'skin': o['skin'], 'i': o['i'], 'src': o['src'],
               'flip': o['flip'], 'pid_equal': o['pid'] == r['pid']}
        for mode in ('bake', 'engine'):
            sf = sheet_frame(C, r, cell, rr['root'], spec, 1, mode, o['flip'], rr['cell_board'], rr['root_board'])
            mx, mn, npx = frame_diff(pf, sf, board1)
            dmax[mode].append(mx); dmean[mode].append(mn)
            row[mode] = [round(mx, 1), round(mn, 2)]
            if mode == 'engine':
                vs = spec['vs']
                ex, ey = place_sheet.eff
                pf2 = C.board(spec, 1).copy()
                C.shadow(pf2, (r['pos'][0] - spec['x0']) * vs, (r['pos'][1] - spec['y0']) * vs, C.TILE)
                gg = C.RIGC[rp['rig']]
                C.place(pf2, C.sprite(rp['rig'], rp['pid'], rp.get('flip', False)), ex, ey, gg['rx'] * C.SS, gg['ry'] * C.SS, 1)
                mx2, mn2, _ = frame_diff(pf2, sf, board1)
                dmax.setdefault('engine_samepos', []).append(mx2); dmean.setdefault('engine_samepos', []).append(mn2)
                row['engine_samepos'] = [round(mx2, 1), round(mn2, 2)]
        recs.append(row)
    la_emu = [o['k'] for o in emu if o.get('la')]
    rnd = lambda x, d: round(x, d)
    return {'frames': len(frames), 'pid_mismatch': mism, 'gap_frames': gaps, 'd4_frames': d4f, 'la_rows': rows, 'la_frames': la_emu,
            'wf_differs_from_proof': sum(1 for o in emu if o.get('wf_differs_from_proof')),
            'bake_max': rnd(max(dmax['bake']), 1) if dmax['bake'] else None,
            'bake_mean': rnd(float(np.mean(dmean['bake'])), 3) if dmean['bake'] else None,
            'engine_max': rnd(max(dmax['engine']), 1) if dmax['engine'] else None,
            'engine_mean': rnd(float(np.mean(dmean['engine'])), 3) if dmean['engine'] else None,
            'engine_samepos_max': rnd(max(dmax['engine_samepos']), 1) if dmax.get('engine_samepos') else None,
            'engine_samepos_mean': rnd(float(np.mean(dmean['engine_samepos'])), 3) if dmean.get('engine_samepos') else None,
            'bake_p95_of_frame_max': rnd(float(np.percentile(dmax['bake'], 95)), 1) if dmax['bake'] else None,
            'rows': recs, 'emu': [{k: v for k, v in o.items() if k in ('k', 'clip', 'skin', 'i', 'flip', 'la', 'mouth', 'src', 'entry', 'idx')} for o in emu]}


NEWLANES = {}


def run(tmp, man, keep_frames=True):
    tmp = Path(tmp)
    S = Sheets(man)
    C = compose_mod(tmp)
    TL = L.jr(L.PROOF / 'build' / 'timeline.json')
    LAP = L.jr(L.PROOF / 'build' / 'la-plan.json')
    CTL = L.jr(L.PROOF / 'build' / 'control.json')
    SC = {'what': 'SELF-CHECK on the sheet PNGs (rigotty); awaiting gateotty', 'hard': [], 'diag': {}}

    def hard(id_, what, value, bound, ok, unit=''):
        SC['hard'].append({'id': id_, 'what': what, 'value': value, 'bound': bound, 'unit': unit, 'PASS': bool(ok)})

    # ---------------------------------------------------------------- (a) lanes
    lanes = {}
    for lane, T in TL.items():
        for pn, frames in T['panels'].items():
            if 'R3c' not in pn:
                continue
            rig = frames[0]['rig']
            if rig == 'thief':
                emu, rows = emulate_thief(S, frames, STOP_MODE[lane], la_on='LA OFF' not in pn)
            else:
                emu, rows = emulate_cyan(S, frames, CY_PRE.get(lane)), []
            key = f'{lane} | {pn}'
            lanes[key] = eval_lane(S, C, frames, emu, rows, rig)
            lap = LAP.get(lane if pn == 'R3c' else f"{lane} {pn[4:]}", {})
            lanes[key]['la_frames_proof'] = lap.get('la_frames')
    # ---- the NEW-CELL lanes (s49_newlanes: the proof's own simulators on lanes the proof never played)
    import s49_newlanes as NL
    cov = L.jr(L.OUT / 'build' / 'coverage.json')
    NLS = NL.build(tmp, cov['cyan_turn_entry_in_export'])
    newl = {}
    var_e = {'turn_0172': 0.172, 'turn_0506': 0.506, 'turn_0839': cov['cyan_turn_entry_in_export']}
    for name, v in NLS.items():
        frames = v['frames']
        if v['rig'] == 'thief':
            emu, rows = emulate_thief(S, frames, v['stop_mode'])
        else:
            emu, rows = emulate_cyan(S, frames, None), []
        quant = []
        if v['rig'] == 'cyan':                       # T11 (c): the turn is baked per entry-phase variant (declared, see s49_newlanes)
            for r, o in zip(frames, emu):
                if o.get('clip', '').startswith('turn_') and o['pid'] is not None and o['pid'] != r['pid']:
                    vp = NL.variant_pid({'front': 'F', 'side': 'S', 'back': 'B'}[o['skin']], o['idx'], var_e[o['clip']])
                    quant.append([r['k'], o['clip'], o['skin'], o['idx'], o.get('entry'), vp == o['pid']])
        ev = eval_lane(S, C, frames, emu, rows, v['rig'], quantised={q[0] for q in quant if q[5]})
        ev.update(wp=v['wp'], note=v['note'], la_frames_proof=v.get('la_frames_sim'), turn_quantised=quant,
                  events=[[r['k'], e[0], e[1]] for r in frames for e in r['events']])
        newl['NEW ' + name] = ev
        NEWLANES[name] = v
    L.jw(L.OUT / 'build' / 'lanes-new.json', newl)
    L.jw(L.OUT / 'build' / 'lanes.json', lanes)
    tot = sum(v['frames'] for v in lanes.values())
    mm = sum(len(v['pid_mismatch']) for v in lanes.values())
    gp = sum(len(v['gap_frames']) for v in lanes.values())
    hard('A1', 'pose identity: sheet cell chosen by the engine rule == the proof pose, every frame of every R3c lane', f'{tot - mm - gp}/{tot} ({mm} mismatch, {gp} gap)',
         'all', mm == 0 and gp == 0, 'frames')
    part = sum(1 for v in lanes.values() for r in v['rows'] if r['src'] == 'partial')
    SC['diag']['frames_served_from_partial_records'] = part
    part_by = {k: sum(1 for r in v['rows'] if r['src'] == 'partial') for k, v in lanes.items()}
    hard('A1b', 'every R3c lane frame is served by a PLAYABLE record (sheets.json figures), none by a partial strip; I-15 rebuilds from real '
                'look_f_l / look_f_r cells', {k: n for k, n in part_by.items() if 'I-15' in k or n}, '0 partial frames', part == 0, 'frames')
    # ---- new-cell lanes
    nl = L.jr(L.OUT / 'build' / 'lanes-new.json')
    ntot = sum(v['frames'] for v in nl.values())
    nmm = sum(len(v['pid_mismatch']) for v in nl.values())
    ngp = sum(len(v['gap_frames']) for v in nl.values())
    npart = sum(1 for v in nl.values() for r in v['rows'] if r['src'] == 'partial')
    quant = [q for v in nl.values() for q in v['turn_quantised']]
    qbad = [q for q in quant if not q[5]]
    hard('A10', 'NEW-CELL lanes (the proof\'s own simulators on %d lanes it never played: turn into back, back stops, LA F / B / S-up, '
                'side turn (4,6), cyan back float / taunt / stop, side stop, turn variants in F / S / B, idle 2 cycles): sheet cell chosen by the '
                'engine rule == the simulator pose, every frame' % len(nl),
         f'{ntot - nmm - ngp}/{ntot} ({nmm} mismatch, {ngp} gap, {npart} partial; {len(quant)} cyan turn frames quantised to their '
         f'T11 (c) variant, {len(qbad)} not matching the variant pose)', 'all', nmm == 0 and ngp == 0 and npart == 0 and not qbad, 'frames')
    PT = {rig: L.jr(L.OUT / 'build' / f'poses-{rig}.json') for rig in ('thief', 'cyan')}
    played = {}
    for k, v in nl.items():
        rig = 'thief' if k.startswith('NEW NT') else 'cyan'
        for r in v['rows']:
            rr, _ = S.rec(rig, r['clip'], r['skin'], partial_ok=True)
            pid = rr['s49']['cells'][r['i']]['pid']
            if PT[rig][pid]['origin'] == 'r2-new':
                played.setdefault(rig, set()).add(pid)
    SC['diag']['new_poses_played_by_new_lanes'] = {rig: [len(played.get(rig, ())), sum(1 for x in PT[rig].values() if x['origin'] == 'r2-new')]
                                                   for rig in PT}
    SC['diag']['new_lane_pixels'] = {k: {x: v[x] for x in ('frames', 'bake_max', 'bake_mean', 'engine_max', 'engine_mean')} for k, v in nl.items()}
    SC['diag']['lane_pixels'] = {k: {x: v[x] for x in ('frames', 'bake_max', 'bake_mean', 'bake_p95_of_frame_max', 'engine_max', 'engine_mean', 'engine_samepos_max', 'engine_samepos_mean')}
                                 for k, v in lanes.items()}
    # LA
    la_ok, la_rows = True, []
    for k, v in lanes.items():
        for r in v['la_rows']:
            if r['k_LA'] is not None:
                ok = 2 <= r['lead_frames'] <= 8 and r['k_LA'] >= r['k_want']
                la_ok &= ok
                la_rows.append([k, r['k_want'], r['k_LA'], r['k_turn'], r['lead_frames']])
        if v['la_frames_proof'] is not None and 'LA OFF' not in k:
            la_ok &= v['la_frames'] == v['la_frames_proof']
    for k, v in nl.items():
        for r in v['la_rows']:
            if r['k_LA'] is not None:
                ok = 2 <= r['lead_frames'] <= 8 and r['k_LA'] >= r['k_want']
                la_ok &= ok
                la_rows.append([k, r['k_want'], r['k_LA'], r['k_turn'], r['lead_frames']])
        if v.get('la_frames_proof') is not None:
            la_ok &= v['la_frames'] == v['la_frames_proof']
    hard('A2', 'look-ahead on the sheet playback (R3c lanes + new-cell lanes): lead 2..8 frames, never before the want, LA frames == proof la-plan / '
               'simulator LA frames', la_rows, 'lead <= 8 f (133 ms)', la_ok)
    # input = first changed frame (control.json rows, re-read through the sheet pose ids)
    ctl_ok, n_ctl = True, 0
    for lane, byp in CTL.items():
        for pn, rows in byp.items():
            key = f'{lane} | {pn}' if f'{lane} | {pn}' in lanes else f'{lane} | R3c'
            if key not in lanes:
                continue
            emu = lanes[key]['emu']
            for row in rows:
                k = row['input_frame']; f = row['first_changed_frame']
                if f is None or f >= len(emu):
                    continue
                n_ctl += 1
                ctl_ok &= row['PASS']
    hard('A3', 'input = first changed frame: every control row of the proof (input / release / cash-out / want / cancel) PASSes and the '
               'sheet shows the same pose on every frame (A1), so the first changed frame is unchanged', f'{n_ctl} rows', 'all PASS', ctl_ok and mm == 0)
    # walk cycle + equal steps (on the SHEET cells)
    th = man['figures']['thief']
    mv = th['clips']['move']['side']
    cyc_ms = mv['loop_seconds'] * 1000
    hard('A4', 'walk cycle from the sheet: 16 cells per walk_cycle_tiles 4.0 at 7.2 cells/s', round(cyc_ms, 1), '556 ms', abs(cyc_ms - 555.6) < 0.5, 'ms')
    tops, lows = [], []
    for kk in range(8):
        a, b = S.cell(mv, kk), S.cell(mv, kk + 8)
        ta, ba = edge_rows(a); tb, bb = edge_rows(b)
        tops.append(abs(ta - tb) / GPX); lows.append(abs(ba - bb) / GPX)
    hard('A5', 'equal steps on the side move sheet: wf k vs k+8 top edge / lowest edge (sub-pixel coverage edge: first/last opaque row -/+ the alpha above/below it)',
         [round(max(tops), 3), round(max(lows), 3)], '<= 0.25 game px each', max(tops) <= 0.25 and max(lows) <= 0.25, 'game px')
    # walk cycle period in the re-assembled thief-main (plain walk wf 0 -> wf 0)
    emu = lanes['thief-main | R3c']['emu']
    # stop follow-through: per-cell motion on the sheets (not frozen) and f8 hands over to idle f0
    ft = {}
    for clip in ('move_out', 'move_out_w1', 'move_out_w2', 'move_out_w3', 'move_out_w4'):
        for skin, r in th['clips'].get(clip, {}).items():
            e = [float(np.abs(S.cell(r, i).astype(np.int32)[..., 3] - S.cell(r, i + 1).astype(np.int32)[..., 3]).sum() / 255 / GPX ** 2)
                 for i in range(r['frames'] - 1)]
            idle0 = S.cell(th['clips']['idle'][skin], 0)
            ft[f'{clip}/{skin}'] = {'alpha_change_per_step_gpx2': [round(x, 2) for x in e],
                                    'f8_vs_idle_f0_max_d': int(np.abs(S.cell(r, 8).astype(np.int32) - idle0.astype(np.int32)).max())}
    moving = all(sum(1 for x in v['alpha_change_per_step_gpx2'][:6] if x > 0.5) >= 5 for v in ft.values())
    hard('A6', 'stop follow-through kept on the sheets: every stop record changes silhouette on >= 5 of its first 6 steps (> 0.5 game px^2); '
               'the (a)/(c) cell sequence is the proof pose sequence (A1)', {k: v['alpha_change_per_step_gpx2'] for k, v in list(ft.items())[:3]},
         'not frozen', moving)
    SC['diag']['stop_follow_through'] = ft
    # cyan heights
    cy = man['figures']['cyan']
    rest_cell = S.cell(man['partial']['cyan']['rest']['front'], 0)
    h_sub, h_rows = height_gpx(rest_cell, 128)
    hard('A7', 'cyan front REST height on the sheet (alpha >= 128; sub-pixel coverage reading | whole sheet rows)', [round(h_sub, 3), round(h_rows, 3)],
         '45.0 +- 0.41 (one sheet row)', abs(h_sub - 45.0) <= 0.41, 'game px')
    cm = lanes['cyan-main | R3c']['emu']
    hs = []
    for o in cm:
        rr, _ = S.rec('cyan', o['clip'], o['skin'], partial_ok=True)
        hs.append(height_gpx(S.cell(rr, o['i']), 128)[0])
    hard('A8', 'cyan-main heights re-assembled from the sheets: min <= 43.5 and max >= 46.5 (not normalised)', [round(min(hs), 2), round(max(hs), 2)],
         'min <= 43.5, max >= 46.5 (proof 41.3-50.4)', min(hs) <= 43.5 and max(hs) >= 46.5, 'game px')
    per_clip_h = {}
    for clip, bys in cy['clips'].items():
        for skin, r in bys.items():
            v = [height_gpx(S.cell(r, i), 128)[0] for i in range(r['frames'])]
            per_clip_h[f'{clip}/{skin}'] = [round(min(v), 2), round(max(v), 2)]
    SC['diag']['cyan_height_range_per_record_gpx'] = per_clip_h
    grin = [o['k'] for o in cm if o['clip'] == 'perk' and o.get('mouth') == 'mouth-grin']
    run_ = max((len(list(g)) for g in _runs(grin)), default=0)
    hard('A9', 'perk grin held on the re-assembled cyan-main (60 fps frames with the grin cell, one run)', f'{run_} f = {run_ * 1000 / 60:.0f} ms', '333 ms',
         run_ == 20)
    # ---------------------------------------------------------------- (b) gates on every cell
    gates, worst = [], {'islands_a64': 0, 'islands_a128': 0, 'hole_max_gpx2': 0.0, 'ground_cov_gpx': 0.0, 'border_px': 0}
    for sect, fig, clip, skin, r in S.all_records():
        for i in range(r['frames']):
            g = cell_gates(S.cell(r, i), r['root'])
            g.update(section=sect, figure=fig, clip=clip, skin=skin, i=i, pid=r['s49']['cells'][i]['pid'])
            gates.append(g)
            for k in worst:
                worst[k] = max(worst[k], g[k])
    L.jw(L.OUT / 'build' / 'gates-cells.json', gates)
    thief_g = [g for g in gates if g['figure'] == 'thief']
    hard('B1', 'islands on every sheet cell (alpha >= 64 / >= 128): components other than the figure',
         [worst['islands_a64'], worst['islands_a128'], sum(1 for g in gates if g['islands_a64'])], '0 / 0', worst['islands_a64'] == 0 and worst['islands_a128'] == 0,
         'max per cell, cells with any')
    hard('B2', 'holes (tears) on every sheet cell, alpha >= 128 enclosed background', round(worst['hole_max_gpx2'], 3), '<= 0.5 game px^2',
         worst['hole_max_gpx2'] <= 0.5, 'game px^2')
    gmax = max(g['ground_cov_gpx'] for g in thief_g)
    hard('B3', 'ground on every THIEF cell: alpha coverage below the root line, max column (sub-pixel)', round(gmax, 3), '<= 0.40 game px', gmax <= 0.40, 'game px')
    hard('B4', 'cell clip: alpha > 0 on the outer row / column of any cell', worst['border_px'], '0', worst['border_px'] == 0, 'px')
    SC['diag']['hard_straight_runs'] = {'max_per_cell': max(g['hard_straight_runs'] for g in gates),
                                        'cells_with_any': sum(1 for g in gates if g['hard_straight_runs']),
                                        'top': sorted(([g['figure'], g['clip'], g['skin'], g['i'], g['hard_straight_runs']] for g in gates),
                                                      key=lambda x: -x[4])[:8]}
    SC['diag']['cells_gated'] = len(gates)
    # ---------------------------------------------------------------- (c) legibility (isolation renders)
    SC['legibility'] = legibility(tmp, S, man)
    # ---------------------------------------------------------------- (d) bytes
    by = {}
    for sect, fig, clip, skin, r in S.all_records():
        b = by.setdefault(f'{fig} {sect}', {'decoded_rgba': 0, 'file': 0, 'cells': 0})
        b['decoded_rgba'] += r['cell'][0] * r['frames'] * r['cell'][1] * 4
        b['file'] += (L.OUT / r['file']).stat().st_size
        b['cells'] += r['frames']
    for b in by.values():
        b['MiB'] = round(b['decoded_rgba'] / 2 ** 20, 2)
    SC['bytes'] = by
    SC['bytes_note'] = ('decoded RGBA of the SHEETS as loaded (Image decode, 2x board). The S45 12 MiB/figure budget is a DISPLAY-CACHE budget '
                        '(resampled to the display size); the sheet number is not that number and nothing here measures the cache.')
    for fig in ('thief', 'cyan'):
        b = by[f'{fig} figures']
        hard('D-' + fig, f'{fig}: decoded sheet bytes (playable records) vs the S45 12 MiB/figure figure (a DISPLAY-cache budget; this is the SHEET number)',
             b['MiB'], '12 MiB (reference only)', True, 'MiB')
    # ---------------------------------------------------------------- board composites
    SC['board'] = board_composites(tmp, S, man, C, TL)
    L.jw(L.OUT / 'build' / 'selfcheck.json', SC)
    for h in SC['hard']:
        print(('PASS ' if h['PASS'] else 'FAIL ') + h['id'], h['what'][:90], '|', str(h['value'])[:120])
    return SC


def _runs(ks):
    if not ks:
        return []
    out, cur = [], [ks[0]]
    for k in ks[1:]:
        if k == cur[-1] + 1:
            cur.append(k)
        else:
            out.append(cur); cur = [k]
    out.append(cur)
    return out


# ================================================================================================ (c) legibility
def legibility(tmp, S, man):
    """the proof's own metric definitions (proof-r3c/tools/metrics.py + measure.py), re-run on SHEET-resolution isolation renders (the
    same renderer, slots hidden via its hideRe option; masks alpha >= 128 on the box-averaged sheet cell, rows / columns in sheet px):
      tip P      per row: max x of the tip-only render - max x of the no-tip render, max over rows (metrics.tip_metrics 'P')
      arm C      per row: min x of the no-stub render - min x of the stub-only render (the side art faces left), max over rows
                 (metrics._front_clear); window A1 = walk wf14..wf2 (step 1)
      eye E1     the visor-only sheet cell resampled to the 1x game frame (22.5 px / tile) at the proof's 5 sub-pixel phases, premultiplied
                 luminance core >= 0.5 x max, largest component w / h / px (measure.eye_core_1x); min over the profile side cells
      teeth      mouth-only change (full vs no-mouth render) -> the bright strip (luminance >= 0.9 x the mouth's 90th percentile, >= 0.70)
    """
    th = man['figures']['thief']['clips']
    cy = man['figures']['cyan']['clips']
    side = {}
    for clip, bys in th.items():
        if 'side' in bys and (not clip.startswith('look_') or clip == 'look_s_up'):
            for i, c in enumerate(bys['side']['s49']['cells']):
                side.setdefault(c['pid'], (clip, i))
    tags = {'nostub': '^S_stub-L$', 'stub': '^(?!S_stub-L$)', 'eye': '^(?!S_visor$)', 'notip': '^S_hood-tip$', 'tip': '^(?!S_hood-tip$)'}
    poses = [{'pid': pid, 'skin': 'side', 'hideRe': re_, 'key': f'{pid}__{t}'} for pid in side for t, re_ in tags.items()]
    L.render(tmp, 'iso_thief', 'thief', poses, L.SS, L.SS * L.SCALE * L.BOARD_PER_RIG['thief'], L.CANVAS['thief'])
    grin_cells = [(k, r, i) for k, r in (('perk/front', cy['perk']['front']), ('taunt/front', cy['taunt']['front']), ('taunt/side', cy['taunt']['side']))
                  for i, c in enumerate(r['s49']['cells']) if c.get('mouth') == 'mouth-grin']
    cposes, seen = [], set()
    for k, r, i in grin_cells:
        pid = r['s49']['cells'][i]['pid']
        if pid not in seen:
            seen.add(pid)
            cposes.append({'pid': pid, 'skin': 'front' if 'front' in k else 'side', 'hideRe': '^mouth$', 'key': pid + '__nomouth'})
    L.render(tmp, 'iso_cyan', 'cyan', cposes, L.SS, L.SS * L.SCALE * L.BOARD_PER_RIG['cyan'], L.CANVAS['cyan'])
    geo = man['figures']['thief']

    def iso(rig, key, F):
        pm = L.box(L.load_premul(Path(tmp) / f'iso_{rig}' / f'{key}.png'), L.SS)
        cv = L.CANVAS[rig]
        x0, y0 = cv['rx'] - F['root'][0], cv['ry'] - F['root'][1]
        return pm[y0:y0 + F['cell'][1], x0:x0 + F['cell'][0]]

    def rows_extreme(m, fn):
        out = {}
        for y in np.nonzero(m.any(1))[0]:
            out[int(y)] = fn(np.nonzero(m[y])[0])
        return out

    res = {'unit': 'game px (sheet px / 2.444) unless named', 'side_cells': []}
    for pid, (clip, i) in side.items():
        m = {t: iso('thief', f'{pid}__{t}', geo)[..., 3] >= 0.5 for t in ('nostub', 'stub', 'notip', 'tip')}
        tmax, omax = rows_extreme(m['tip'], np.max), rows_extreme(m['notip'], np.max)
        P = max(((tmax[y] - omax[y]) / GPX for y in tmax if y in omax), default=None)
        smin, fmin = rows_extreme(m['stub'], np.min), rows_extreme(m['nostub'], np.min)
        Cc = max(((fmin[y] - smin[y]) / GPX for y in smin if y in fmin), default=None)
        vis = iso('thief', f'{pid}__eye', geo)
        cores = []
        for ph in ((0, 0), (6, 0), (0, 6), (6, 6), (3, 9)):
            step = GPX
            dh, dw = int(vis.shape[0] / step) + 2, int(vis.shape[1] / step) + 2
            small = resample(vis, dw, dh, -ph[0] / 12 * step, -ph[1] / 12 * step, step)
            c = small[..., :3].mean(-1)
            if c.max() <= 0:
                cores.append({'w': 0, 'h': 0, 'px': 0}); continue
            core = c >= 0.5 * c.max()
            lab, n = ndimage.label(core)
            sz = ndimage.sum(core, lab, range(1, n + 1)); j = int(np.argmax(sz)) + 1
            ys, xs = np.nonzero(lab == j)
            cores.append({'w': int(np.ptp(xs) + 1), 'h': int(np.ptp(ys) + 1), 'px': int(len(ys))})
        res['side_cells'].append({'clip': clip, 'i': i, 'pid': pid, 'tip_P': None if P is None else round(float(P), 3),
                                  'arm_C': None if Cc is None else round(float(Cc), 3), 'eye_core_1x': cores})
    walk = {c['i']: c for c in res['side_cells'] if c['clip'] == 'move'}
    A1w = [14, 15, 0, 1, 2]
    e1 = [(min(x['w'] for x in c['eye_core_1x']), min(x['h'] for x in c['eye_core_1x']), min(x['px'] for x in c['eye_core_1x']))
          for c in res['side_cells'] if not c['clip'].startswith('idle')]
    res['cyan_grin'] = []
    for k, r, i in grin_cells:
        c = r['s49']['cells'][i]
        full = L.u8_to_premul(S.cell(r, i))
        nom = iso('cyan', c['pid'] + '__nomouth', man['figures']['cyan'])
        mm = np.abs(full[..., :3] - nom[..., :3]).max(axis=2) > 0.10
        if not mm.any():
            continue
        st = np.where(full[..., 3:4] > 0, full[..., :3] / np.maximum(full[..., 3:4], 1e-6), 0)
        lum = 0.2126 * st[..., 0] + 0.7152 * st[..., 1] + 0.0722 * st[..., 2]
        teeth = mm & (lum >= max(0.70, np.percentile(lum[mm], 90) * 0.9))
        ty = np.nonzero(teeth.any(1))[0]; tx = np.nonzero(teeth.any(0))[0]
        my_ = np.nonzero(mm.any(1))[0]; mx_ = np.nonzero(mm.any(0))[0]
        res['cyan_grin'].append({'record': k, 'n': c['n'], 'mouth_w_gpx': round((mx_.max() - mx_.min() + 1) / GPX, 2),
                                 'mouth_h_gpx': round((my_.max() - my_.min() + 1) / GPX, 2),
                                 'teeth_h_gpx': round((ty.max() - ty.min() + 1) / GPX, 2) if ty.size else 0.0,
                                 'teeth_w_gpx': round((tx.max() - tx.min() + 1) / GPX, 2) if tx.size else 0.0})
    pg = [x for x in res['cyan_grin'] if x['record'] == 'perk/front']
    res['summary'] = {
        'tip_P_walk_mean': round(float(np.mean([walk[w]['tip_P'] for w in range(16)])), 3),
        'tip_P_walk_min_max': [min(walk[w]['tip_P'] for w in range(16)), max(walk[w]['tip_P'] for w in range(16))],
        'tip_P_all_side_max': max(c['tip_P'] for c in res['side_cells'] if c['tip_P'] is not None),
        'arm_C_A1_window_max': max(walk[w]['arm_C'] for w in A1w if walk[w]['arm_C'] is not None),
        'eye_E1_min_w_h_px_1x': [min(a for a, _, _ in e1), min(b for _, b, _ in e1), min(c for _, _, c in e1)],
        'eye_max_w_px_1x': max(x['w'] for c in res['side_cells'] for x in c['eye_core_1x']),
        'eye_max_area_px_1x': max(x['px'] for c in res['side_cells'] for x in c['eye_core_1x']),
        'perk_teeth_h_gpx': [min(x['teeth_h_gpx'] for x in pg), max(x['teeth_h_gpx'] for x in pg)] if pg else None,
        'perk_mouth_w_gpx': [min(x['mouth_w_gpx'] for x in pg), max(x['mouth_w_gpx'] for x in pg)] if pg else None,
        'proof_values': {'tip_P_walk_mean': 3.917, 'tip_P_walk_min': 3.0, 'tip_P_max': 4.667, 'arm_C_A1': 2.083, 'eye_E1': [3, 3, 8],
                         'eye_E3_area_max': 16, 'eye_E3_width_max': 4, 'source': 'proof-r3c/build/selfcheck.json (12 px per game px, per-slot coverage)'}}
    return res


# ================================================================================================ board composites
def board_composites(tmp, S, man, C, TL):
    """the thief and cyan from the SHEETS on the real board plate (engine display path emulated), 1x and 3x: rest, walk, look-ahead, stop,
    perk grin; cyan also over the brightest lava next to a walkable cell."""
    out = {}
    tm = TL['thief-main']['panels']['R3c']
    cmn = TL['cyan-main']['panels']['R3c']
    th, cy = man['figures']['thief']['clips'], man['figures']['cyan']['clips']
    picks = [('thief', tm[10], th['idle']['front'], 0, False, 'idle'),
             ('thief', tm[120], th['move']['side'], 3, False, 'walk L'),
             ('thief', tm[146], th['look_s_cam']['side'], tm[146]['wf'], False, 'look-ahead'),
             ('thief', tm[205], th['move_out_w1']['front'] if 'move_out_w1' in th else th['move_out']['front'], 1, False, 'stop f1'),
             ('cyan', cmn[40], cy['perk']['front'], 18, False, 'perk grin'),
             ('cyan', cmn[150], cy['move']['side'], 4, False, 'float')]
    for Z in (1, 3):
        tiles = []
        for rig, rec, r, i, flip, lab in picks:
            spec = C.crop_spec({'x': [rec]}, rig)
            cv = sheet_frame(C, rec, S.cell(r, i), r['root'], spec, Z, 'engine', flip, r['cell_board'], r['root_board'])
            tiles.append((C.to_img(cv), lab))
        # cyan over bright lava: the brightest plate spot within 0.6 tile of a walkable cell centre
        P = C.PLATE
        lum = (P[..., 0] * 0.2126 + P[..., 1] * 0.7152 + P[..., 2] * 0.0722) * np.clip(P[..., 0] - P[..., 2], 0, 1)   # bright AND lava-orange
        best = None
        for (c_, r_), (x, y, s) in C.CELL.items():
            yy, xx = int(y), int(x)
            v = float(lum[max(0, yy - int(0.6 * s)):yy + int(0.2 * s), max(0, xx - int(0.6 * s)):xx + int(0.6 * s)].mean())
            if best is None or v > best[0]:
                best = (v, x, y)
        rec = dict(cmn[40], pos=[best[1], best[2]])
        spec = C.crop_spec({'x': [rec]}, 'cyan')
        cv = sheet_frame(C, rec, S.cell(cy['perk']['front'], 18), cy['perk']['front']['root'], spec, Z, 'engine', False,
                         cy['perk']['front']['cell_board'], cy['perk']['front']['root_board'])
        tiles.append((C.to_img(cv), 'grin / lava'))
        h = max(t.height for t, _ in tiles) + 16 * Z
        W = sum(t.width for t, _ in tiles) + 6 * (len(tiles) - 1)
        can = Image.new('RGB', (W, h), (20, 16, 20))
        from PIL import ImageDraw
        d = ImageDraw.Draw(can)
        x = 0
        for t, lab in tiles:
            can.paste(t, (x, 0)); d.text((x + 2, t.height + 2), lab, fill=(230, 230, 230), font=C.font(8 * Z)); x += t.width + 6
        p = L.OUT / 'board' / f'board-composite-{Z}x.png'
        p.parent.mkdir(exist_ok=True)
        can.save(p)
        out[f'{Z}x'] = str(p.relative_to(L.OUT))
    out['lava_spot_plate_px'] = [round(best[1], 1), round(best[2], 1), round(best[0], 3)]
    out['path'] = 'S45 display path emulated: integer display cell (cell_board x cellPx/27.5, rounded), integer blit, area filter'
    return out

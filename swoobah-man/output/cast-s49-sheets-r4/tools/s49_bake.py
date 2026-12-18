# -*- coding: utf-8 -*-
"""S49 r3: the cell geometry is FIXED to r2 (X5); records carry an `optional` flag. r2 header: S49 sheet bake r2 - stage 3 (r2: the pose list and skins come from build/poses-<rig>.json of the COMPLETED export; sheets.json adds
`s49.reserved` = the G7 / G8 slots for animotty): RENDER every export pose (proof renderer, 'render' mode = no bone write, no post-pass) and write the SHEETS +
sheets.json in the assets/cast-s41 manifest schema.

Per pose: rendered at SS = 4 hi-res px per sheet px (sheet = 2x board = 55 px per tile), premultiplied 4x4 box average (the proof's own
downsample method, the factor its 3x path uses), stored straight-alpha uint8. One uniform cell per figure, root = the rig origin = the lane
ground line, on an even sheet-px row / column (so root_board is exact) and the cell symmetric about the root x (the engine mirrors about it).
Also renders every export pose at the PROOF's own resolution (12 px per game px, the proof canvas) into <tmp>/ex_thief | ex_cyan, which is
what proof-r3c/tools/compose.py reads - the check stage rebuilds the proof frames from those.
"""
import json
import numpy as np
from PIL import Image
import s49_lib as L


def pose_list(rig):
    P = L.jr(L.OUT / 'build' / f'poses-{rig}.json')
    return [{'pid': pid, 'skin': r['skin']} for pid, r in sorted(P.items())]


def render_all(tmp):
    stats = {}
    for rig in ('thief', 'cyan'):
        poses = pose_list(rig)
        unit = L.SS * L.SCALE * L.BOARD_PER_RIG[rig]
        stats[rig] = L.render(tmp, f'sheet_{rig}', rig, poses, L.SS, unit, L.CANVAS[rig])
        # the proof resolution (compose.py reads <tmp>/ex_thief / ex_cyan)
        L.render(tmp, f'ex_{rig}', rig, poses, 12, L.PROOF_UNIT[rig], L.PROOF_CANVAS[rig])
    return stats


def load_cells(tmp, rig):
    """pid -> straight-alpha uint8 sheet-res array on the full render canvas (root at (rx, ry))."""
    out = {}
    for p in pose_list(rig):
        pm = L.box(L.load_premul(tmp / f'sheet_{rig}' / f"{p['pid']}.png"), L.SS)
        out[p['pid']] = L.to_straight_u8(pm)
    return out


FIT = {}


def geometry(cells, rig):
    """r3: the uniform cell is FIXED to the r2 sheets (X5: the cell never grows without a ruling). Every pose is checked against it: alpha > 0
    on or outside the cell's outer row / column = a pose that needs more room (reported in build/fit.json, never clipped silently)."""
    r2 = L.jr(L.R2 / 'sheets.json')['figures'][rig]
    cv = L.CANVAS[rig]
    W, H = r2['cell']
    rx, ry = cv['rx'], cv['ry']
    g = {'x0': rx - int(r2['root'][0]), 'y0': ry - int(r2['root'][1]), 'W': W, 'H': H, 'root': [int(r2['root'][0]), int(r2['root'][1])]}
    over = {}
    for pid, a in cells.items():
        al = a[..., 3]
        m = np.argwhere(al > 0)
        inside = al[g['y0'] + 1:g['y0'] + H - 1, g['x0'] + 1:g['x0'] + W - 1]
        lost = int((al > 0).sum() - (inside > 0).sum())
        if lost:
            over[pid] = {'px_on_or_outside_cell_border': lost, 'bbox_canvas': [int(m[:, 1].min()), int(m[:, 0].min()), int(m[:, 1].max()), int(m[:, 0].max())]}
    FIT[rig] = {'cell': [W, H], 'root': g['root'], 'poses_needing_more_room': over}
    return g


def crop(a, g):
    return a[g['y0']:g['y0'] + g['H'], g['x0']:g['x0'] + g['W']]


def strip(cells_u8, cells, g):
    im = np.zeros((g['H'], g['W'] * len(cells), 4), np.uint8)
    for i, c in enumerate(cells):
        a = crop(cells_u8[c['pid']], g)
        if c.get('flip'):
            a = a[:, ::-1]                              # the celebrate side-R cell is mirrored about the root (cell symmetric)
        im[:, i * g['W']:(i + 1) * g['W']] = a
    return im


def loop_seconds(fig, clip, rec, n):
    if clip == 'move' or clip.startswith('look_'):
        return round((4.0 / 7.2) if fig == 'thief' else (1.5 / 3.6), 6)
    if fig == 'thief' and clip == 'turn':
        return round(5 / 24, 6)                         # the overlay runs n 0..4; n 5 is the plain move cell
    if clip == 'taunt':
        return 1.25
    return round(n / rec['fps'], 6)


def record(fig, clip, skin, rec, g, file):
    n = len(rec['cells'])
    cells_desc = []
    for c in rec['cells']:
        cells_desc.append({k: v for k, v in c.items() if k not in ('in_export',)})
    r = {'anim': clip, 'cell': [g['W'], g['H']], 'cell_board': [g['W'] / L.SCALE, g['H'] / L.SCALE], 'file': file,
         'fps': round(float(rec['fps']), 6), 'frames': n, 'loop': bool(rec['loop']), 'loop_seconds': loop_seconds(fig, clip, rec, n),
         'root': list(g['root']), 'root_board': [g['root'][0] / L.SCALE, g['root'][1] / L.SCALE], 'scale': L.SCALE,
         's49': {'drive': rec['drive'], 'cells': cells_desc}}
    for k in ('substituted', 'entry_phase', 'missing', 'optional'):
        if k in rec:
            r['s49'][k] = rec[k]
    if fig == 'thief' and clip == 'turn':
        r['s49']['grid'] = {f"{c.get('n')},{c.get('wf_asked', c.get('wf'))}": i for i, c in enumerate(rec['cells'])}
    return r


def rest_height_board(cells_u8, pid, g):
    a = crop(cells_u8[pid], g)
    rows = np.where((a[..., 3] >= 128).any(axis=1))[0]
    return int(rows.max() - rows.min() + 1) / L.SCALE


def bake(tmp, cov, plan):
    cells = {rig: load_cells(tmp, rig) for rig in ('thief', 'cyan')}
    geo = {rig: geometry(cells[rig], rig) for rig in ('thief', 'cyan')}
    man = {'note': 'generated by output/cast-s49-sheets-r4/tools/rebuild.py from the r4 export output/cast-s49-sheets-r4/export (thief %s, '
                   'cyan %s) = the r3 export (thief %s, cyan %s) + KEY-POSES-THIEF-CYAN-v5.1-DELTA.md (hit front clutch f5-f12, break B front tug, '
                   'move_hit visor 0.55 + side cloak copy) + the X1 key route (hit stubs mirrored x -0.5 on f1-f15) + the plates-v5 front/stub-L '
                   'root rim - do not hand-edit. Schema = assets/cast-s41/manifest.json; every record adds an `s49` block (the cell table '
                   'and the engine rule). Files are relative to this folder (the loader BASE). `s49.reserved` = the r2 G7 / G8 slots, now FILLED; '
                   '`s49.optional` = records the engine loads only on the user decision (caught).'
                   % (L.EXPORT_MD5['thief'], L.EXPORT_MD5['cyan'], L.SRC_MD5['thief'], L.SRC_MD5['cyan']),
           'tile_board_px': L.TILE_BOARD_PX, 'figures': {}, 'partial': {},
           's49': {'export_md5': dict(L.EXPORT_MD5), 'source_export_md5': dict(L.SRC_MD5), 'reserved': plan['reserved'], 'optional': plan['optional'], 'renderer': {'render_frames.mjs': L.RENDERER_MD5, 'renderer-r4-thief.mjs': L.CORE_MD5,
                                                           'mode': 'render (no bone write, no post-pass)'},
                   'sheet_px_per_game_px': round(L.SHEET_PER_GAME, 6), 'game_px_per_tile_proof': L.GAME_TILE_PX,
                   'board_px_per_rig_unit': {k: round(v, 6) for k, v in L.BOARD_PER_RIG.items()},
                   'downsample': f'premultiplied {L.SS}x{L.SS} box average of the hi-res render, straight-alpha PNG',
                   'gaps': plan['gaps']}}
    written = []
    rest = {'thief': plan['partial']['thief']['rest']['front']['cells'][0]['pid'],
            'cyan': plan['partial']['cyan']['rest']['front']['cells'][0]['pid']}
    for fig in ('thief', 'cyan'):
        g = geo[fig]
        F = {'board_px_tall': round(rest_height_board(cells[fig], rest[fig], g), 3), 'cell': [g['W'], g['H']],
             'cell_board': [g['W'] / L.SCALE, g['H'] / L.SCALE], 'hover_board_px': 0.0,
             'root': list(g['root']), 'root_board': [g['root'][0] / L.SCALE, g['root'][1] / L.SCALE], 'scale': L.SCALE,
             'source': f'output/cast-s49-sheets-r4/export/{fig}', 'uniform_cell': True,
             'walk_cycle_tiles': 4.0 if fig == 'thief' else 1.5, 'clips': {},
             's49': {'side_faces': 'left' if fig == 'thief' else 'right',
                     'note': ('side art faces screen-LEFT: the engine mirrors for facing R (s41 ghosts are the opposite)' if fig == 'thief' else
                              'side art faces screen-RIGHT (as s41): mirrored for facing L'),
                     'rest_pid': rest[fig], 'board_px_tall_is': 'the setup REST front, alpha >= 128 rows / 2 (board px)'}}
        for clip, byskin in plan['figures'][fig].items():
            F['clips'][clip] = {}
            for skin, rec in byskin.items():
                file = f'{fig}/{clip}-{skin}.png'
                im = strip(cells[fig], rec['cells'], g)
                L.save_png(im, L.OUT / file)
                written.append(file)
                F['clips'][clip][skin] = record(fig, clip, skin, rec, g, file)
        man['figures'][fig] = F
        man['partial'][fig] = {}
        for clip, byskin in plan['partial'][fig].items():
            man['partial'][fig][clip] = {}
            for skin, rec in byskin.items():
                file = f'partial/{fig}/{clip}-{skin}.png'
                im = strip(cells[fig], rec['cells'], g)
                L.save_png(im, L.OUT / file)
                written.append(file)
                man['partial'][fig][clip][skin] = record(fig, clip, skin, rec, g, file)
    L.jw(L.OUT / 'sheets.json', man)
    L.jw(L.OUT / 'build' / 'fit.json', FIT)
    return man, geo, written

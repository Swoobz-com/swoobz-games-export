# -*- coding: utf-8 -*-
"""S49 r2 - stage 5: NEW-CELLS.html. Every cell sequence the user has never seen in a proof, from the SHEETS, on the real board plate
(characterpacman/board-plate-XL.png via proof-r3c/tools/compose.py), through the emulated S45 display path (integer display cell, integer
blit, area filter), at 1x (22.5 px per tile = the proof's game frame) and 3x:
  A. the new-cell LANES (s49_newlanes): the figure moving on the board, 60 fps, cells picked by the engine emulator from the sheets.
  B. every record that holds a new cell: its cells played IN PLACE at the record's own rate (time clips: fps; distance clips at the
     proof speed: thief 16 wf / 556 ms, cyan 12 ff / 417 ms), looping; plus a 3x contact strip with the new cells marked.
  C. the one gate finding on a new cell (gateotty's L2 instrument).
Animated WebP at 60 fps timing (16/17 ms): part B (the cells) LOSSLESS; part A lanes lossy q92 (49 MB lossless otherwise). -> NEW-CELLS.html + newcells/*.webp|png
"""
import math, html
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import s49_lib as L
import s49_check as K

PLACE = (28, 23)                                    # a walkable cell of the corridor on row 23 (in-place playback spot)
DUR = lambda n: [17 if i % 3 else 16 for i in range(n)]


def save_anim(imgs, out, lossless=True):
    out.parent.mkdir(parents=True, exist_ok=True)
    kw = dict(lossless=True, quality=100) if lossless else dict(lossless=False, quality=92)
    imgs[0].save(out, save_all=True, append_images=imgs[1:], duration=DUR(len(imgs)), loop=0, method=4, **kw)
    return out.relative_to(L.OUT).as_posix()


def label(im, text, Z, C):
    W, H = im.size
    can = Image.new('RGB', (W, H + 11 * Z), (18, 14, 18))
    can.paste(im, (0, 0))
    ImageDraw.Draw(can).text((2, H + Z), text, fill=(225, 225, 225), font=C.font(8 * Z))
    return can


def lane_anim(S, C, name, frames, emu, rig, Z, out):
    spec = C.crop_spec({'x': frames}, rig)
    imgs = []
    for r, o in zip(frames, emu):
        L.quiet_check('newcells')
        rr, _ = S.rec(rig, o['clip'], o['skin'], partial_ok=True)
        cell = S.cell(rr, o['i'])
        cv = K.sheet_frame(C, r, cell, rr['root'], spec, Z, 'engine', o['flip'], rr['cell_board'], rr['root_board'])
        tag = f"k{r['k']} {o['clip']}/{o['skin']}[{o['i']}]" + (' LA' if o.get('la') else '')
        imgs.append(label(C.to_img(cv), tag, Z, C))
    return save_anim(imgs, out, lossless=False)             # lanes: lossy q92 (size); the cells themselves are lossless in part B


def rate_of(fig, clip, rec):
    if clip == 'move' or clip.startswith('look_'):
        return rec['frames'] / rec['loop_seconds']
    if fig == 'thief' and clip == 'turn':
        return 24.0
    if clip == 'taunt':
        return 38 / 1.25
    return rec['fps']


def record_anim(S, C, fig, clip, skin, rec, Z, out, new_idx):
    x, y, _ = C.CELL[PLACE]
    pr = {'pos': [x, y], 'rig': fig}
    spec = C.crop_spec({'x': [pr]}, fig)
    fps = rate_of(fig, clip, rec)
    n = rec['frames']
    total = int(math.ceil(n * 60 / fps)) + (18 if not rec['loop'] else 0)        # one-shots hold the last cell for 0.3 s
    imgs = []
    for k in range(total):
        i = min(n - 1, int(math.floor(k * fps / 60)))
        cv = K.sheet_frame(C, pr, S.cell(rec, i), rec['root'], spec, Z, 'engine', False, rec['cell_board'], rec['root_board'])
        c = rec['s49']['cells'][i]
        d = ','.join(f'{a}{c[a]}' for a in ('n', 'wf', 'ff') if a in c)
        imgs.append(label(C.to_img(cv), f"{clip}/{skin} [{i}] {d}" + (' NEW' if i in new_idx else ''), Z, C))
    return save_anim(imgs, out), round(fps, 3)


def contact(S, fig, rec, new_idx, out, Z=3):
    W, H = rec['cell']
    step = L.SHEET_PER_GAME / Z
    tiles = []
    bg = np.array([0.16, 0.13, 0.16], np.float32)
    for i in range(rec['frames']):
        pm = L.u8_to_premul(S.cell(rec, i))
        dw, dh = int(round(W / step)), int(round(H / step))
        sm = K.resample(pm, dw, dh, 0.0, 0.0, step)
        rgb = sm[..., :3] + bg * (1 - sm[..., 3:4])
        t = (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)
        if i in new_idx:
            t[:2] = t[-2:] = (255, 60, 200); t[:, :2] = t[:, -2:] = (255, 60, 200)
        tiles.append(t)
        tiles.append(np.full((dh, 3, 3), 70, np.uint8))
    im = np.concatenate(tiles[:-1], axis=1)
    out.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(im).save(out, optimize=True)
    return out.relative_to(L.OUT).as_posix()


def run(tmp, man):
    S = K.Sheets(man)
    C = K.compose_mod(tmp)
    PT = {rig: L.jr(L.OUT / 'build' / f'poses-{rig}.json') for rig in ('thief', 'cyan')}
    nl = L.jr(L.OUT / 'build' / 'lanes-new.json')
    ND = L.OUT / 'newcells'
    ND.mkdir(exist_ok=True)
    if not K.NEWLANES:
        import s49_newlanes as NL
        cov = L.jr(L.OUT / 'build' / 'coverage.json')
        K.NEWLANES.update(NL.build(tmp, cov['cyan_turn_entry_in_export']))
    lane_rows = []
    for name, v in K.NEWLANES.items():
        ev = nl['NEW ' + name]
        emu = ev['emu']
        safe = name.split(' ')[0]
        p1 = lane_anim(S, C, name, v['frames'], emu, v['rig'], 1, ND / f'lane-{safe}-1x.webp')
        p3 = lane_anim(S, C, name, v['frames'], emu, v['rig'], 3, ND / f'lane-{safe}-3x.webp')
        lane_rows.append((name, v, ev, p1, p3))
    rec_rows = []
    for fig, F in man['figures'].items():
        for clip, bys in F['clips'].items():
            for skin, rec in bys.items():
                new_idx = {i for i, c in enumerate(rec['s49']['cells']) if PT[fig][c['pid']]['origin'] == 'r2-new'}
                if not new_idx:
                    continue
                base = f'rec-{fig}-{clip}-{skin}'
                a1, fps = record_anim(S, C, fig, clip, skin, rec, 1, ND / f'{base}-1x.webp', new_idx)
                a3, _ = record_anim(S, C, fig, clip, skin, rec, 3, ND / f'{base}-3x.webp', new_idx)
                cs = contact(S, fig, rec, new_idx, ND / f'{base}-cells-3x.png')
                rec_rows.append((fig, clip, skin, rec, new_idx, fps, a1, a3, cs))
    write_html(man, lane_rows, rec_rows)
    return {'lanes': len(lane_rows), 'records': len(rec_rows)}


def write_html(man, lane_rows, rec_rows):
    e = html.escape
    SC = L.jr(L.OUT / 'build' / 'selfcheck.json')
    gv = L.jr(L.OUT / 'build' / 'gv-new.json')
    comp = L.jr(L.OUT / 'build' / 'complete.json')
    h = ['<!doctype html><meta charset="utf-8"><title>S49 r2 · NEW CELLS (never seen in a proof)</title>',
         '<style>body{background:#151215;color:#ddd;font:13px system-ui;margin:16px;max-width:1500px}img{image-rendering:pixelated;display:inline-block;'
         'vertical-align:top;margin:2px 10px 2px 0}h2{margin-top:30px;border-top:1px solid #444;padding-top:10px}small{color:#9a9a9a}'
         '.s{overflow-x:auto;padding:4px 0}code{color:#bcd}td,th{padding:2px 8px;border-bottom:1px solid #333;text-align:left}.warn{color:#fb7}</style>',
         '<h1>S49 r2 · the cells you have never seen in a proof</h1>',
         '<p>The r3c proof played only the poses its lanes needed. These cells were generated now from the SAME round-3c generator (same keys, '
         'same rules, same ground solver) so every cell the engine can reach exists. Nothing here is new motion design. G7 (thief idle-break A/B) '
         'and G8 (thief hit, cyan strike/spook) are NOT here: they wait for animotty\'s spec.</p>',
         f'<p><small>All pictures are the SHEETS (sheets.json md5 <code>{L.md5(L.OUT / "sheets.json")}</code>) on the real board plate through the '
         'emulated S45 display path (integer display cell, integer blit, area filter as a stand-in for Chrome "high"). 1x = the game frame '
         '(22.5 px per tile), 3x = the same at 3 px per game px. Animations are WebP at 60 fps: the in-place record loops (B) are lossless, the board lanes (A) lossy q92 for size. Self-check only (rigotty); awaiting gateotty.</small></p>',
         '<h2>What was added</h2><table><tr><th>gap</th><th>record</th><th>new cells</th></tr>']
    for gid, d in sorted(comp['new_cells_by_gap'].items()):
        for k, n in sorted(d.items()):
            h.append(f'<tr><td>{gid}</td><td>{e(k)}</td><td>{n}</td></tr>')
    h.append('</table>')
    h.append('<h2>A · New-cell lanes on the board (the engine rule playing the sheets, 60 fps)</h2>'
             '<p><small>Each lane was built with the proof\'s own simulator; the sheet cell the engine rule picks equals the simulator\'s pose on '
             'every frame (HARD A10). Captions: frame, record/skin[cell], LA = look-ahead head.</small></p>')
    for name, v, ev, p1, p3 in lane_rows:
        evs = ', '.join(f'k{k} {a} {b}' for k, a, b in ev['events'])
        h.append(f'<h3>{e(name)}</h3><p><small>{e(v["note"])} · waypoints {v["wp"]} · {ev["frames"]} frames · pose identity mismatches '
                 f'{len(ev["pid_mismatch"])} · gaps {len(ev["gap_frames"])} · events: {e(evs)}'
                 + (f' · cyan turn frames baked at their T11 (c) variant: {len(ev["turn_quantised"])}' if ev['turn_quantised'] else '')
                 + f'</small></p><div class="s"><img src="{p1}"><img src="{p3}"></div>')
    h.append('<h2>B · Every record with new cells, played in place at its own rate</h2>'
             '<p><small>1x and 3x loop; one-shots hold their last cell 0.3 s before looping. Contact strip (3x): new cells framed magenta. '
             'Walk / float / look records are distance-driven; here they run at the proof speed (thief 7.2 cells/s, cyan 3.6 cells/s) on the spot. '
             'The thief turn plays its 11 grid cells in grid order at 24 fps (in game the pair depends on the corner offset).</small></p>')
    for fig, clip, skin, rec, new_idx, fps, a1, a3, cs in rec_rows:
        h.append(f'<h3>{fig} · {clip} · {skin}</h3><p><small>{rec["frames"]} cells, {len(new_idx)} new · played at {fps} cells/s · '
                 f'{e(rec["s49"]["drive"])}</small></p><div class="s"><img src="{a1}"><img src="{a3}"></div><div class="s"><img src="{cs}"></div>')
    l2 = gv['rows']['L2 COMP reading (R9) + R11 rim, every new pose']
    h.append('<h2>C · Gate findings on new cells (gateotty\'s own r3b instrument, run by the maker)</h2>')
    if l2['cuts']:
        for c in l2['cuts']:
            h.append(f'<p class="warn">L2 CUT (R9 composite + R11 rim): <b>{e(c["pose"])}</b>, slot {c["slot"]}, straight run {c["extent_px"]} game px, '
                     f'rim median {c["rim_run"][1]} vs the slot outline {c["rim_rest_of_slot_outline"][1]} (delta {c["median_delta"]}, bound 10). '
                     f'Shipped as generated (no new keys in this round); for gateotty / animotty to rule.</p>'
                     f'<p><small>12x composite, x2 nearest; right = the run marked magenta.</small></p><img src="{c["picture"]}">')
    else:
        h.append('<p>none</p>')
    h.append('<h2>HARD self-check (sheets)</h2><table><tr><th>id</th><th>what</th><th>value</th><th></th></tr>')
    for r in SC['hard']:
        h.append(f'<tr><td>{r["id"]}</td><td>{e(r["what"])[:200]}</td><td>{e(str(r["value"]))[:180]}</td><td>{"PASS" if r["PASS"] else "FAIL"}</td></tr>')
    h.append('</table>')
    (L.OUT / 'NEW-CELLS.html').write_text('\n'.join(h), encoding='utf-8')

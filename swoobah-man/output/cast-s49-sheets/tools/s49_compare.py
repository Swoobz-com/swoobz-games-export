# -*- coding: utf-8 -*-
"""S49 sheet bake - stage 5: COMPARE.html (proof-r3c frames | sheet-rebuilt frames, 1x and 3x) + compare/ media.

Per record (clip x skin): a strip of every cell - row 1 the PROOF pose (the proof's own 12 px / game px render, box-averaged to 1x / 3x),
row 2 the SHEET cell (area-resampled from the 2x-board sheet to the same 1x / 3x game frame, root on the same pixel), row 3 |d| x4.
Per lane: an animated WebP at 60 fps (lossy q90, for looking; the numbers come from the check stage), PROOF | SHEET (bake) | SHEET (S45 display path emulated), 1x for every lane and 3x for the
focus windows (thief turn + look-ahead, stop, cash-out; cyan perk grin, taunt).
"""
import math, json, html
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import s49_lib as L
import s49_check as K

GPX = L.SHEET_PER_GAME
BG = np.array([0.16, 0.13, 0.16], np.float32)
WINDOWS_3X = {'thief-main | R3c': [(60, 100, 'start'), (128, 175, 'look-ahead + turn'), (196, 232, 'stop (c)'), (280, 320, 'cash-out')],
              'cyan-main | R3c': [(0, 60, 'perk grin'), (190, 215, 'turn'), (248, 300, 'taunt'), (345, 372, 'stop')],
              'I-8 | R3c (c)': [(40, 75, 'stop (c) W2')], 'I-15 | R3c want L -> R': [(36, 60, 'want change + turn')]}


def flat(pm):
    return pm[..., :3] + BG * (1 - pm[..., 3:4])


def to_u8(rgb):
    return (np.clip(rgb, 0, 1) * 255 + 0.5).astype(np.uint8)


def proof_cell(tmp, rig, pid, flip, Z, box_gpx, root_gpx):
    """the proof render (12 px / game px) box-averaged to Z px / game px, cropped to the figure cell box (game px), root on a pixel corner."""
    a = L.load_premul(Path(tmp) / f'ex_{rig}' / f'{pid}.png')
    if flip:
        a = a[:, ::-1]
    f = 12 // Z
    pc = L.PROOF_CANVAS[rig]
    rx, ry = pc['rx'], pc['ry']
    if flip:
        rx = pc['W'] - rx
    small = L.box(a, f)                                  # Z px per game px, root at (rx*Z, ry*Z)
    W, H = int(round(box_gpx[0] * Z)), int(round(box_gpx[1] * Z))
    x0, y0 = rx * Z - int(round(root_gpx[0] * Z)), ry * Z - int(round(root_gpx[1] * Z))     # root on the SAME integer dest pixel as the sheet
    out = np.zeros((H, W, 4), np.float32)
    sl = small[max(0, y0):y0 + H, max(0, x0):x0 + W]
    out[max(0, -y0):max(0, -y0) + sl.shape[0], max(0, -x0):max(0, -x0) + sl.shape[1]] = sl
    return out


def sheet_cell(u8, root, Z, box_gpx, root_gpx):
    pm = L.u8_to_premul(u8)
    step = GPX / Z
    W, H = int(round(box_gpx[0] * Z)), int(round(box_gpx[1] * Z))
    # dest px (i) -> source: root_src + (i - root_dst) * step, root_dst = root_gpx * Z
    return K.resample(pm, W, H, root[0] - int(round(root_gpx[0] * Z)) * step, root[1] - int(round(root_gpx[1] * Z)) * step, step)


def record_strip(tmp, S, fig, clip, skin, r, out_png):
    box_gpx = (r['cell'][0] / GPX, r['cell'][1] / GPX)
    root_gpx = (r['root'][0] / GPX, r['root'][1] / GPX)
    rows = {}
    stats = []
    for Z in (1, 3):
        P, Q, D = [], [], []
        for i, c in enumerate(r['s49']['cells']):
            pc = proof_cell(tmp, fig, c['pid'], bool(c.get('flip')), Z, box_gpx, root_gpx)
            sc = sheet_cell(S.cell(r, i), r['root'], Z, box_gpx, root_gpx)
            fp, fs = flat(pc), flat(sc)
            d = np.abs(fp - fs).max(axis=2)
            if Z == 1:
                m = (pc[..., 3] > 0) | (sc[..., 3] > 0)
                stats.append([round(float(d.max() * 255), 1), round(float(d[m].mean() * 255), 2) if m.any() else 0.0])
            P.append(to_u8(fp)); Q.append(to_u8(fs)); D.append(to_u8(np.repeat(np.clip(d * 4, 0, 1)[..., None], 3, 2)))
        gap = np.zeros((P[0].shape[0], 2 * Z, 3), np.uint8) + 60
        row = lambda xs: np.concatenate(sum([[x, gap] for x in xs], [])[:-1], axis=1)
        sep = np.zeros((2 * Z, row(P).shape[1], 3), np.uint8) + 90
        rows[Z] = np.concatenate([row(P), sep, row(Q), sep, row(D)], axis=0)
    paths = {}
    for Z, im in rows.items():
        p = out_png.with_name(out_png.stem + f'-{Z}x.png')
        Image.fromarray(im).save(p, optimize=True)
        paths[Z] = p
    return paths, stats


def lane_media(tmp, S, C, lane_key, frames, emu, Z, k0, k1, out):
    rig = frames[0]['rig']
    spec = C.crop_spec({'x': frames}, rig)
    imgs = []
    for r, o in list(zip(frames, emu))[k0:k1]:
        L.quiet_check('compare')
        rr, _ = S.rec(rig, o['clip'], o['skin'], partial_ok=True)
        cell = S.cell(rr, o['i'])
        pf = C.to_img(C.render_panel(r, spec, Z))
        sb = C.to_img(K.sheet_frame(C, r, cell, rr['root'], spec, Z, 'bake', o['flip'], rr['cell_board'], rr['root_board']))
        se = C.to_img(K.sheet_frame(C, r, cell, rr['root'], spec, Z, 'engine', o['flip'], rr['cell_board'], rr['root_board']))
        W, H = pf.size
        can = Image.new('RGB', (3 * W + 8 * Z, H + 12 * Z), (18, 14, 18))
        for j, im in enumerate((pf, sb, se)):
            can.paste(im, (j * (W + 4 * Z), 0))
        d = ImageDraw.Draw(can)
        f = C.font(8 * Z)
        for j, t in enumerate(('PROOF r3c', 'SHEET (bake)', 'SHEET (S45 path)')):
            d.text((j * (W + 4 * Z) + 2, H + Z), f'{t} k{r["k"]}', fill=(220, 220, 220), font=f)
        imgs.append(can)
    imgs[0].save(out, save_all=True, append_images=imgs[1:], duration=[17 if i % 3 else 16 for i in range(len(imgs))], loop=0, lossless=False, quality=90, method=4)
    return out


def run(tmp, man):
    S = K.Sheets(man)
    C = K.compose_mod(tmp)
    TL = L.jr(L.PROOF / 'build' / 'timeline.json')
    lanes = L.jr(L.OUT / 'build' / 'lanes.json')
    SC = L.jr(L.OUT / 'build' / 'selfcheck.json')
    CD = L.OUT / 'compare'
    CD.mkdir(exist_ok=True)
    rec_rows = []
    for sect, fig, clip, skin, r in S.all_records():
        p, st = record_strip(tmp, S, fig, clip, skin, r, CD / f'{sect}-{fig}-{clip}-{skin}.png')
        rec_rows.append((sect, fig, clip, skin, r, p, st))
    lane_rows = []
    for key, v in lanes.items():
        lane, pn = key.split(' | ')
        frames = TL[lane]['panels'][pn]
        safe = key.replace(' | ', '__').replace(' ', '_').replace('>', '').replace('(', '').replace(')', '')
        p1 = lane_media(tmp, S, C, key, frames, v['emu'], 1, 0, len(frames), CD / f'lane-{safe}-1x.webp')
        w3 = []
        for a, b, lab in WINDOWS_3X.get(key, []):
            w3.append((lab, a, b, lane_media(tmp, S, C, key, frames, v['emu'], 3, a, b, CD / f'lane-{safe}-3x-k{a}-{b}.webp')))
        lane_rows.append((key, v, p1, w3))
    L.jw(L.OUT / 'build' / 'compare-stats.json', {f'{a} {b} {c} {d}': {'cells_1x_max_mean': st} for a, b, c, d, r, p, st in rec_rows})
    write_html(man, SC, rec_rows, lane_rows)


def write_html(man, SC, rec_rows, lane_rows):
    e = html.escape
    rel = lambda p: Path(p).relative_to(L.OUT).as_posix()
    h = ['<!doctype html><meta charset="utf-8"><title>S49 sheets vs proof-r3c</title>',
         '<style>body{background:#151215;color:#ddd;font:13px system-ui;margin:16px}img{image-rendering:pixelated;display:block}'
         '.s{overflow-x:auto;border:1px solid #333;margin:4px 0 14px;padding:4px}h2{margin-top:28px}td,th{padding:2px 8px;border-bottom:1px solid #333;text-align:left}'
         '.fail{color:#f77}.pass{color:#7d7}small{color:#999}</style>',
         '<h1>S49 · thief + cyan sheets baked from proof-r3c/export · PROOF | SHEET</h1>',
         f'<p>sheets.json md5 <code>{L.md5(L.OUT / "sheets.json")}</code> · export thief <code>{L.EXPORT_MD5["thief"]}</code> cyan <code>{L.EXPORT_MD5["cyan"]}</code> · '
         f'sheet = 2x board (55 px / tile) = {GPX:.4f} px per proof game px · self-check only (rigotty); awaiting gateotty.</p>',
         '<p><small>PROOF = the proof\'s own renderer + compose.py on the same export (12 px / game px, box-averaged). SHEET (bake) = the sheet cell '
         'area-resampled to the game frame, root on the same sub-pixel point: this is the bake fidelity. SHEET (S45 path) = the engine\'s display '
         'path emulated (integer display cell, integer blit, area filter standing in for Chrome "high"): it adds the engine\'s own &le; 0.5 px '
         'snap and cell-size rounding, which the s41 set has too. Strips: row 1 proof, row 2 sheet, row 3 |d| x4.</small></p>',
         '<h2>HARD self-check (on the sheet PNGs)</h2><table><tr><th>id</th><th>what</th><th>value</th><th>bound</th><th></th></tr>']
    for r in SC['hard']:
        h.append(f'<tr><td>{r["id"]}</td><td>{e(r["what"])}</td><td>{e(str(r["value"]))[:220]}</td><td>{e(str(r["bound"]))}</td>'
                 f'<td class="{"pass" if r["PASS"] else "fail"}">{"PASS" if r["PASS"] else "FAIL"}</td></tr>')
    h.append('</table>')
    h.append(f'<h2>Board composites (sheets on the real plate, S45 path emulated)</h2><img src="{SC["board"]["1x"]}"><br><img src="{SC["board"]["3x"]}">')
    h.append('<h2>Lanes at 60 fps: PROOF | SHEET (bake) | SHEET (S45 path)</h2>')
    for key, v, p1, w3 in lane_rows:
        h.append(f'<h3>{e(key)}</h3><p><small>{v["frames"]} frames · pose identity mismatches {len(v["pid_mismatch"])} · gap frames {len(v["gap_frames"])} · '
                 f'bake max|d| {v["bake_max"]} mean {v["bake_mean"]} · S45-path max {v["engine_max"]} mean {v["engine_mean"]} '
                 f'(same position: max {v["engine_samepos_max"]} mean {v["engine_samepos_mean"]}) · LA frames {v["la_frames"]}</small></p>'
                 f'<div class="s"><img src="{rel(p1)}"></div>')
        for lab, a, b, p in w3:
            h.append(f'<p><small>3x · k{a}-{b} · {e(lab)}</small></p><div class="s"><img src="{rel(p)}"></div>')
    h.append('<h2>Per record: every cell, PROOF (row 1) | SHEET (row 2) | |d| x4 (row 3)</h2>')
    for sect, fig, clip, skin, r, p, st in rec_rows:
        mx = max((s[0] for s in st), default=0); mn = float(np.mean([s[1] for s in st])) if st else 0
        extra = ''
        if r['s49'].get('substituted'):
            extra += f' · <b>SUBSTITUTED</b> {e(str(r["s49"]["substituted"]))}'
        if r['s49'].get('missing'):
            extra += f' · <b>PARTIAL</b>: {len(r["s49"]["missing"])} reachable cells not in the export'
        h.append(f'<h3>{sect} · {fig} · {clip} · {skin}</h3><p><small>{r["frames"]} cells · {r["fps"]} fps · {e(r["s49"]["drive"])} · '
                 f'1x max|d| {mx:.1f} mean {mn:.2f}{extra}</small></p>'
                 f'<div class="s"><img src="{rel(p[1])}"></div><div class="s"><img src="{rel(p[3])}"></div>')
    (L.OUT / 'COMPARE.html').write_text('\n'.join(h), encoding='utf-8')

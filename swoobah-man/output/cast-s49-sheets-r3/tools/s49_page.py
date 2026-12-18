# -*- coding: utf-8 -*-
"""S49 r3 - stage 'proof': build the §12 lanes (s49_lanes5), render them (s49_proof), the lane gates, the TARGET exposures (H-4, C-4), the
face card and the D4 before / after, then NEW-ACTIONS-PROOF.html (short: the user judges feel). -> build/lanes-v5.json, proof/*"""
import html, json
import numpy as np
from PIL import Image, ImageDraw
import s49_lib as L
import s49_proof as P
import s49_lanes5 as LN
import s49_sim as SIM

JUDGE = {'PR-1': 'Do the breaks read "anyone watching?" at 1x? Does B read as a tug, not a wave?',
         'PR-2': 'Does the hit read although the striker covers the thief (hands up around cyan, shake-off after)? Never smug, never the celebrate? '
                 'Is the pounce a "tag!", not a gloat?',
         'PR-3a': 'Does the step never stop? Is there no pop at the walking exit (◆)?', 'PR-3b': 'as PR-3a, front.',
         'PR-4a side': 'Is the spook delight, not mockery? No pop at the land into the float?', 'PR-4a front': 'as above, front.',
         'PR-4b': 'D1: no grin next to a thief that was just hit (you can veto this).',
         'PR-5': 'OPTIONAL (D2): do the hands read around the warden? If not, the clip is dropped and the bust stays the warden\'s picture.'}


def marks_for(th, cy, extra=None):
    m = {}
    for seq in (th or []), (cy or []):
        for f in seq:
            for e in f['ev']:
                if e.startswith('input') or e.startswith('release') or e.startswith('turn'):
                    m[f['k']] = (m.get(f['k'], '') + ' ▲' + e).strip()
                elif e in ('hit', 'contact (strike)'):
                    m[f['k']] = (m.get(f['k'], '') + ' ✱' + e).strip()
                elif e in ('walking-hit exit', 'spook end: float phase 1/3', 'break end (idle clock reset)'):
                    m[f['k']] = (m.get(f['k'], '') + ' ◆' + e).strip()
                elif e.startswith('spook trigger') or e.startswith('break '):
                    m[f['k']] = (m.get(f['k'], '') + ' ' + e).strip()
    for k, v in (extra or {}).items():
        m[k] = (m.get(k, '') + ' ' + v).strip()
    return m


def run(tmp, man):
    res = P.Res(tmp, man)
    lanes, strips = LN.build(res)
    G = LN.gates(lanes, strips)
    vids = {}
    comp = {}
    for name, ln in lanes.items():
        panels = []
        for pm in ln['panels']:
            mode = pm.split(' ')[0]
            frames = P.compose_lane(ln['th'], ln['cy'], ln.get('wd'), mode, thief_only=pm.endswith('thief only'))
            panels.append((pm, frames))
            comp[(name, pm)] = frames
        spec = P.spec_for(res, ln['pts'])
        ex = {}
        if ln.get('exit') is not None:
            ex[ln['exit']] = '◆ walking exit'
        if ln.get('lunge') is not None:
            ex[ln['lunge']] = '✱ warden lunge stage'
        vids[name] = P.render_video(res, tmp, name.replace(' ', '-'), panels, spec, marks_for(ln['th'], ln['cy'], ex))
    for tag, s in strips.items():
        frames = P.compose_lane(s['th'], s.get('cy'), None, 'V5')
        spec = P.spec_for(res, s['pts'])
        vids[tag] = P.render_video(res, tmp, tag, [(f'V5 · {tag}', frames)], spec,
                                   marks_for(s['th'], s.get('cy'), {s['event_k']: f"▲ event (first changed k{s.get('first_changed')})"}))
    # TARGET exposures
    pr2 = comp[('PR-2', 'V5')]
    kc = lanes['PR-2']['contact']
    fr_h4 = [(k, pr2[k]) for k in range(kc + 4, kc + 11)]                    # cyan strike f2-f5 (67-183 ms after contact)
    h4 = LN.measure_exposure(res, 'PR-2', lanes['PR-2']['pts'], fr_h4, 'thief', 'cyan')
    G['H-4'] = {'what': 'composed PR-2 (engine order), cyan strike f2-f5: thief pixels outside the cyan silhouette, max distance left / right (1x px)',
                'value': h4, 'bound': '>= 2 px on one side', 'PASS': any(max(r[1], r[2]) >= 2.0 for r in h4), 'class': 'TARGET',
                'note': 'the whole thief figure (stubs + cloak flare); stub-only isolation not rendered'}
    pr5 = comp[('PR-5', 'V5')]
    kl = lanes['PR-5']['lunge']
    fr_c4 = [(k, pr5[k]) for k in range(kl + 12, len(pr5), 6)]
    c4 = LN.measure_exposure(res, 'PR-5', lanes['PR-5']['pts'], fr_c4, 'thief', 'warden')
    G['C-4'] = {'what': 'PR-5 caught hold at 1x: thief (hands) pixels outside the warden outline, max distance left / right (1x px)', 'value': c4,
                'bound': '>= 2 px on >= 1 side', 'PASS': all(max(r[1], r[2]) >= 2.0 for r in c4) if c4 else False, 'class': 'TARGET (if it misses, drop the clip)'}
    # face card
    fc = facecard(res, man)
    d4 = d4_cells(res, man)
    out = {'gates': G, 'lanes': {k: {'title': v['title'], 'note': v['note'], 'frames': len(v['th'] or v['cy']), 'video': vids[k]} for k, v in lanes.items()},
           'strips': {k: {'what': v['what'], 'event_k': v['event_k'], 'first_changed': v.get('first_changed'), 'frames': len(v['th']),
                          'video': vids[k]} for k, v in strips.items()}, 'facecard': fc, 'd4': d4}
    L.jw(L.OUT / 'build' / 'lanes-v5.json', out)
    for k, v in G.items():
        print('lane', k, v.get('class', 'HARD'), 'PASS' if v['PASS'] else 'FAIL', str(v['value'])[:160])
    write_html(man, out, lanes)
    return out


def facecard(res, man):
    pos = res.C.CELL[(28, 23)][:2]
    items = [('thief hit H1 f3 (duck)', 'thief', 'hit', 'front', 3), ('thief hit H5 f25 (side-eye)', 'thief', 'hit', 'front', 25),
             ('thief caught C1 f2 (optional)', 'thief', 'caught', 'front', 2), ('cyan strike K2 f2 (o)', 'cyan', 'strike', 'front', 2),
             ('cyan spook N1 f4 (o)', 'cyan', 'spook', 'front', 4), ('cyan spook N3 f20 (grin)', 'cyan', 'spook', 'front', 20)]
    outs = {}
    for Z in (1, 3):
        tiles = []
        for lab, fig, clip, skin, i in items:
            spec = P.spec_for(res, [pos], fig)
            f = {'fig': fig, 'src': 's49', 'clip': clip, 'skin': skin, 'flip': False, 'idx': i, 'pos': pos}
            tiles.append((res.C.to_img(P.frame_canvas(res, spec, Z, [f])), lab))
        h = max(t.height for t, _ in tiles) + 14 * Z
        W = sum(t.width for t, _ in tiles) + 6 * (len(tiles) - 1)
        can = Image.new('RGB', (W, h), (20, 16, 20)); d = ImageDraw.Draw(can)
        x = 0
        for t, lab in tiles:
            can.paste(t, (x, 0)); d.text((x + 2, t.height + 1), lab, fill=(230, 230, 230), font=res.C.font(4 * Z + 4)); x += t.width + 6
        p = L.OUT / 'proof' / f'facecard-{Z}x.png'
        can.save(p)
        outs[f'{Z}x'] = p.relative_to(L.OUT).as_posix()
    return outs


def d4_cells(res, man):
    """the D4 cell before (r2 sheet) / after (r3 sheet), on the board, 1x and 3x (engine display path)."""
    r2 = L.jr(L.R2 / 'sheets.json')['figures']['thief']['clips']['look_f_l']['front']
    r3 = man['figures']['thief']['clips']['look_f_l']['front']
    i2 = next(i for i, c in enumerate(r2['s49']['cells']) if c.get('wf') == 4)
    i3 = next(i for i, c in enumerate(r3['s49']['cells']) if c.get('wf') == 4)
    a2 = np.asarray(Image.open(L.R2 / r2['file']).convert('RGBA'))[:, i2 * r2['cell'][0]:(i2 + 1) * r2['cell'][0]]
    a3 = res.S.cell(r3, i3)
    import s49_check as K
    pos = res.C.CELL[(28, 23)][:2]
    spec = P.spec_for(res, [pos])
    outs = {'r2_pid': r2['s49']['cells'][i2]['pid'], 'r3_pid': r3['s49']['cells'][i3]['pid'],
            'max_abs_rgba_diff_sheet_cell': int(np.abs(a2.astype(int) - a3.astype(int)).max()),
            'changed_px_sheet_cell': int((np.abs(a2.astype(int) - a3.astype(int)).max(axis=2) > 0).sum())}
    for Z in (1, 3):
        ims = []
        for a in (a2, a3):
            cv = res.C.board(spec, Z).copy()
            vs = spec['vs'] * Z
            X, Y = (pos[0] - spec['x0']) * vs, (pos[1] - spec['y0']) * vs
            res.C.shadow(cv, X, Y, res.C.TILE * Z)
            K.place_sheet(cv, a, r3['root'], X, Y, Z, 'engine', r3['cell_board'], r3['root_board'])
            ims.append(res.C.to_img(cv))
        can = Image.new('RGB', (ims[0].width * 2 + 6, ims[0].height + 12 * Z), (20, 16, 20)); d = ImageDraw.Draw(can)
        can.paste(ims[0], (0, 0)); can.paste(ims[1], (ims[0].width + 6, 0))
        d.text((2, ims[0].height + 1), 'r2', fill=(230, 230, 230), font=res.C.font(4 * Z + 4))
        d.text((ims[0].width + 8, ims[0].height + 1), 'r3 (D4)', fill=(230, 230, 230), font=res.C.font(4 * Z + 4))
        p = L.OUT / 'proof' / f'd4-cell-{Z}x.png'
        can.save(p)
        outs[f'{Z}x'] = p.relative_to(L.OUT).as_posix()
    outs['12x'] = 'proof/d4-before-after-12x.png'
    outs['d4'] = L.jr(L.OUT / 'build' / 'd4.json')['chosen']
    return outs


def write_html(man, out, lanes):
    e = html.escape
    v5 = L.jr(L.OUT / 'build' / 'v5-gates.json')
    d4j = L.jr(L.OUT / 'build' / 'd4.json')
    h = ['<!doctype html><meta charset="utf-8"><title>S49 r3 · new actions proof (thief + cyan)</title>',
         '<style>body{background:#151215;color:#ddd;font:14px system-ui;margin:16px;max-width:1400px}video,img{image-rendering:pixelated;display:block;'
         'margin:4px 0}h2{margin-top:28px;border-top:1px solid #444;padding-top:10px}small,.n{color:#a9a9a9}.q{color:#fc8}button{background:#333;color:#eee;'
         'border:1px solid #666;margin:2px;padding:3px 9px}button.on{background:#864}.bar{position:sticky;top:0;background:#151215ee;padding:6px 0;z-index:2}'
         'td,th{padding:2px 8px;border-bottom:1px solid #333;text-align:left;vertical-align:top}.row{display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start}</style>',
         '<h1>Thief + cyan: the new actions (spec v5), next to today</h1>',
         '<p>Each lane: <b>LIVE</b> = the default game today (S38 sheets; a faithful still sequence from the shipped sheets with the engine\'s frame '
         'rule and blit, not a capture of the running game) · <b>S49-NOW</b> = what <code>?cast=s49</code> shows today (idle fallback) · <b>V5</b> = the '
         'new cells. 60 fps, board plate, 1x = the game size, then 3x. Marks under the frame: ▲ input / turn, ✱ hit or contact, ◆ hand-off.</p>',
         '<div class="bar"><button id="play">play all</button><button id="pause">pause</button> speed <button data-r="0.25">0.25x</button>'
         '<button data-r="0.5">0.5x</button><button data-r="1" class="on">1x</button> frame <button id="back">-1</button><button id="fwd">+1</button>'
         ' <label><input type="checkbox" id="loop" checked> loop</label></div>']
    for name, ln in out['lanes'].items():
        opt = ' <span class="q">OPTIONAL</span>' if name == 'PR-5' else ''
        h.append(f'<h2>{e(ln["title"])}{opt}</h2><p class="q">{e(JUDGE.get(name, ""))}</p><p class="n">{e(lanes[name]["note"])}</p>'
                 f'<video src="{ln["video"][1]}" muted playsinline loop></video><video src="{ln["video"][3]}" muted playsinline loop></video>')
    h.append('<h2>PR-6 · interruptions (V5 only; the first changed frame is printed)</h2><table><tr><th>strip</th><th>what</th><th>event k</th>'
             '<th>first changed k</th></tr>')
    for tag, s in out['strips'].items():
        h.append(f'<tr><td>{tag}</td><td>{e(s["what"])}</td><td>{s["event_k"]}</td><td>{s["first_changed"]}</td></tr>')
    h.append('</table><div class="row">')
    for tag, s in out['strips'].items():
        h.append(f'<div><small>{tag}</small><video src="{s["video"][1]}" muted playsinline loop></video><video src="{s["video"][3]}" muted playsinline loop></video></div>')
    h.append('</div>')
    fc = out['facecard']
    h.append(f'<h2>Face card (V5 cells on the board)</h2><img src="{fc["1x"]}"><img src="{fc["3x"]}">')
    d4 = out['d4']
    h.append(f'<h2>D4 · the one export cut edge (look_f_l front wf4), before / after</h2><p>Key: <b>F_hood translate x {e(d4j["key"]["F_hood translate x"])}</b> on that '
             f'one cell (head-only, so the look-ahead rule "body identical with the LA off" still holds); the smallest of the swept head keys whose '
             f'cell has no hidden straight run (gateotty\'s instrument). Before: F_cloak-L run {d4j["before"]["runs"][0]["extent_px"]} px, rim delta '
             f'{d4j["before"]["runs"][0]["median_delta_k5"]}. After: 0 runs. Sheet cell: {d4["changed_px_sheet_cell"]} px changed, max |d| '
             f'{d4["max_abs_rgba_diff_sheet_cell"]}. Every other r2 cell is byte-identical (BAKE-LOG, identity).</p>'
             f'<img src="{d4["12x"]}"><div class="row"><img src="{d4["1x"]}"><img src="{d4["3x"]}"></div>')
    fails = [(k, r) for k, r in v5['rows'].items() if r['PASS'] is False and r['class'] == 'HARD'] + \
            [(k, r) for k, r in out['gates'].items() if r['PASS'] is False and r.get('class', 'HARD') == 'HARD']
    tg = [(k, r) for src in (v5['rows'], out['gates']) for k, r in src.items() if str(r.get('class', '')).startswith('TARGET')]
    h.append(f'<h2>Checks (self-check, rigotty; gateotty verifies)</h2><p>HARD rows failing: {len(fails)} '
             + ''.join(f'<br><b>{e(k)}</b> {e(str(r["value"])[:200])}' for k, r in fails) + '</p><table><tr><th>TARGET</th><th>value</th><th>bound</th><th></th></tr>'
             + ''.join(f'<tr><td>{e(k)}</td><td>{e(str(r["value"])[:160])}</td><td>{e(str(r["bound"]))}</td><td>{"met" if r["PASS"] else ("n/a" if r["PASS"] is None else "missed")}</td></tr>' for k, r in tg)
             + '</table><p>Both open HARD rows sit on the raised front stub ROOT: the F_stub-L root edge has no painted rim (G5-3 cut, 24 poses '
               'in hit / break B / caught / the B start), and at sheet resolution the soft root edge leaves a small see-through pocket where the '
               'raised stubs meet the hood in the hit (f3-f10, up to 1.5 game px^2). No key in the sweep closes it without a new cut. The spec §8 '
               'contingency is the $0 procedural root-edge paint by plateotty (the plates-v4c method); rigotty does not touch plates, so it is '
               'handed on. $0 spent, no fal.</p>'
             + '<p class="n">Key changes made to pass the other gates (all in BAKE-LOG): the cyan spook side face x 0.6 -> 0.0 and its pop peak '
               '3.4 -> 2.2 (eye off the dome, P-7); hover caps (spook N1 3.0 -> 2.0, N1h 3.3 -> 2.3, strike K1 5.0 -> 4.3, K2 3.5 -> 2.8: the '
               'cell top, C-14); break B side stub tuck (A7) and front stub-L -0.5 (sheet pocket); caught stubs x -0.5 (hole); move_hit side tip '
               'lag x 0.7 -> 0.1 (tip P); the D4 hood x -1.0 -> -0.8.</p>'
             + '<p class="n">Full tables: BAKE-LOG.md, build/v5-gates.json, build/lanes-v5.json, build/selfcheck.json, build/gv-new.json.</p>')
    h.append('''<script>
const vids=[...document.querySelectorAll('video')];let rate=1;
vids.forEach(v=>v.addEventListener('loadedmetadata',()=>{v.playbackRate=rate;}));
document.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{rate=+b.dataset.r;vids.forEach(v=>v.playbackRate=rate);
document.querySelectorAll('[data-r]').forEach(x=>x.classList.toggle('on',x===b));});
document.getElementById('play').onclick=()=>vids.forEach(v=>{v.currentTime=0;v.playbackRate=rate;v.play();});
document.getElementById('pause').onclick=()=>vids.forEach(v=>v.pause());
document.getElementById('loop').onchange=ev=>vids.forEach(v=>v.loop=ev.target.checked);
const step=d=>vids.forEach(v=>{v.pause();v.currentTime=Math.max(0,(Math.round(v.currentTime*60)+d+0.5)/60);});
document.getElementById('back').onclick=()=>step(-1);document.getElementById('fwd').onclick=()=>step(1);
</script>''')
    (L.OUT / 'NEW-ACTIONS-PROOF.html').write_text('\n'.join(h), encoding='utf-8')

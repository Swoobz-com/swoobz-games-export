"""gateotty s49 r3 verify: timing + rule rows from sheets.json, the sheet PNGs and the export json (channel level). No maker numbers read.
 T1 durations (frames / fps) of every record; walk 556 ms (move + move_hit loop_seconds; 16 cells)
 T2 equal steps: side move / move_hit sheets, wf k vs k+8, sub-px top and lowest edge (row-max alpha coverage), game px
 T3 hand-offs on the sheets: break/hit f0 pid == idle f0 pid; f29 vs idle f0 outline (symmetric Hausdorff of the a>=128 masks, root-aligned,
    game px); strike f14 vs move ff9 (same view); spook f28 pid == move ff4 pid; strike S/B f0-f4 pid == their f5; caught
    last cell; move_hit wf0/wf8 vs move wf0/wf8
 T4 channel rules from the json: B-6 move_in_from_b k vs move_in k on body / hood / visor bones; H-6 move_hit wf k vs move wf k on body
    translate+rotate, cloaks, hems, stubs, every k, and every channel except the visor at k 0 / 8
 T5 cyan heights per new cell (sheet a>=128, game px), rest front height; tops <= 55.4
 T6 RG-C5 grep of every drive string + the maker's selector sources
usage: python timing_rules.py <r3 dir> <out json>"""
import json, sys, re
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
R = Path(sys.argv[1]); OUT = Path(sys.argv[2])
SJ = json.loads((R / 'sheets.json').read_text()); G = float(SJ['s49']['sheet_px_per_game_px'])
C = {f: SJ['figures'][f]['clips'] for f in ('thief', 'cyan')}
J = {f: json.loads((R / 'export' / f / f'{f}-proof.json').read_text())['animations'] for f in ('thief', 'cyan')}
_im = {}
def cell(fig, clip, sk, n):
    s = C[fig][clip][sk]; f = s['file']
    if f not in _im: _im[f] = np.asarray(Image.open(R / f).convert('RGBA'))
    cw = s['cell'][0]; return _im[f][:, n * cw:(n + 1) * cw]
def pid(fig, clip, sk, n): return C[fig][clip][sk]['s49']['cells'][n]['pid']
def haus(a, b, th=128):
    A, B = a[..., 3] >= th, b[..., 3] >= th
    if (A == B).all(): return 0.0
    ea, eb = A & ~ndi.binary_erosion(A), B & ~ndi.binary_erosion(B)
    da, db = ndi.distance_transform_edt(~eb), ndi.distance_transform_edt(~ea)
    return round(float(max(da[ea].max(), db[eb].max())) / G, 3)
res = {}
# T1
res['T1_durations_ms'] = {f'{fig}/{clip}/{sk}': [s['frames'], s['fps'], round(s['frames'] / s['fps'] * 1000, 1), s['loop']]
                         for fig in C for clip, b in C[fig].items() for sk, s in b.items()}
res['T1_walk'] = {k: [C['thief'][k][sk]['loop_seconds'] * 1000 for sk in C['thief'][k]] for k in ('move', 'move_hit')}
# T2
def edges(c):
    # coverage-integral edges: first / last row whose row-max alpha >= 128, extended by the summed row-max coverage outside it
    # (an alpha-0 < a < 128 fringe adds its fraction, a 1/255 dust row adds 0.004 instead of a whole row)
    prof = c[..., 3].max(1) / 255.0; rows = np.nonzero(prof >= 0.5)[0]; r0, r1 = rows.min(), rows.max()
    return r0 - prof[:r0].sum(), r1 + 1 + prof[r1 + 1:].sum()
def edges_any(c):
    prof = c[..., 3].max(1) / 255.0; rows = np.nonzero(prof > 0)[0]
    return rows.min() + (1 - prof[rows.min()]), rows.max() + prof[rows.max()]
res['T2_equal_steps'] = {}
for clip in ('move', 'move_hit'):
    dt, dl = [], []
    for k in range(8):
        a, b = edges(cell('thief', clip, 'side', k)), edges(cell('thief', clip, 'side', k + 8))
        dt.append(abs(a[0] - b[0]) / G); dl.append(abs(a[1] - b[1]) / G)
    dl_any = [abs(edges_any(cell('thief', clip, 'side', k))[1] - edges_any(cell('thief', clip, 'side', k + 8))[1]) / G for k in range(8)]
    res['T2_equal_steps'][clip] = {'low_max_any_alpha_reading': round(max(dl_any), 3), 'top_max': round(max(dt), 3), 'low_max': round(max(dl), 3), 'hausdorff_max': max(haus(cell('thief', clip, 'side', k), cell('thief', clip, 'side', k + 8)) for k in range(8))}
# T3
H = {}
for clip, views in (('idle_break_a', ('front', 'side', 'back')), ('idle_break_b', ('front', 'side'))):
    for sk in views:
        H[f'{clip}/{sk}'] = {'f0_pid_eq_idle_f0': pid('thief', clip, sk, 0) == pid('thief', 'idle', sk, 0),
                             'f29_vs_idle_f0_haus': haus(cell('thief', clip, sk, 29), cell('thief', 'idle', sk, 0)),
                             'f29_pid_eq_idle_f0': pid('thief', clip, sk, 29) == pid('thief', 'idle', sk, 0)}
H['hit/front'] = {'f0_pid_eq_idle_f0': pid('thief', 'hit', 'front', 0) == pid('thief', 'idle', 'front', 0),
                  'f29_vs_idle_f0_haus': haus(cell('thief', 'hit', 'front', 29), cell('thief', 'idle', 'front', 0))}
for sk in ('front', 'side', 'back'):
    H[f'strike/{sk}'] = {'f14_vs_move_ff9_haus': haus(cell('cyan', 'strike', sk, 14), cell('cyan', 'move', sk, 9)),
                         'f0_f4_pid_eq_f5': [pid('cyan', 'strike', sk, n) == pid('cyan', 'strike', sk, 5) for n in range(5)]}
    H[f'spook/{sk}'] = {'f28_pid_eq_move_ff4': pid('cyan', 'spook', sk, 28) == pid('cyan', 'move', sk, 4),
                        'f28_vs_move_ff4_haus': haus(cell('cyan', 'spook', sk, 28), cell('cyan', 'move', sk, 4))}
    H[f'move_hit/{sk}'] = {f'wf{k}_haus_vs_move': haus(cell('thief', 'move_hit', sk, k), cell('thief', 'move', sk, k)) for k in (0, 8)}
cp = [c['pid'] for c in C['thief']['caught']['front']['s49']['cells']]
H['caught/front'] = {'cells': len(cp), 'distinct_last_is_unique': cp.count(cp[-1]) == 1, 'loop': C['thief']['caught']['front']['loop']}
res['T3_handoffs'] = H
# T4 channels
def bones(fig, p): return J[fig]['p_' + p]
def diffch(a, b, names):
    out = []
    for n in names:
        if json.dumps(a['bones'].get(n), sort_keys=True) != json.dumps(b['bones'].get(n), sort_keys=True): out.append(n)
    return out
def alldiff(a, b):
    ks = set(a) | set(b); out = []
    for k in ks:
        if k == 'bones':
            out += [f'bones.{n}.{ch}' for n in set(a['bones']) | set(b['bones'])
                    for ch in set(a['bones'].get(n, {})) | set(b['bones'].get(n, {}))
                    if json.dumps(a['bones'].get(n, {}).get(ch), sort_keys=True) != json.dumps(b['bones'].get(n, {}).get(ch), sort_keys=True)]
        elif json.dumps(a.get(k), sort_keys=True) != json.dumps(b.get(k), sort_keys=True): out.append(k)
    return sorted(out)
B6 = {}
for sk, P in (('front', 'F_'), ('side', 'S_')):
    rows = []
    for k in range(13):
        a, b = bones('thief', pid('thief', 'move_in_from_b', sk, k)), bones('thief', pid('thief', 'move_in', sk, k))
        d = alldiff(a, b)
        bad = [x for x in d if re.match(rf'bones\.{P}(body|hood|visor)\.', x) or x.startswith(('slots', 'attachments'))]
        rows.append({'k': k, 'differs': d, 'body_hood_visor_or_attachment_diff': bad})
    B6[sk] = {'violations': [r for r in rows if r['body_hood_visor_or_attachment_diff']], 'channels_that_differ': sorted({x for r in rows for x in r['differs']})}
res['T4_B6'] = B6
H6 = {}
for sk, P in (('front', 'F_'), ('side', 'S_'), ('back', 'B_')):
    rows = []
    for k in range(16):
        a, b = bones('thief', pid('thief', 'move_hit', sk, k)), bones('thief', pid('thief', 'move', sk, k)); d = alldiff(a, b)
        step = [x for x in d if re.match(rf'bones\.{P}(body\.(translate|rotate)|cloak(-[LR])?(-hem)?\.|stub-[LR]\.)', x)]
        other = [x for x in d if not re.match(rf'bones\.{P}visor\.', x)] if k in (0, 8) else []
        rows.append({'k': k, 'step_diff': step, 'contact_non_visor_diff': other, 'differs': d})
    H6[sk] = {'violations': [r for r in rows if r['step_diff'] or r['contact_non_visor_diff']], 'channels_that_differ': sorted({x for r in rows for x in r['differs']})}
res['T4_H6'] = H6
# T5 cyan heights
def h128(c):
    r = np.nonzero((c[..., 3] >= 128).any(1))[0]; return round((r.max() - r.min() + 1) / G, 3), round((138 - r.min()) / G, 3)
T5 = {}
for clip in ('strike', 'spook'):
    for sk in ('front', 'side', 'back'):
        hs = [h128(cell('cyan', clip, sk, n)) for n in range(C['cyan'][clip][sk]['frames'])]
        T5[f'{clip}/{sk}'] = {'heights': [h for h, t in hs], 'tops': [t for h, t in hs], 'min_h': min(h for h, t in hs), 'max_h': max(h for h, t in hs), 'max_top': max(t for h, t in hs)}
rest = np.asarray(Image.open(R / SJ['partial']['cyan']['rest']['front']['file']).convert('RGBA'))
prof = (rest[..., 3].astype(float) / 255.0)
col = prof.max(1); rows = np.nonzero(rest[..., 3].max(1) >= 128)[0]
T5['rest_front_whole_rows_a128'] = round((rows.max() - rows.min() + 1) / G, 3)
# sub-px: height of the a>=128 region along the central column band (coverage-weighted edges)
x0 = rest.shape[1] // 2 - 3; c = prof[:, x0:x0 + 7].max(1); rr = np.nonzero(c > 0)[0]
T5['rest_front_subpx_center'] = round(((rr.max() + c[rr.max()]) - (rr.min() + 1 - c[rr.min()])) / G, 3)
T5['cyan_move_heights'] = {sk: [h128(cell('cyan', 'move', sk, n))[0] for n in range(12)] for sk in ('front', 'side', 'back')}
res['T5_cyan'] = T5
# T6 RG-C5 grep
PAT = re.compile(r'stake|\bwin\b|wager|tik ?size|streak|balance|ghost ?id|payout|multiplier|\bbet\b|amount', re.I)
hits = [(f'{fig}/{clip}/{sk}', m.group(0)) for fig in C for clip, b in C[fig].items() for sk, s in b.items() for m in PAT.finditer(s['s49'].get('drive', ''))]
src_hits = []
for f in sorted((R / 'tools').glob('*.py')):
    for i, line in enumerate(f.read_text(encoding='utf8', errors='replace').splitlines(), 1):
        if re.search(r'def (pick|select|thief_cell|cyan_cell|record_for|choose)', line) or 'def sel' in line: src_hits.append([f.name, i, line.strip()[:120]])
res['T6_rgc5'] = {'drive_hits': hits, 'selector_defs_found': src_hits}
OUT.write_text(json.dumps(res, indent=1))
print(json.dumps({k: v for k, v in res.items() if k not in ('T1_durations_ms',)}, indent=None)[:6000])
print({k: v for k, v in res['T1_durations_ms'].items() if any(x in k for x in ('break', 'hit', 'caught', 'strike', 'spook', 'from_b'))})

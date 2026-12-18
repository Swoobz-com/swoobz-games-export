"""gateotty s49 r3: X12 / S-4 / P-4 mouth sequences on the NEW cyan records from MY posed renders (attachment + posed mouth bone scale per cell),
plus per-cell height (a>=128, raw 12x) and lowest edge vs ground, to locate the strike contact (K2) and the spook pop.
Rules checked: S-4 smile f0-1 · o f2-4 · smile f5-14, never grin, scale 1; P-4 smile · o f3-5 · grin s1.10 f6-24 · smile f25-28; no scale
change without an attachment swap; count mouth changes (a 'talk' = >2 open/close alternations). usage: mouth_seq.py <raw json> <r3 dir> <out>"""
import json, sys
from pathlib import Path
R = json.loads(Path(sys.argv[1]).read_text())['cyan']; SJ = json.loads((Path(sys.argv[2]) / 'sheets.json').read_text())['figures']['cyan']['clips']
out = {}
for clip in ('strike', 'spook'):
    for sk in ('front', 'side', 'back'):
        cc = SJ[clip][sk]['s49']['cells']; cells = [c['pid'] for c in cc]
        # poses reused from r2 (not re-rendered): the sheets.json cell label, scale from the r2-identical json is not read -> marked 'r2'
        seq = [(R[p]['mouth_att'], tuple(R[p]['mouth_scale'] or [])) if p in R else (('r2:' + str(c.get('mouth'))), ('r2',)) for p, c in zip(cells, cc)]
        runs = []
        for a, s in seq:
            if runs and runs[-1][0] == a and runs[-1][2] == s: runs[-1][1] += 1
            else: runs.append([a, 1, s])
        scale_wo_swap = [i for i in range(1, len(seq)) if seq[i][0] == seq[i - 1][0] and seq[i][1] != seq[i - 1][1]]
        out[f'{clip}/{sk}'] = {'runs': [[a, n, list(s)] for a, n, s in runs], 'scale_change_without_swap': scale_wo_swap,
                               'heights': [R[p]['height_a128'] if p in R else None for p in cells], 'lowest_above_ground': [round(-R[p]['ground_below_a64_game_px'], 3) if p in R else None for p in cells], 'reused_r2_cells': [i for i, p in enumerate(cells) if p not in R]}
exp = {'strike/front': [('mouth-smile', 2), ('mouth-o', 3), ('mouth-smile', 10)], 'spook/front': [('mouth-smile', 3), ('mouth-o', 3), ('mouth-grin', 19), ('mouth-smile', 4)],
       'spook/side': [('mouth-smile-side', 3), ('mouth-o-side', 3), ('mouth-grin-side', 19), ('mouth-smile-side', 4)]}
for k, e in exp.items():
    got = [(a, n) for a, n, s in out[k]['runs']]; out[k]['matches_spec'] = got == e
Path(sys.argv[3]).write_text(json.dumps(out, indent=1))
for k, v in out.items(): print(k, v['runs'], 'scale w/o swap', v['scale_change_without_swap'], v.get('matches_spec'))
print('strike front heights', out['strike/front']['heights'][:8], 'lowest', out['strike/front']['lowest_above_ground'][:8])
print('spook front heights', out['spook/front']['heights'])

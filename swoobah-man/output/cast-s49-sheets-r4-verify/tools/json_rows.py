"""gateotty s49 r4: channel rows from the two export jsons + sheets.json (read only).
 H-14  hit/front n = 0-4 and 13-29: r4 pose animation vs r3 pose animation at the same n, per bone timeline and per slot/drawOrder; the
       differing channels with their values (the X1 route is F_stub-L / F_stub-R translate x only)
 D1    hit/front n = 5-12: which bones differ from r3 (must be stubs + hood translate only, v5.1 D1)
 D2    idle_break_b/front n = 1-25: which bones differ from r3 (must be F_stub-L only, v5.1 D2)
 mib   move_in_from_b/front j0-12: differing bones vs r3
 H-10  move_hit F / S visor scale y per wf (0.55 constant); back unchanged
 caught/front: pids identical to r3 (plate-only)
usage: json_rows.py <output dir> <out json>"""
import json, sys
from pathlib import Path
O = Path(sys.argv[1])
J = {r: json.loads((O / f'cast-s49-sheets-{r}' / 'export' / 'thief' / 'thief-proof.json').read_text(encoding='utf-8'))['animations'] for r in ('r3', 'r4')}
SJ = {r: json.loads((O / f'cast-s49-sheets-{r}' / 'sheets.json').read_text(encoding='utf-8'))['figures']['thief']['clips'] for r in ('r3', 'r4')}
cells = lambda r, cl, sk: [c['pid'] for c in SJ[r][cl][sk]['s49']['cells']]
def diff(a, b):
    """a, b: animation dicts -> {channel: [r3, r4]}"""
    out = {}
    for grp in set(a) | set(b):
        ga, gb = a.get(grp, {}), b.get(grp, {})
        if grp in ('bones', 'slots'):
            for nm in set(ga) | set(gb):
                ta, tb = ga.get(nm, {}), gb.get(nm, {})
                for tl in set(ta) | set(tb):
                    if json.dumps(ta.get(tl), sort_keys=True) != json.dumps(tb.get(tl), sort_keys=True): out[f'{grp}.{nm}.{tl}'] = [ta.get(tl), tb.get(tl)]
        elif json.dumps(ga, sort_keys=True) != json.dumps(gb, sort_keys=True): out[grp] = [ga, gb]
    return out
res = {}
def rec(cl, sk, rng, keep_values=False):
    p3, p4 = cells('r3', cl, sk), cells('r4', cl, sk); o = {}
    for n in rng:
        d = diff(J['r3']['p_' + p3[n]], J['r4']['p_' + p4[n]])
        o[n] = {'same_pid': p3[n] == p4[n], 'channels': (d if keep_values else sorted(d))}
    return o
res['H-14'] = rec('hit', 'front', list(range(0, 5)) + list(range(13, 30)), keep_values=True)
res['D1_f5_f12'] = rec('hit', 'front', range(5, 13))
res['D2_bB_front'] = rec('idle_break_b', 'front', range(0, 30))
res['mib_front'] = rec('move_in_from_b', 'front', range(0, 13))
res['caught_front_pids_same'] = cells('r3', 'caught', 'front') == cells('r4', 'caught', 'front')
res['bB_side_pids_same'] = cells('r3', 'idle_break_b', 'side') == cells('r4', 'idle_break_b', 'side')
h10 = {}
for sk, vb in (('front', 'F_visor'), ('side', 'S_visor'), ('back', 'B_visor')):
    vals = []
    for p in cells('r4', 'move_hit', sk):
        sc = J['r4']['p_' + p].get('bones', {}).get(vb, {}).get('scale')
        vals.append(None if not sc else [sc[0].get('x', 1), sc[0].get('y', 1)])
    h10[sk] = vals
res['H-10_move_hit_visor_scale'] = h10
res['move_hit_back_pids_same'] = cells('r3', 'move_hit', 'back') == cells('r4', 'move_hit', 'back')
# summary
def summ(o):
    return {n: v['channels'] if isinstance(v['channels'], list) else sorted(v['channels']) for n, v in o.items() if v['channels']}
print('H-14 differing', {n: {k: v for k, v in x['channels'].items()} for n, x in res['H-14'].items() if x['channels']})
print('D1', summ(res['D1_f5_f12'])); print('D2', summ(res['D2_bB_front'])); print('mib', summ(res['mib_front']))
print('caught same pids', res['caught_front_pids_same'], 'bB side same', res['bB_side_pids_same'], 'move_hit back same', res['move_hit_back_pids_same'])
print('H-10', {k: sorted(set(json.dumps(x) for x in v)) for k, v in h10.items()})
Path(sys.argv[2]).write_text(json.dumps(res, indent=1))

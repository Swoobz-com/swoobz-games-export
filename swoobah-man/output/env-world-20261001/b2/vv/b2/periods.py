"""B2 period generator + lint (plan 3b rule b1: no two channels of one zone within 7 % of the same period).
A channel = every period the engine runs for an element of the zone (envworld.js): a pool wave voice (per, and per x 0.57 = wave()'s second voice) for rows.per, rows.perx,
cols.per, cols.pery; a stone's bob (1000 / hz), its 2nd harmonic (bob / 2) and its tilt (bob x 1.31); a vent's puff life STEAM_LIFE_MS 5600 and its sway 17000 (module consts);
a pool's bubble period. Fixed by the plan: P04 rows.per 25000 (0.04 Hz), P02 rows.per 33333 (0.03 Hz), P05 rows.per 22222 (0.045 Hz).
The generator searches the free periods (geometric candidates pref x 1.004^k, |k| <= 120, on a 50 ms grid, nearest first; ranges below) depth-first in a fixed order, nearest to a preferred value first: deterministic.
Usage: python periods.py            -> periods.json (the chosen set + the lint)
       python periods.py lint <manifest.json>  -> lints a manifest as shipped (exit 1 on a violation)"""
import json, sys, math, itertools
GAP = 1.07
VOICE = 0.57
STEAM = [5600, 17000]
def channels(man):
    ch = []
    for p in man.get('pools', []):
        for q, ks in (('rows', ('per', 'perx')), ('cols', ('per', 'pery'))):
            for k in ks:
                v = p[q][k]; ch.append((p['id'] + '.' + q + '.' + k, v)); ch.append((p['id'] + '.' + q + '.' + k + ' x0.57', v * VOICE))
        if p.get('bubbles'): ch.append((p['id'] + '.bubblePeriod', p['bubblePeriod']))
    for l in man.get('layers', []):
        if (l.get('kind') or 'stone') == 'stone' and not l.get('sheet'):
            hz = l.get('motion', {}).get('hz', 0)
            if hz > 0: b = 1000 / hz; ch += [(l['id'] + '.bob', b), (l['id'] + '.bob/2', b / 2), (l['id'] + '.tilt', b * 1.31)]
    for v in man.get('vents', []): ch += [(v['id'] + '.puffLife', STEAM[0]), (v['id'] + '.sway', STEAM[1])]
    return ch
def lint(ch):
    bad = []
    for (a, x), (b, y) in itertools.combinations(ch, 2):
        r = max(x, y) / min(x, y)
        if r < GAP: bad.append({'a': a, 'b': b, 'pa': round(x, 1), 'pb': round(y, 1), 'ratio': round(r, 4)})
    mn = min((max(x, y) / min(x, y) for (_, x), (_, y) in itertools.combinations(ch, 2)), default=None)
    return bad, mn
if len(sys.argv) > 2 and sys.argv[1] == 'lint':
    man = json.load(open(sys.argv[2])); ch = channels(man); bad, mn = lint(ch)
    print(json.dumps({'manifest': sys.argv[2], 'channels': len(ch), 'minRatio': round(mn, 4), 'violations': bad[:20], 'nViolations': len(bad)}, indent=1)); sys.exit(1 if bad else 0)
FIXED = {'P04.rows.per': 25000, 'P02.rows.per': 33333, 'P05.rows.per': 22222}
FREE = [  # name, lo, hi, preferred. Flow periods 9-200 s (all < 0.12 Hz, far below S47's 0.5 Hz); the cross-axis periods (perx, pery) move 1-2 px, so a long one reads as a slow drift
    ('S01.bob', 6700, 12500, 9000), ('P04.bubblePeriod', 8000, 16500, 11000), ('P05.bubblePeriod', 8000, 16500, 13500),
    ('P04.cols.per', 26000, 120000, 28000), ('P05.cols.per', 26000, 120000, 36000), ('P02.cols.per', 36000, 150000, 46000),
    ('P04.rows.perx', 30000, 180000, 52000), ('P05.rows.perx', 30000, 180000, 62000), ('P02.rows.perx', 40000, 180000, 75000),
    ('P04.cols.pery', 36000, 200000, 90000), ('P05.cols.pery', 36000, 200000, 110000), ('P02.cols.pery', 45000, 200000, 135000)]
def expand(name, v):
    if name == 'S01.bob': return [v, v / 2, v * 1.31]
    if name.endswith('bubblePeriod'): return [v]
    return [v, v * VOICE]
base = []
for k, v in FIXED.items(): base += expand(k, v)
base += STEAM
def ok(vals, new): return all(max(a, b) / min(a, b) >= GAP for a in vals for b in new) and all(max(a, b) / min(a, b) >= GAP for a, b in itertools.combinations(new, 2))
assert ok([], base), 'the fixed channels already collide'
sol = {}
def dfs(i, vals):
    if i == len(FREE): return True
    name, lo, hi, pref = FREE[i]
    cands = sorted({int(round(pref * 1.004 ** k / 50) * 50) for k in range(-120, 121)} , key=lambda c: abs(math.log(c / pref)))
    cands = [c for c in cands if lo <= c <= hi]
    for c in cands:
        nv = expand(name, c)
        if ok(vals, nv):
            sol[name] = c
            if dfs(i + 1, vals + nv): return True
    return False
found = dfs(0, list(base))
res = {'fixed': FIXED, 'chosen': sol, 'found': found, 'gap': GAP}
if found:
    allv = dict(FIXED); allv.update(sol)
    names = [(k, x) for k in allv for x in expand(k, allv[k])] + [('steam.life', STEAM[0]), ('steam.sway', STEAM[1])]
    res['minRatio'] = round(min(max(a, b) / min(a, b) for (_, a), (_, b) in itertools.combinations(names, 2)), 4)
    res['channels'] = len(names)
json.dump(res, open('periods.json', 'w'), indent=1); print(json.dumps(res))

# r4a: every frame whose SCREEN step (after) exceeds the before build's max for that actor/phase: is it inside a punch
# window (180 ms after a strike hitAtMs, a celebrateAtMs, or a hunter 'caught' start)?
# usage: python -I overpunch.py <afterTag>   (needs ../data/steps_<afterTag>.json from r4am.py; VDATA env)
import sys, json, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from an import load, actors, phase_of, SENT
a = sys.argv[1]
rows = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'steps_' + a + '.json')))
mx = {(r['actor'], r['phase']): r['before']['screen'] for r in rows}
rounds = load(a); over = []
for r, rd in enumerate(rounds):
    A = [actors(f) for f in rd]; caught = None
    for k in range(1, len(rd)):
        f0, f1 = rd[k - 1], rd[k]
        if f1.get('H') and f1['H']['stage'] == 'caught' and (not f0.get('H') or f0['H']['stage'] != 'caught'): caught = f1['clk']
        if f1['clk'] <= f0['clk']: continue
        sq = f1['sq']; t = f1['clk']; w = []
        if f1['hit'] is not None and f1['hit'] > SENT and 0 <= t - f1['hit'] < 180: w.append('strike')
        if f1.get('cel') is not None and f1['cel'] > SENT and 0 <= t - f1['cel'] < 180: w.append('cash')
        if caught is not None and 0 <= t - caught < 180: w.append('catch')
        cand = []
        for i in range(4):
            p = phase_of(f1, i); g0, g1 = A[k - 1]['G'][i], A[k]['G'][i]
            if p in ('strike', 'return') and g0 and g1: cand.append(('ghost', p, g0['b'], g1['b']))
        T0, T1 = A[k - 1]['T'], A[k]['T']
        tk = f1['tik']
        if T0 and T1 and tk and tk['sk'] is not None: cand.append(('thief', 'strike', T0['b'], T1['b']))
        for act, p, b0, b1 in cand:
            s = math.hypot(b1[0] - b0[0], b1[1] - b0[1]) / sq
            if s > mx[(act, p)] + 1e-3: over.append((act, p, r, k, round(s, 4), round(mx[(act, p)], 4), w, f1['view']))
print(a, len(over), 'frames over the before max (screen); outside any punch window:', sum(1 for o in over if not o[6]))
for o in over[:12]: print(o)

# r1/measure/excess.py -- PAINT-EXCESS step: |(drawn box step) - (logical anchor step)| per frame, camera removed, in cells.
# A teleport is the drawn body moving where the logic did not. python excess.py TAG [TAG...]
# Ghost phases as episodes.py; warden split wrap (tunnel frames) vs rest; thief all frames.
import json, sys, os, math, collections, statistics as st
HERE = os.path.dirname(os.path.abspath(__file__))
STRIKE_MS = 180; RET_MS = 380
def ex(p, c):
    if not p or not c or not p.get('dw') or not c.get('dw') or not p['dw'].get('box') or not c['dw'].get('box'): return None
    if not p.get('A') or not c.get('A'): return None
    b0, b1, a0, a1 = p['dw']['box'], c['dw']['box'], p['A'], c['A']
    dx = (b1[0]-b0[0]) - (a1[0]-a0[0]); dy = (b1[1]-b0[1]) - (a1[1]-a0[1])
    return math.hypot(dx, dy) / (c.get('sq') or 1)
def summ(v):
    if not v: return None
    v2 = sorted(v)
    return dict(n=len(v), med=round(st.median(v),4), p99=round(v2[int(0.99*(len(v2)-1))],4), max=round(v2[-1],4),
                over_009=sum(1 for x in v if x > 0.09), over_025=sum(1 for x in v if x > 0.25))
for TAG in sys.argv[1:]:
    rounds = collections.OrderedDict()
    for l in open(os.path.join(HERE, 'data', TAG + '.ndjson')):
        f = json.loads(l); rounds.setdefault(f['rid'], []).append(f)
    R = collections.defaultdict(list)
    for rid, F in rounds.items():
        last = [None]*4
        for k in range(1, len(F)):
            p, f = F[k-1], F[k]; tk = f.get('tik')
            for i in range(min(len(f['G']), len(p['G']))):
                s = ex(p['G'][i], f['G'][i])
                if s is None: continue
                if tk and tk['g'] == i:
                    ph = 'chase' if tk['sk'] is None else 'strike'
                    if tk['sk'] is not None: last[i] = tk['sk']
                elif last[i] is not None and 0 <= f['clk'] - (last[i] + STRIKE_MS) < RET_MS + 17: ph = 'return'
                else: ph = 'patrol'
                R['ghost_' + ph].append(s)
            s = ex(p.get('T'), f.get('T'))
            if s is not None: R['thief'].append(s)
            h0, h1 = p.get('H'), f.get('H')
            if h0 and h1:
                s = ex(h0, h1)
                if s is not None: R['warden_wrap' if (h0.get('wr') or h1.get('wr')) else 'warden'].append(s)
    print(TAG, json.dumps({k: summ(v) for k, v in sorted(R.items())}))

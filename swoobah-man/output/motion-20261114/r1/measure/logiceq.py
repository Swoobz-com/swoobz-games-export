# r1/measure/logiceq.py -- per-frame LOGIC identity between two synth runs (clock relative to each round's first frame;
# tik stamps relative too). python logiceq.py BASE NEW
import json, sys, collections
def load(t):
    R = collections.OrderedDict()
    for l in open(f'data/{t}.ndjson'):
        f = json.loads(l); R.setdefault(f['rid'], []).append(f)
    return R
def logic(f, c0):
    T = f['T']; tk = f.get('tik')
    tk = None if not tk else (tk['g'], round(tk['at'] - c0, 1), None if tk['sk'] is None else round(tk['sk'] - c0, 1))
    g = [(x.get('col'), x.get('row'), round(x.get('pg') or 0, 6), x.get('dir'), x.get('step'), x.get('ch'), x.get('stk')) for x in f['G']]
    H = f.get('H'); h = (H['stage'], round(H.get('t', 0), 3), H.get('col'), H.get('row')) if H else None
    return (round(f['clk'] - c0, 1), f['ph'], T['col'], T['row'], round(T['pg'], 6), T['dir'], T.get('mv'), T.get('st'), tk, g, h)
A, B = load(sys.argv[1]), load(sys.argv[2])
tot = diff = 0; ev = collections.Counter()
for rid in A:
    a, b = A[rid], B.get(rid, [])
    if len(a) != len(b): print('round', rid, 'frame count', len(a), len(b))
    ca, cb = a[0]['clk'], b[0]['clk']
    for x, y in zip(a, b):
        tot += 1
        lx, ly = logic(x, ca), logic(y, cb)
        tka, tkb = lx[8], ly[8]
        tk_ok = (tka is None) == (tkb is None) and (tka is None or (tka[0] == tkb[0] and abs(tka[1] - tkb[1]) < 0.5
                 and (tka[2] is None) == (tkb[2] is None) and (tka[2] is None or abs(tka[2] - tkb[2]) < 0.5)))
        if not (abs(lx[0] - ly[0]) < 0.5 and lx[1:8] == ly[1:8] and tk_ok and lx[9:] == ly[9:]):
            diff += 1
            if diff <= 2: print('DIFF', logic(x, ca), logic(y, cb))
    # events: phase changes, tik stamps, warden stages
    for lab, F, c0 in (('A', a, ca), ('B', b, cb)):
        pass
print('frames', tot, 'logic-diff', diff)

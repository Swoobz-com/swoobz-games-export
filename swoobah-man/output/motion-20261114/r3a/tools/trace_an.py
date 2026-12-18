# r3a: stream a big Chrome trace; for each spike record i (gap between marks F{i} and F{i+1}) list long events per thread.
# python trace_an.py <trace.json> <i1,i2,...> [minDurMs]
import sys, json
path, idxs = sys.argv[1], [int(x) for x in sys.argv[2].split(',')]
mind = float(sys.argv[3]) if len(sys.argv) > 3 else 2.0
want = set()
for i in idxs: want |= {'F%d' % i, 'F%d' % (i + 1)}
marks, tnames, evs = {}, {}, []
with open(path, encoding='utf-8', errors='replace') as f:
    for ln in f:
        ln = ln.strip().rstrip(',')
        if not ln.startswith('{"'):
            continue
        try: e = json.loads(ln)
        except Exception: continue
        ph = e.get('ph'); nm = e.get('name', '')
        if ph == 'M' and nm == 'thread_name':
            tnames[(e['pid'], e['tid'])] = e['args']['name']; continue
        if nm in want and ph in ('R', 'I', 'n', 'i', 'b', 'e', 'X'):
            marks.setdefault(nm, e['ts'])
            continue
        if ph == 'X' and e.get('dur', 0) >= mind * 1000:
            evs.append((e['ts'], e['dur'], e['pid'], e['tid'], nm, e.get('cat', ''), json.dumps(e.get('args', {}))[:200]))
print('marks', {k: marks.get(k) for k in sorted(want)})
for i in idxs:
    a, b = marks.get('F%d' % i), marks.get('F%d' % (i + 1))
    if a is None or b is None: print(i, 'mark missing'); continue
    print('\n=== spike', i, 'gap ms %.1f' % ((b - a) / 1000))
    rows = [x for x in evs if x[0] < b and x[0] + x[1] > a - 20000]
    rows.sort(key=lambda x: -x[1])
    for x in rows[:40]:
        print('%8.1f +%7.1fms  %-18s %-45s %-30s %s' % ((x[0] - a) / 1000, x[1] / 1000, tnames.get((x[2], x[3]), x[3])[:18], x[4][:45], x[5][:30], x[6][:160]))

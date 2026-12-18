"""perf-summary.py <perf-raw dir> -> markdown tables (median [min-max] over the reps) for PERF.md"""
import json, glob, sys, statistics as st, os
d = sys.argv[1]
def med(v): return st.median(v)
def fmt(vs, dp=2): return '%s [%s-%s]' % (round(med(vs), dp), round(min(vs), dp), round(max(vs), dp))
cells = {}
for f in sorted(glob.glob(os.path.join(d, '*-r[0-9].json'))):
    j = json.load(open(f)); cells.setdefault(j['cell'], []).append(j)
print('| cell | reps | frame P50 ms | frame P95 ms | our ms/frame (mean) | board draw ms | marks ms | cast draw ms | ENV ms (back+mid+front+update) | env decoded MiB | page ready ms | env ready ms (after load) |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|')
for c in ['desktop-off', 'desktop-on', 'phone-off', 'phone-on']:
    if c not in cells: continue
    r = cells[c]
    g = lambda k, s: [x[k][s] for x in r]
    env = fmt([x['envTotalMs']['mean'] for x in r]) if c.endswith('on') else '-'
    mib = str(r[0]['census']['totalMiB']) if c.endswith('on') else '-'
    envr = fmt([x['envReadyMs'] for x in r], 0) if c.endswith('on') else '-'
    print('| %s | %d | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |' % (c, len(r), fmt(g('frameVsyncMs', 'p50')), fmt(g('frameVsyncMs', 'p95')), fmt(g('ourMs', 'mean')), fmt(g('boardDrawMs', 'mean')), fmt(g('marksMs', 'mean')), fmt(g('castDrawMs', 'mean')), env, mib, fmt([x['boardReadyMs'] for x in r], 0), envr))
print()
print('displayPeriodMs (idle rAF median):', sorted(set(x['displayPeriodMs'] for r in cells.values() for x in r)), '| callbacks per vsync:', sorted(set(x['callbacksPerVsync'] for r in cells.values() for x in r)))
for c in ['desktop-on', 'phone-on']:
    if c in cells:
        r = cells[c]
        print(c, 'env pass means (ms): back', fmt([x['envBackMs']['mean'] for x in r]), 'mid', fmt([x['envMidMs']['mean'] for x in r]), 'front', fmt([x['envFrontMs']['mean'] for x in r]), 'update', fmt([x['envUpdateMs']['mean'] for x in r], 3), '| env total p95', fmt([x['envTotalMs']['p95'] for x in r]), 'max', fmt([x['envTotalMs']['max'] for x in r]))
print()
print('byKind MiB (on):', json.dumps(cells.get('desktop-on', [{}])[0].get('census', {}).get('byKindMiB')), '(desktop)', json.dumps(cells.get('phone-on', [{}])[0].get('census', {}).get('byKindMiB')), '(phone)')
print('cache builds (ms):', json.dumps([b for b in cells.get('desktop-on', [{}])[0].get('census', {}).get('buildMs', [])]), '(desktop) |', json.dumps([b for b in cells.get('phone-on', [{}])[0].get('census', {}).get('buildMs', [])]), '(phone)')
